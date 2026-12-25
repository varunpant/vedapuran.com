#!/usr/bin/env python3
"""
Generate 1200x630 Vedapuran Kumkum & Gold illuminated-manuscript social-share cards
with ornate Hindu temple/pothi golden frames, corner lotus filigree, top/bottom lotus
finials, and Mor Pankh / Kurukshetra Chariot watermarks.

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

# Vedapuran Kumkum & Illuminated Gold Palette
BG_CENTER = (112, 27, 25)
BG_EDGE = (50, 9, 9)
GOLD = (242, 203, 110)
GOLD_BRIGHT = (250, 224, 146)
GOLD_MID = (222, 174, 76)
GOLD_DIM = (182, 134, 48)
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


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    key = (path, size)
    if key not in _FONT_CACHE:
        _FONT_CACHE[key] = ImageFont.truetype(path, size)
    return _FONT_CACHE[key]


def draw_petal(draw: ImageDraw.ImageDraw, cx: float, cy: float, length: float, width: float, angle_deg: float, fill, outline=None, outline_w: int = 2):
    """Draw a pointed traditional Indian lotus petal (kamala-dala) along angle_deg."""
    rad = math.radians(angle_deg)
    ca, sa = math.cos(rad), math.sin(rad)
    # Bezier-sampled pointed lotus petal in local coordinates (base at 0,0 -> tip at length,0)
    pts = []
    steps = 14
    for i in range(steps + 1):
        t = i / steps
        # Upper edge: swells gracefully then tapers to a sharp lotus tip
        x = t * length
        y = math.sin(t * math.pi) * (width * 0.5) * (1.0 - 0.18 * t)
        pts.append((cx + x * ca - y * sa, cy + x * sa + y * ca))
    for i in range(steps, -1, -1):
        t = i / steps
        x = t * length
        y = -math.sin(t * math.pi) * (width * 0.5) * (1.0 - 0.18 * t)
        pts.append((cx + x * ca - y * sa, cy + x * sa + y * ca))
    draw.polygon(pts, fill=fill)
    if outline:
        draw.line(pts + [pts[0]], fill=outline, width=outline_w)


def draw_diamond(draw: ImageDraw.ImageDraw, cx: float, cy: float, rx: float, ry: float, fill):
    draw.polygon([(cx, cy - ry), (cx + rx, cy), (cx, cy + ry), (cx - rx, cy)], fill=fill)


def draw_corner_filigree(draw: ImageDraw.ImageDraw, x: float, y: float, dx: int, dy: int):
    """Draw an ornate Rajasthani/Hindu temple corner lotus medallion + scrolling creepers."""
    # Diagonal inward angle
    base_ang = math.degrees(math.atan2(dy, dx))
    # Corner anchor shifted slightly inward
    ox = x + dx * 18
    oy = y + dy * 18

    gold_hi = (250, 224, 146, 235)
    gold_md = (224, 176, 74, 215)
    gold_lo = (168, 118, 36, 180)
    dark_in = (62, 12, 12, 220)

    # Outer architectural L-bracket step (temple cornice notch)
    bx = x + dx * 68
    by = y + dy * 68
    draw.line([(x, by), (x + dx * 28, by), (x + dx * 28, y + dy * 28), (bx, y + dy * 28), (bx, y)], fill=gold_hi, width=3)

    # 5-petal lotus fan pointing diagonally into the card
    for offset, plen, pw, col in [
        (-36, 44, 15, gold_lo),
        (36, 44, 15, gold_lo),
        (-19, 54, 17, gold_md),
        (19, 54, 17, gold_md),
        (0, 66, 20, gold_hi),
    ]:
        draw_petal(draw, ox, oy, plen, pw, base_ang + offset, fill=col, outline=dark_in, outline_w=2)

    # Inner dark-kumkum lotus heart + bright gold bindu jewel
    draw_petal(draw, ox + dx * 6, oy + dy * 6, 32, 11, base_ang, fill=dark_in)
    draw.ellipse([ox - 8, oy - 8, ox + 8, oy + 8], fill=gold_hi, outline=dark_in, width=2)
    draw.ellipse([ox - 3, oy - 3, ox + 3, oy + 3], fill=dark_in)

    # Delicate creeper petals & golden bindus trailing along horizontal & vertical edges
    for step, plen, pw in [(86, 26, 10), (118, 20, 8), (144, 14, 6)]:
        # Horizontal arm
        hx = x + dx * step
        hy = y + dy * 16
        ang_h = 0 if dx > 0 else 180
        draw_petal(draw, hx, hy, plen, pw, ang_h + dy * 18, fill=gold_md)
        draw.ellipse([hx - 3, hy - 3, hx + 3, hy + 3], fill=gold_hi)
        # Vertical arm
        vx = x + dx * 16
        vy = y + dy * step
        ang_v = 90 if dy > 0 else -90
        draw_petal(draw, vx, vy, plen, pw, ang_v - dx * 18, fill=gold_md)
        draw.ellipse([vx - 3, vy - 3, vx + 3, vy + 3], fill=gold_hi)

    # Tiny triple-dot mangala accent at diagonal tip
    tip_x = ox + dx * 58
    tip_y = oy + dy * 58
    draw.ellipse([tip_x - 3.5, tip_y - 3.5, tip_x + 3.5, tip_y + 3.5], fill=gold_hi)


def draw_center_finial(draw: ImageDraw.ImageDraw, cx: float, cy: float, direction_y: int):
    """Draw a symmetrical Hindu lotus-crown finial centered on the top or bottom border."""
    gold_hi = (250, 224, 146, 235)
    gold_md = (224, 176, 74, 215)
    dark_in = (58, 11, 11, 235)

    # Clear subtle backing lozenge over border line
    draw.polygon([(cx - 56, cy), (cx, cy - 15), (cx + 56, cy), (cx, cy + 15)], fill=dark_in)

    # Horizontal flanking lotus buds
    draw_petal(draw, cx + 10, cy, 42, 13, 0, fill=gold_md, outline=dark_in, outline_w=2)
    draw_petal(draw, cx - 10, cy, 42, 13, 180, fill=gold_md, outline=dark_in, outline_w=2)
    # Center vertical petals (pointing inward & outward)
    ang_in = 90 if direction_y > 0 else -90
    draw_petal(draw, cx, cy, 26, 13, ang_in, fill=gold_hi, outline=dark_in, outline_w=2)
    draw_petal(draw, cx, cy, 17, 10, ang_in + 180, fill=gold_md, outline=dark_in, outline_w=2)
    draw_petal(draw, cx, cy, 20, 9, ang_in - 34, fill=gold_md)
    draw_petal(draw, cx, cy, 20, 9, ang_in + 34, fill=gold_md)
    # Central golden jewel
    draw_diamond(draw, cx, cy, 8, 8, gold_hi)
    draw.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=dark_in)


def draw_side_finial(draw: ImageDraw.ImageDraw, cx: float, cy: float, direction_x: int):
    """Draw a delicate symmetrical lotus diamond centered on left/right borders."""
    gold_hi = (250, 224, 146, 225)
    gold_md = (224, 176, 74, 195)
    dark_in = (58, 11, 11, 230)

    draw.polygon([(cx, cy - 42), (cx + 12, cy), (cx, cy + 42), (cx - 12, cy)], fill=dark_in)
    draw_petal(draw, cx, cy - 6, 34, 11, -90, fill=gold_md, outline=dark_in, outline_w=2)
    draw_petal(draw, cx, cy + 6, 34, 11, 90, fill=gold_md, outline=dark_in, outline_w=2)
    ang_in = 0 if direction_x > 0 else 180
    draw_petal(draw, cx, cy, 22, 11, ang_in, fill=gold_hi, outline=dark_in, outline_w=2)
    draw_diamond(draw, cx, cy, 7, 7, gold_hi)


def build_ornate_frame_overlay() -> Image.Image:
    """Render the entire golden Hindu illuminated-manuscript frame at 2x scale and LANCZOS-downsample."""
    S = 2
    fw, fh = W * S, H * S
    ov = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)

    gold_hi = (250, 224, 146, 230)
    gold_md = (224, 176, 74, 185)
    gold_soft = (224, 176, 74, 95)
    gold_faint = (242, 203, 110, 26)

    # Subtle sacred mandala lotus halo rings in the background
    mcx, mcy = int(fw * 0.78), int(fh * 0.50)
    for r in (210, 275, 340, 415):
        d.ellipse([mcx - r, mcy - r, mcx + r, mcy + r], outline=gold_faint, width=2)
    # 16 faint mandala spokes/petals on the outer ring
    for k in range(16):
        ang = k * 22.5
        rad = math.radians(ang)
        px = mcx + math.cos(rad) * 275
        py = mcy + math.sin(rad) * 275
        draw_petal(d, px, py, 64, 24, ang, fill=(242, 203, 110, 14), outline=(242, 203, 110, 28), outline_w=1)

    # Inset sanctuary shadow backdrop inside the ornate frame
    m_out = 30
    m_mid = 48
    m_in = 62
    d.rectangle([m_in, m_in, fw - m_in, fh - m_in], fill=(42, 7, 7, 78))

    # Triple golden border architecture (outer bold, middle beaded channel, inner hairline)
    d.rectangle([m_out, m_out, fw - m_out, fh - m_out], outline=gold_hi, width=4)
    d.rectangle([m_out + 8, m_out + 8, fw - m_out - 8, fh - m_out - 8], outline=gold_soft, width=2)
    d.rectangle([m_mid, m_mid, fw - m_mid, fh - m_mid], outline=gold_md, width=2)
    d.rectangle([m_in, m_in, fw - m_in, fh - m_in], outline=gold_soft, width=2)

    # Golden bead/diamond jali chain running along top, bottom, left, right border channels
    chan_y_top = (m_out + 8 + m_mid) / 2
    chan_y_bot = fh - chan_y_top
    for x in range(m_out + 180, fw - m_out - 179, 28):
        if abs(x - fw / 2) < 68:
            continue
        draw_diamond(d, x, chan_y_top, 4.2, 3.2, gold_md)
        draw_diamond(d, x, chan_y_bot, 4.2, 3.2, gold_md)

    chan_x_l = (m_out + 8 + m_mid) / 2
    chan_x_r = fw - chan_x_l
    for y in range(m_out + 180, fh - m_out - 179, 28):
        if abs(y - fh / 2) < 52:
            continue
        draw_diamond(d, chan_x_l, y, 3.2, 4.2, gold_md)
        draw_diamond(d, chan_x_r, y, 3.2, 4.2, gold_md)

    # Traditional double vertical pothi scribe lines inside the frame
    for x in (m_in + 18, m_in + 26, fw - m_in - 26, fw - m_in - 18):
        d.line([(x, m_in + 140), (x, fh - m_in - 140)], fill=(224, 176, 74, 58), width=2)

    # Four ornate corner lotus filigree medallions
    draw_corner_filigree(d, m_out, m_out, +1, +1)
    draw_corner_filigree(d, fw - m_out, m_out, -1, +1)
    draw_corner_filigree(d, m_out, fh - m_out, +1, -1)
    draw_corner_filigree(d, fw - m_out, fh - m_out, -1, -1)

    # Centered lotus crown finials on all four sides
    draw_center_finial(d, fw / 2, m_mid - 5, +1)
    draw_center_finial(d, fw / 2, fh - m_mid + 5, -1)
    draw_side_finial(d, m_mid - 5, fh / 2, +1)
    draw_side_finial(d, fw - m_mid + 5, fh / 2, -1)

    return ov.resize((W, H), Image.Resampling.LANCZOS)


_FRAME_CACHE = None


def get_frame_overlay() -> Image.Image:
    global _FRAME_CACHE
    if _FRAME_CACHE is None:
        _FRAME_CACHE = build_ornate_frame_overlay()
    return _FRAME_CACHE


def make_base_canvas(watermark_path: Path | None, wm_opacity: float = 0.28, wm_mode: str = "right") -> Image.Image:
    """Deep royal kumkum radial gradient + watermark + ornate golden Hindu manuscript frame."""
    sw, sh = W // 4, H // 4
    grad = Image.new("RGB", (sw, sh))
    px = grad.load()
    cx, cy = sw * 0.42, sh * 0.30
    max_d = math.hypot(sw * 0.72, sh * 0.85)
    for y in range(sh):
        for x in range(sw):
            d = min(1.0, math.hypot(x - cx, y - cy) / max_d)
            t = d * d
            px[x, y] = tuple(int(BG_CENTER[i] + (BG_EDGE[i] - BG_CENTER[i]) * t) for i in range(3))
    bg = grad.resize((W, H), Image.Resampling.BICUBIC).convert("RGBA")

    # Composite watermark first so the crisp golden frame sits cleanly on top
    if watermark_path and watermark_path.exists():
        wm = Image.open(watermark_path).convert("RGBA")
        if wm_mode == "right":
            target_h = 500
            target_w = round(wm.width * target_h / wm.height)
            wm = wm.resize((target_w, target_h), Image.Resampling.LANCZOS)
            r, g, b, a = wm.split()
            a = a.point(lambda v: int(v * wm_opacity))
            wm = Image.merge("RGBA", (r, g, b, a))
            bg.alpha_composite(wm, (W - target_w - 74, (H - target_h) // 2))
        else:
            target_w = 680
            target_h = round(wm.height * target_w / wm.width)
            wm = wm.resize((target_w, target_h), Image.Resampling.LANCZOS)
            r, g, b, a = wm.split()
            a = a.point(lambda v: int(v * wm_opacity))
            wm = Image.merge("RGBA", (r, g, b, a))
            bg.alpha_composite(wm, ((W - target_w) // 2, (H - target_h) // 2 + 12))

    # Composite the 2x supersampled ornate Hindu golden frame
    bg = Image.alpha_composite(bg, get_frame_overlay())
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

    x0 = 96
    max_w = 845
    ch_sa, ch_en = CHAPTERS[ch]

    # Top header bar inside safe ornate frame
    ref_text = f"BHAGAVAD GITA {ch}.{su}"
    f_pill = font(LATIN_BOLD, 19)
    pw = int(d.textlength(ref_text, font=f_pill)) + 32
    d.rounded_rectangle([x0, 74, x0 + pw, 110], radius=18, fill=GOLD)
    d.text((x0 + 16, 81), ref_text, font=f_pill, fill=(58, 21, 4))

    f_chap = font(LATIN_REG, 21)
    chap_label = f"Chapter {ch}  ·  {ch_en}"
    d.text((x0 + pw + 16, 80), chap_label, font=f_chap, fill=CREAM_SOFT)

    # Top-right subtle brand in Devanagari
    f_brand_sa = font(DEVA_REG, 23)
    brand_sa = "श्रीमद् भगवद्गीता"
    bw = d.textlength(brand_sa, font=f_brand_sa)
    d.text((W - 96 - bw, 76), brand_sa, font=f_brand_sa, fill=GOLD_MID)

    # Shloka lines in luminous gold (auto-scaled to fit cleanly)
    sh_size = 40 if len(sh_lines) <= 2 else (34 if len(sh_lines) == 3 else 29)
    while sh_size > 23:
        f_sh = font(DEVA_BOLD, sh_size)
        if all(d.textlength(line, font=f_sh) <= max_w for line in sh_lines):
            break
        sh_size -= 2
    f_sh = font(DEVA_BOLD, sh_size)
    line_step = int(sh_size * 1.46)

    y = 148
    for line in sh_lines[:4]:
        d.text((x0, y), line, font=f_sh, fill=GOLD_BRIGHT)
        y += line_step

    # Ornate mini gold divider with central diamond between shloka and English quote
    y += 12
    d.line([(x0, y), (x0 + 116, y)], fill=GOLD_MID, width=2)
    draw_diamond(d, x0 + 58, y, 5, 5, GOLD_BRIGHT)
    y += 20

    # English translation (clamped safely above footer y=514)
    avail_h = 510 - y
    en_size = 25 if avail_h >= 140 else 23
    f_en = font(LATIN_REG, en_size)
    en_step = int(en_size * 1.46)
    max_en_lines = max(2, min(4, avail_h // en_step))
    en_lines = wrap_by_width(d, f"“{en_text}”", f_en, max_w, max_en_lines)
    for line in en_lines:
        d.text((x0, y), line, font=f_en, fill=CREAM)
        y += en_step

    # Footer separator & domain inside safe frame
    d.line([(x0, 524), (W - 96, 524)], fill=(224, 176, 74, 120), width=1)
    f_foot = font(LATIN_BOLD, 20)
    f_foot_r = font(LATIN_REG, 18)
    d.text((x0, 538), "vedapuran.com/bhagwadgita", font=f_foot, fill=GOLD)
    right_lbl = "Sanskrit  ·  Hindi  ·  English"
    rw = d.textlength(right_lbl, font=f_foot_r)
    d.text((W - 96 - rw, 540), right_lbl, font=f_foot_r, fill=CREAM_SOFT)

    return im


def render_hero_card(watermark: Path | None, kicker_sa: str, title: str, subtitle: str, footer_url: str, wm_mode: str = "center") -> Image.Image:
    im = make_base_canvas(watermark, wm_opacity=0.22, wm_mode=wm_mode)
    d = ImageDraw.Draw(im)

    f_kicker = font(DEVA_BOLD, 54)
    kw = d.textlength(kicker_sa, font=f_kicker)
    d.text(((W - kw) / 2, 134), kicker_sa, font=f_kicker, fill=GOLD_BRIGHT)

    f_title = font(LATIN_BOLD, 60)
    tw = d.textlength(title, font=f_title)
    d.text(((W - tw) / 2, 224), title, font=f_title, fill=CREAM)

    # Ornate center divider with lotus diamond
    d.line([(W // 2 - 84, 314), (W // 2 + 84, 314)], fill=GOLD_MID, width=2)
    draw_diamond(d, W // 2, 314, 6, 6, GOLD_BRIGHT)

    f_sub = font(LATIN_REG, 27)
    sub_lines = wrap_by_width(d, subtitle, f_sub, 860, 2)
    y = 342
    for line in sub_lines:
        lw = d.textlength(line, font=f_sub)
        d.text(((W - lw) / 2, y), line, font=f_sub, fill=CREAM_SOFT)
        y += 40

    d.line([(96, 520), (W - 96, 520)], fill=(224, 176, 74, 120), width=1)
    f_foot = font(LATIN_BOLD, 21)
    fw = d.textlength(footer_url, font=f_foot)
    d.text(((W - fw) / 2, 536), footer_url, font=f_foot, fill=GOLD)
    return im


def main():
    sample_only = "--sample" in sys.argv
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    SRC_IMG_DIR.mkdir(parents=True, exist_ok=True)
    DOCS_IMG_DIR.mkdir(parents=True, exist_ok=True)

    base = make_base_canvas(MORPANKH, wm_opacity=0.28, wm_mode="right")
    if sample_only:
        files = [
            str(CONTENT_DIR / "chapter-1" / "sutra-1.md"),
            str(CONTENT_DIR / "chapter-2" / "sutra-47.md"),
        ]
    else:
        files = sorted(glob.glob(str(CONTENT_DIR / "chapter-*" / "sutra-*.md")))

    count = 0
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
        "All 18 chapters and 701 verses in original Sanskrit, pure Hindi & English — with commentaries and word-by-word meanings.",
        "vedapuran.com/bhagwadgita",
        wm_mode="center",
    )
    gita_default.save(OUT_DIR / "default.jpg", "JPEG", quality=86, optimize=True, progressive=True)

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
