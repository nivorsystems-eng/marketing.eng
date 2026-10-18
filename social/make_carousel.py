#!/usr/bin/env python3
"""LinkedIn document carousels in the Nivor look (sky + crystal glass panels + Inter Tight / JetBrains Mono).

  ~/stickman-skits/.venv/bin/python social/make_carousel.py teardowns/01/slides.json
  → <dir>/slide-01.jpg … + <dir>/<name>.pdf (LinkedIn document) next to the json

slides.json: {"name": "...", "slides": [{"label", "title", "body", "image": [paths], "credit", "chips", "foot"}...]}
Every field is optional; layout stacks label → title → image(s) → body → chips, top to bottom.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONTS = Path.home() / "stickman-skits/public/fonts"
SKY = Path.home() / "badads/banners"
W, H = 1080, 1350
M = 84  # side margin


def font(name: str, size: int, weight: int) -> ImageFont.FreeTypeFont:
    f = ImageFont.truetype(str(FONTS / name), size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:  # noqa: BLE001
        pass
    return f


F_TITLE = font("InterTight.woff2", 78, 600)
F_BODY = font("InterTight.woff2", 38, 450)
F_LABEL = font("JetBrainsMono.woff2", 24, 700)
F_CREDIT = font("JetBrainsMono.woff2", 24, 500)


def sky(i: int) -> Image.Image:
    """same sky every slide, panned a little per slide so swiping feels like one continuous place"""
    src = Image.open(SKY / "BannerX.png").convert("RGB")
    s = H / src.height * 1.15
    src = src.resize((round(src.width * s), round(src.height * s)), Image.LANCZOS)
    x = min(src.width - W, 120 + i * 140)
    im = src.crop((x, 60, x + W, 60 + H)).convert("RGBA")
    return Image.alpha_composite(im, Image.new("RGBA", im.size, (12, 28, 78, 92)))  # navy scrim: white type >= 4.5:1


def wrap(d: ImageDraw.ImageDraw, text: str, f, width: int) -> list[str]:
    out = []
    for para in text.split("\n"):
        line = ""
        for w in para.split(" "):
            t = (line + " " + w).strip()
            if d.textlength(t, font=f) <= width:
                line = t
            else:
                out.append(line)
                line = w
        out.append(line)
    return out


def spaced(d, xy, text, f, fill, sp=0.14):
    x, y = xy
    for c in text:
        d.text((x, y), c, font=f, fill=fill)
        x += d.textlength(c, font=f) + sp * f.size
    return x


def spaced_len(d, text, f, sp=0.14):
    return sum(d.textlength(c, font=f) + sp * f.size for c in text) - sp * f.size


def glass(im: Image.Image, box, r: int, alpha: int = 40) -> Image.Image:
    """frosted crystal panel: blurred backdrop, white body, bright rim, top highlight, soft shadow"""
    x0, y0, x1, y1 = (int(v) for v in box)
    sh = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((x0, y0 + 18, x1, y1 + 18), radius=r, fill=(5, 20, 60, 70))
    im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(26)))
    frost = im.crop((x0, y0, x1, y1)).filter(ImageFilter.GaussianBlur(22))
    m = Image.new("L", frost.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, frost.size[0] - 1, frost.size[1] - 1), radius=r, fill=255)
    im.paste(frost, (x0, y0), m)
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
    do = ImageDraw.Draw(ov)
    do.rounded_rectangle((x0, y0, x1, y1), radius=r, fill=(255, 255, 255, alpha), outline=(255, 255, 255, 190), width=2)
    do.line((x0 + r, y0 + 3, x1 - r, y0 + 3), fill=(255, 255, 255, 170), width=2)
    return Image.alpha_composite(im, ov)


def framed(im: Image.Image, path: Path, box, credit: str | None) -> Image.Image:
    x0, y0, x1, y1 = (int(v) for v in box)
    im = glass(im, (x0 - 14, y0 - 14, x1 + 14, y1 + 14), 30, 30)
    pic = Image.open(path).convert("RGB")
    bw, bh = x1 - x0, y1 - y0
    s = max(bw / pic.width, bh / pic.height)
    pic = pic.resize((round(pic.width * s), round(pic.height * s)), Image.LANCZOS)
    cx, cy = (pic.width - bw) // 2, (pic.height - bh) // 2
    pic = pic.crop((cx, cy, cx + bw, cy + bh))
    m = Image.new("L", pic.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, bw - 1, bh - 1), radius=18, fill=255)
    im.paste(pic, (x0, y0), m)
    if credit:
        spaced(ImageDraw.Draw(im), (x0, y1 + 26), credit.upper(), F_CREDIT, (255, 255, 255, 230), 0.08)
    return im


def slide(i: int, n: int, s: dict, base: Path, y0: float = 110) -> tuple[Image.Image, float]:
    im = sky(i)
    if s.get("bg"):  # full-bleed frame, darkened toward the bottom so the type sits on it
        pic = Image.open(base / s["bg"]).convert("RGB")
        k = max(W / pic.width, H / pic.height)
        pic = pic.resize((round(pic.width * k), round(pic.height * k)), Image.LANCZOS)
        cx = int((pic.width - W) * s.get("bg_x", 0.5))
        im = pic.crop((cx, 0, cx + W, H)).convert("RGBA")
        g = Image.new("L", (1, H))
        g.putdata([int(70 + 170 * (yy / H) ** 1.2) for yy in range(H)])
        shade = Image.new("RGBA", (W, H), (8, 16, 40, 255))
        shade.putalpha(g.resize((W, H)))
        im = Image.alpha_composite(im, shade)
    d = ImageDraw.Draw(im)
    y = y0
    if s.get("label"):
        spaced(d, (M, y), s["label"].upper(), F_LABEL, (255, 255, 255, 235))
        y += 70
    if s.get("title"):
        f = font("InterTight.woff2", s.get("title_size", 78), 600)
        lines = wrap(d, s["title"], f, W - 2 * M)
        sh = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ds = ImageDraw.Draw(sh)
        for k, ln in enumerate(lines):
            ds.text((M, y + k * f.size * 1.12 + 5), ln, font=f, fill=(5, 20, 60, 110))
        im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(14)))
        d = ImageDraw.Draw(im)
        for k, ln in enumerate(lines):
            d.text((M, y + k * f.size * 1.12), ln, font=f, fill=(255, 255, 255, 255))
        y += len(lines) * f.size * 1.12 + 46
    imgs = [base / p for p in s.get("image", [])]
    if imgs:
        bh = 488 if len(imgs) == 1 else 300
        for p in imgs:
            im = framed(im, p, (M, y, W - M, y + bh), None)
            y += bh + 34
        if s.get("credit"):
            spaced(ImageDraw.Draw(im), (M, y - 6), s["credit"].upper(), F_CREDIT, (255, 255, 255, 230), 0.08)
            y += 44
        y += 20
    if s.get("table"):
        rows = s["table"]
        rh = 92
        im = glass(im, (M - 10, y, W - M + 10, y + rh * len(rows) + 30), 30, 34)
        d = ImageDraw.Draw(im)
        for k, (a, b, c) in enumerate(rows):
            ty = y + 26 + k * rh
            fa = F_LABEL if k == 0 else F_BODY
            col = (255, 255, 255, 200) if k == 0 else (255, 255, 255, 255)
            d.text((M + 24, ty), a, font=fa, fill=col)
            d.text((M + 470, ty), b, font=fa, fill=col)
            tw = d.textlength(c, font=fa)
            d.text((W - M - 24 - tw, ty), c, font=fa, fill=col)
            if k:
                d.line((M + 24, ty - 18, W - M - 24, ty - 18), fill=(255, 255, 255, 90), width=1)
        y += rh * len(rows) + 30 + 50
    if s.get("body"):
        lines = wrap(d, s["body"], F_BODY, W - 2 * M - 64)
        bh = len(lines) * F_BODY.size * 1.38 + 64
        if not s.get("plain"):
            im = glass(im, (M - 10, y, W - M + 10, y + bh), 30, 34)
        d = ImageDraw.Draw(im)
        for k, ln in enumerate(lines):
            d.text((M + 22, y + 32 + k * F_BODY.size * 1.38), ln, font=F_BODY, fill=(255, 255, 255, 255))
        y += bh + 40
    if s.get("chips"):
        x = M
        for c in s["chips"]:
            cw = spaced_len(d, c.upper(), F_LABEL) + 56
            if x + cw > W - M:
                x, y = M, y + 92
            im = glass(im, (x, y, x + cw, y + 66), 33, 46)
            d = ImageDraw.Draw(im)
            spaced(d, (x + 28, y + 19), c.upper(), F_LABEL, (255, 255, 255, 255))
            x += cw + 18
    # footer: wordmark + page count, quiet
    d = ImageDraw.Draw(im)
    spaced(d, (M, H - 92), s.get("foot", "NIVOR · LAUNCH FILMS FOR SAAS"), F_CREDIT, (255, 255, 255, 220), 0.12)
    pg = f"{i + 1:02d} / {n:02d}"
    spaced(d, (W - M - spaced_len(d, pg, F_CREDIT, 0.12), H - 92), pg, F_CREDIT, (255, 255, 255, 220), 0.12)
    return im.convert("RGB"), y + (66 if s.get("chips") else 0)


def main() -> None:
    spec_path = Path(sys.argv[1]).resolve()
    spec = json.loads(spec_path.read_text())
    base = spec_path.parent
    out = []
    for i, s in enumerate(spec["slides"]):
        _, end = slide(i, len(spec["slides"]), s, base)  # measure, then centre the block optically (a touch above middle)
        block = end - 110
        im, _ = slide(i, len(spec["slides"]), s, base, max(110, (H - 120 - block) * 0.44))
        p = base / f"slide-{i + 1:02d}.jpg"
        im.save(p, quality=93)
        out.append(im)
        print("wrote", p)
    pdf = base / f"{spec['name']}.pdf"
    out[0].save(pdf, save_all=True, append_images=out[1:], resolution=72)
    print("wrote", pdf)


if __name__ == "__main__":
    main()
