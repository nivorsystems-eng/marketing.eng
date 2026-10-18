#!/usr/bin/env python3
"""Rebuild ~/launch week (owner review folder), smallest files first:
  1 captions → 2 banners → 3 teardown 01 (Wed) → 4 films. Copies, so the bot's own files are never touched.
  .venv/bin/python social/export_review.py"""
import datetime as dt
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import social as s  # noqa: E402

L = Path.home() / "launch week"
HERE = Path(__file__).resolve().parent
dirs = {k: L / k for k in ("1 captions", "2 banners", "3 teardown 01 (Wed)", "4 films")}
for d in dirs.values():
    d.mkdir(parents=True, exist_ok=True)

out = ["# Nivor launch week: every post, in order\n",
       "Times are Central. Nothing posts until you tap Approve on the Telegram card (~36 h before each).\n"]
for it in s.load(s.QUEUE, []):
    if not it["id"].startswith("l1"):
        continue
    when = dt.datetime.fromisoformat(it["when"]).strftime("%a %b %-d, %-I:%M %p")
    out.append(f"\n---\n\n## {when} · {it['title']}\n")
    if it.get("note"):
        out.append(f"_Note: {it['note']}_\n")
    media = it.get("media", [])
    if it.get("document"):
        media = [f"LinkedIn: {it['document']['file']} (carousel)", "X: " + ", ".join(media)]
    out.append("Media: " + "; ".join(media) + "\n")
    for p, c in it["captions"].items():
        out.append(f"\n**{s.PLATFORMS[p]}** ({len(c)} chars)\n\n" + "\n".join("> " + ln if ln else ">" for ln in c.split("\n")) + "\n")
    if it.get("first_comment"):
        out.append(f"\n**First comment (LinkedIn) / first reply (X)**\n\n> {it['first_comment']}\n")
(dirs["1 captions"] / "launch-week-captions.md").write_text("\n".join(out))

for b in ("BannerX", "BannerLinkedInProfile", "BannerLinkedInPage", "BannerYouTube"):
    shutil.copy2(HERE / "assets" / f"{b}.png", dirs["2 banners"])
td = dirs["3 teardown 01 (Wed)"]
for old in td.iterdir():
    old.unlink()
for f in sorted((HERE / "teardowns/01").glob("slide-*.jpg")) + [HERE / "teardowns/01/Nivor-Launch-Teardown-01.pdf"]:
    shutil.copy2(f, td)
for f in sorted((HERE / "films").glob("nivor-*.mp4")):
    shutil.copy2(f, dirs["4 films"])

for f in sorted((p for p in L.rglob("*") if p.is_file()), key=lambda p: p.stat().st_size):
    print(f"{f.stat().st_size / 1024:9.0f} KB  {f.relative_to(L)}")
