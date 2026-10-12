#!/usr/bin/env python3
"""
Collect how Gen-Z actually writes online (owner request, 2026-10-11): top posts + comment threads from teen-heavy
subreddits via Reddit's public RSS (read-only, paced, one request at a time). Output: lab/research/genz-voice/raw.json
(text only, no usernames) for the voice guide. Usage: .venv/bin/python scripts/voice_research.py
"""
from __future__ import annotations

import html
import json
import re
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "lab" / "research" / "genz-voice"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"
SUBS = ["teenagers", "GenZ", "dating_advice", "TikTokCringe"]
DELAY = 8
NS = {"a": "http://www.w3.org/2005/Atom"}


def get(url: str) -> bytes | None:
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 429:
                time.sleep(20 * (attempt + 1))
                continue
            print(f"  HTTP {e.code} {url}")
            return None
        except Exception as e:  # network hiccup
            print(f"  {e} {url}")
            time.sleep(10)
    return None


def clean(s: str) -> str:
    s = html.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    s = re.sub(r"submitted by\s+/u/\S+.*", "", s)
    s = re.sub(r"/u/\S+", "", s)
    return re.sub(r"\s+", " ", s).strip()


def entries(xml: bytes) -> list[dict]:
    root = ET.fromstring(xml)
    out = []
    for e in root.findall("a:entry", NS):
        out.append({"title": clean(e.findtext("a:title", "", NS)), "text": clean(e.findtext("a:content", "", NS)),
                    "link": (e.find("a:link", NS).get("href") if e.find("a:link", NS) is not None else "")})
    return out


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    data = {}
    for sub in SUBS:
        x = get(f"https://www.reddit.com/r/{sub}/top/.rss?t=week&limit=25")
        time.sleep(DELAY)
        if not x:
            continue
        posts = entries(x)
        data[sub] = {"posts": [{"title": p["title"], "text": p["text"][:600]} for p in posts], "comments": []}
        print(f"r/{sub}: {len(posts)} posts", flush=True)
        for p in posts[:4]:
            m = re.search(r"/comments/([a-z0-9]+)/", p["link"])
            if not m:
                continue
            cx = get(f"https://www.reddit.com/r/{sub}/comments/{m.group(1)}/.rss?limit=60")
            time.sleep(DELAY)
            if not cx:
                continue
            cs = [c["text"][:400] for c in entries(cx)[1:] if c["text"]]
            data[sub]["comments"] += cs
            print(f"  thread {m.group(1)}: {len(cs)} comments", flush=True)
        (OUT / "raw.json").write_text(json.dumps(data, indent=1))  # save as we go
    (OUT / "raw.json").write_text(json.dumps(data, indent=1))
    n = sum(len(v["posts"]) + len(v["comments"]) for v in data.values())
    print(f"saved {n} texts → {(OUT / 'raw.json').relative_to(ROOT)}")


if __name__ == "__main__":
    main()
