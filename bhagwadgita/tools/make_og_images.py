#!/usr/bin/env python3
"""
Generate 1200x630 Vedapuran Kumkum & Gold social-share cards (Threads, X/Twitter,
Facebook, WhatsApp, iMessage, LinkedIn) for every Bhagavad Gita verse (701) plus
og/default.jpg and root Vedapuran site cards.

Reads directly from Hugo's content/chapter-*/sutra-*.md (no sqlite needed).
Run:
    /Users/varunpant/Github/APPS/RigVeda/.venv/bin/python bhagwadgita/tools/make_og_images.py
"""

import glob
import math
import os
import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, features

assert features.check("raqm"), "Pillow must be built with libraqm for Devanagari shaping"

GITA_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = GITA_ROOT.parent
CONTENT_DIR = GITA_ROOT / "content"
STATIC_DIR = GITA_ROOT / "themes" / "book" / "static"
OUT_DIR = STATIC_DIR / "og"
SRC_IMG_DIR = REPO_ROOT / "src" / "img"
DOCS_IMG_DIR = REPO_ROOT / "docs" / "img"

MORPANKH = STATIC_DIR / "morpankh-gold.webp"
CHARIOT = STATIC_DIR / "chariot-gold.webp"

W, H = 1200, 630

# Vedapuran Kumkum & Gold Palette
BG_CENTER = (108, 28, 26)
BG_EDGE = (58, 12, 12)
CARD_FILL = (70, 15, 15)
GOLD = (242, 203, 110)
GOLD_BRIGHT = (247, 216, 132)
GOLD_DIM = (206, 162, 74)
CREAM = (245, 230, 196)
CREAM_SOFT = (214, 190, 142)

# Fonts (prefer classical Devanagari serif Halant, fallback to macOS DevanagariMT)
HALANT_SEMI = "/Users/varunpant/Github/APPS/RigVeda/appstore/store-template/assets/Halant-SemiBold.ttf"
HALANT_REG = "/Users/varunpant/Github/APPS/RigVeda/appstore/store-template/assets/Halant-Regular.ttf"
DEVA_BOLD = HALANT_SEMI if os.path.exists(HALANT_SEMI) else "/System/Library/Fonts/Supplemental/DevanagariMT.ttc"
DEVA_REG = HALANT_REG if os.path.exists(HALANT_REG) else "/System/Library/Fonts/Supplemental/DevanagariMT.ttc"
LATIN_REG = "/System/Library/Fonts/Supplemental/Georgia.ttf"
LATIN_BOLD = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
LATIN_ITALIC = "/System/Library/Fonts/Supplemental/Georgia Italic.ttf"

CHAPTERS = {
    1: ("अर्जुनविषादयोग", "The Despondency of Arjuna"),
    2: ("सांख्ययोग", "Transcendental Knowledge"),
    3: ("कर्मयोग", "The Path of Action"),
    4: ("ज्ञानकर्मसंन्यासयोग", "Knowledge and the Renunciation of Action"),
    5: ("कर्मसंन्यासयोग", "The Path of Renunciation"),
    6: ("आत्मसंयमयोग", "The Path of Meditation"),
    7: ("ज्ञानविज्ञानयोग", "Knowledge and Realisation"),
    8: ("अक्षरब्रह्मयोग", "The Imperishable Brahman"),
    9: ("राजविद्याराजगुह्ययोग", "The Royal Knowledge and Royal Secret"),
    10: ("विभूतियोग", "The Divine Manifestations"),
    11: ("विश्वरूपदर्शनयोग", "The Vision of the Cosmic Form"),
    12: ("भक्तियोग", "The Path of Devotion"),
    13: ("क्षेत्रक्षेत्रज्ञविभागयोग", "The Field and the Knower of the Field"),
    14: ("गुणत्रयविभागयोग", "The Three Gunas"),
    15: ("पुरुषोत्तमयोग", "The Supreme Person"),
    16: ("दैवासुरसम्पद्विभागयोग", "Divine and Demoniac Natures"),
    17: ("श्रद्धात्रयविभागयोग", "The Three Kinds of Faith"),
    18: ("मोक्षसंन्यासयोग", "Liberation through Renunciation"),
}

_FONT_CACHE = {}


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    key = (path, size)
    if key not in _FONT_CACHE:
        _FONT_CACHE[key] = ImageFont.truetype(path, size)
    return _FONT_CACHE[key]


