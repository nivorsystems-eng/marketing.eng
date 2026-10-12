#!/usr/bin/env python3
"""
Narrate a script with a local Piper voice and emit a word-level timeline for the video.

  .venv/bin/python scripts/tts.py <slug>            # reads content/<slug>/script.json
  .venv/bin/python scripts/tts.py --voices          # list the voice library
  .venv/bin/python scripts/tts.py --samples         # write a short sample of every voice to out/voice-samples/

Writes public/content/<slug>/voice.wav and public/content/<slug>/timeline.json.

script.json shape:
  {"title": "...", "voice": "ryan", "speed": 1.05,
   "beats": [{"text": "One or more sentences.", "visual": {...}, "sfx": "pop", "pause": 0.8}, ...]}
  ("pause" = seconds of silence after the beat; default 0.32, clamped to 0.1–2.0)

Kokoro voices (default) return phoneme timings, so every word's start/end is exact — the board writing is
cued from these. Piper voices are a fallback: sentence timing is exact, word timing is estimated by length.
"""
from __future__ import annotations

import json
import re
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
VOICE_DIR = ROOT / "voices"

# The voice library.
#  kokoro: Kokoro-82M (Apache-2.0), a top-ranked open-weights voice that runs on CPU; gives PHONEME timings,
#          so word timing is exact. 54 voices in voices-v1.0.bin — register more ids below.
#  piper:  older/faster fallback (huggingface.co/rhasspy/piper-voices); word timing is estimated.
KOKORO_MODEL = VOICE_DIR / "kokoro" / "kokoro-v1.0.timed.int8.onnx"  # v1.1 re-export: has the duration output
KOKORO_VOICES = VOICE_DIR / "kokoro" / "voices-v1.0.bin"
VOICES = {
    "heart": {"engine": "kokoro", "id": "af_heart", "desc": "US female, warm & expressive (Kokoro's best-rated)"},
    "bella": {"engine": "kokoro", "id": "af_bella", "desc": "US female, energetic"},
    "michael": {"engine": "kokoro", "id": "am_michael", "desc": "US male, calm explainer"},
    "fenrir": {"engine": "kokoro", "id": "am_fenrir", "desc": "US male, deeper, more dramatic"},
    "puck": {"engine": "kokoro", "id": "am_puck", "desc": "US male, upbeat"},
    "george": {"engine": "kokoro", "id": "bm_george", "desc": "UK male, documentary"},
    "emma": {"engine": "kokoro", "id": "bf_emma", "desc": "UK female, clear"},
    "ryan": {"engine": "piper", "model": "en_US-ryan-high.onnx", "desc": "[piper] US male"},
    "amy": {"engine": "piper", "model": "en_US-amy-medium.onnx", "desc": "[piper] US female"},
    "alan": {"engine": "piper", "model": "en_GB-alan-medium.onnx", "desc": "[piper] UK male"},
    # ElevenLabs (network, paid): runs through the official `elevenlabs` CLI and the owner's CLI login.
    "josh": {"engine": "eleven", "id": "TxGEqnHWrfWFTfGW9XjX", "desc": "[elevenlabs] Josh, young US male, deep & casual"},
    # owner: "it feels dead" → lower stability + higher style = more varied, expressive delivery for the Tinkerer
    # Nivor launch-film narrator (owner picked by brief: confident, polished, trustworthy — playbook: stability ~0.5, style low)
    "eric": {"engine": "eleven", "id": "cjVigY5qzO86Huf0OWal", "desc": "[elevenlabs] Eric, smooth trustworthy US male (SaaS ads)",
             "settings": {"stability": 0.5, "similarity_boost": 0.8, "style": 0.25}},
    # Nivora (Gen-Z entertainment): premade voice, allowed on the free API tier
    "liam": {"engine": "eleven", "id": "TX3LPaxmHKxFdv7VOQHJ", "desc": "[elevenlabs] Liam, young articulate US male (Nivora)",
             "settings": {"stability": 0.4, "similarity_boost": 0.8, "style": 0.45}},
    "brian": {"engine": "eleven", "id": "nPczCjzI2devNBz1zQrb", "desc": "[elevenlabs] Brian, deep resonant US male narrator",
              "settings": {"stability": 0.5, "similarity_boost": 0.8, "style": 0.2}},
    "kurk": {"engine": "eleven", "id": "rU18Fk3uSDhmg5Xh41o4", "desc": "[elevenlabs] Ryan Kurk, pleasant & smooth young US male (Tinkerer host)",
             "settings": {"stability": 0.28, "similarity_boost": 0.8, "style": 0.62}},
}
ELEVEN_MODEL = "eleven_multilingual_v2"
ELEVEN_CACHE = ROOT / "lab" / ".cache" / "eleven"  # responses cached by content hash: rebuilds never re-bill
DEFAULT_VOICE = "michael"

