#!/usr/bin/env python3
"""
Generate 1200x630 Vedapuran Kumkum & Gold social-share cards framed by our bespoke
metallic-gold calligraphic Hindu lotus/kalash/peacock border (in the luminous gold
line-art style of krishna-300.webp) for all 701 Bhagavad Gita verses, og/default.jpg,
and root Vedapuran site cards.

Reads directly from Hugo's content/chapter-*/sutra-*.md (no sqlite needed).
Run:
    /Users/varunpant/Github/APPS/RigVeda/.venv/bin/python bhagwadgita/tools/make_og_images.py
    /Users/varunpant/Github/APPS/RigVeda/.venv/bin/python bhagwadgita/tools/make_og_images.py --sample
"""

import glob
import math
import os
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, features

assert features.check("raqm"), "Pillow must be built with libraqm for Devanagari shaping"

TOOLS_DIR = Path(__file__).resolve().parent
GITA_ROOT = TOOLS_DIR.parent
REPO_ROOT = GITA_ROOT.parent
CONTENT_DIR = GITA_ROOT / "content"
STATIC_DIR = GITA_ROOT / "themes" / "book" / "static"
OUT_DIR = STATIC_DIR / "og"
SRC_IMG_DIR = REPO_ROOT / "src" / "img"
DOCS_IMG_DIR = REPO_ROOT / "docs" / "img"

FRAME_GOLD = TOOLS_DIR / "og-frame-gold.webp"
MORPANKH = STATIC_DIR / "morpankh-gold.webp"
CHARIOT = STATIC_DIR / "chariot-gold.webp"
APP_BADGE = REPO_ROOT / "src" / "img" / "app-store-badge" / "badge.png"

W, H = 1200, 630

# Vedapuran Kumkum & Luminous Gold Palette
BG_CENTER = (108, 25, 24)
BG_EDGE = (44, 8, 8)
GOLD = (242, 203, 110)
GOLD_BRIGHT = (252, 228, 152)
GOLD_MID = (224, 176, 78)
CREAM = (246, 232, 200)
CREAM_SOFT = (218, 194, 148)

HALANT_SEMI = "/Users/varunpant/Github/APPS/RigVeda/appstore/store-template/assets/Halant-SemiBold.ttf"
HALANT_REG = "/Users/varunpant/Github/APPS/RigVeda/appstore/store-template/assets/Halant-Regular.ttf"
DEVA_BOLD = HALANT_SEMI if os.path.exists(HALANT_SEMI) else "/System/Library/Fonts/Supplemental/DevanagariMT.ttc"
DEVA_REG = HALANT_REG if os.path.exists(HALANT_REG) else "/System/Library/Fonts/Supplemental/DevanagariMT.ttc"
LATIN_REG = "/System/Library/Fonts/Supplemental/Georgia.ttf"
LATIN_BOLD = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"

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
_FRAME_IMG = None


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    key = (path, size)
    if key not in _FONT_CACHE:
        _FONT_CACHE[key] = ImageFont.truetype(path, size)
    return _FONT_CACHE[key]


def get_frame() -> Image.Image:
    global _FRAME_IMG
    if _FRAME_IMG is None:
        _FRAME_IMG = Image.open(FRAME_GOLD).convert("RGBA")
        if _FRAME_IMG.size != (W, H):
            _FRAME_IMG = _FRAME_IMG.resize((W, H), Image.Resampling.LANCZOS)
    return _FRAME_IMG


def draw_diamond(draw: ImageDraw.ImageDraw, cx: float, cy: float, rx: float, ry: float, fill):
    draw.polygon([(cx, cy - ry), (cx + rx, cy), (cx, cy + ry), (cx - rx, cy)], fill=fill)