def make_base_canvas(watermark_path: Path | None, wm_opacity: float = 0.24, wm_mode: str = "right") -> Image.Image:
    """Deep royal kumkum radial background + subtle inset gold manuscript border + watermark."""
    # Compute smooth radial gradient at 1/4 scale then upscale cleanly
    sw, sh = W // 4, H // 4
    grad = Image.new("RGB", (sw, sh))
    px = grad.load()
    cx, cy = sw * 0.44, sh * 0.28
    max_d = math.hypot(sw * 0.72, sh * 0.85)
    for y in range(sh):
        for x in range(sw):
            d = min(1.0, math.hypot(x - cx, y - cy) / max_d)
            t = d * d
            px[x, y] = tuple(int(BG_CENTER[i] + (BG_EDGE[i] - BG_CENTER[i]) * t) for i in range(3))
    bg = grad.resize((W, H), Image.Resampling.BICUBIC).convert("RGBA")

    # Subtle inset sanctuary border + traditional manuscript double margin rules
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.rounded_rectangle([28, 24, W - 28, H - 24], radius=24, fill=(48, 9, 9, 95), outline=(224, 176, 74, 92), width=2)
    # Double vertical margin lines on left & right
    for x in (48, 54, W - 54, W - 48):
        od.line([(x, 86), (x, H - 86)], fill=(224, 176, 74, 62), width=1)
    bg = Image.alpha_composite(bg, overlay)

    # Watermark (Mor Pankh or Chariot)
    if watermark_path and watermark_path.exists():
        wm = Image.open(watermark_path).convert("RGBA")
        if wm_mode == "right":
            target_h = 540
            target_w = round(wm.width * target_h / wm.height)
            wm = wm.resize((target_w, target_h), Image.Resampling.LANCZOS)
            r, g, b, a = wm.split()
            a = a.point(lambda v: int(v * wm_opacity))
            wm = Image.merge("RGBA", (r, g, b, a))
            bg.alpha_composite(wm, (W - target_w - 64, (H - target_h) // 2))
        else:
            target_w = 720
            target_h = round(wm.height * target_w / wm.width)
            wm = wm.resize((target_w, target_h), Image.Resampling.LANCZOS)
            r, g, b, a = wm.split()
            a = a.point(lambda v: int(v * wm_opacity))
            wm = Image.merge("RGBA", (r, g, b, a))
            bg.alpha_composite(wm, ((W - target_w) // 2, (H - target_h) // 2 + 12))

    return bg.convert("RGB")


def format_dandas(raw_lines: list[str]) -> list[str]:
    lines = [l.strip() for l in raw_lines if l.strip()]
    if not lines:
        return []
    out = []
    last = len(lines) - 1
    for i, line in enumerate(lines):
        low = line.lower()
        is_speaker = (
            low.endswith("uvāca")
            or low.endswith("ūcuḥ")
            or line.endswith("उवाच")
            or line.endswith("\u0941वाच")
            or line.endswith("ऊचुः")
        )
        if is_speaker or line.endswith("।") or line.endswith("॥"):
            out.append(line)
        elif i == last:
            out.append(line + "॥")
        else:
            out.append(line + "।")
    return out


def wrap_by_width(draw: ImageDraw.ImageDraw, text: str, fnt: ImageFont.FreeTypeFont, max_w: int, max_lines: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur = ""
    for w in words:
        cand = f"{cur} {w}".strip()
        if draw.textlength(cand, font=fnt) <= max_w:
            cur = cand
        else:
            if cur:
                lines.append(cur)
            cur = w
            if len(lines) == max_lines:
                break
    if cur and len(lines) < max_lines:
        lines.append(cur)
    elif cur and len(lines) == max_lines:
        # Truncate cleanly with ellipsis on the final line
        last = lines[-1]
        while last and draw.textlength(last + "…", font=fnt) > max_w:
            parts = last.rsplit(" ", 1)
            last = parts[0] if len(parts) > 1 else last[:-1]
        lines[-1] = last.rstrip(" ,;:-—") + "…"
    return lines


def parse_verse_md(path: Path):
    txt = path.read_text(encoding="utf-8")
    ch_m = re.search(r"^chapter:\s*(\d+)", txt, re.M)
    su_m = re.search(r"^sutra:\s*(\d+)", txt, re.M)
    if not ch_m or not su_m:
        return None
    ch, su = int(ch_m.group(1)), int(su_m.group(1))

    sh_m = re.search(r"###\s*मूल श्लोक\s*:?\s*\{\{<\s*lines\s*>\}\}(.*?)\{\{<\s*/lines\s*>\}\}", txt, re.S)
    sh_lines = format_dandas(sh_m.group(1).splitlines()) if sh_m else []

    tr_m = re.search(r"###\s*Translation\s*\n+(.*?)(?:\n+###\s|\Z)", txt, re.S)
    en_text = re.sub(r"\s+", " ", tr_m.group(1)).strip() if tr_m else ""
    if not en_text:
        siv_m = re.search(r"###\s*English Translation By Swami\s+Sivananda\s*\n+```(.*?)```", txt, re.S)
        en_text = re.sub(r"\s+", " ", siv_m.group(1)).strip() if siv_m else ""

    return ch, su, sh_lines, en_text


def render_verse_card(base: Image.Image, ch: int, su: int, sh_lines: list[str], en_text: str) -> Image.Image:
    im = base.copy()
    d = ImageDraw.Draw(im)

    x0 = 84
    max_w = 885
    ch_sa, ch_en = CHAPTERS[ch]

    # Top header bar: Gold reference pill + Chapter title + top-right Sanskrit mark
    ref_text = f"BHAGAVAD GITA {ch}.{su}"
    f_pill = font(LATIN_BOLD, 20)
    pw = int(d.textlength(ref_text, font=f_pill)) + 34
    d.rounded_rectangle([x0, 56, x0 + pw, 94], radius=19, fill=GOLD)
    d.text((x0 + 17, 64), ref_text, font=f_pill, fill=(58, 21, 4))

    f_chap = font(LATIN_REG, 22)
    chap_label = f"Chapter {ch}  ·  {ch_en}"
    d.text((x0 + pw + 18, 63), chap_label, font=f_chap, fill=CREAM_SOFT)

    # Top-right subtle brand in Devanagari
    f_brand_sa = font(DEVA_REG, 24)
    brand_sa = "श्रीमद् भगवद्गीता"
    bw = d.textlength(brand_sa, font=f_brand_sa)
    d.text((W - 84 - bw, 60), brand_sa, font=f_brand_sa, fill=GOLD_DIM)

    # Shloka lines in luminous gold (auto-scale font size so longest line fits cleanly)
    sh_size = 42 if len(sh_lines) <= 2 else (36 if len(sh_lines) == 3 else 31)
    while sh_size > 24:
        f_sh = font(DEVA_BOLD, sh_size)
        if all(d.textlength(line, font=f_sh) <= max_w for line in sh_lines):
            break
        sh_size -= 2
    f_sh = font(DEVA_BOLD, sh_size)
    line_step = int(sh_size * 1.48)

    y = 136
    for line in sh_lines[:4]:
        d.text((x0, y), line, font=f_sh, fill=GOLD_BRIGHT)
        y += line_step

    # Short gold accent bar between shloka and English quote
    y += 14
    d.line([(x0, y), (x0 + 96, y)], fill=GOLD_DIM, width=2)
    y += 22

    # English translation (clamped safely above footer y=528)
    avail_h = 524 - y
    en_size = 27 if avail_h >= 145 else 24
    f_en = font(LATIN_REG, en_size)
    en_step = int(en_size * 1.48)
    max_en_lines = max(2, min(4, avail_h // en_step))
    en_lines = wrap_by_width(d, f"“{en_text}”", f_en, max_w, max_en_lines)
    for line in en_lines:
        d.text((x0, y), line, font=f_en, fill=CREAM)
        y += en_step

    # Footer separator & domain
    d.line([(x0, 544), (W - 84, 544)], fill=(224, 176, 74, 110), width=1)
    f_foot = font(LATIN_BOLD, 21)
    f_foot_r = font(LATIN_REG, 19)
    d.text((x0, 560), "vedapuran.com/bhagwadgita", font=f_foot, fill=GOLD)
    right_lbl = "Sanskrit  ·  Hindi  ·  English"
    rw = d.textlength(right_lbl, font=f_foot_r)
    d.text((W - 84 - rw, 562), right_lbl, font=f_foot_r, fill=CREAM_SOFT)

    return im


def render_hero_card(watermark: Path | None, kicker_sa: str, title: str, subtitle: str, footer_url: str, wm_mode: str = "center") -> Image.Image:
    im = make_base_canvas(watermark, wm_opacity=0.22, wm_mode=wm_mode)
    d = ImageDraw.Draw(im)

    # Centered editorial hero layout
    f_kicker = font(DEVA_BOLD, 56)
    kw = d.textlength(kicker_sa, font=f_kicker)
    d.text(((W - kw) / 2, 138), kicker_sa, font=f_kicker, fill=GOLD_BRIGHT)

    f_title = font(LATIN_BOLD, 64)
    tw = d.textlength(title, font=f_title)
    d.text(((W - tw) / 2, 232), title, font=f_title, fill=CREAM)

    d.line([(W // 2 - 70, 326), (W // 2 + 70, 326)], fill=GOLD_DIM, width=2)

    f_sub = font(LATIN_REG, 29)
    sub_lines = wrap_by_width(d, subtitle, f_sub, 920, 2)
    y = 354
    for line in sub_lines:
        lw = d.textlength(line, font=f_sub)
        d.text(((W - lw) / 2, y), line, font=f_sub, fill=CREAM_SOFT)
        y += 42

    d.line([(84, 540), (W - 84, 540)], fill=(224, 176, 74, 110), width=1)
    f_foot = font(LATIN_BOLD, 22)
    fw = d.textlength(footer_url, font=f_foot)
    d.text(((W - fw) / 2, 558), footer_url, font=f_foot, fill=GOLD)
    return im


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    SRC_IMG_DIR.mkdir(parents=True, exist_ok=True)
    DOCS_IMG_DIR.mkdir(parents=True, exist_ok=True)

    base = make_base_canvas(MORPANKH, wm_opacity=0.28, wm_mode="right")
    files = sorted(glob.glob(str(CONTENT_DIR / "chapter-*" / "sutra-*.md")))
    count = 0
    for fpath in files:
        parsed = parse_verse_md(Path(fpath))
        if not parsed:
            continue
        ch, su, sh_lines, en_text = parsed
        card = render_verse_card(base, ch, su, sh_lines, en_text)
        card.save(OUT_DIR / f"{ch}-{su}.jpg", "JPEG", quality=85, optimize=True, progressive=True)
        count += 1

    # Default Gita OG card (with golden Kurukshetra chariot)
    gita_default = render_hero_card(
        CHARIOT,
        "श्रीमद् भगवद्गीता",
        "Bhagavad Gita",
        "All 18 chapters and 701 verses in original Sanskrit, pure Hindi & English — with commentaries and word-by-word meanings.",
        "vedapuran.com/bhagwadgita",
        wm_mode="center",
    )
    gita_default.save(OUT_DIR / "default.jpg", "JPEG", quality=86, optimize=True, progressive=True)

    # Root Vedapuran, Gita App & Rigveda App 1200x630 OG cards
    root_cards = {
        "og-vedapuran.jpg": render_hero_card(
            CHARIOT,
            "वेद पुराण",
            "Vedapuran",
            "Hindu scripture in the original Sanskrit, with Hindi and English — the complete Bhagavad Gita and Rigveda.",
            "vedapuran.com",
            wm_mode="center",
        ),
        "og-gita.jpg": render_hero_card(
            MORPANKH,
            "भगवद्गीता",
            "Gita for iPhone, iPad & Mac",
            "All 701 verses across 18 chapters — Sanskrit, Hindi & English, word-by-word meanings, offline search and reading progress.",
            "vedapuran.com/gita",
            wm_mode="right",
        ),
        "og-rigveda.jpg": render_hero_card(
            None,
            "ऋग्वेद",
            "Rigveda for iPhone, iPad & Mac",
            "All 10,535 mantras across 1,028 hymns and 10 mandalas in Sanskrit with Hindi, English and word-by-word meanings. Entirely offline.",
            "vedapuran.com/rigveda",
            wm_mode="center",
        ),
    }
    for name, img in root_cards.items():
        img.save(SRC_IMG_DIR / name, "JPEG", quality=86, optimize=True, progressive=True)
        img.save(DOCS_IMG_DIR / name, "JPEG", quality=86, optimize=True, progressive=True)

    print(f"Generated {count} verse OG cards + default.jpg + {len(root_cards)} root site OG cards.")


if __name__ == "__main__":
    main()