SENTENCE_GAP = 0.14  # seconds of silence between sentences inside a beat
BEAT_GAP = 0.32  # between beats (a breath — gives visuals room to land)

# Loudness: voices come out at very different levels (one measured −25 LUFS, another peaked over 0 dBFS).
# Normalise every narration to a fixed target so videos sound consistent and sit near YouTube's −14 LUFS
# once SFX are mixed in, with a soft limiter so peaks never clip.
NARRATION_LUFS = -16.0
PEAK_CEILING = 10 ** (-1.0 / 20)  # −1 dBFS


def normalize_loudness(audio: np.ndarray, sr: int) -> np.ndarray:
    import pyloudnorm as pyln

    loud = pyln.Meter(sr).integrated_loudness(audio.astype(np.float64))
    if np.isfinite(loud):
        audio = audio * 10 ** ((NARRATION_LUFS - loud) / 20)
    # Soft knee above 70 % of the ceiling: transparent for normal speech, rounds off rare spikes.
    knee = 0.7 * PEAK_CEILING
    mag = np.abs(audio)
    over = mag > knee
    mag[over] = knee + (PEAK_CEILING - knee) * np.tanh((mag[over] - knee) / (PEAK_CEILING - knee))
    return (np.sign(audio) * mag).astype(np.float32)
SILENCE_THRESHOLD = 0.02
FPS = 30  # must match the Remotion composition


def sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return [p for p in parts if p]


def voiced_span(audio: np.ndarray, sr: int) -> tuple[float, float]:
    """(start, end) seconds of the voiced region — Piper pads sentences with a little silence."""
    loud = np.flatnonzero(np.abs(audio) > SILENCE_THRESHOLD)
    if not len(loud):
        return 0.0, len(audio) / sr
    return loud[0] / sr, loud[-1] / sr


def mouth_envelope(audio: np.ndarray, sr: int) -> list[float]:
    """Per-video-frame loudness 0..1 (drives the narrator's mouth), lightly smoothed."""
    hop = sr // FPS
    n = len(audio) // hop
    rms = np.sqrt(np.mean(audio[: n * hop].reshape(n, hop) ** 2, axis=1))
    rms = rms / (np.percentile(rms[rms > 0.005], 95) if np.any(rms > 0.005) else 1)
    rms = np.clip(rms, 0, 1)
    sm = np.convolve(rms, [0.25, 0.5, 0.25], mode="same")
    return [round(float(x), 2) for x in sm]


def word_times(sentence: str, start: float, end: float) -> list[dict]:
    words = sentence.split()
    # weight ≈ spoken length: characters + a pause bump after punctuation
    weights = [len(re.sub(r"[^\w]", "", w)) + 1.5 + (2.5 if re.search(r"[,;:—]$", w) else 0) for w in words]
    total = sum(weights) or 1
    out, t = [], start
    for w, wt in zip(words, weights):
        d = (end - start) * wt / total
        out.append({"w": w, "start": round(t, 3), "end": round(t + d, 3)})
        t += d
    return out


