#!/usr/bin/env python3
"""Master a finished render for posting: loudness to -14 LUFS / -1 dBTP (two-pass loudnorm), video stream copied,
BT.709 tags + faststart. Writes <name>-master.mp4 next to the input.  Usage: python3 scripts/master.py out/<name>.mp4 [--no-send]
Then sends the master to the owner's Telegram (owner rule 2026-10-15: every rendered video goes to Telegram; scripts/tg_send.py)."""
import json
import re
import subprocess
import sys

NO_SEND = '--no-send' in sys.argv
sys.argv = [a for a in sys.argv if a != '--no-send']
src = sys.argv[1]
dst = re.sub(r'\.mp4$', '', src) + '-master.mp4'
target = 'I=-14:TP=-1:LRA=11'
probe = subprocess.run(['ffmpeg', '-hide_banner', '-i', src, '-af', f'loudnorm={target}:print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
m = json.loads(probe[probe.rindex('{'):probe.rindex('}') + 1])
af = (f"loudnorm={target}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
      f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,aresample=48000")
subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', src, '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '256k',
                '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', dst], check=True)
print(f"{dst}: loudness {m['input_i']} LUFS -> -14 LUFS, true peak <= -1 dBTP")

if not NO_SEND:
    sys.path.insert(0, __import__('os').path.dirname(__file__))
    from tg_send import send
    send(dst, f"🎬 {__import__('os').path.basename(dst)} (mastered, -14 LUFS)")
