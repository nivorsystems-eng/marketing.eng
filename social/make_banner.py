#!/usr/bin/env python3
"""Campaign banners without a browser: the rendered sky + ONE line on the right (the profile picture owns the left).

  ~/stickman-skits/.venv/bin/python social/make_banner.py "Launch films for SaaS." "NIVOR.TECHNOLOGY"
  → social/assets/Banner{X,LinkedInProfile,LinkedInPage,YouTube}.png at each platform's own size
No prices or offers on banners (nivor-launch-strategy): category line + optional quiet pill.
Rotate per campaign by running it again with a new line (pill optional).
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONTS = Path.home() / "stickman-skits/public/fonts"
SKY = Path.home() / "badads/banners"
OUT = Path(__file__).resolve().parent / "assets"


def font(name: str, size: int, weight: int) -> ImageFont.FreeTypeFont:
    f = ImageFont.truetype(str(FONTS / name), size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:  # noqa: BLE001 - static font: keep its weight
        pass
    return f


# out, sky source, size, layout. YouTube shows only the centre 1546x423 on every device, so its text is centred there.
SPECS = [("BannerX.png", "BannerX.png", (3000, 1000), "stack"),
         ("BannerLinkedInProfile.png", "BannerLinkedInPersonal.png", (1584, 396), "stack"),  # profile photo covers bottom-left
         ("BannerLinkedInPage.png", "BannerLinkedIn.png", (2256, 382), "row"),
         ("BannerYouTube.png", "BannerLinkedInPersonal.png", (2560, 1440), "centre")]


def cover(im: Image.Image, W: int, H: int) -> Image.Image:
    s = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x, y = (im.width - W) // 2, (im.height - H) // 2
    return im.crop((x, y, x + W, y + H))


def banner(bg: str, out: str, line: str, pill: str | None, size: tuple[int, int], layout: str) -> None:
    W, H = size
    im = cover(Image.open(SKY / bg).convert("RGBA"), W, H)
    narrow = layout == "row"
    centre = layout == "centre"
    if centre:  # lay the text out as if the canvas were the 1546x423 safe area
        H_box = 423 * W / 2560
    k = (H_box if centre else H) / 1000
    f_line = font("InterTight.woff2", int((190 if narrow else 96) * k), 600)
    f_pill = font("JetBrainsMono.woff2", int((70 if narrow else 31) * k), 700)
    d0 = ImageDraw.Draw(im)
    lw, lh = d0.textbbox((0, 0), line, font=f_line)[2:]
    sp = int(0.16 * f_pill.size)  # letter spacing like the films' mono labels
    pw = sum(d0.textlength(c, font=f_pill) + sp for c in pill) - sp if pill else 0
    ph_pad, pv_pad = (52 * k, 24 * k) if narrow else (42 * k, 20 * k)
    pill_w, pill_h = pw + 2 * ph_pad, f_pill.size * 1.25 + 2 * pv_pad
    right = W * (0.06 if narrow else 0.08)
    if narrow:  # one row: line · pill, centred vertically
        gap = 70 * k
        x_pill = W - right - pill_w if pill else W - right
        x_line = (x_pill - gap - lw) if pill else (W - right - lw)
        y_line, y_pill = (H - lh) / 2 - 0.12 * lh, (H - pill_h) / 2
    elif centre:  # stacked and centred in the middle of the canvas
        gap = 38 * k
        block = lh + (gap + pill_h if pill else 0)
        y_line = (H - block) / 2 - 0.12 * lh
        y_pill = y_line + 0.12 * lh + lh + gap
        x_line, x_pill = (W - lw) / 2, (W - pill_w) / 2
    else:  # stacked, right-aligned, centred block
        gap = 38 * k
        block = lh + (gap + pill_h if pill else 0)
        y_line = (H - block) / 2 - 0.12 * lh
        y_pill = y_line + 0.12 * lh + lh + gap
        x_line, x_pill = W - right - lw, W - right - pill_w

    if centre:  # YouTube's middle is often cloud: lay a wide, soft pool of sky blue under the type so it stays legible
        pool = Image.new("RGBA", im.size, (0, 0, 0, 0))
        cx, cy = W / 2, y_line + (lh + (gap + pill_h if pill else 0)) / 2
        ImageDraw.Draw(pool).ellipse((cx - lw * 0.95, cy - 210 * k, cx + lw * 0.95, cy + 210 * k), fill=(48, 84, 168, 150))
        im = Image.alpha_composite(im, pool.filter(ImageFilter.GaussianBlur(120 * k)))

    # soft shadow under the text and pill (same falloff as the films' type)
    sh = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ds = ImageDraw.Draw(sh)
    ds.text((x_line, y_line + 6 * k), line, font=f_line, fill=(5, 20, 60, 120))
    if pill:
        ds.rounded_rectangle((x_pill, y_pill + 16 * k, x_pill + pill_w, y_pill + pill_h + 16 * k), radius=pill_h / 2, fill=(5, 20, 60, 70))
    im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(28 * k)))

    if pill:  # crystal pill: frosted body + bright rim + top highlight
        box = tuple(int(v) for v in (x_pill, y_pill, x_pill + pill_w, y_pill + pill_h))
        frost = im.crop(box).filter(ImageFilter.GaussianBlur(14 * k))
        m = Image.new("L", frost.size, 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, frost.size[0] - 1, frost.size[1] - 1), radius=pill_h / 2, fill=255)
        im.paste(frost, box[:2], m)
        ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
        do = ImageDraw.Draw(ov)
        do.rounded_rectangle(box, radius=pill_h / 2, fill=(255, 255, 255, 46), outline=(255, 255, 255, 200), width=max(2, int(2.2 * k * (3 if narrow else 1))))
        do.line((box[0] + pill_h / 2, box[1] + 3 * k, box[2] - pill_h / 2, box[1] + 3 * k), fill=(255, 255, 255, 150), width=max(1, int(1.5 * k)))
        im = Image.alpha_composite(im, ov)
    d = ImageDraw.Draw(im)
    d.text((x_line, y_line), line, font=f_line, fill=(255, 255, 255, 255))
    if pill:
        x = x_pill + ph_pad
        ty = y_pill + (pill_h - f_pill.size * 1.0) / 2 - 0.1 * f_pill.size
        for c in pill:
            d.text((x, ty), c, font=f_pill, fill=(255, 255, 255, 255))
            x += d.textlength(c, font=f_pill) + sp
    im.convert("RGB").save(OUT / out, quality=95)
    print("wrote", OUT / out, im.size)


if __name__ == "__main__":
    line = sys.argv[1] if len(sys.argv) > 1 else "Launch films for SaaS."
    pill = sys.argv[2] if len(sys.argv) > 2 else None
    for out, bg, size, layout in SPECS:
        banner(bg, out, line, pill, size, layout)
