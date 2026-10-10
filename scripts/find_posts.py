#!/usr/bin/env python3
"""
Find Reddit posts that make ~1-minute psychology scripts (about 150 spoken words).

  .venv/bin/python scripts/find_posts.py            # all subreddits (slow: Reddit rate-limits hard)
  .venv/bin/python scripts/find_posts.py --quick    # 3 subreddits

Uses Reddit's public RSS (the JSON API is closed to unauthenticated clients). For question subs
(ELI5, AskPsychology…) the TOP ANSWER is the script, so their comment feed is fetched too.
Results merge into content/candidates.json; content/CANDIDATES.md is the ranked shortlist.

Note: posts belong to their authors. Treat a post as the SOURCE — rewrite it into our own words,
fact-check it, and credit u/<author> + the link in the video description.
"""
from __future__ import annotations

import html
import json
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STORE = ROOT / "content" / "candidates.json"
REPORT = ROOT / "content" / "CANDIDATES.md"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"
ATOM = {"a": "http://www.w3.org/2005/Atom"}

# (subreddit, window, answer_in_comments)
SUBS = [
    ("YouShouldKnow", "year", False),
    ("explainlikeimfive", "year", True),
    ("socialskills", "year", False),
    ("AskPsychology", "all", True),
    ("psychologyfacts", "all", False),
    ("NoStupidQuestions", "month", True),
    ("selfimprovement", "year", False),
    ("DecidingToBeBetter", "year", False),
    ("getdisciplined", "year", False),
    ("LifeProTips", "year", False),
]
QUICK = {"YouShouldKnow", "explainlikeimfive", "socialskills"}

PSYCH = re.compile(
    r"\b(brain|psycholog\w*|anxi\w+|habit\w*|memor\w+|bias\w*|dopamine|serotonin|emotion\w*|behavio\w+|"
    r"subconscious\w*|cognitive|motivat\w+|procrastinat\w+|confiden\w+|self[- ]esteem|attachment|trauma\w*|"
    r"narcissis\w+|manipulat\w+|body language|introvert\w*|extrovert\w*|social\w*|stress\w*|sleep|"
    r"lonel\w+|empath\w+|mindset|nervous system|placebo|effect|phenomenon|syndrome|therap\w+|"
    r"willpower|reward|addict\w+|instinct\w*|perception|personality|mental|feel(?:ing)?s?|people)\b",
    re.I,
)
# Question subs need a STRONG psychology signal in the title before we spend requests on comments.
STRONG = re.compile(
    r"\b(brain|psycholog\w*|anxi\w+|habit\w*|memor\w+|bias\w*|dopamine|emotion\w*|subconscious\w*|cognitive|"
    r"motivat\w+|procrastinat\w+|confiden\w+|trauma\w*|narcissis\w+|introvert\w*|lonel\w+|placebo|"
    r"personality|nostalgia|deja vu|dream\w*|addict\w+|mental|fear|boredom|jealous\w*|guilt|shame|lazy)\b",
    re.I,
)
MAX_COMMENT_FETCHES = 6  # per question sub — each costs a rate-limited request
MIN_WORDS, MAX_WORDS, IDEAL = 120, 240, 170  # Piper 'ryan' at speed 1.0 ≈ 175 wpm
DELAY = 9  # seconds between requests; Reddit 429s quickly otherwise


def fetch(url: str, tries: int = 4) -> str | None:
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code == 429:
                wait = 30 * (k + 1)
                print(f"    429 — backing off {wait}s")
                time.sleep(wait)
                continue
            print(f"    HTTP {e.code} {url}")
            return None
        except Exception as e:  # network hiccup
            print(f"    {e!r}")
            time.sleep(10)
    return None


def text_of(content_html: str) -> str:
    t = re.sub(r"<br\s*/?>|</p>", "\n", content_html or "")
    t = html.unescape(re.sub(r"<[^>]+>", " ", t))
    t = re.sub(r"submitted by\s+/u/\S+.*$", "", t, flags=re.S)  # RSS footer
    t = re.sub(r"\[link\]|\[comments\]", "", t)
    return re.sub(r"[ \t]+", " ", re.sub(r"\n\s*\n+", "\n", t)).strip()