def kokoro_words(kok, text: str, timings, offset: float) -> list[dict]:
    """Map Kokoro's phoneme timings back to the script's words.

    Spaces in the phoneme stream separate spoken words; a written word can expand to several
    ("23%" -> "twenty three percent"), so each word is phonemized alone to count its groups.
    Falls back to an even spread over the voiced span if the counts disagree.
    """
    groups: list[list] = [[]]
    for t in timings:
        if t.phoneme == " ":
            if groups[-1]:
                groups.append([])
        elif t.phoneme not in ",.!?;:\u2014-" or groups[-1]:
            groups[-1].append(t)
    groups = [[t for t in g if t.phoneme not in ",.!?;:"] or g for g in groups if g]
    words = text.split()
    need = [max(1, len([g for g in kok.tokenizer.phonemize(w, "en-us").split(" ") if g.strip(",.!?;:")])) for w in words]
    out = []
    if sum(need) == len(groups):
        gi = 0
        for w, n in zip(words, need):
            gs = groups[gi: gi + n]
            gi += n
            out.append({"w": w, "start": round(offset + gs[0][0].start, 3), "end": round(offset + gs[-1][-1].end, 3)})
        return out
    print(f"    (word/phoneme mismatch {sum(need)} vs {len(groups)} — estimating: {text[:50]!r})")
    s0 = groups[0][0].start if groups and groups[0] else 0
    s1 = groups[-1][-1].end if groups and groups[-1] else 0
    return word_times(text, offset + s0, offset + s1)


def eleven_words(text: str, al: dict, offset: float) -> list[dict]:
    """ElevenLabs returns per-character timings; group them back into the script's words."""
    chars, t0, t1 = al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]
    out, cur = [], None
    for c, a, b in zip(chars, t0, t1):
        if c.isspace():
            if cur:
                out.append(cur); cur = None
            continue
        if cur is None:
            cur = {"w": "", "start": a, "end": b}
        cur["w"] += c
        if c.isalnum():
            cur["end"] = b
    if cur:
        out.append(cur)
    if len(out) != len(text.split()):
        print(f"    (eleven word mismatch {len(out)} vs {len(text.split())} — estimating: {text[:50]!r})")
        return word_times(text, offset + (t0[0] if t0 else 0), offset + (t1[-1] if t1 else 0))
    return [{"w": w, "start": round(offset + o["start"], 3), "end": round(offset + o["end"], 3)} for w, o in zip(text.split(), out)]


def eleven_key() -> str | None:
    env = ROOT / ".env"
    for line in env.read_text().splitlines() if env.exists() else []:
        if line.startswith("ELEVENLABS_API_KEY="):
            return line.split("=", 1)[1].strip() or None
    return None


def eleven_api(voice_id: str, body: dict, key: str) -> dict:
    """ElevenLabs REST (API key in .env): text-to-speech with character timestamps, raw 24 kHz PCM."""
    import urllib.request, urllib.error
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps?output_format=pcm_24000",
                                 data=json.dumps(body).encode(), method="POST",
                                 headers={"xi-api-key": key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"elevenlabs API {e.code}: {e.read()[:400].decode(errors='replace')}")


def eleven_gen(v: dict, speed: float):
    import base64, hashlib, shutil, subprocess
    api_key = eleven_key()
    cli = shutil.which("elevenlabs")
    if not api_key and not cli:
        sys.exit("ElevenLabs: add ELEVENLABS_API_KEY to .env, or install the CLI: npm install -g @elevenlabs/cli")
    ELEVEN_CACHE.mkdir(parents=True, exist_ok=True)

    def gen(text: str, cursor: float):
        # CLI 1.4: voice_id and output_format are flags (path/query params); the JSON body holds only body fields.
        body = {"text": text, "model_id": ELEVEN_MODEL,
                "voice_settings": {**{"stability": 0.45, "similarity_boost": 0.8, "style": 0.3}, **v.get("settings", {}), "speed": speed}}
        key = hashlib.sha256(json.dumps({**body, "voice_id": v["id"], "fmt": "pcm_24000"}, sort_keys=True).encode()).hexdigest()[:24]
        f = ELEVEN_CACHE / f"{key}.json"
        if f.exists():
            data = json.loads(f.read_text())
        elif api_key:
            data = eleven_api(v["id"], body, api_key)
            if "audio_base64" not in data:
                sys.exit(f"elevenlabs returned no audio: {str(data)[:400]}")
            f.write_text(json.dumps(data))
        else:
            r = subprocess.run([cli, "text-to-speech", "convert_with_timestamps", "--voice-id", v["id"], "--output-format", "pcm_24000",
                                "--format", "json", "--no-extract", "--json", "-"],
                               input=json.dumps(body), capture_output=True, text=True, timeout=180)
            if r.returncode != 0:
                sys.exit(f"elevenlabs failed (exit {r.returncode}): {(r.stderr or r.stdout)[-600:]}\n"
                         "If not logged in, run:  elevenlabs auth login")
            data = json.loads(r.stdout)
            if "audio_base64" not in data:  # the CLI can exit 0 with an error body; never cache that
                sys.exit(f"elevenlabs returned no audio: {r.stdout[-600:]}")
            f.write_text(json.dumps(data))
        audio = np.frombuffer(base64.b64decode(data["audio_base64"]), dtype="<i2").astype(np.float32) / 32768
        return audio, eleven_words(text, data.get("alignment") or data.get("normalized_alignment"), cursor)
    return gen


