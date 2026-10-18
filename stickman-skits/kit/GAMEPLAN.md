# Shorts System: subscription game plan (v0.1, 2026-10-11)

## 1. The offer
**"The exact AI system behind this channel. Type a topic → get a finished Short."**
Our channel is the demo: every video we post is proof of what the kit makes.

| Tier | Price | What they get |
|---|---|---|
| **Creator** | **$19/mo** | The kit (engine + `make.py`), both hosts (Sterling Vance, the stick man), all backgrounds/props, 2 formats (blueprint, dream), updates |
| **Pro** | **$29/mo** | Everything in Creator + the **monthly drop** (a new host or format pack + 10–20 new scenes/props every month) + members' community + monthly live build session |
| Annual | 2 months free | $190 / $290 per year — pushes cash up front and cuts churn |

Why this price: hosted tools sit at $15–$40/mo *with generation included* (AutoShorts, Revid, InVideo, Short AI).
Ours is bring-your-own-keys and self-hosted, so it must land at or below them; the moat is the **look** (hosts +
art direction + edit style) and the **monthly drops**, not the software.

## 2. What's built (this repo)
- `kit/make.py` — topic → Claude writes the script (structured JSON, asset-validated) → narration (free local
  Kokoro voice, or ElevenLabs) → Remotion render (or `--stills` preview).
- `kit/templates/` — `engine-rules.md` (our retention + honesty rules), `blueprint.md`, `dream.md`.
- `kit/install.sh`, `requirements.txt`, `.env.example`, `README.md`, `LICENSE.md` (terms incl. Remotion + honesty).
- `kit/build.sh <version>` → `dist/shorts-system-<version>/` + `.zip` (secret scan included). v0.1.0 = 253 MB / 222 MB zip.

## 3. Before taking money (must-do)
1. **Test the AI script step with a real key** (needs an Anthropic API key in `.env`) — run 5 topics, fix prompt issues.
2. **Fresh-machine test** — install from the zip on a clean Mac and a clean Windows (WSL) box; time it; fix gaps.
3. **Remotion licence** — confirmed: selling a template built on Remotion is allowed (not selling Remotion itself);
   buyers must be individuals/≤3-person companies or buy their own Company License. Already in LICENSE.md and the store page.
4. **ElevenLabs** — buyers use their own account; our default voice is the free local one (no extra cost).
5. **Full terms + refund policy** on the store page (7-day refund if it won't install), and "not financial advice / no
   income claims" on every sales page and video description.
6. **Sterling Vance rights** — he was generated for us; keep the source prompts/files as proof of origin.

## 4. Delivery & billing — recommended: **Whop**
- One product, two plans (Creator / Pro), monthly + annual. Built-in license keys, Discord access gating, digital file
  delivery and affiliate program (pay 30% recurring to creators who refer). Alternatives: Lemon Squeezy (+ Discord bot), Gumroad.
- Delivery: the zip on Whop (≤ 500 MB) **or** a private GitHub repo invite (better for updates: `git pull`).
- Monthly drop = new zip/branch + a 3-minute "what's new" video in the community.

## 5. Launch plan
| When | What |
|---|---|
| Week 0 | Finish §3. Record a 60 s "how this video was made" Short (screen + Vance). Build the Whop page. |
| Week 1 | Post daily on YouTube Shorts / TikTok / Reels (fixed ~7 PM ET). CTA: "Comment BLUEPRINT" → pinned comment + bio link. |
| Week 2 | Open **founding members**: $15/mo locked for life for the first 50 (urgency + testimonials). |
| Week 3–4 | First monthly drop; collect 5 member videos as social proof; turn on affiliates. |

**Funnel:** Short → "Comment BLUEPRINT" → pinned comment/bio → Whop page (demo video + before/after + price) → checkout.
The free hook: a downloadable "4 pillars" PDF in exchange for an email (builds the list for launches).

## 6. Numbers to watch
- Short → profile visit rate, bio-link CTR, page → checkout conversion (target 2–4%), monthly churn (target < 10%).
- Break-even: costs ≈ Whop fees (~3% + payment) + our time; **50 Pro members ≈ $1,450/mo**, 200 ≈ $5,800/mo.

## 7. The monthly drop roadmap (what Pro pays for)
1. **Nov:** "Dream" pack v2 — flat-cartoon luxury scenes that match the hosts (open-world look), partner poses, gift props.
2. **Dec:** New host #3 (pick from member vote) + 24-pose bank.
3. **Jan:** "Story" format (Maya vs Jake — people as examples) + split-screen engine feature.
4. **Feb:** One-click posting (Postiz) + a weekly batch command (`make.py --batch topics.txt`).
