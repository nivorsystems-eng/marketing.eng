# Nivor social media manager

Plans posts, asks you on Telegram, then publishes on schedule. Nothing goes out without your Approve tap.

```
 week1.json / draft-week (AI)  →  queue  →  Telegram card ~36 h ahead  →  [Approve] [Edit] [Skip]
                                                                      →  at post time: published (API) or handed off
```

## Your part, day to day (~2 min)
- **A card arrives** with a preview, every caption, and any ⚠️ rule warnings.
  - **Approve:** it goes out at the scheduled time.
  - **Edit:** reply `x: new text` / `li:` / `ig:` / `tt:` / `yt:` / `all:` (the short platforms). The card comes back for approval.
  - **Skip:** it never goes out.
  - Items you don't approve expire 6 h after their time and are **not** posted.
- **Handoff platforms:** at post time the bot sends the media plus a ready caption. Save the media, paste the caption, post, then tap **Posted**.

## One-time setup
1. **Make the bot (free, 1 min).** In Telegram, message @BotFather, send `/newbot`, and name it e.g. "Nivor Social".
   - Put the token in `~/nivor-ops/.env` as `NIVOR_SOCIAL_BOT_TOKEN=...`
   - Open the new bot and tap **Start**.
   - It must be its own bot. The shared alert bot is read by AITrader, and two programs reading one bot steal each other's taps.
2. **Pick day 1:** `cd ~/nivor-ops && .venv/bin/python social/social.py start 2026-10-20` (posts at 8:30 AM Central; `--time 09:00` to change).
3. **Cron (every 2 min):**
   `*/2 * * * * cd ~/nivor-ops && flock -n social/state/tick.lock timeout 600 .venv/bin/python social/social.py tick >> social/state/cron.log 2>&1`

## Every week after that
- **AI drafts:** `social.py draft-week 2026-10-27` writes 7 posts inside `brand.md` (one per pillar, using `assets/library.json`). They arrive as normal cards marked "AI draft".
- **New media:** to give it fresh material, drop new media into `assets/` and add a line to `library.json`.

## Buffer (live: X, LinkedIn, YouTube)
`settings.json → "social": {"platforms": ["x","linkedin","youtube"], "publish": {... "buffer"}}`. Approved posts go out through
Buffer's API (`BUFFER_API_KEY` in `~/nivor-ops/.env`, GraphQL at api.buffer.com) at their time. Channels are looked up by service on
every post, so reconnecting or renaming an account in Buffer needs no code change (pin one with `"buffer_channels": {"linkedin": "<id>"}`).
Buffer only takes media by URL: right before an approved post goes out, its file is uploaded to catbox.moe (cached in
`state/media_urls.json`). YouTube Shorts need a video, so image-only days hand YouTube off. Captions for other platforms are kept but skipped.

## Publishers (settings.json → `"social": {"publish": {"x": "handoff", ...}}`)

| Platform | Today | Auto-post route (add when ready) |
|---|---|---|
| X | handoff | X API (developer account; posting may need a paid tier) |
| LinkedIn (personal) | handoff | LinkedIn "Share on LinkedIn" API: free, self-serve |
| LinkedIn (company page) | handoff | Community Management API: needs LinkedIn's approval |
| Facebook (Page) | handoff | Meta Graph API: posting to your own Page needs NO review (pages_manage_posts + Page token); same Meta app as Instagram |
| YouTube Shorts | handoff | YouTube Data API: free, but uploads stay *private* until Google audits the app |
| Instagram | handoff | Instagram Graph API: business account + Meta app review |
| TikTok | handoff | Content Posting API: app audit |

**Adding an API route:** each one is a small function registered in `PUBLISHERS` in `social.py`. Once its keys exist, change that platform from `handoff` to its name in settings.json.

## Files
- `brand.md`: the voice and hard rules the AI must follow (code checks prices, hype words, emojis, `!`, hashtags, length and links)
- `week1.json`: launch week, hand-written
- `assets/`: media and `library.json`
- `state/`: queue, bot offset, log