def entries(xml: str) -> list[dict]:
    try:
        root = ET.fromstring(xml)
    except ET.ParseError:
        return []
    out = []
    for e in root.findall("a:entry", ATOM):
        link = e.find("a:link", ATOM)
        author = e.find("a:author/a:name", ATOM)
        out.append({
            "id": (e.findtext("a:id", "", ATOM) or "").split("_")[-1],
            "title": e.findtext("a:title", "", ATOM),
            "url": link.get("href") if link is not None else "",
            "author": (author.text or "").replace("/u/", "") if author is not None else "",
            "body": text_of(e.findtext("a:content", "", ATOM)),
        })
    return out


def score(c: dict) -> float:
    text = f"{c['title']} {c['script_text']}"
    hits = len(set(m.lower() for m in PSYCH.findall(text)))
    n = c["words"]
    fit = max(0.0, 1 - abs(n - IDEAL) / 80)
    return round(hits * 1.0 + fit * 4, 2)


def main(quick: bool) -> None:
    store = json.loads(STORE.read_text()) if STORE.exists() else {}
    subs = [s for s in SUBS if not quick or s[0] in QUICK]
    for sub, window, answers in subs:
        print(f"r/{sub} (top/{window})", flush=True)
        xml = fetch(f"https://www.reddit.com/r/{sub}/top/.rss?t={window}&limit=50")
        time.sleep(DELAY)
        if not xml:
            continue
        posts = entries(xml)
        kept = 0
        fetched = 0
        for p in posts:
            if not PSYCH.search(p["title"] + " " + p["body"]):
                continue
            body = p["body"]
            if answers:
                if not STRONG.search(p["title"]) or fetched >= MAX_COMMENT_FETCHES or p["id"] in store:
                    continue
                fetched += 1
                # the question is the hook; the top answer is the script
                cx = fetch(p["url"].rstrip("/") + "/.rss?sort=top&limit=4") if p["url"] else None
                time.sleep(DELAY)
                coms = entries(cx or "")[1:]  # first entry is the post itself
                coms = [c for c in coms if MIN_WORDS <= len(c["body"].split()) <= MAX_WORDS]
                if not coms:
                    continue
                body, p["answer_author"] = coms[0]["body"], coms[0]["author"]
            n = len(body.split())
            if not (MIN_WORDS <= n <= MAX_WORDS):
                continue
            c = {**p, "sub": sub, "script_text": body, "words": n, "est_seconds": round(n / 175 * 60)}
            c["score"] = score(c)
            store[p["id"]] = {**store.get(p["id"], {}), **c}
            kept += 1
        print(f"  {len(posts)} posts → {kept} candidates", flush=True)
        save(store)  # persist after every sub — runs are long and may be interrupted

    save(store)
    print(f"\n{len(store)} candidates stored · shortlist in {REPORT.relative_to(ROOT)}")


def save(store: dict) -> None:
    STORE.parent.mkdir(parents=True, exist_ok=True)
    STORE.write_text(json.dumps(store, indent=1, ensure_ascii=False))
    ranked = sorted(store.values(), key=lambda c: -c["score"])
    lines = ["# Script candidates (ranked)", "",
             "Score = psychology keyword spread + closeness to ~155 words (≈1 min). "
             "Rewrite in our own words + fact-check before use; credit the author.", ""]
    for c in ranked[:40]:
        lines += [f"## {c['title']}", f"r/{c['sub']} · {c['words']} words (~{c['est_seconds']}s) · score {c['score']} · "
                  f"u/{c.get('answer_author') or c['author']} · {c['url']}", "", f"> {c['script_text'][:600]}", ""]
    REPORT.write_text("\n".join(lines))


if __name__ == "__main__":
    main("--quick" in sys.argv)