def synth_beats(script: dict, vname: str):
    """Yields (audio float32, words) per beat, plus the sample rate."""
    v = VOICES[vname]
    speed = float(script.get("speed", 1.0))
    if v["engine"] == "kokoro":
        from kokoro_onnx import Kokoro
        kok = Kokoro(str(KOKORO_MODEL), str(KOKORO_VOICES))
        sr = 24000

        def gen(text: str, cursor: float):
            audio, sr_, timings = kok.create_timed(text, voice=v["id"], speed=speed, lang="en-us")
            return audio.astype(np.float32), kokoro_words(kok, text, timings, cursor)
        return gen, sr

    if v["engine"] == "eleven":
        return eleven_gen(v, speed), 24000

    from piper import PiperVoice, SynthesisConfig
    voice = PiperVoice.load(str(VOICE_DIR / v["model"]))
    cfg = SynthesisConfig(length_scale=1 / speed)
    sr = voice.config.sample_rate

    def gen(text: str, cursor: float):
        chunks, words, c = [], [], cursor
        sents = sentences(text)
        for j, sent in enumerate(sents):
            audio = np.concatenate([np.frombuffer(ch.audio_int16_bytes, dtype=np.int16) for ch in voice.synthesize(sent, cfg)]).astype(np.float32) / 32768
            v0, v1 = voiced_span(audio, sr)
            words += word_times(sent, c + v0, c + v1)
            chunks.append(audio)
            c += len(audio) / sr
            if j < len(sents) - 1:
                chunks.append(np.zeros(int(sr * SENTENCE_GAP), dtype=np.float32))
                c += SENTENCE_GAP
        return np.concatenate(chunks), words
    return gen, sr


RHUBARB = ROOT / "tools" / "Rhubarb-Lip-Sync-1.13.0-Linux" / "rhubarb"


def visemes_for(wav: Path, dialog: str, fps: int = 30) -> str | None:
    """Rhubarb Lip Sync → one mouth-shape letter (A–H, X) per frame. None if Rhubarb isn't installed."""
    import shutil, subprocess, tempfile
    exe = RHUBARB if RHUBARB.exists() else shutil.which("rhubarb")
    if not exe:
        print("  (rhubarb not found: lip sync falls back to open/closed)")
        return None
    with tempfile.TemporaryDirectory() as td:
        dlg = Path(td) / "dialog.txt"
        dlg.write_text(dialog)
        out = Path(td) / "lips.json"
        r = subprocess.run([str(exe), "-f", "json", "-d", str(dlg), str(wav), "-o", str(out), "-q"], capture_output=True, text=True)
        if r.returncode != 0 or not out.exists():
            print(f"  (rhubarb failed: {r.stderr[-200:]})")
            return None
        cues = json.loads(out.read_text())["mouthCues"]
    n = int(cues[-1]["end"] * fps) + 1 if cues else 0
    frames = ["X"] * n
    for c in cues:
        for f in range(int(c["start"] * fps), min(n, int(c["end"] * fps) + 1)):
            frames[f] = c["value"]
    return "".join(frames)


