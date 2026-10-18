#!/usr/bin/env python3
"""Pull a product's REAL brand tokens from its live site, so the sample agent wires them in verbatim instead of
eyeballing a "close enough" font or blue. Method adapted from ooiyeefei/ccc motion-video brand-match.md (MIT):
real font from the CSS, colours ranked by how often they're used, logo/wordmark from the page itself.

  brand_extract.py <url> <out_dir>   → <out_dir>/brand.json (+ logo-*.svg for inline SVG logos)

Stdlib only. Fail-soft: a JS-only site gives a thin result ("thin": true) and the agent falls back to WebFetch."""
import collections
import html as htmllib
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"
MAX_CSS, MAX_BYTES = 8, 3_000_000
GENERIC = {"inherit", "initial", "unset", "sans-serif", "serif", "monospace", "system-ui", "-apple-system", "ui-sans-serif",
           "ui-serif", "ui-monospace", "blinkmacsystemfont", "segoe ui", "roboto", "helvetica neue", "helvetica", "arial",
           "noto sans", "apple color emoji", "segoe ui emoji", "segoe ui symbol", "noto color emoji", "emoji", "cursive",
           "fantasy", "math", "liberation mono", "menlo", "monaco", "consolas", "courier new", "sfmono-regular", "var"}
# neutrals still matter (surface/ink) but are reported apart from the brand colours
ICON_FONT = re.compile(r"awesome|icon|glyph|material symbols|material icons|fontello|feather|lucide|remixicon|bootstrap-icons", re.I)
# framework defaults (Bootstrap 5 + common Tailwind shades): real, but rarely the brand. Ranked after the site's own colours.
FRAMEWORK = set("""#0d6efd #6610f2 #6f42c1 #d63384 #dc3545 #fd7e14 #ffc107 #198754 #20c997 #0dcaf0 #6c757d #212529 #f8f9fa
#ef4444 #dc2626 #f97316 #ea580c #f59e0b #d97706 #eab308 #ca8a04 #84cc16 #65a30d #22c55e #16a34a #10b981 #059669 #14b8a6
#0d9488 #06b6d4 #0891b2 #0ea5e9 #0284c7 #3b82f6 #2563eb #6366f1 #4f46e5 #8b5cf6 #7c3aed #a855f7 #9333ea #d946ef #c026d3
#ec4899 #db2777 #f43f5e #e11d48 #f9fafb #f3f4f6 #e5e7eb #d1d5db #9ca3af #6b7280 #4b5563 #374151 #1f2937 #111827 #f8fafc
#f1f5f9 #e2e8f0 #cbd5e1 #94a3b8 #64748b #475569 #334155 #1e293b #0f172a #f4f4f5 #e4e4e7 #d4d4d8 #a1a1aa #71717a #52525b
#3f3f46 #27272a #18181b #1877f2 #1da1f2""".split())
COLOR = re.compile(r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\([^)]{5,40}\)|hsla?\([^)]{5,40}\)|oklch\([^)]{5,40}\)")


def get(url: str, limit: int = MAX_BYTES) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read(limit).decode(r.headers.get_content_charset() or "utf-8", "replace")


def hex6(c: str) -> str | None:
    c = c.strip().lower()
    if c.startswith("#"):
        h = c[1:]
        return "#" + ("".join(x * 2 for x in h) if len(h) == 3 else h)
    m = re.match(r"rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)(?:\s*[,/]\s*([\d.]+%?))?", c)
    if m:
        a = m.group(4)
        if a and (float(a.rstrip("%")) / (100 if a.endswith("%") else 1)) < 0.5:
            return None                                   # mostly-transparent overlays aren't brand colours
        return "#" + "".join(f"{min(255, int(v)):02x}" for v in m.groups()[:3])
    return None                                           # hsl/oklch kept raw (reported, not normalised)


FAMILY_OK = re.compile(r"^[A-Za-z][\w .\-]{1,40}$")
NOT_FAMILY = {"normal", "italic", "oblique", "bold", "bolder", "lighter", "regular", "medium", "light", "none", "auto"}


