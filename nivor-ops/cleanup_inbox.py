#!/usr/bin/env python3
"""One-time inbox cleanup (reversible): label automated mail by type, mark it read, archive it, and tag it Cleanup-<date>.
Mail from people stays in the inbox. Nothing is deleted. Undo: search label:Cleanup-<date>, select all, Move to Inbox."""
import imaplib, email, email.utils, re, sys, collections
import nivor_inbox as n

TAG = "Cleanup-2026-10-12"
RULES = [  # (label, sender/subject pattern) — first match wins; only applied to AUTOMATED mail
    ("Bounces", r"mailer-daemon|postmaster"),
    ("Jobs", r"indeed\.com|linkedin\.com.*(job|jobs-noreply|jobalerts)|getjobcopilot|upwork|hackerearth|ziprecruiter|glassdoor|handshake"),
    ("Receipts and Billing", r"receipt|invoice|payment|billing|statement|stripe\.com|paypal\.com.*(service|receipt)|order"),
    ("Accounts and Security", r"accounts\.google|security|verify|verification|sign.?in|password|2-step|login"),
    ("Social", r"linkedin\.com|facebookmail|instagram|x\.com|twitter|discord|reddit"),
    ("Notifications", r"railway|github|vercel|apify|mixpanel|base44|anthropic|zapier|n8n|notify|notification|alerts?@"),
    ("Newsletters", r"."),
]

def main(dry: bool):
    im = imaplib.IMAP4_SSL("imap.gmail.com")
    im.login(n.ENV["NIVOR_EMAIL"], n.ENV["NIVOR_APP_PASSWORD"].replace(" ", ""))
    for lab in ["Nivor/Leads", "Nivor/Clients", "Nivor/Partners"]:
        if not dry:
            im.create(f'"{lab}"')
    im.select("INBOX")
    typ, d = im.uid("SEARCH", "ALL")
    uids = d[0].split()
    buckets = collections.defaultdict(list)
    kept = 0
    for i in range(0, len(uids), 200):
        typ, data = im.uid("FETCH", b",".join(uids[i:i + 200]), "(UID BODY.PEEK[HEADER.FIELDS (FROM SUBJECT LIST-UNSUBSCRIBE LIST-ID PRECEDENCE AUTO-SUBMITTED)])")
        for part in data:
            if not isinstance(part, tuple):
                continue
            uid = re.search(rb"UID (\d+)", part[0]).group(1)
            h = email.message_from_bytes(part[1])
            addr = email.utils.parseaddr(h.get("From", ""))[1].lower()
            if not n.is_automated(h, addr):
                kept += 1
                continue
            hay = f"{addr} {h.get('Subject','')}".lower()
            label = next(l for l, pat in RULES if re.search(pat, hay))
            buckets[label].append(uid)
    for label, us in sorted(buckets.items(), key=lambda x: -len(x[1])):
        print(f"  {len(us):5}  → {label}")
        if dry:
            continue
        for j in range(0, len(us), 300):
            s = b",".join(us[j:j + 300])
            im.uid("STORE", s, "+X-GM-LABELS", f'("{label}" "{TAG}")')
            im.uid("STORE", s, "+FLAGS", "(\\Seen)")
            im.uid("MOVE", s, '"[Gmail]/All Mail"')  # Gmail archive: removes only the Inbox label, deletes nothing
    print(f"  {kept:5}  stay in the inbox (from people)")
    im.logout()

if __name__ == "__main__":
    main("--dry-run" in sys.argv)
