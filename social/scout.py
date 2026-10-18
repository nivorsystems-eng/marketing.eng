#!/usr/bin/env python3
"""
Comment scout. Each morning: find today's best SaaS launch posts, draft 3 comments each, send them to Telegram.
The owner picks one, taps it to copy, and posts it by hand. Nothing is ever posted from here.

  sources   X (Apify scraper_one/x-posts-search, ~$0.00025/post; follower counts from the free fxtwitter API;
            if scraper_one is rate-limited, one capped api-ninja search instead), Hacker News Show HN (free),
            Product Hunt (free, PRODUCTHUNT_TOKEN; makers' X handles + launch video)
  filter    X: authors with 200–20K followers (small founders read their replies). Video posts first.
  drafts    Pollinations (settings.json scout.model), checked against brand.md + comment rules in code
  cards     @NIVOR_SOCIAL_BOT; drafts are <code> blocks (one tap copies). Buttons: Used / Skip / New drafts.
  memory    state/scout_founders.json: every founder we were shown and commented on (`who @handle` before a DM)
  reshoot   video launches are frame-checked by the model; plain screen recordings are flagged as Reshoot candidates
            (state/reshoot_candidates.json)
  share     send any post (X link, or LinkedIn link + pasted text) to the bot and get a card back

  .venv/bin/python social/scout.py run [--dry-run] [--cards 5]
  .venv/bin/python social/scout.py who @handle
  .venv/bin/python social/scout.py reshoots
  cron: 30 7 * * 1-5. Button taps + shared posts are handled by social.py tick (one bot, one update reader).
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import hashlib
import html
import json
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import social  # noqa: E402  (env, Telegram, brand rules, guard)
from social import BRAND, ENV, SET, STATE, TG, load, log, now, save  # noqa: E402

for extra in (Path.home() / "stickman-skits/.env",):  # POLLINATIONS_KEY lives here
    if extra.exists():
        for line in extra.read_text().splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                ENV.setdefault(k.strip(), v.strip().strip('"').strip("'"))

SC = SET.get("scout", {})
SEEN = STATE / "scout_seen.json"
CARDS_DB = STATE / "scout_cards.json"
FOUNDERS = STATE / "scout_founders.json"
RESHOOTS = STATE / "reshoot_candidates.json"
X_QUERIES = SC.get("x_queries", ['"live on product hunt"', '"launching today"', '"we just launched"'])  # actor: quoted phrases only, max 100 chars
X_PER_QUERY = SC.get("x_per_query", 100)
X_MIN_LIKES = SC.get("x_min_likes", 5)
X_FOLLOWERS = SC.get("x_followers", [200, 20000])
NOISE = re.compile(r"airdrop|\btoken|\bnft|web3|crypto|\$[A-Z]{2,}|\bgm\b|holders|memecoin|presale|solana|\beth\b|trailer|album|single", re.I)
CARDS = SC.get("cards", 5)
MODEL = SC.get("model", SET.get("model", "openai/gpt-5-nano"))
NAMES = {"x": "X", "hn": "Hacker News", "ph": "Product Hunt", "li": "LinkedIn", "web": "Shared post"}

UA = {"User-Agent": "nivor-scout/1.0"}


def get_json(url: str, data: dict | None = None, headers: dict | None = None, timeout: int = 60):
    body = json.dumps(data).encode() if data is not None else None
    h = {**UA, **(headers or {})}
    if body is not None:
        h["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=body, headers=h, method="POST" if body is not None else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


# ---------------------------------------------------------------- sources (each fails open: a dead source never stops the run)
def fx(user: str, status_id: str) -> dict:
    """Free tweet lookup (fxtwitter): follower count, text, video url. {} on failure."""
    try:
        t = get_json(f"https://api.fxtwitter.com/{user}/status/{status_id}", timeout=20).get("tweet") or {}
    except Exception:  # noqa: BLE001
        return {}
    vids = (t.get("media") or {}).get("videos") or []
    a = t.get("author") or {}
    return {"followers": a.get("followers"), "handle": a.get("screen_name"), "name": a.get("name"), "text": t.get("text", ""),
            "likes": t.get("likes", 0), "replies": t.get("replies", 0), "video_url": vids[0].get("url") if vids else None}


def x_card(pid: str, user: str, text: str, likes: int, replies: int, reposts: int, followers: int | None, video_url: str | None) -> dict:
    return {"id": f"x:{pid}", "platform": "x", "url": f"https://x.com/{user}/status/{pid}", "handle": f"x:@{user.lower()}",
            "who": f"@{user}", "text": text, "video": bool(video_url), "video_url": video_url, "followers": followers,
            "score": likes + 3 * replies + 2 * reposts,
            "stats": (f"{followers:,} followers · " if followers else "") + f"{likes} likes · {replies} replies"}


def from_x_ninja(tok: str) -> list[dict]:
    """Fallback when scraper_one is rate-limited: one api-ninja search, capped at about $0.40."""
    inp = {"query": "(" + " OR ".join(X_QUERIES) + ") -filter:replies lang:en", "search_type": "Latest", "numberOfTweets": 20,
           "timeWithinTime": "2d", "engagementMinLikes": X_MIN_LIKES, "contentExcludeKeywords": ["airdrop", "token", "crypto", "nft", "presale"]}
    try:
        items = get_json("https://api.apify.com/v2/acts/api-ninja~x-twitter-advanced-search/run-sync-get-dataset-items?timeout=280&maxTotalChargeUsd=0.4",
                         inp, {"Authorization": f"Bearer {tok}"}, timeout=320)
    except Exception as e:  # noqa: BLE001
        log({"warn": f"scout x-ninja {type(e).__name__}"})
        return []
    out = []
    for x in items if isinstance(items, list) else []:
        if x.get("type") != "tweet" or NOISE.search(x.get("text", "")):
            continue
        v = ((x.get("media") or {}).get("video") or [None])[0]
        mp4 = sorted([z for z in (v or {}).get("variants", []) if z.get("content_type") == "video/mp4"], key=lambda z: z.get("bitrate", 0))
        out.append(x_card(x["tweet_id"], x["screen_name"], x.get("text", ""), x.get("favorites", 0), x.get("replies", 0), x.get("retweets", 0),
                          (x.get("user_info") or {}).get("followers_count"), mp4[0]["url"] if mp4 else None))
    return out


def from_x() -> list[dict]:
    tok = ENV.get("APIFY_TOKEN")
    if not tok:
        return []
    raw = []
    for q in X_QUERIES:
        try:
            items = get_json("https://api.apify.com/v2/acts/scraper_one~x-posts-search/run-sync-get-dataset-items?timeout=240",
                             {"query": q, "searchType": "latest", "resultsCount": X_PER_QUERY, "timeWindow": 2},
                             {"Authorization": f"Bearer {tok}"}, timeout=300)
        except urllib.error.HTTPError as e:
            log({"warn": f"scout x {e.code} {e.read()[:200].decode('utf-8', 'replace')}"})
            continue
        except Exception as e:  # noqa: BLE001
            log({"warn": f"scout x {type(e).__name__}"})
            continue
        raw += [it for it in (items if isinstance(items, list) else [])
                if it.get("postUrl") and it.get("favouriteCount", 0) >= X_MIN_LIKES and not NOISE.search(it.get("postText", ""))]
    if not raw:
        out = from_x_ninja(tok)
    else:
        # scraper_one has no follower counts: look up the strongest 30 on fxtwitter (free)
        raw = sorted({it["postId"]: it for it in raw}.values(), key=lambda it: it.get("favouriteCount", 0) + 3 * it.get("replyCount", 0), reverse=True)[:30]
        out = []
        for it in raw:
            user = (it.get("author") or {}).get("screenName", "")
            f = fx(user, str(it["postId"]))
            vid = f.get("video_url") or (any(m.get("type") == "video" for m in it.get("media") or []) or None)
            out.append(x_card(str(it["postId"]), user, it.get("postText", ""), it.get("favouriteCount", 0), it.get("replyCount", 0),
                              it.get("repostCount", 0), f.get("followers"), vid if isinstance(vid, str) else None))
            if vid is True and not out[-1]["video"]:
                out[-1]["video"] = True
    lo, hi = X_FOLLOWERS
    return [c for c in out if c["followers"] is None or lo <= c["followers"] <= hi]


def from_hn() -> list[dict]:
    since = int((now() - dt.timedelta(hours=30)).timestamp())
    try:
        res = get_json(f"https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&hitsPerPage=100&numericFilters=created_at_i>{since},points>=8")
    except Exception as e:  # noqa: BLE001
        log({"warn": f"scout hn {type(e).__name__}"})
        return []
    return [{"id": "hn:" + h["objectID"], "platform": "hn", "url": f"https://news.ycombinator.com/item?id={h['objectID']}",
             "handle": f"hn:{h.get('author', '?').lower()}", "who": h.get("author", "?"),
             "text": (h.get("title") or "") + "\n" + re.sub(r"<[^>]+>", " ", html.unescape(h.get("story_text") or ""))[:800],
             "video": False, "video_url": None, "followers": None, "score": h.get("points", 0) + 2 * h.get("num_comments", 0),
             "stats": f"{h.get('points', 0)} points · {h.get('num_comments', 0)} comments"} for h in res.get("hits", [])]


def from_ph() -> list[dict]:
    tok = ENV.get("PRODUCTHUNT_TOKEN")
    if not tok:
        return []
    q = """query($after: DateTime!) { posts(first: 30, order: VOTES, postedAfter: $after) { edges { node {
             id name tagline description url votesCount commentsCount topics(first: 5) { edges { node { name } } }
             makers { name twitterUsername } media { type videoUrl } } } } }"""
    after = (now() - dt.timedelta(hours=24)).astimezone(dt.timezone.utc).isoformat()
    try:
        res = get_json("https://api.producthunt.com/v2/api/graphql", {"query": q, "variables": {"after": after}},
                       {"Authorization": f"Bearer {tok}"})
    except Exception as e:  # noqa: BLE001
        log({"warn": f"scout ph {type(e).__name__}"})
        return []
    out = []
    for e in ((res.get("data") or {}).get("posts") or {}).get("edges", []):
        n = e["node"]
        topics = ", ".join(t["node"]["name"] for t in n["topics"]["edges"])
        tw = [m["twitterUsername"] for m in n.get("makers") or [] if m.get("twitterUsername")]
        vid = next((m["videoUrl"] for m in n.get("media") or [] if m.get("type") == "video" and m.get("videoUrl")), None)
        out.append({"id": "ph:" + n["id"], "platform": "ph", "url": n["url"].split("?")[0],
                    "handle": f"x:@{tw[0].lower()}" if tw else f"ph:{n['name'].lower()}",
                    "who": n["name"] + (f" (maker @{tw[0]})" if tw else ""),
                    "text": f"{n['name']}: {n['tagline']}\n{n.get('description') or ''}\nTopics: {topics}",
                    "video": bool(vid), "video_url": vid, "followers": None, "score": n["votesCount"] + 3 * n["commentsCount"],
                    "stats": f"{n['votesCount']} upvotes · {n['commentsCount']} comments"})
    return out


# ---------------------------------------------------------------- drafts
RULES = """You write comments that Nivor's founder posts by hand under other founders' launch posts.
Nivor makes launch films for SaaS. The goal is to be the most useful comment in the thread, so the founder and their
readers click our profile on their own. Never pitch.