def main(slug: str, script_path: Path | None = None, out_dir: Path | None = None) -> None:
    src = script_path or (ROOT / "content" / slug / "script.json")
    script = json.loads(src.read_text())
    vname = script.get("voice", DEFAULT_VOICE)
    if vname not in VOICES:
        sys.exit(f"unknown voice {vname!r}; choose from {', '.join(VOICES)}")
    gen, sr = synth_beats(script, vname)

    chunks: list[np.ndarray] = []
    beats_out = []
    cursor = 0.0
    for i, beat in enumerate(script["beats"]):
        beat_start = cursor
        audio, words = gen(beat["text"], cursor)
        chunks.append(audio)
        cursor += len(audio) / sr
        print(f"  beat {i + 1}/{len(script['beats'])}: {len(audio) / sr:.1f}s", flush=True)
        beats_out.append({**beat, "start": round(beat_start, 3), "end": round(cursor, 3), "words": words})
        gap = float(beat.get("pause", BEAT_GAP))  # optional per-beat pause: let a payoff land before moving on
        gap = min(max(gap, 0.1), 2.0)
        chunks.append(np.zeros(int(sr * gap), dtype=np.float32))
        cursor += gap

    audio = normalize_loudness(np.concatenate(chunks), sr)
    out_dir = out_dir or (ROOT / "public" / "content" / slug)
    out_dir.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_dir / "voice.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
    timeline = {
        "slug": slug, "title": script.get("title", slug), "voice": vname,
        "music": script.get("music"),
        "look": script.get("look"),
        "headline": script.get("headline"),
        "host": script.get("host"),  # which presenter bank (tinker | vance)
        # lip-sync mouth shapes (one letter per 30 fps frame) for hosts that have a viseme bank
        "visemes": visemes_for(out_dir / "voice.wav", " ".join(b["text"] for b in script.get("beats", [])))
                   if script.get("host") == "vance" else None,
        "art": script.get("art"),  # {"host": true, "marker": true, "paper": "gen"}: use generated assets  # {"kicker": "DOMESTIC DYNAMICS:", "title": "THE ..."}  # board style: "classic" (default) or "smooth"  # e.g. "lofi-01" → public/music/lofi-01.wav, mixed far under the voice
        "duration": round(cursor + 0.6, 3), "beats": beats_out,
        "mouth": mouth_envelope(audio, sr),
        "source": script.get("source"),
    }
    (out_dir / "timeline.json").write_text(json.dumps(timeline, indent=1))
    n_words = sum(len(b["words"]) for b in beats_out)
    print(f"{slug}: {len(beats_out)} beats, {n_words} words, {timeline['duration']:.1f}s "
          f"({n_words / cursor * 60:.0f} wpm) with voice '{vname}'")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    if sys.argv[1] == "--samples":
        sample = {"beats": [{"text": "Why does finally getting the thing you wanted so badly feel so empty? Psychologists have a name for it."}]}
        d = ROOT / "out" / "voice-samples"
        d.mkdir(parents=True, exist_ok=True)
        for name, v in VOICES.items():
            if v["engine"] != "kokoro":
                continue
            gen, sr = synth_beats(sample, name)
            audio, _ = gen(sample["beats"][0]["text"], 0.0)
            with wave.open(str(d / f"{name}.wav"), "wb") as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
                w.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
            print(f"  {name}: {d / (name + '.wav')}", flush=True)
    elif sys.argv[1] == "--voices":
        for k, v in VOICES.items():
            print(f"  {k:8s} {v['desc']}{'  (default)' if k == DEFAULT_VOICE else ''}")
    elif "--script" in sys.argv or "--out" in sys.argv:
        # Creator Lab: explicit paths so the sandboxed lab never writes into public/content/.
        #   tts.py <slug> --script <path/to/script.json> --out <dir>
        args = sys.argv[1:]
        opt = lambda name: Path(args[args.index(name) + 1]) if name in args else None
        main(args[0], script_path=opt("--script"), out_dir=opt("--out"))
    else:
        main(sys.argv[1])
