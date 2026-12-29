#!/usr/bin/env python3
"""Write src/sitemap.xml from the hand-written pages.

    python3 tools/make_sitemap.py

Lists every src/**/index.html, dated by its last git commit, or today if it has
uncommitted changes. The Gita reader has its own sitemap, made by Hugo.
Standard library only; copy src/ to docs/ afterwards as usual.
"""
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
SITE = "https://vedapuran.com/"


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, check=True,
                          capture_output=True, text=True).stdout.strip()


def changed(page: Path) -> str:
    stamp = "" if git("status", "--porcelain", "--", str(page)) else git("log", "-1", "--format=%ct", "--", str(page))
    when = datetime.fromtimestamp(int(stamp), timezone.utc) if stamp else datetime.now(timezone.utc)
    return when.strftime("%Y-%m-%dT%H:%M:%SZ")


pages = sorted(SRC.rglob("index.html"), key=lambda p: (len(p.parts), p))
rows = []
for page in pages:
    folder = page.parent.relative_to(SRC).as_posix()
    url = SITE + ("" if folder == "." else folder + "/")
    rows.append(f"  <url><loc>{url}</loc><lastmod>{changed(page)}</lastmod></url>")
(SRC / "sitemap.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n'
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + "\n".join(rows) + "\n</urlset>\n")
print(f"wrote src/sitemap.xml ({len(rows)} pages)")