For each post: decide if it is a real software product launch (SaaS, app, dev tool, AI product) posted by the founder or
the company itself. If not (news, giveaways, crypto shilling, engagement bait, an influencer promoting someone else's
product, a thread that is not a launch), set relevant=false and leave comments empty.
Otherwise write exactly 3 different comments, as a sharp peer founder talking to them (first person, "you"):
  1. an insight: one specific thing about how they explain or show the product, and why it works or what would land faster
  2. a genuine question a serious buyer or engineer would ask about THIS product
  3. a short, specific compliment on one concrete choice they made, with the reason it matters
Never describe or summarise their post back to them ("The opening line states...", "Opening frames X as...",
"Nice detail outlining..."). Never start with "Great", "Nice", "Good job", "Solid", "Strong".
Bad: "Opening framing signals Petal as an open-source pairing tool."
Good: "Naming CoScreen in the title does the explaining for you. Anyone who used it knows exactly what this is in two seconds."
Good: "One sender per inbox turns unsubscribing into deleting an address. That's the pitch right there."
Good: "How does it behave on a flaky hotel connection? That's where every pairing tool I've tried falls apart."
Comment rules: refer to something specific in their post. No mention of Nivor, films we make, services, DMs or links.
No praise words like amazing/awesome/love this. No emojis, no hashtags, no exclamation marks, no hype words.
Never use the word "free". Calm, plain, short sentences. X and Product Hunt: under 240 characters. LinkedIn: under 400
characters. Hacker News: plain and technical, under 400 characters, no marketing tone at all.

