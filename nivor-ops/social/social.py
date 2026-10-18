#!/usr/bin/env python3
"""
Nivor social media manager. Plans posts, asks the owner on Telegram, then publishes on schedule.

  1. plan     posts come from a week file (week1.json, hand-written) or `draft-week` (AI, inside brand.md rules)
  2. approve  ~36 h before each post a Telegram card arrives: preview + every caption + [Approve] [Edit] [Skip]
  3. publish  at the scheduled time, approved posts go out through each platform's publisher:
                 "handoff" (works everywhere today, free): the bot sends the finished media + caption, ready to
                            long-press-copy and share; tap [Posted] to log it
                 API publishers plug in per platform when their keys exist (see README)
  Nothing is ever posted without an Approve tap. Captions are checked in code (prices, hype words, emojis, length).

  .venv/bin/python social/social.py start 2026-10-20 [--time 08:30]   # schedule week1.json, day 1 = that date
  .venv/bin/python social/social.py tick [--dry-run]                  # cron: every 2 min
  .venv/bin/python social/social.py status
  .venv/bin/python social/social.py draft-week 2026-10-27             # AI drafts the next 7 posts (still need approval)
  .venv/bin/python social/social.py card w1d1 [--dry-run]             # send one approval card now

Needs its OWN Telegram bot (NIVOR_SOCIAL_BOT_TOKEN in nivor-ops/.env): the shared alert bot is polled by AITrader,
and two programs reading one bot's updates steal each other's button taps.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import mimetypes
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
OPS = HERE.parent
STATE = HERE / "state"
QUEUE = STATE / "queue.json"
BOT = STATE / "bot.json"  # update offset + pending edit
TZ = ZoneInfo("America/Chicago")
PLATFORMS = {"x": "X", "linkedin": "LinkedIn", "facebook": "Facebook", "instagram": "Instagram", "tiktok": "TikTok", "youtube": "YouTube Shorts"}
SHORT = {"x": "x", "li": "linkedin", "fb": "facebook", "ig": "instagram", "tt": "tiktok", "yt": "youtube"}
REQUEST_AHEAD_H = 36
MISS_AFTER_H = 6


# ---------------------------------------------------------------- config
def load_env() -> dict:
    env: dict[str, str] = {}
    for p in (OPS / ".env", Path.home() / "marketwatch/.env", Path.home() / "gmgn-demos/aitrader/.env"):
        if p.exists():
            for line in p.read_text().splitlines():
                if "=" in line and not line.lstrip().startswith("#"):
                    k, v = line.split("=", 1)
                    k, v = k.strip(), v.strip().strip('"').strip("'")
                    if v and k not in env:
                        env[k] = v
    return env


ENV = load_env()
SET = json.loads((OPS / "settings.json").read_text())
SOC = SET.get("social", {})
PUBLISH = {p: SOC.get("publish", {}).get(p, "handoff") for p in PLATFORMS}
ACTIVE = SOC.get("platforms", list(PLATFORMS))  # captions for other platforms are kept but never shown or posted
BRAND = (HERE / "brand.md").read_text()


def now() -> dt.datetime:
    return dt.datetime.now(TZ)


def log(rec: dict) -> None:
    STATE.mkdir(exist_ok=True)
    with open(STATE / "log.jsonl", "a") as f:
        f.write(json.dumps({"at": now().isoformat(timespec="seconds"), **rec}) + "\n")


def load(p: Path, default):
    return json.loads(p.read_text()) if p.exists() else default


def save(p: Path, data) -> None:
    STATE.mkdir(exist_ok=True)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=1))
    tmp.replace(p)


# ---------------------------------------------------------------- caption guard (the AI and the owner both get checked; brand.md)
HYPE = re.compile(r"\b(revolutionar\w*|game[- ]?chang\w*|insane|unlock\w*|supercharg\w*|10x|crush\w*|skyrocket\w*|viral)\b", re.I)
BEG = re.compile(r"\b(free|limited spots?|first come|only \w+ spots?|week one|our first (?:three |3 )?clients|please share|thank you for (?:the|your) support)\b", re.I)
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\U0001F000-\U0001F2FF]")
LIMITS = {"x": 270, "linkedin": 1300, "facebook": 2000, "instagram": 600, "tiktok": 300, "youtube": 300}


def check(platform: str, text: str) -> list[str]:
    w = []
    if re.search(r"\$\s?\d", text):
        w.append("price in a public post")
    if HYPE.search(text):
        w.append(f"hype word: {HYPE.search(text).group(0)}")
    if BEG.search(text):
        w.append(f"day-one/discount language: {BEG.search(text).group(0)}")
    if EMOJI.search(text):
        w.append("emoji")
    if "!" in text:
        w.append("exclamation mark")
    tags = re.findall(r"(?<!\w)#\w+", text)
    if platform in ("x", "linkedin", "facebook") and tags:
        w.append("hashtags on " + PLATFORMS[platform])
    if len(tags) > 3:
        w.append("more than 3 hashtags")
    if len(text) > LIMITS[platform]:
        w.append(f"{len(text)} chars (max {LIMITS[platform]})")
    links = re.findall(r"https?://\S+|www\.\S+|\b[\w-]+\.(?:technology|com|ai|io|xyz)\b", text)
    if links and not (platform == "youtube" and all("nivor.technology" in l for l in links)):
        w.append("link in the post body (put it in first_comment)")
    return w


# ---------------------------------------------------------------- telegram (own bot; fail-open, never prints secrets)
class TG:
    def __init__(self, dry: bool):
        self.dry = dry
        self.tok = ENV.get("NIVOR_SOCIAL_BOT_TOKEN")
        self.chat = ENV.get("TELEGRAM_CHAT_ID") or ENV.get("CHAT_ID")
        if not dry and not (self.tok and self.chat):
            sys.exit("NIVOR_SOCIAL_BOT_TOKEN (own bot) and TELEGRAM_CHAT_ID must be set in nivor-ops/.env; use --dry-run to test")

    def call(self, method: str, params: dict | None = None, files: dict | None = None) -> dict:
        if self.dry:
            shown = {k: (v[:160] + "…" if isinstance(v, str) and len(v) > 160 else v) for k, v in (params or {}).items() if k != "chat_id"}
            print(f"  [tg {method}]", json.dumps(shown, ensure_ascii=False)[:600], "+ files:" if files else "", *(files or {}).values())
            return {"ok": True, "result": {"message_id": 0}} if method != "getUpdates" else {"ok": True, "result": []}
        url = f"https://api.telegram.org/bot{self.tok}/{method}"
        params = dict(params or {})
        if files:
            body, ctype = multipart(params, files)
        else:
            body, ctype = json.dumps(params).encode(), "application/json"
        req = urllib.request.Request(url, data=body, headers={"Content-Type": ctype}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            log({"warn": f"telegram {method} {e.code} {e.read()[:200].decode('utf-8', 'replace')}"})
        except Exception as e:  # noqa: BLE001
            log({"warn": f"telegram {method} {type(e).__name__}"})
        return {"ok": False}

    def send(self, text: str, buttons: list[list[tuple[str, str]]] | None = None) -> int:
        p = {"chat_id": self.chat, "text": text[:4000], "disable_web_page_preview": True}
        if buttons:
            p["reply_markup"] = {"inline_keyboard": [[{"text": t, "callback_data": d} for t, d in row] for row in buttons]}
        return (self.call("sendMessage", p).get("result") or {}).get("message_id", 0)

    def media(self, path: Path, caption: str = "") -> None:
        if not path.exists():  # a missing file must not stop the run; tell the owner instead
            self.send(f"⚠️ media missing: {path.name}")
            return
        kind = "video" if path.suffix.lower() in (".mp4", ".mov") else "photo"
        p = {"chat_id": self.chat, "caption": caption[:1000]}
        if kind == "video":
            p["supports_streaming"] = "true"
        self.call("sendVideo" if kind == "video" else "sendPhoto", {k: str(v) for k, v in p.items()}, {kind: path})


def multipart(fields: dict, files: dict) -> tuple[bytes, str]:
    b = uuid.uuid4().hex
    out = bytearray()
    for k, v in fields.items():
        out += f"--{b}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode()
    for k, path in files.items():
        mt = mimetypes.guess_type(str(path))[0] or "application/octet-stream"
        out += f"--{b}\r\nContent-Disposition: form-data; name=\"{k}\"; filename=\"{Path(path).name}\"\r\nContent-Type: {mt}\r\n\r\n".encode()
        out += Path(path).read_bytes() + b"\r\n"
    out += f"--{b}--\r\n".encode()
    return bytes(out), f"multipart/form-data; boundary={b}"


# ---------------------------------------------------------------- media helpers
def asset(rel: str) -> Path:
    p = Path(rel).expanduser()
    return p if p.is_absolute() else HERE / rel


def preview(path: Path) -> Path:
    """approval cards show a still, not a 35 MB upload"""
    if path.suffix.lower() not in (".mp4", ".mov"):
        return path
    th = STATE / "thumbs" / (path.stem + ".jpg")
    if not th.exists():
        th.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "1.0", "-i", str(path), "-frames:v", "1", "-vf", "scale=540:-2", str(th)], check=False)
    return th if th.exists() else path


# ---------------------------------------------------------------- the approval card
def card_text(it: dict) -> str:
    when = dt.datetime.fromisoformat(it["when"]).strftime("%a %b %-d, %-I:%M %p") if it.get("when") else "unscheduled"
    lines = [f"📅 {it['id']} · {when} · {it['title']}", f"Media: {', '.join(Path(m).name for m in it.get('media', [])) or 'none'}"]
    if it.get("note"):
        lines.append(f"Note: {it['note']}")
    for p, text in it["captions"].items():
        if p not in ACTIVE:
            continue
        warn = check(p, text)
        lines += ["", f"— {PLATFORMS[p]} ({PUBLISH[p]}){'  ⚠️ ' + '; '.join(warn) if warn else ''}", text]
    if it.get("first_comment"):
        lines += ["", f"— First comment (LinkedIn) / first reply (X)", it["first_comment"]]
    return "\n".join(lines)


def send_card(tg: TG, it: dict) -> None:
    for m in it.get("media", [])[:1]:
        tg.media(preview(asset(m)), f"Preview · {it['id']}")
    tg.send(card_text(it), [[("✅ Approve", f"ap:{it['id']}"), ("✏️ Edit", f"ed:{it['id']}"), ("⏭ Skip", f"sk:{it['id']}")]])
    it["status"] = "requested"
    it["requested_at"] = now().isoformat(timespec="seconds")


# ---------------------------------------------------------------- publishers
def publish_handoff(tg: TG, it: dict, platform: str, sent_media: set) -> str:
    """free, works on every platform today: the finished post lands in Telegram ready to share"""
    for m in it.get("media", []):
        if m not in sent_media:
            tg.media(asset(m), f"{it['title']} · media for every platform")
            sent_media.add(m)
    if it.get("kind") == "task":  # e.g. swap a header: an instruction, not a caption
        tg.send(f"🛠 Do now on {PLATFORMS[platform]} · {it['id']}\n{it['captions'][platform]}",
                [[(f"✔️ Done on {PLATFORMS[platform]}", f"dn:{it['id']}:{platform}")]])
        return "handed-off"
    tg.send(f"📤 Post now on {PLATFORMS[platform]} · {it['id']}\nCopy the next message as the caption, attach the media above.",
            [[(f"✔️ Posted on {PLATFORMS[platform]}", f"dn:{it['id']}:{platform}")]])
    tg.send(it["captions"][platform])
    return "handed-off"


BUFFER_API = "https://api.buffer.com"
BUFFER_SERVICE = {"x": "twitter", "linkedin": "linkedin", "youtube": "youtube", "facebook": "facebook", "instagram": "instagram", "tiktok": "tiktok"}


def buffer_gql(query: str, variables: dict | None = None) -> dict:
    key = ENV.get("BUFFER_API_KEY")
    if not key:
        raise RuntimeError("BUFFER_API_KEY missing in nivor-ops/.env")
    req = urllib.request.Request(BUFFER_API, data=json.dumps({"query": query, "variables": variables or {}}).encode(), method="POST",
                                 headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        d = json.loads(r.read())
    if d.get("errors"):
        raise RuntimeError("buffer: " + "; ".join(e.get("message", "?") for e in d["errors"])[:300])
    return d["data"]


def buffer_channel(platform: str) -> dict:
    """looked up by service on every publish, so renaming an account in Buffer never breaks posting"""
    orgs = buffer_gql("query { account { organizations { id } } }")["account"]["organizations"]
    want = SOC.get("buffer_channels", {}).get(platform)  # optional pin: channel id, if one service has several channels
    for o in orgs:
        chans = buffer_gql("query($o: OrganizationId!) { channels(input: {organizationId: $o}) { id name service type isDisconnected } }",
                           {"o": o["id"]})["channels"]
        for c in chans:
            if c["service"] == BUFFER_SERVICE[platform] and not c["isDisconnected"] and (not want or c["id"] == want):
                return c
    raise RuntimeError(f"no connected {PLATFORMS[platform]} channel in Buffer")


def public_url(path: Path) -> str:
    """Buffer only takes media by URL. Uploaded at publish time, i.e. only after the owner approved the post."""
    cache = load(STATE / "media_urls.json", {})
    sig = f"{path.name}:{path.stat().st_size}:{int(path.stat().st_mtime)}"
    if sig in cache:
        return cache[sig]
    body, ctype = multipart({"reqtype": "fileupload"}, {"fileToUpload": path})
    req = urllib.request.Request("https://catbox.moe/user/api.php", data=body, method="POST", headers={"Content-Type": ctype})
    with urllib.request.urlopen(req, timeout=600) as r:
        url = r.read().decode().strip()
    if not url.startswith("https://"):
        raise RuntimeError(f"media upload failed: {url[:120]}")
    cache[sig] = url
    save(STATE / "media_urls.json", cache)
    return url


def publish_buffer(tg: TG, it: dict, platform: str, sent_media: set) -> str:
    """posts through Buffer's API right now (the approved time has come). Tasks and media-less YouTube go to handoff.
    Item fields: media (default), media_by {platform: [...]}, document {file, title, thumb} (LinkedIn carousel),
    first_comment (X: posted as the first reply; LinkedIn: sent to the owner to paste, Buffer's free plan can't)."""
    media = [asset(m) for m in it.get("media_by", {}).get(platform, it.get("media", []))]
    videos = [m for m in media if m.suffix.lower() in (".mp4", ".mov")]
    doc = it.get("document") if platform == "linkedin" else None
    if it.get("kind") == "task" or (platform == "youtube" and not videos):
        return publish_handoff(tg, it, platform, sent_media)
    ch, inp = build_buffer_input(it, platform, media, videos, doc)
    inp.update(mode="shareNow")
    return _create_buffer_post(tg, it, platform, ch, inp)


def build_buffer_input(it: dict, platform: str, media: list, videos: list, doc) -> tuple[dict, dict]:
    """the Buffer CreatePostInput for one item on one platform (shared by publish-now and schedule)."""
    ch = buffer_channel(platform)
    if doc:
        assets = [{"document": {"url": public_url(asset(doc["file"])), "title": doc["title"],
                                "thumbnailUrl": public_url(asset(doc["thumb"]))}}]
    elif videos:
        assets = [{"video": {"url": public_url(videos[0]), "metadata": {"title": it["title"][:100]}}}]
    else:
        assets = [{"image": {"url": public_url(m), "metadata": {"altText": it.get("alt", it["title"])}}} for m in media[:4]]
    text = it["captions"][platform]
    inp = {"channelId": ch["id"], "text": text, "assets": assets, "mode": "shareNow",
           "schedulingType": "automatic", "needsApproval": False, "source": "nivor-ops"}
    if platform == "x" and it.get("first_comment"):
        inp["metadata"] = {"twitter": {"thread": [{"text": text, "assets": assets}, {"text": it["first_comment"], "assets": []}]}}
    if platform == "youtube":
        inp["metadata"] = {"youtube": {"title": it.get("yt_title", it["title"])[:100], "privacy": "public", "madeForKids": False,
                                       "notifySubscribers": True, "categoryId": "28"}}  # 28 = Science & Technology
    return ch, inp


def _create_buffer_post(tg: TG, it: dict, platform: str, ch: dict, inp: dict) -> str:
    res = buffer_gql("mutation($i: CreatePostInput!) { createPost(input: $i) { __typename "
                     "... on PostActionSuccess { post { id } } ... on MutationError { message } } }", {"i": inp})["createPost"]
    if res["__typename"] != "PostActionSuccess":
        raise RuntimeError(f"buffer {res['__typename']}: {res.get('message', '')[:200]}")
    if inp.get("mode") == "customScheduled":
        return f"buffer:{res['post']['id']}"
    tg.send(f"🚀 {it['id']} sent to {PLATFORMS[platform]} via Buffer ({ch['name']}).")
    if platform == "linkedin" and it.get("first_comment"):
        tg.send(f"💬 Paste this as the FIRST COMMENT on the LinkedIn post now ({it['id']}):")
        tg.send(it["first_comment"])
    return f"buffer:{res['post']['id']}"


PUBLISHERS = {"handoff": publish_handoff, "buffer": publish_buffer}


def publish(tg: TG, it: dict) -> None:
    sent_media: set = set()
    it.setdefault("published", {})
    for p in it["captions"]:
        if p in it["published"] or p not in ACTIVE:
            continue
        fn = PUBLISHERS.get(PUBLISH[p], publish_handoff)
        try:
            it["published"][p] = fn(tg, it, p, sent_media)
        except Exception as e:  # noqa: BLE001 - one platform failing must not block the others
            it["published"][p] = f"error: {type(e).__name__}"
            tg.send(f"⚠️ {it['id']} failed on {PLATFORMS[p]}: {type(e).__name__}. Falling back to handoff next tick.")
    it["status"] = "published"
    log({"published": it["id"], "result": it["published"]})


# ---------------------------------------------------------------- telegram input (button taps + edit replies)
def handle_updates(tg: TG, q: list) -> None:
    st = load(BOT, {"offset": 0, "edit": None})
    res = tg.call("getUpdates", {"offset": st["offset"], "timeout": 0, "allowed_updates": ["message", "callback_query"]})
    by_id = {i["id"]: i for i in q}
    for u in res.get("result", []):
        st["offset"] = u["update_id"] + 1
        cq, msg = u.get("callback_query"), u.get("message")
        src = (cq or {}).get("message", {}).get("chat", {}).get("id") if cq else (msg or {}).get("chat", {}).get("id")
        if str(src) != str(tg.chat):
            continue  # only the owner's chat can approve anything
        if cq:
            tg.call("answerCallbackQuery", {"callback_query_id": cq["id"]})
            parts = cq.get("data", "").split(":")
            if parts[0] == "sc":  # comment scout buttons (scout.py shares this bot)
                try:
                    import scout
                    scout.on_callback(tg, parts, cq)
                except Exception as e:  # noqa: BLE001
                    log({"warn": f"scout callback {type(e).__name__}: {e}"})
                continue
            it = by_id.get(parts[1]) if len(parts) > 1 else None
            if not it:
                continue
            if parts[0] == "ap":
                it["status"] = "approved"
                tg.send(f"✅ {it['id']} approved for {dt.datetime.fromisoformat(it['when']).strftime('%a %-I:%M %p')}.")
            elif parts[0] == "sk":
                it["status"] = "skipped"
                tg.send(f"⏭ {it['id']} skipped.")
            elif parts[0] == "ed":
                st["edit"] = it["id"]
                tg.send(f"✏️ Editing {it['id']}. Reply with one line per platform, like\nx: new text\nli: new text\n"
                        "(x, li, ig, tt, yt), or `all: text` for every short platform.")
            elif parts[0] == "dn" and len(parts) == 3:
                it.setdefault("published", {})[parts[2]] = "posted"
                log({"posted": it["id"], "platform": parts[2]})
        elif msg and msg.get("text") and st.get("edit") in by_id:
            it = by_id[st["edit"]]
            for block in re.split(r"\n(?=(?:x|li|ig|tt|yt|all):)", msg["text"].strip()):
                k, _, v = block.partition(":")
                k, v = k.strip().lower(), v.strip()
                if k == "all":
                    for p in ("instagram", "tiktok", "youtube"):
                        if p in it["captions"]:
                            it["captions"][p] = v
                elif k in SHORT and SHORT[k] in it["captions"]:
                    it["captions"][SHORT[k]] = v
            st["edit"] = None
            send_card(tg, it)  # re-approve the edited version
        elif msg and msg.get("text"):  # anything else the owner sends: a post to draft comments for (scout.py)
            save(BOT, st)  # drafting takes ~30 s; don't re-read this update if the tick dies meanwhile
            try:
                import scout
                scout.on_message(tg, msg)
            except Exception as e:  # noqa: BLE001
                log({"warn": f"scout message {type(e).__name__}: {e}"})
    save(BOT, st)


# ---------------------------------------------------------------- commands
def tick(dry: bool) -> None:
    tg = TG(dry)
    q = load(QUEUE, [])
    handle_updates(tg, q)
    t = now()
    for it in q:
        if not it.get("when"):
            continue
        when = dt.datetime.fromisoformat(it["when"])
        if it["status"] == "draft" and when - t <= dt.timedelta(hours=REQUEST_AHEAD_H):
            send_card(tg, it)
        elif it["status"] == "approved" and when <= t:
            publish(tg, it)
        elif it["status"] == "scheduled" and when <= t and not it.get("nudged"):
            it["nudged"] = True
            if it.get("first_comment") and "linkedin" in it.get("published", {}):
                tg.send(f"💬 {it['id']} just went live on LinkedIn. Paste this as the FIRST COMMENT now:")
                tg.send(it["first_comment"])
            else:
                tg.send(f"🚀 {it['id']} ({it['title']}) is live via Buffer.")
        elif it["status"] in ("draft", "requested") and t - when > dt.timedelta(hours=MISS_AFTER_H):
            it["status"] = "missed"
            tg.send(f"⌛ {it['id']} ({it['title']}) passed without approval, so it was not posted.")
    if not dry:
        save(QUEUE, q)


def start(day1: str, at: str, week: str) -> None:
    d0 = dt.date.fromisoformat(day1)
    hh, mm = map(int, at.split(":"))
    q = [i for i in load(QUEUE, []) if i["status"] not in ("draft",)]  # keep history, replace unsent drafts
    ids = {i["id"] for i in q}
    for it in json.loads((HERE / week).read_text()):
        if it["id"] in ids:
            continue
        when = dt.datetime.combine(d0 + dt.timedelta(days=it["day"] - 1), dt.time(hh, mm), TZ)
        if it.get("time"):
            h2, m2 = map(int, it["time"].split(":"))
            when = when.replace(hour=h2, minute=m2)
        q.append({**it, "when": when.isoformat(), "status": "draft"})
    q.sort(key=lambda i: i.get("when") or "")
    save(QUEUE, q)
    status()


def schedule(dry: bool) -> None:
    """owner OK'd the week (2026-10-15): put every unsent post straight into Buffer at its time (customScheduled), instead of
    approval cards + shareNow. Items become status "scheduled" (tick never re-posts them). Tasks stay Telegram reminders.
    LinkedIn first comments: tick pings the owner at post time (Buffer's free plan can't post comments)."""
    q = load(QUEUE, [])
    tg = TG(dry)
    for it in q:
        if it.get("kind") == "task" or it["status"] not in ("draft", "requested", "approved") or not it.get("when"):
            continue
        when = dt.datetime.fromisoformat(it["when"])
        if when <= now() + dt.timedelta(minutes=10):
            print(f"{it['id']}: too close to post time, skipped")
            continue
        it.setdefault("published", {})
        for p in it["captions"]:
            if p in it["published"] or p not in ACTIVE or PUBLISH.get(p) != "buffer":
                continue
            warns = check(p, it["captions"][p])
            if warns:
                print(f"{it['id']} {p}: caption warnings {warns}; fix before scheduling")
                continue
            media = [asset(m) for m in it.get("media_by", {}).get(p, it.get("media", []))]
            videos = [m for m in media if m.suffix.lower() in (".mp4", ".mov")]
            doc = it.get("document") if p == "linkedin" else None
            if p == "youtube" and not videos:
                continue
            if dry:
                print(f"DRY {it['id']} → {PLATFORMS[p]} at {it['when']} ({[m.name for m in media]})")
                continue
            try:
                ch, inp = build_buffer_input(it, p, media, videos, doc)
                inp.update(mode="customScheduled", dueAt=when.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"))
                it["published"][p] = _create_buffer_post(tg, it, p, ch, inp)
                print(f"scheduled {it['id']} → {PLATFORMS[p]} ({ch['name']}) at {when:%a %b %-d %-I:%M%p}")
            except Exception as e:  # noqa: BLE001
                print(f"FAILED {it['id']} → {p}: {type(e).__name__}: {e}")
        if not dry and all(p in it["published"] for p in it["captions"] if p in ACTIVE and PUBLISH.get(p) == "buffer"
                           and not (p == "youtube" and not any(str(m).endswith(".mp4") for m in it.get("media_by", {}).get(p, it.get("media", []))))):
            it["status"] = "scheduled"
    if not dry:
        save(QUEUE, q)
    status()


def status() -> None:
    for it in load(QUEUE, []):
        when = dt.datetime.fromisoformat(it["when"]).strftime("%a %b %-d %-I:%M%p") if it.get("when") else "-"
        warns = sum(len(check(p, c)) for p, c in it["captions"].items())
        print(f"{it['id']:7} {when:18} {it['status']:10} {it['title'][:40]:40} {'⚠️ %d' % warns if warns else ''}")


# ---------------------------------------------------------------- AI drafting (Pollinations, same key + model as the inbox)
DRAFT_SCHEMA = {"type": "object", "additionalProperties": False, "required": ["posts"], "properties": {"posts": {"type": "array", "items": {
    "type": "object", "additionalProperties": False, "required": ["title", "asset", "x", "linkedin", "facebook", "instagram", "tiktok", "youtube"],
    "properties": {k: {"type": "string"} for k in ["title", "asset", "x", "linkedin", "facebook", "instagram", "tiktok", "youtube"]}}}}}
PILLARS = ["the problem (forgettable SaaS launch videos)", "proof (our launch ad / concept films)", "after launch: every release gets a film",
           "how we work (script, voice, motion, sound; you approve every fact)", "free sample hook offer", "craft detail (glass, water, motion)",
           "founder lesson about being understood"]


def draft_week(day1: str) -> None:
    key = ENV.get("POLLINATIONS_KEY")
    if not key:
        sys.exit("POLLINATIONS_KEY missing")
    lib = json.loads((HERE / "assets" / "library.json").read_text())
    prompt = (f"Write 7 social posts for Nivor, one per day, one per pillar in this order: {json.dumps(PILLARS)}.\n"
              f"For each pick ONE asset filename from this library (use the filename exactly): {json.dumps(lib)}.\n"
              "Return captions for x, linkedin, facebook, instagram, tiktok, youtube following the platform lengths.\n\nBRAND RULES:\n" + BRAND)
    body = json.dumps({"model": SET.get("model", "openai/gpt-5-nano"), "messages": [{"role": "user", "content": prompt}],
                       "response_format": {"type": "json_schema", "json_schema": {"name": "week", "strict": True, "schema": DRAFT_SCHEMA}},
                       "max_completion_tokens": 12000}).encode()
    req = urllib.request.Request("https://gen.pollinations.ai/v1/chat/completions", data=body, method="POST",
                                 headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as r:
        posts = json.loads(json.loads(r.read())["choices"][0]["message"]["content"])["posts"][:7]
    d0 = dt.date.fromisoformat(day1)
    stamp = d0.strftime("%m%d")
    q = load(QUEUE, [])
    names = {a["file"] for a in lib}
    for n, p in enumerate(posts):
        media = [f"assets/{p['asset']}"] if p["asset"] in names else []
        when = dt.datetime.combine(d0 + dt.timedelta(days=n), dt.time(8, 30), TZ)
        q.append({"id": f"a{stamp}{n + 1}", "day": n + 1, "title": p["title"], "media": media, "status": "draft", "when": when.isoformat(),
                  "captions": {k: p[k] for k in PLATFORMS}, "note": "AI draft: read carefully"})
    q.sort(key=lambda i: i.get("when") or "")
    save(QUEUE, q)
    status()


def main() -> None:
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("start"); s.add_argument("day1"); s.add_argument("--time", default="08:30"); s.add_argument("--week", default="week1.json")
    t = sub.add_parser("tick"); t.add_argument("--dry-run", action="store_true")
    sub.add_parser("status")
    sc = sub.add_parser("schedule"); sc.add_argument("--dry-run", action="store_true")
    d = sub.add_parser("draft-week"); d.add_argument("day1")
    c = sub.add_parser("card"); c.add_argument("id"); c.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    if a.cmd == "start":
        start(a.day1, a.time, a.week)
    elif a.cmd == "tick":
        tick(a.dry_run)
    elif a.cmd == "status":
        status()
    elif a.cmd == "schedule":
        schedule(a.dry_run)
    elif a.cmd == "draft-week":
        draft_week(a.day1)
    elif a.cmd == "card":
        q = load(QUEUE, [])
        it = next(i for i in q if i["id"] == a.id)
        send_card(TG(a.dry_run), it)
        if not a.dry_run:
            save(QUEUE, q)


if __name__ == "__main__":
    main()