def family(decl: str) -> str | None:
    """first family in a font-family list; None for generics, icon fonts and non-names. next/font's "__Inter_a1b2c3" → Inter."""
    f = decl.split(",")[0].strip().strip("'\"").strip()
    f = re.sub(r"^__|_[0-9a-f]{5,}$|_Fallback.*$", "", f)
    if not FAMILY_OK.match(f) or f.lower() in GENERIC | NOT_FAMILY or ICON_FONT.search(f):
        return None
    return f


def is_neutral(h: str) -> bool:
    r, g, b = (int(h[i:i + 2], 16) for i in (1, 3, 5))
    return max(r, g, b) - min(r, g, b) < 18               # greys, near-black, near-white


def extract(url: str, out: Path) -> dict:
    if "://" not in url:
        url = "https://" + url
    out.mkdir(parents=True, exist_ok=True)
    res: dict = {"url": url, "fonts": [], "font_files": [], "google_fonts": [], "brand_colors": [], "neutrals": [],
                 "css_vars": {}, "raw_colors": [], "theme_color": None, "logos": [], "icons": [], "og_image": None,
                 "title": None, "description": None, "errors": []}
    try:
        html = get(url)
    except Exception as e:  # noqa: BLE001
        res["errors"].append(f"page: {e}")
        res["thin"] = True
        return res
    base = url

    def absu(u: str) -> str:
        return urllib.parse.urljoin(base, u.strip().strip("'\""))

    meta = lambda pat: (m.group(1) if (m := re.search(pat, html, re.I)) else None)  # noqa: E731
    res["title"] = meta(r"<title[^>]*>([^<]{1,200})")
    res["description"] = meta(r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']{1,300})')
    res["theme_color"] = meta(r'<meta[^>]+name=["\']theme-color["\'][^>]+content=["\']([^"\']+)')
    og = meta(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)')
    res["og_image"] = absu(og) if og else None
    for m in re.finditer(r"<link[^>]+>", html, re.I):
        tag = m.group(0)
        rel = (re.search(r'rel=["\']([^"\']+)', tag, re.I) or [None, ""])[1].lower()
        href = (re.search(r'href=["\']([^"\']+)', tag, re.I) or [None, ""])[1]
        if "icon" in rel and href:
            res["icons"].append(absu(href))

    # stylesheets: linked (capped) + inline <style> + style="" attributes
    css_parts, sheets = [], []
    for m in re.finditer(r"<link[^>]+>", html, re.I):
        tag = m.group(0)
        if re.search(r'rel=["\'][^"\']*stylesheet', tag, re.I) and (h := re.search(r'href=["\']([^"\']+)', tag, re.I)):
            sheets.append(absu(h.group(1)))
    sheets += [absu(u) for u in re.findall(r'["\'](/_next/static/css/[^"\']+\.css)["\']', html)]
    for s in list(dict.fromkeys(sheets))[:MAX_CSS]:
        if "fonts.googleapis.com" in s:
            res["google_fonts"] += [urllib.parse.unquote(f).split(":")[0].replace("+", " ")
                                    for f in re.findall(r"family=([^&]+)", s)]
            continue
        try:
            css_parts.append(get(s))
        except Exception as e:  # noqa: BLE001
            res["errors"].append(f"css {s[:80]}: {e}")
    css_parts += re.findall(r"<style[^>]*>(.*?)</style>", html, re.S | re.I)
    css = "\n".join(css_parts)
    attrs = [a or b for a, b in re.findall(r'(?:style|class)="([^"]*)"|(?:style|class)=\'([^\']*)\'', html)]
    inline = htmllib.unescape(" ".join(attrs))            # unescape AFTER splitting attributes (&quot; inside style="")

    # fonts: @font-face families + their files, then font-family usage ranked
    for ff in re.findall(r"@font-face\s*{([^}]*)}", css, re.I):
        fam = re.search(r"font-family\s*:\s*([^;]+)", ff, re.I)
        for u in re.findall(r"url\(([^)]+)\)", ff):
            if fam and re.search(r"\.(woff2?|ttf|otf)", u, re.I) and not ICON_FONT.search(fam.group(1)):
                res["font_files"].append({"family": fam.group(1).strip().strip("'\""), "url": absu(u)})
    fams: collections.Counter = collections.Counter()
    for _, val in re.findall(r"(--[\w-]*font(?:-family|-sans|-serif|-mono|-display|-heading|-body)?)\s*:\s*([^;}{]+)", css, re.I):
        if f := family(val):                               # --font-sans: "Inter Variable", …
            fams[f] += 2
    for decl in re.findall(r"font-family\s*:\s*([^;}{]+)", css + " " + inline, re.I):
        if f := family(decl):
            fams[f] += 1
    res["fonts"] = [{"family": f, "uses": n} for f, n in fams.most_common(6)]
    res["google_fonts"] += re.findall(r"fonts\.googleapis\.com/css2?\?family=([^&\"':]+)", html)
    res["google_fonts"] = list(dict.fromkeys(g.replace("+", " ") for g in res["google_fonts"]))
    per_fam: dict = {}
    for f in res["font_files"]:                            # ≤3 files per family (weights), woff2 first
        lst = per_fam.setdefault(f["family"], [])
        if f["url"] not in [x["url"] for x in lst]:
            lst.append(f)
    res["font_files"] = [f for lst in per_fam.values() for f in sorted(lst, key=lambda x: ".woff2" not in x["url"])[:3]][:15]

    # css custom properties that hold colours (--primary, --brand, --accent …): the designer's own names
    for name, val in re.findall(r"(--[\w-]+)\s*:\s*([^;}{]+)", css):
        v = val.strip()
        if COLOR.fullmatch(v) or re.fullmatch(r"[\d.]+%?\s+[\d.]+%?\s+[\d.]+%?", v):
            if re.search(r"primary|brand|accent|secondary|highlight|cta|button|foreground|background|ink|paper|surface", name, re.I):
                res["css_vars"].setdefault(name, v)
    res["css_vars"] = dict(list(res["css_vars"].items())[:30])

    # colours ranked by frequency; usage on the page itself (inline/tailwind arbitrary values) counts triple
    cnt: collections.Counter = collections.Counter()
    raw: collections.Counter = collections.Counter()
    for src, w in ((css, 1), (inline, 3)):
        for c in COLOR.findall(src):
            h = hex6(c)
            if h:
                cnt[h] += w
            elif not c.startswith(("rgb", "#")):
                raw[c.strip()] += w
    for h, n in sorted(cnt.most_common(60), key=lambda kv: (kv[0] in FRAMEWORK, -kv[1])):
        row = {"hex": h, "uses": n, **({"framework_default": True} if h in FRAMEWORK else {})}
        (res["neutrals"] if is_neutral(h) else res["brand_colors"]).append(row)
    res["brand_colors"], res["neutrals"] = res["brand_colors"][:10], res["neutrals"][:6]
    res["raw_colors"] = [{"value": c, "uses": n} for c, n in raw.most_common(8)]

    # logos: <img> with logo in its attributes, and inline <svg> inside a logo-ish link/header (saved to files)
    for m in re.finditer(r"<img[^>]+>", html, re.I):
        tag = m.group(0)
        if re.search(r"logo|wordmark|brand", tag, re.I) and (s := re.search(r'src=["\']([^"\']+)', tag, re.I)):
            res["logos"].append({"kind": "img", "url": absu(s.group(1))})
    n = 0
    for m in re.finditer(r"<(a|div|span|header)[^>]*(?:logo|brand|home)[^>]*>\s*(<svg.*?</svg>)", html, re.S | re.I):
        svg = m.group(2)
        if len(svg) < 60_000 and n < 3:
            n += 1
            p = out / f"logo-{n}.svg"
            if "xmlns" not in svg[:200]:
                svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"', 1)
            p.write_text(svg)
            res["logos"].append({"kind": "inline-svg", "file": str(p)})
    res["logos"] = res["logos"][:6]
    res["icons"] = list(dict.fromkeys(res["icons"]))[:4]
    res["thin"] = not (res["fonts"] or res["google_fonts"]) or not res["brand_colors"]
    return res


def main() -> None:
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    out = Path(sys.argv[2])
    res = extract(sys.argv[1], out)
    (out / "brand.json").write_text(json.dumps(res, indent=1, ensure_ascii=False))
    print(json.dumps(res, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