Brand voice reference:
"""
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["posts"], "properties": {"posts": {"type": "array", "items": {
    "type": "object", "additionalProperties": False, "required": ["id", "relevant", "why", "comments"],
    "properties": {"id": {"type": "string"}, "relevant": {"type": "boolean"}, "why": {"type": "string"},
                   "comments": {"type": "array", "items": {"type": "string"}}}}}}}
SELLING = re.compile(r"\b(nivor|films?|video edit\w*|launch films? for|we make|our (?:studio|team|service)|dm me|check out|link in bio|hire)\b", re.I)
PRAISE = re.compile(r"\b(amazing|awesome|love this|so cool|great job|good job|congrats on the launch)\b|^(great|nice|solid|strong)\b|^(the )?opening (line|framing|frames|note)", re.I)


def chat(messages: list, max_tokens: int = 12000, timeout: int = 300) -> str:
    key = ENV.get("POLLINATIONS_KEY")
    if not key:
        sys.exit("POLLINATIONS_KEY missing (expected in nivor-ops/.env or stickman-skits/.env)")
    res = get_json("https://gen.pollinations.ai/v1/chat/completions", {"model": MODEL, "messages": messages, "max_completion_tokens": max_tokens},
                   {"Authorization": f"Bearer {key}"}, timeout=timeout)
    return res["choices"][0]["message"]["content"] or ""


def parse_json(text: str):
    m = re.search(r"\{.*\}", text, re.S)  # Haiku via Pollinations ignores response_format; the prompt spells out the shape
    return json.loads(m.group(0) if m else text)


def draft(cands: list[dict], avoid: list[str] | None = None) -> dict[str, dict]:
    posts = [{"id": c["id"], "platform": c["platform"], "author": c["who"], "has_video": c["video"], "text": c["text"][:1200]} for c in cands]
    extra = ("\nThe owner rejected these drafts, so write 3 clearly different ones:\n" + "\n".join(avoid)) if avoid else ""
    text = chat([{"role": "system", "content": RULES + BRAND},
                 {"role": "user", "content": "Posts:\n" + json.dumps(posts, ensure_ascii=False) + extra + "\n\nCover EVERY post. "
                  'Reply with ONLY this JSON, no prose, no code fence: {"posts": [{"id": "<post id>", "relevant": true, '
                  '"why": "<one short line: what the product is>", "comments": ["<1>", "<2>", "<3>"]}]}'}])
    return {p["id"]: p for p in parse_json(text)["posts"]}


def guard(platform: str, text: str) -> list[str]:
    w = [x for x in social.check("x", text) if not x.startswith(("hashtags", "link")) and "chars (max" not in x]  # price/hype/emoji/!; length below
    if re.search(r"https?://|www\.", text):
        w.append("link")
    if SELLING.search(text):
        w.append(f"pitch: {SELLING.search(text).group(0)}")
    if PRAISE.search(text):
        w.append(f"generic praise: {PRAISE.search(text).group(0)}")
    if re.search(r"(?<!\w)#\w+", text):
        w.append("hashtag")
    if len(text) > (400 if platform in ("hn", "li") else 270):
        w.append("too long")
    return w


# ---------------------------------------------------------------- reshoot check (plain screen recording?)
def frames(c: dict) -> list[bytes]:
    u = c.get("video_url") or ""
    yt = re.search(r"(?:youtu\.be/|v=|shorts/|embed/)([\w-]{11})", u)
    if yt:  # YouTube's own auto frames at 25/50/75%
        out = []
        for k in (1, 2, 3):
            try:
                with urllib.request.urlopen(f"https://img.youtube.com/vi/{yt.group(1)}/{k}.jpg", timeout=20) as r:
                    out.append(r.read())
            except Exception:  # noqa: BLE001
                pass
        return out
    if not u.startswith("http"):
        return []
    try:
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", u],
                                   capture_output=True, text=True, timeout=60).stdout.strip() or 0)
    except Exception:  # noqa: BLE001
        return []
    out = []
    for f in (0.1, 0.45, 0.8):
        r = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(dur * f), "-i", u, "-frames:v", "1", "-vf", "scale=480:-2", "-f", "image2", "-c:v", "mjpeg", "-"],
                           capture_output=True, timeout=90)
        if r.stdout:
            out.append(r.stdout)
    return out


def reshoot_check(c: dict) -> dict | None:
    imgs = frames(c)
    if not imgs:
        return None
    content = [{"type": "text", "text": "These are frames from a startup's launch video. Is it a PLAIN SCREEN RECORDING (raw app UI, "
                "cursor, terminal, simple browser capture, little or no design, motion graphics or voiceover polish)? Or already a "
                "produced video (motion graphics, designed title cards, filmed footage, polished edit)? A plain recording means a "
                "launch film would improve it a lot. Reply ONLY with JSON: "
                '{"plain_screen_recording": true|false, "reason": "<under 15 words>"}'}]
    content += [{"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(b).decode()}} for b in imgs]
    try:
        return parse_json(chat([{"role": "user", "content": content}], max_tokens=800, timeout=120))
    except Exception as e:  # noqa: BLE001
        log({"warn": f"scout reshoot check {type(e).__name__}"})
        return None


# ---------------------------------------------------------------- founder memory
def remember(c: dict, kind: str) -> dict:
    db = load(FOUNDERS, {})
    f = db.setdefault(c["handle"], {"who": c["who"], "seen": [], "commented": []})
    f["who"] = c["who"]
    rec = {"at": now().strftime("%Y-%m-%d"), "url": c["url"]}
    if not any(r["url"] == c["url"] for r in f[kind]):
        f[kind].append(rec)
    if c.get("followers"):
        f["followers"] = c["followers"]
    save(FOUNDERS, db)
    return f


def history_line(handle: str) -> str:
    f = load(FOUNDERS, {}).get(handle)
    if not f or not (f["seen"] or f["commented"]):
        return "New founder."
    n = len(f["commented"])
    last = f["commented"][-1]["at"] if n else None
    return (f"You've commented {n}× (last {last})." if n else "Seen before, no comment yet.") + f" Shown {len(f['seen'])}×."


# ---------------------------------------------------------------- cards
def card_text(c: dict, why: str, drafts: list[str], reshoot: dict | None) -> str:
    snippet = html.escape(re.sub(r"\s+", " ", c["text"])[:220])
    head = f"<b>{NAMES.get(c['platform'], 'Post')}</b> · {html.escape(c['who'])} · {c['stats']}{' · video' if c['video'] else ''}"
    lines = [head]
    if reshoot and reshoot.get("plain_screen_recording"):
        lines.append(f"🎬 <b>Reshoot candidate</b>: {html.escape(reshoot.get('reason', 'plain screen recording'))}")
    lines += [f"<i>{snippet}</i>", f"<i>why:</i> {html.escape(why)}", f"<i>history:</i> {history_line(c['handle'])}", html.escape(c["url"]), ""]
    lines += [f"{n}. <code>{html.escape(d)}</code>" for n, d in enumerate(drafts, 1)]
    return "\n".join(lines)[:4000]


def buttons(cid: str) -> dict:
    return {"inline_keyboard": [[{"text": "✅ Used", "callback_data": f"sc:u:{cid}"}, {"text": "⏭ Skip", "callback_data": f"sc:s:{cid}"},
                                 {"text": "🔄 New drafts", "callback_data": f"sc:n:{cid}"}]]}


def send_card(tg: TG, c: dict, why: str, drafts: list[str], reshoot: dict | None = None) -> None:
    cid = hashlib.sha1(c["id"].encode()).hexdigest()[:10]
    db = load(CARDS_DB, {})
    db[cid] = {"c": c, "why": why, "drafts": drafts, "reshoot": reshoot, "status": "sent", "at": now().isoformat(timespec="seconds")}
    cutoff = (now() - dt.timedelta(days=14)).isoformat()
    save(CARDS_DB, {k: v for k, v in db.items() if v["at"] > cutoff})
    tg.call("sendMessage", {"chat_id": tg.chat, "parse_mode": "HTML", "disable_web_page_preview": True,
                            "text": card_text(c, why, drafts, reshoot), "reply_markup": buttons(cid)})
    remember(c, "seen")
    if reshoot and reshoot.get("plain_screen_recording"):
        rs = load(RESHOOTS, [])
        if not any(r["url"] == c["url"] for r in rs):
            rs.append({"at": now().strftime("%Y-%m-%d"), "who": c["who"], "handle": c["handle"], "url": c["url"],
                       "followers": c.get("followers"), "video_url": c.get("video_url"), "reason": reshoot.get("reason")})
            save(RESHOOTS, rs)


def make_card(tg: TG, c: dict, out: dict, check_reshoot: bool = True) -> bool:
    drafts = [d.strip() for d in out.get("comments", []) if d.strip()]
    drafts = [d for d in drafts if not guard(c["platform"], d)][:3]
    if not drafts:
        log({"scout": "all drafts failed guard", "id": c["id"]})
        return False
    rs = reshoot_check(c) if check_reshoot and c["video"] else None
    send_card(tg, c, out.get("why", ""), drafts, rs)
    return True


# ---------------------------------------------------------------- telegram input (called from social.py's update loop)
def on_callback(tg: TG, parts: list[str], cq: dict) -> None:
    if len(parts) < 3:
        return
    act, cid = parts[1], parts[2]
    db = load(CARDS_DB, {})
    card = db.get(cid)
    msg = cq.get("message") or {}
    if not card:
        tg.send("That card is older than 14 days, so it's no longer tracked.")
        return
    c = card["c"]
    done = {"u": "✅ Commented", "s": "⏭ Skipped"}
    if act in done:
        card["status"] = "used" if act == "u" else "skipped"
        if act == "u":
            f = remember(c, "commented")
            log({"scout": "used", "id": c["id"], "handle": c["handle"]})
            n = len(f["commented"])
            label = f"✅ Commented ({n}× on {c['who'].split(' ')[0]})"
        else:
            label = done["s"]
        tg.call("editMessageReplyMarkup", {"chat_id": tg.chat, "message_id": msg.get("message_id"),
                                           "reply_markup": {"inline_keyboard": [[{"text": label, "callback_data": "sc:x"}]]}})
    elif act == "n":
        tg.call("sendMessage", {"chat_id": tg.chat, "text": f"Writing new drafts for {c['who']}…"})
        try:
            out = draft([c], avoid=card["drafts"]).get(c["id"], {})
        except Exception as e:  # noqa: BLE001
            tg.send(f"Couldn't write new drafts ({type(e).__name__}). Try again in a minute.")
            return
        out.setdefault("why", card["why"])
        if not out.get("comments"):
            out["comments"] = []
        if not make_card(tg, c, out, check_reshoot=False):
            tg.send("The new drafts broke our comment rules, so I dropped them. Tap New drafts again.")
    save(CARDS_DB, db)


URL = re.compile(r"https?://\S+")


def on_message(tg: TG, msg: dict) -> None:
    """Owner shares a post (X link, LinkedIn link + text, or just text): reply with a comment card. Also `who @handle`."""
    text = (msg.get("text") or "").strip()
    if not text or text.startswith("/"):
        return
    m = re.match(r"who\s+@?(\w+)", text, re.I)
    if m:
        h = m.group(1).lower()
        db = load(FOUNDERS, {})
        hits = {k: v for k, v in db.items() if k.split(":", 1)[-1].lstrip("@") == h or h in v["who"].lower()}
        tg.send("\n".join(f"{v['who']}: commented {len(v['commented'])}×, shown {len(v['seen'])}×"
                          + "".join(f"\n  • {r['at']} {r['url']}" for r in v["commented"]) for v in hits.values()) or f"No history for @{h}.")
        return
    urls = URL.findall(text)
    body = URL.sub("", text).strip()
    xm = next((re.search(r"(?:x|twitter)\.com/(\w+)/status/(\d+)", u) for u in urls if re.search(r"(?:x|twitter)\.com/\w+/status/\d+", u)), None)
    if xm:
        f = fx(xm.group(1), xm.group(2))
        if not f:
            tg.send("I couldn't open that X post. Paste its text with the link and I'll draft from that.")
            return
        c = x_card(xm.group(2), f.get("handle") or xm.group(1), f["text"], f.get("likes", 0), f.get("replies", 0), 0, f.get("followers"), f.get("video_url"))
    elif len(body) >= 40:
        li = any("linkedin.com" in u for u in urls)
        url = urls[0] if urls else "(no link)"
        who = re.search(r"linkedin\.com/(?:in|company)/([\w-]+)", url)
        c = {"id": "s:" + hashlib.sha1(body.encode()).hexdigest()[:12], "platform": "li" if li else "web", "url": url,
             "handle": f"li:{who.group(1).lower()}" if who else f"web:{hashlib.sha1(url.encode()).hexdigest()[:8]}",
             "who": who.group(1) if who else "shared post", "text": body, "video": False, "video_url": None, "followers": None,
             "score": 0, "stats": "shared by you"}
    elif any("linkedin.com" in u for u in urls):
        tg.send("LinkedIn hides posts from bots. Paste the post's text along with the link and I'll draft comments.")
        return
    else:
        return  # a short message that isn't a post: ignore
    tg.call("sendMessage", {"chat_id": tg.chat, "text": f"Drafting comments for {c['who']}…"})
    try:
        out = draft([c]).get(c["id"], {})
    except Exception as e:  # noqa: BLE001
        tg.send(f"Couldn't draft ({type(e).__name__}). Send it again in a minute.")
        return
    if not out.get("relevant", True) and not out.get("comments"):
        out = draft([c], avoid=["(the post was judged not a launch; write useful comments anyway)"]).get(c["id"], {})
    if not make_card(tg, c, out):
        tg.send("The drafts broke our comment rules. Send the post again for a fresh set.")


# ---------------------------------------------------------------- run
def run(dry: bool, cards: int) -> None:
    seen = load(SEEN, {})
    xs = from_x()
    cands = xs + from_hn() + from_ph()
    fresh = {c["id"]: c for c in cands if c["id"] not in seen}
    ranked = sorted(fresh.values(), key=lambda c: c["score"], reverse=True)
    # mix the sources so one platform can't fill every card
    pool, per = [], {}
    for c in ranked:
        if per.get(c["platform"], 0) < cards:
            pool.append(c)
            per[c["platform"]] = per.get(c["platform"], 0) + 1
    pool = pool[: cards * 3]
    print(f"candidates: {len(cands)} found, {len(fresh)} new, {len(pool)} sent to drafting ({per})")
    if not pool:
        return
    out = draft(pool)
    tg = TG(dry)
    picks = [c for c in pool if out.get(c["id"], {}).get("relevant")]
    commented = {k for k, v in load(FOUNDERS, {}).items() if v["commented"]}
    # video launches first (they care about launch video), then founders we haven't commented on yet, then strength
    picks.sort(key=lambda c: (c["video"], c["handle"] not in commented, c["score"]), reverse=True)
    stamp = now().strftime("%a %b %-d")
    if picks:
        tg.call("sendMessage", {"chat_id": tg.chat, "parse_mode": "HTML", "text":
                f"<b>Comment scout · {stamp}</b>\nTap a draft to copy it, open the link, paste, post, then tap Used. "
                "Send me any other post (X link, or LinkedIn link + its text) for a card like these."
                + ("" if xs or not ENV.get("APIFY_TOKEN") else "\n<i>X skipped today: both scrapers returned nothing.</i>")})
    sent = 0
    for c in picks:
        if sent >= cards:
            break
        if dry:
            rs = reshoot_check(c) if c["video"] else None
            print(f"  card {c['who']} | {c['stats']} | video={c['video']} | reshoot={rs} | drafts={[d for d in out[c['id']]['comments'] if not guard(c['platform'], d)]}")
            sent += 1
            continue
        sent += make_card(tg, c, out[c["id"]])
    if not dry:
        for c in pool:
            seen[c["id"]] = now().isoformat(timespec="seconds")
        cutoff = (now() - dt.timedelta(days=21)).isoformat()
        save(SEEN, {k: v for k, v in seen.items() if v > cutoff})
        log({"scout": "sent", "cards": sent, "candidates": len(cands)})
    print(f"sent {sent} cards")


def main() -> None:
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run")
    r.add_argument("--dry-run", action="store_true")
    r.add_argument("--cards", type=int, default=CARDS)
    w = sub.add_parser("who")
    w.add_argument("handle")
    sub.add_parser("reshoots")
    a = ap.parse_args()
    if a.cmd == "run":
        run(a.dry_run, a.cards)
    elif a.cmd == "who":
        h = a.handle.lstrip("@").lower()
        for k, v in load(FOUNDERS, {}).items():
            if k.split(":", 1)[-1].lstrip("@") == h or h in v["who"].lower():
                print(k, json.dumps(v, indent=1))
    else:
        for r_ in load(RESHOOTS, []):
            print(f"{r_['at']}  {r_['who']}  {r_.get('followers') or '?'} followers  {r_['url']}\n    {r_.get('reason')}")


if __name__ == "__main__":
    main()
