#!/usr/bin/env python3
"""Motion audit: measure stillness and the energy arc of a rendered video (owner rule: something moves every <=1.5 s).

  .venv/bin/python scripts/motion_audit.py out/<name>.mp4 [--still 1.5] [--json out.json]

Frame-diffs the video with ffmpeg (tblend difference, downscaled to 270x480, mean luma of the difference per frame),
then reports:
  - STILL windows: stretches >= --still seconds where motion energy stays under a floor-relative threshold
    (p10 + k*(p90-p10)); full-frame grain/drift lifts the floor, so "still" is measured against the video's own baseline.
  - rest ratio (share of the timeline that is "holds"; target band 40-60% - all-event churn tires viewers too).
  - cut/punch events (frame-diff spikes) per 10 s, and an ASCII sparkline of the energy arc per second.
Idea credit: klik-anim's measure-motion (frame-diff energy, floor-relative rest), rewritten for this project.
Works on draft renders too (e.g. --scale=0.25), so no full-quality render is needed to check pacing.
"""
import argparse
import json
import re
import subprocess
import sys

BLOCKS = ' ▁▂▃▄▅▆▇█'


def energy(path: str) -> tuple[list[float], float]:
    probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate',
                            '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip().splitlines()[0].strip(',')
    num, den = (probe.split('/') + ['1'])[:2]
    fps = float(num) / float(den or 1)
    cmd = ['ffmpeg', '-v', 'error', '-i', path, '-an', '-vf',
           'scale=270:480,tblend=all_mode=difference,signalstats,metadata=mode=print:key=lavfi.signalstats.YAVG:file=-',
           '-f', 'null', '-']
    out = subprocess.run(cmd, capture_output=True, text=True).stdout
    vals = [float(v) for v in re.findall(r'lavfi\.signalstats\.YAVG=([\d.]+)', out)]
    if not vals:
        sys.exit('no frames measured (ffmpeg missing or not a video)')
    return vals, fps


def event_share(path: str, fps_s: int = 6, lag_s: float = 0.5) -> list[float]:
    """Motion critic's method: % of pixels that changed vs 0.5 s earlier (|diff|>14 on 135x240 gray). Ambient glow/grain
    drift scores 1-5%; a real visible move (pop, cut, slam, roll) scores >6%."""
    import numpy as np
    w, h = 135, 240
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-vf', f'fps={fps_s},scale={w}:{h}', '-f', 'rawvideo',
                          '-pix_fmt', 'gray', '-'], capture_output=True).stdout
    fr = np.frombuffer(raw, np.uint8)[: len(raw) // (w * h) * w * h].reshape(-1, h, w).astype(np.int16)
    lag = int(lag_s * fps_s)
    return [float('nan')] * lag + [float((np.abs(fr[i] - fr[i - lag]) > 14).mean() * 100) for i in range(lag, len(fr))]


def windows(vals: list[float], fps_s: int, pred, min_len: float, skip: float) -> list[tuple[float, float]]:
    out, s = [], None
    for i, v in enumerate(vals + [1e9]):
        t = i / fps_s
        if v == v and t >= skip and pred(v):
            if s is None:
                s = t - 0.5
        else:
            if s is not None and (t - 1 / fps_s) - s >= min_len:
                out.append((round(s, 2), round(t - 1 / fps_s, 2)))
            s = None
    return out


def pct(xs: list[float], p: float) -> float:
    s = sorted(xs)
    return s[min(len(s) - 1, int(p / 100 * len(s)))]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('video')
    ap.add_argument('--still', type=float, default=1.5, help='max allowed seconds without visible motion')
    ap.add_argument('--k', type=float, default=0.12, help='stillness threshold as a fraction of the p10..p90 range')
    ap.add_argument('--json')
    a = ap.parse_args()
    e, fps = energy(a.video)
    lo, hi = pct(e, 10), pct(e, 90)
    thr = lo + a.k * (hi - lo)
    # stillness: runs of frames under the threshold
    stills, run = [], 0
    for i, v in enumerate(e + [1e9]):
        if v < thr:
            run += 1
        else:
            if run / fps >= a.still:
                stills.append((round((i - run) / fps, 2), round(i / fps, 2)))
            run = 0
    # events: spikes well above the local median (cuts, punches, slams)
    spike = lo + 0.9 * (hi - lo) + 2 * (hi - lo)
    events = [i for i in range(1, len(e)) if e[i] > spike and e[i] > 2.5 * e[i - 1]]
    dur = len(e) / fps
    rest_thr = lo + 0.35 * (hi - lo)
    rest = sum(1 for v in e if v < rest_thr) / len(e)
    per_s = [sum(e[int(s * fps):int((s + 1) * fps)]) / max(1, len(e[int(s * fps):int((s + 1) * fps)])) for s in range(int(dur))]
    top = max(per_s) or 1
    spark = ''.join(BLOCKS[min(8, int(v / top * 8))] for v in per_s)
    print(f'{a.video}: {dur:.1f}s @ {fps:.0f}fps   floor p10={lo:.2f} p90={hi:.2f} still<{thr:.2f}')
    print(f'energy/s  |{spark}|')
    print(f'rest ratio {rest:.0%} (target 40-60%)   punch/cut events {len(events)} = {len(events) / dur * 10:.1f} per 10 s')
    ev = event_share(a.video)
    no_event = windows(ev, 6, lambda v: v < 6, a.still, 0.4)
    near_static = windows(ev, 6, lambda v: v < 2, a.still, 0.4)
    tot = sum(b - x for x, b in no_event)
    print(f'NO-EVENT windows (<6% px changed per 0.5 s, >= {a.still}s): {len(no_event)}, {tot:.1f}s = {tot / dur:.0%} of the video')
    for x, b in no_event:
        print(f'   {x:6.2f}s - {b:6.2f}s  ({b - x:.1f}s){"  NEAR-STATIC" if any(x <= n0 and n1 <= b for n0, n1 in near_static) else ""}')
    print('VERDICT:', 'PASS' if not no_event else 'FAIL (owner rule: a visible move at least every 1.5 s)')
    stills = []  # luma-mean windows kept only as a secondary signal
    if a.json:
        json.dump({'duration': dur, 'fps': fps, 'rest_ratio': rest, 'events': [round(i / fps, 2) for i in events],
                   'still_windows': stills, 'no_event_windows': no_event, 'event_share': ev, 'energy_per_s': per_s}, open(a.json, 'w'), indent=1)


if __name__ == '__main__':
    main()
