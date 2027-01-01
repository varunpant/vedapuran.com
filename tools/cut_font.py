#!/usr/bin/env python3
"""Re-cut the self-hosted Tiro Devanagari Sanskrit to the characters the
hand-written pages use.

The font is subset to exactly those characters, so a letter added to the copy
that the file lacks silently falls back to another typeface. Run this after any
copy change to src/index.html, src/rigveda/index.html or src/404.html:

    python3 tools/cut_font.py

Standard library only. Writes src/fonts/tiro-sanskrit.woff2; copy src/ to
docs/ afterwards as usual.
"""
import html
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = [
    "src/index.html",
    "src/privacy/index.html",
    "src/rigveda/index.html",
    "src/rigveda/support/index.html",
    "src/rigveda/privacy/index.html",
    "src/yajurveda/index.html",
    "src/yajurveda/support/index.html",
    "src/yajurveda/privacy/index.html",
    "src/samaveda/index.html",
    "src/samaveda/support/index.html",
    "src/samaveda/privacy/index.html",
    "src/atharvaveda/index.html",
    "src/atharvaveda/support/index.html",
    "src/atharvaveda/privacy/index.html",
    "src/gita/index.html",
    "src/gita/support/index.html",
    "src/gita/privacy/index.html",
    "src/404.html",
]
OUT = ROOT / "src/fonts/tiro-sanskrit.woff2"
FAMILY = "Tiro Devanagari Sanskrit"
# Google serves woff2 only to a browser it recognises.
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 "
      "(KHTML, like Gecko) Version/17.0 Safari/605.1.15")


def visible_text(page: str) -> str:
    body = page[page.index("<body"):]
    body = re.sub(r"<(script|style)\b.*?</\1>", " ", body, flags=re.S)
    # Visible attribute text: alt and aria-label are read or shown too.
    attrs = " ".join(re.findall(r'(?:alt|aria-label|title)="([^"]*)"', body))
    return html.unescape(re.sub(r"<[^>]+>", " ", body) + " " + attrs)


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def main() -> None:
    chars = set()
    for p in PAGES:
        chars |= set(visible_text((ROOT / p).read_text(encoding="utf-8")))
    # All of printable ASCII and common typographic punctuation, so a Latin copy
    # edit never needs a re-cut. Only new Devanagari does.
    chars |= {chr(c) for c in range(0x21, 0x7F)} | set("’‘“”–—…")
    text = "".join(sorted(chars - set(" \n\t\r")))
    print(f"{len(text)} characters: {text}")

    css = fetch("https://fonts.googleapis.com/css2?family="
                + urllib.parse.quote_plus(FAMILY)
                + "&display=swap&text=" + urllib.parse.quote(text)).decode()
    urls = re.findall(r"url\((https://[^)]+)\)", css)
    if len(urls) != 1:
        sys.exit(f"expected one font file in the CSS, got {len(urls)}:\n{css}")
    data = fetch(urls[0])
    if data[:4] != b"wOF2":
        sys.exit("the response is not a woff2 file")
    OUT.write_bytes(data)
    print(f"wrote {OUT.relative_to(ROOT)} ({len(data) // 1024} KB)")


if __name__ == "__main__":
    main()