def make_base_canvas(watermark_path: Path | None, wm_opacity: float = 0.24, wm_mode: str = "right") -> Image.Image:
    """Deep royal kumkum radial gradient + watermark + bespoke metallic-gold Hindu frame."""
    sw, sh = W // 4, H // 4
    grad = Image.new("RGB", (sw, sh))
    px = grad.load()
    cx, cy = sw * 0.44, sh * 0.34
    max_d = math.hypot(sw * 0.72, sh * 0.85)
    for y in range(sh):
        for x in range(sw):
            d = min(1.0, math.hypot(x - cx, y - cy) / max_d)
            t = d * d
            px[x, y] = tuple(int(BG_CENTER[i] + (BG_EDGE[i] - BG_CENTER[i]) * t) for i in range(3))
    bg = grad.resize((W, H), Image.Resampling.BICUBIC).convert("RGBA")

    # Composite subtle watermark inside the frame
    if watermark_path and watermark_path.exists():
        wm = Image.open(watermark_path).convert("RGBA")
        if wm_mode == "right":
            target_h = 410
            target_w = round(wm.width * target_h / wm.height)
            wm = wm.resize((target_w, target_h), Image.Resampling.LANCZOS)
            r, g, b, a = wm.split()
            a = a.point(lambda v: int(v * wm_opacity))
            wm = Image.merge("RGBA", (r, g, b, a))
            bg.alpha_composite(wm, (W - target_w - 118, (H - target_h) // 2 + 8))
        else:
            target_w = 590
            target_h = round(wm.height * target_w / wm.width)
            wm = wm.resize((target_w, target_h), Image.Resampling.LANCZOS)
            r, g, b, a = wm.split()
            a = a.point(lambda v: int(v * wm_opacity))
            wm = Image.merge("RGBA", (r, g, b, a))
            bg.alpha_composite(wm, ((W - target_w) // 2, (H - target_h) // 2 + 8))

    # Composite the bespoke gleaming metallic-gold calligraphic Hindu frame
    bg = Image.alpha_composite(bg, get_frame())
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

    # Generous safe area: middle text sits cleanly between straight vertical borders (x=148..1052),
    # while top & bottom rows inset to x=204..996 so they stay 100% clear of the 4 corner lotus medallions!
    x0 = 152
    x_bar = 206
    x_bar_right = W - 206
    max_w = (W - 152) - x0 - 95  # leaves clean breathing room for the right-side Mor Pankh
    ch_sa, ch_en = CHAPTERS[ch]

    # Top row cleanly clear of top kalash crest & corner lotuses
    ref_text = f"BHAGAVAD GITA {ch}.{su}"
    f_pill = font(LATIN_BOLD, 16)
    pw = int(d.textlength(ref_text, font=f_pill)) + 26
    d.rounded_rectangle([x_bar, 114, x_bar + pw, 144], radius=15, fill=GOLD)
    d.text((x_bar + 13, 120), ref_text, font=f_pill, fill=(52, 16, 4))

    f_chap = font(LATIN_REG, 18)
    chap_label = f"Ch {ch} · {ch_en}"
    f_brand_sa = font(DEVA_REG, 20)
    brand_sa = "श्रीमद् भगवद्गीता"
    bw = d.textlength(brand_sa, font=f_brand_sa)
    chap_max = (x_bar_right - bw - 20) - (x_bar + pw + 14)
    while chap_label and d.textlength(chap_label, font=f_chap) > chap_max:
        chap_label = chap_label[:-2].rstrip() + "…"
    d.text((x_bar + pw + 14, 119), chap_label, font=f_chap, fill=CREAM_SOFT)
    d.text((x_bar_right - bw, 115), brand_sa, font=f_brand_sa, fill=GOLD_MID)

    # Shloka lines in luminous gold (auto-scaled to fit cleanly inside the frame)
    sh_size = 38 if len(sh_lines) <= 2 else (32 if len(sh_lines) == 3 else 27)
    while sh_size > 22:
        f_sh = font(DEVA_BOLD, sh_size)
        if all(d.textlength(line, font=f_sh) <= max_w for line in sh_lines):
            break
        sh_size -= 2
    f_sh = font(DEVA_BOLD, sh_size)
    line_step = int(sh_size * 1.44)

    y = 176
    for line in sh_lines[:4]:
        d.text((x0, y), line, font=f_sh, fill=GOLD_BRIGHT)
        y += line_step

    # Ornate mini gold divider with diamond accent
    y += 10
    d.line([(x0, y), (x0 + 104, y)], fill=GOLD_MID, width=2)
    draw_diamond(d, x0 + 52, y, 4.5, 4.5, GOLD_BRIGHT)
    y += 18

    # Modern English translation (clamped cleanly above footer rule at y=482)
    avail_h = 472 - y
    en_size = 23 if avail_h >= 120 else 21
    f_en = font(LATIN_REG, en_size)
    en_step = int(en_size * 1.44)
    max_en_lines = max(2, min(4, avail_h // en_step))
    en_lines = wrap_by_width(d, f"“{en_text}”", f_en, max_w + 35, max_en_lines)
    for line in en_lines:
        d.text((x0, y), line, font=f_en, fill=CREAM)
        y += en_step

    # Footer bar cleanly clear of bottom kalash crest & corner lotuses
    d.line([(x_bar, 480), (x_bar_right, 480)], fill=(224, 176, 74, 105), width=1)
    f_foot = font(LATIN_BOLD, 18)
    f_foot_r = font(LATIN_REG, 17)
    d.text((x_bar, 492), "vedapuran.com/bhagwadgita", font=f_foot, fill=GOLD)
    right_lbl = "Sanskrit · Hindi · English"
    rw = d.textlength(right_lbl, font=f_foot_r)
    d.text((x_bar_right - rw, 493), right_lbl, font=f_foot_r, fill=CREAM_SOFT)

    return im


def render_hero_card(
    watermark: Path | None,
    kicker_sa: str,
    title: str,
    subtitle: str,
    footer_url: str,
    wm_mode: str = "center",
    show_app_badge: bool = False,
    badge_caption: str = "",
) -> Image.Image:
    im = make_base_canvas(watermark, wm_opacity=0.22, wm_mode=wm_mode)
    d = ImageDraw.Draw(im)

    y_kicker = 122 if show_app_badge else 146
    f_kicker = font(DEVA_BOLD, 46 if show_app_badge else 50)
    kw = d.textlength(kicker_sa, font=f_kicker)
    d.text(((W - kw) / 2, y_kicker), kicker_sa, font=f_kicker, fill=GOLD_BRIGHT)

    y_title = 198 if show_app_badge else 232
    f_title = font(LATIN_BOLD, 48 if show_app_badge else 54)
    tw = d.textlength(title, font=f_title)
    d.text(((W - tw) / 2, y_title), title, font=f_title, fill=CREAM)

    y_div = 272 if show_app_badge else 314
    d.line([(W // 2 - 76, y_div), (W // 2 + 76, y_div)], fill=GOLD_MID, width=2)
    draw_diamond(d, W // 2, y_div, 5.5, 5.5, GOLD_BRIGHT)

    f_sub = font(LATIN_REG, 22 if show_app_badge else 24)
    sub_lines = wrap_by_width(d, subtitle, f_sub, 770, 2)
    y = y_div + 22
    for line in sub_lines:
        lw = d.textlength(line, font=f_sub)
        d.text(((W - lw) / 2, y), line, font=f_sub, fill=CREAM_SOFT)
        y += 33

    if show_app_badge and APP_BADGE.exists():
        badge = Image.open(APP_BADGE).convert("RGBA")
        bh = 56
        bw = round(badge.width * bh / badge.height)
        badge = badge.resize((bw, bh), Image.Resampling.LANCZOS)
        # Draw subtle gold outline around the dark App Store pill so it pops on Kumkum
        bx = (W - bw) // 2
        by = 392
        d.rounded_rectangle([bx - 2, by - 2, bx + bw + 2, by + bh + 2], radius=12, outline=GOLD_MID, width=2)
        im.paste(badge, (bx, by), badge)
        if badge_caption:
            f_cap = font(LATIN_REG, 16)
            cw = d.textlength(badge_caption, font=f_cap)
            d.text(((W - cw) / 2, by + bh + 8), badge_caption, font=f_cap, fill=CREAM_SOFT)

    d.line([(220, 482), (W - 220, 482)], fill=(224, 176, 74, 105), width=1)
    f_foot = font(LATIN_BOLD, 18)
    fw = d.textlength(footer_url, font=f_foot)
    d.text(((W - fw) / 2, 494), footer_url, font=f_foot, fill=GOLD)
    return im


def main():
    sample_only = "--sample" in sys.argv
    site_only = "--site-only" in sys.argv
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    SRC_IMG_DIR.mkdir(parents=True, exist_ok=True)
    DOCS_IMG_DIR.mkdir(parents=True, exist_ok=True)

    count = 0
    if not site_only:
        base = make_base_canvas(MORPANKH, wm_opacity=0.24, wm_mode="right")
        if sample_only:
            files = [
                str(CONTENT_DIR / "chapter-1" / "sutra-1.md"),
                str(CONTENT_DIR / "chapter-2" / "sutra-47.md"),
            ]
        else:
            files = sorted(glob.glob(str(CONTENT_DIR / "chapter-*" / "sutra-*.md")))

        for fpath in files:
            parsed = parse_verse_md(Path(fpath))
            if not parsed:
                continue
            ch, su, sh_lines, en_text = parsed
            card = render_verse_card(base, ch, su, sh_lines, en_text)
            card.save(OUT_DIR / f"{ch}-{su}.jpg", "JPEG", quality=86, optimize=True, progressive=True)
            count += 1

        gita_default = render_hero_card(
            CHARIOT,
            "श्रीमद् भगवद्गीता",
            "Bhagavad Gita",
            "All 18 chapters and 701 verses in original Sanskrit, pure Hindi & English — online or in the offline Apple app.",
            "vedapuran.com/bhagwadgita",
            wm_mode="center",
            show_app_badge=True,
        )
        gita_default.save(OUT_DIR / "default.jpg", "JPEG", quality=86, optimize=True, progressive=True)

    root_cards = {
        "og-vedapuran.jpg": render_hero_card(
            CHARIOT,
            "वेद पुराण",
            "Vedapuran",
            "Hindu scripture in original Sanskrit, Hindi & English — the complete Bhagavad Gita and Rigveda on iPhone, iPad & Mac.",
            "vedapuran.com",
            wm_mode="center",
            show_app_badge=True,
        ),
        "og-gita.jpg": render_hero_card(
            MORPANKH,
            "भगवद्गीता",
            "Gita — iPhone, iPad & Mac",
            "All 701 verses across 18 chapters — Sanskrit, Hindi & English, Duo two-page spreads, word-by-word meanings & offline search.",
            "vedapuran.com/gita",
            wm_mode="right",
            show_app_badge=True,
        ),
        "og-gita-support.jpg": render_hero_card(
            MORPANKH,
            "भगवद्गीता",
            "Bhagavad Gita — App Support",
            "Help, FAQs, widgets, Duo two-page reading, offline search and direct contact for the Bhagavad Gita Apple app.",
            "vedapuran.com/gita/support",
            wm_mode="right",
            show_app_badge=True,
        ),
        "og-gita-privacy.jpg": render_hero_card(
            MORPANKH,
            "भगवद्गीता",
            "Bhagavad Gita — Privacy Policy",
            "Zero tracking, no account, no ads, completely offline. Your bookmarks and reading progress never leave your device.",
            "vedapuran.com/gita/privacy",
            wm_mode="right",
            show_app_badge=True,
        ),
        "og-rigveda.jpg": render_hero_card(
            None,
            "ऋग्वेद",
            "Rigveda — iPhone, iPad & Mac",
            "All 10,535 mantras across 10 mandalas — Sanskrit, Hindi & English, Duo book spreads & on-device semantic search.",
            "vedapuran.com/rigveda",
            wm_mode="center",
            show_app_badge=True,
        ),
        "og-rigveda-support.jpg": render_hero_card(
            None,
            "ऋग्वेद",
            "Rigveda — App Support",
            "Help, FAQs, offline semantic search, Duo & iPad reading, widgets and direct support for the Rigveda Apple app.",
            "vedapuran.com/rigveda/support",
            wm_mode="center",
            show_app_badge=True,
        ),
        "og-rigveda-privacy.jpg": render_hero_card(
            None,
            "ऋग्वेद",
            "Rigveda — Privacy Policy",
            "Zero tracking, no account, no ads, completely offline. All 10,535 mantras and your reading progress stay on your device.",
            "vedapuran.com/rigveda/privacy",
            wm_mode="center",
            show_app_badge=True,
        ),
    }
    for name, img in root_cards.items():
        img.save(SRC_IMG_DIR / name, "JPEG", quality=86, optimize=True, progressive=True)
        img.save(DOCS_IMG_DIR / name, "JPEG", quality=86, optimize=True, progressive=True)

    print(f"Generated {count} verse OG cards + {len(root_cards)} main/app meta OG cards.")


if __name__ == "__main__":
    main()
