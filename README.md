# Nivor ops — Phase 1 (inbox autopilot)

`nivor_inbox.py` runs every 5 minutes (cron) against nivor.systems@gmail.com:

| Email | What happens | You hear about it |
|---|---|---|
| Call booked (Calendly / Cal.com / Google appointment) | labelled `nivor-call-booked` | 📞 Telegram with the booking + past emails with that person |
| Routine inquiry (pricing, process, samples, booking, interest) | AI reply from `knowledge.md` — **draft mode**: saved to Gmail Drafts; **auto mode**: sent | draft mode: 📝 Telegram; auto mode: nothing |
| Sensitive (negotiation, custom deal, legal, complaint, client issue, unclear) | suggested reply saved to Drafts, labelled `nivor-needs-you` | ✍️ Telegram |
| Newsletters, no-reply, bulk | labelled, ignored | — |
| No AI key yet | — | 📬 every new email forwarded to Telegram |

Hard rules in code: only prices listed in `settings.json`; never reply to automated mail or ourselves; ≤3 auto replies per
thread, ≤40 per day; people who say no are never emailed again; everything logged to `state/log.jsonl`.

## Setup (free)
1. Gmail → turn on 2-Step Verification → create an App Password → put it in `.env` (copy `.env.example`).
2. Booking page (free): Google Calendar "Appointment schedule" or Calendly free / Cal.com free, signed in as nivor.systems@gmail.com,
   with confirmations emailed to that inbox. Put the link in `settings.json` → `booking_url`.
3. Optional AI layer: `ANTHROPIC_API_KEY` in `.env` (pay-per-use; `model` in settings.json; claude-haiku-5-5 is the cheapest).
4. Test: `.venv/bin/python nivor_inbox.py --dry-run` (reads and decides, changes nothing).
5. Cron: `*/5 * * * * cd ~/nivor-ops && .venv/bin/python nivor_inbox.py >> state/cron.log 2>&1`
6. After a week of good drafts: set `"mode": "auto"` in settings.json.

Edit `knowledge.md` whenever prices or the offer change — it is the only thing the AI is allowed to say.
