#!/usr/bin/env python3
"""Nivor CRM → Telegram watcher.

Reads the Airtable "Leads" table and pings Telegram when something real happens:
  - a NEW lead appears (that the website form didn't already alert on), and
  - a lead's Status CHANGES (e.g. you move it to "Call booked" / "Won").

Airtable is the store; this is the notifier, so you never open the CRM.
Stdlib only. Fail-open: never raises, never prints secrets. Run from cron every few minutes.

Env (first .env that has each key wins: ~/nivor-ops/.env → ~/marketwatch/.env):
  AIRTABLE_TOKEN        (required) Personal Access Token, data.records:read on the Nivor CRM base
  AIRTABLE_BASE_ID      default appeyeFwgtsNaypTC
  AIRTABLE_TABLE_ID     default tblJzSm919MZ1VrTY
  LEAD_BOT_TOKEN  / TELEGRAM_BOT_TOKEN   Telegram bot (use the form bot so alerts land together)
  LEAD_CHAT_ID    / TELEGRAM_CHAT_ID / CHAT_ID   destination chat
"""
import json
import sys
import urllib.parse
import urllib.request
import urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STATE = ROOT / "state" / "lead_watch.json"
BASE_DEFAULT = "appeyeFwgtsNaypTC"
TABLE_DEFAULT = "tblJzSm919MZ1VrTY"
# Field IDs (stable even if the column is renamed in the UI).
F_NAME = "fldrZKPcB6jzLzUQv"
F_LINK = "fldfekxu4uvDPSORB"
F_PHONE = "fldqbHY1LPIi7IaBJ"
F_BRIEF = "fldrK7PWnSJ0VDVJZ"
F_EMAIL = "fld1hYLxAlB9wtocE"
F_STATUS = "fldOt97OgBEzFHLuI"
F_SOURCE = "fldgnNqkpE7os6yQN"


def load_env() -> dict:
    env: dict = {}
    for p in (ROOT / ".env", Path.home() / "marketwatch/.env", Path.home() / "gmgn-demos/aitrader/.env"):
        try:
            for line in p.read_text().splitlines():
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                k, v = k.strip(), v.strip().strip('"').strip("'")
                if v and k not in env:
                    env[k] = v
        except OSError:
            pass
    return env


ENV = load_env()


def telegram(text: str) -> bool:
    tok = ENV.get("LEAD_BOT_TOKEN") or ENV.get("TELEGRAM_BOT_TOKEN")
    chat = ENV.get("LEAD_CHAT_ID") or ENV.get("TELEGRAM_CHAT_ID") or ENV.get("CHAT_ID")
    if not tok or not chat:
        print("lead_watch: no Telegram bot/chat configured", file=sys.stderr)
        return False
    data = urllib.parse.urlencode({"chat_id": chat, "text": text[:4000], "disable_web_page_preview": "true"}).encode()
    try:
        urllib.request.urlopen(f"https://api.telegram.org/bot{tok}/sendMessage", data=data, timeout=20).read()
        return True
    except Exception as e:  # noqa: BLE001 — fail-open
        print(f"lead_watch: telegram send failed: {e}", file=sys.stderr)
        return False


def fetch_leads() -> list | None:
    tok = ENV.get("AIRTABLE_TOKEN")
    if not tok:
        print("lead_watch: AIRTABLE_TOKEN missing", file=sys.stderr)
        return None
    base = ENV.get("AIRTABLE_BASE_ID", BASE_DEFAULT)
    table = ENV.get("AIRTABLE_TABLE_ID", TABLE_DEFAULT)
    records, offset = [], None
    try:
        for _ in range(20):  # up to 2000 records
            q = {"pageSize": "100", "returnFieldsByFieldId": "true"}
            if offset:
                q["offset"] = offset
            url = f"https://api.airtable.com/v0/{base}/{urllib.parse.quote(table)}?" + urllib.parse.urlencode(q)
            req = urllib.request.Request(url, headers={"Authorization": f"Bearer {tok}"})
            with urllib.request.urlopen(req, timeout=30) as r:
                page = json.loads(r.read())
            records.extend(page.get("records", []))
            offset = page.get("offset")
            if not offset:
                break
        return records
    except urllib.error.HTTPError as e:
        print(f"lead_watch: airtable HTTP {e.code}", file=sys.stderr)
        return None
    except Exception as e:  # noqa: BLE001
        print(f"lead_watch: airtable error: {e}", file=sys.stderr)
        return None


def cell(rec: dict, fid: str) -> str:
    v = rec.get("fields", {}).get(fid, "")
    if isinstance(v, dict):  # single select → {"id","name"}
        return v.get("name", "")
    if isinstance(v, list):
        return ", ".join(x.get("name", str(x)) if isinstance(x, dict) else str(x) for x in v)
    return str(v)


def load_state() -> dict:
    try:
        return json.loads(STATE.read_text())
    except (OSError, ValueError):
        return {}


def save_state(seen: dict) -> None:
    STATE.parent.mkdir(parents=True, exist_ok=True)
    tmp = STATE.with_suffix(".tmp")
    tmp.write_text(json.dumps(seen, indent=2))
    tmp.replace(STATE)


def main() -> None:
    dry = "--dry" in sys.argv
    recs = fetch_leads()
    if recs is None:
        return  # fail-open: couldn't read, do nothing this tick
    seen = load_state()
    first_run = not seen  # on the very first run, baseline silently (don't alert every existing row)
    new_seen = {}
    alerts = []
    for rec in recs:
        rid = rec["id"]
        status = cell(rec, F_STATUS) or "New"
        new_seen[rid] = status
        if first_run:
            continue
        prev = seen.get(rid)
        name = cell(rec, F_NAME) or "(no name)"
        if prev is None:
            # A new lead the form didn't alert on (e.g. added by hand or outreach import).
            alerts.append(
                f"🎬 NEW NIVOR LEAD (in CRM)\n\nName: {name}\nPhone: {cell(rec, F_PHONE) or '-'}\n"
                f"Email: {cell(rec, F_EMAIL) or '-'}\n\nLooking for: {cell(rec, F_BRIEF) or '-'}\n"
                f"Link: {cell(rec, F_LINK) or '-'}\nStatus: {status}"
            )
        elif prev != status:
            alerts.append(f"🔔 LEAD UPDATE\n{name} ({cell(rec, F_EMAIL) or '-'})\n{prev} → {status}")
    # Rows that vanished from the CRM are dropped from state silently.
    for text in alerts:
        if dry:
            print("[dry]", text.replace("\n", " | "))
        else:
            telegram(text)
    if not dry:
        save_state(new_seen)
    print(f"lead_watch: {len(recs)} leads, {len(alerts)} alert(s){' [first-run baseline]' if first_run else ''}{' [dry]' if dry else ''}")


if __name__ == "__main__":
    main()
