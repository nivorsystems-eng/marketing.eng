#!/usr/bin/env python3
"""Send a rendered video to the owner's Telegram (owner rule 2026-10-15: EVERY rendered video goes to Telegram).

  python3 scripts/tg_send.py <video.mp4> ["caption"]

Bot = the leads bot (LEAD_BOT_TOKEN / LEAD_CHAT_ID in ~/nivor-ops/.env), where the owner reviews films. Telegram bots
can send at most 50 MB; anything bigger is re-encoded to a smaller preview copy first (the original is untouched).
Fail-open: prints FAIL and exits 1, never raises, so a render pipeline keeps its output even if Telegram is down."""
import json
import os
import subprocess
import sys
import urllib.request
import uuid

LIMIT = 48 * 1024 * 1024


def env():
    vals = {}
    with open(os.path.expanduser('~/nivor-ops/.env')) as fh:
        for line in fh:
            if '=' in line and not line.lstrip().startswith('#'):
                k, v = line.strip().split('=', 1)
                vals[k] = v.strip().strip('"').strip("'")
    return vals.get('LEAD_BOT_TOKEN') or vals.get('TELEGRAM_BOT_TOKEN'), vals.get('LEAD_CHAT_ID') or vals.get('TELEGRAM_CHAT_ID')


def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration',
                          '-of', 'json', path], capture_output=True, text=True).stdout
    j = json.loads(out or '{}')
    s = (j.get('streams') or [{}])[0]
    return s.get('width'), s.get('height'), float(j.get('format', {}).get('duration', 0) or 0)


def shrink(path, dur):
    dst = os.path.splitext(path)[0] + '-tg.mp4'
    kbps = max(800, int(LIMIT * 8 / 1024 / max(dur, 1) * 0.85) - 160)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', path, '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', f'{kbps}k',
                    '-maxrate', f'{kbps}k', '-bufsize', f'{kbps * 2}k', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', dst], check=True)
    return dst


def send(path, caption=''):
    try:
        token, chat = env()
        if not token or not chat:
            print('FAIL tg_send: no LEAD_BOT_TOKEN/LEAD_CHAT_ID in ~/nivor-ops/.env')
            return False
        w, h, dur = probe(path)
        up = path if os.path.getsize(path) <= LIMIT else shrink(path, dur)
        cap = (caption or os.path.basename(path))[:1000]
        fields = {'chat_id': chat, 'caption': cap, 'supports_streaming': 'true'}
        if w and h:
            fields.update(width=str(w), height=str(h), duration=str(int(dur)))
        b = uuid.uuid4().hex
        body = b''.join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in fields.items())
        with open(up, 'rb') as fh:
            body += (f'--{b}\r\nContent-Disposition: form-data; name="video"; filename="{os.path.basename(up)}"\r\n'
                     f'Content-Type: video/mp4\r\n\r\n').encode() + fh.read() + f'\r\n--{b}--\r\n'.encode()
        req = urllib.request.Request(f'https://api.telegram.org/bot{token}/sendVideo', data=body,
                                     headers={'Content-Type': f'multipart/form-data; boundary={b}'})
        with urllib.request.urlopen(req, timeout=300) as r:
            ok = json.loads(r.read()).get('ok')
        print(('SENT to Telegram: ' if ok else 'FAIL tg_send: ') + os.path.basename(up))
        return bool(ok)
    except Exception as e:  # fail-open
        print(f'FAIL tg_send: {type(e).__name__}: {str(e)[:160]}')
        return False


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    sys.exit(0 if send(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else '') else 1)
