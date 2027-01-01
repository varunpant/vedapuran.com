#!/usr/bin/env python3
"""Write the breadcrumb and FAQ structured data into the app pages.

The questions and answers are read from each support page's own <details>, so
what search engines are told is always what the page says. Run it after changing
a question or adding a page; running it twice changes nothing.

    python3 tools/make_structured_data.py
"""
import html
import json
import re
from pathlib import Path

SITE = "https://vedapuran.com/"
SRC = Path(__file__).resolve().parent.parent / "src"
APPS = {"gita": "Bhagavad Gita", "rigveda": "Rigveda", "yajurveda": "Yajurveda",
        "samaveda": "Samaveda", "atharvaveda": "Atharvaveda"}
PARTS = {"": None, "support/": "Support", "privacy/": "Privacy policy"}
BLOCK = re.compile(r'\n  <script type="application/ld\+json" data-made-by="make_structured_data">.*?</script>', re.S)


def plain(fragment):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", "", fragment)).split())


def breadcrumbs(app, part):
    trail = [("Vedapuran", SITE), (APPS[app], f"{SITE}{app}/")]
    if part:
        trail.append((PARTS[part], f"{SITE}{app}/{part}"))
    return {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i, "name": name, "item": url}
        for i, (name, url) in enumerate(trail, 1)]}


def faq(page):
    pairs = re.findall(r"<details>\s*<summary>(.*?)</summary>(.*?)</details>", page, re.S)
    assert len(pairs) == page.count("<summary"), "a question was not read"
    return {"@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": plain(q),
         "acceptedAnswer": {"@type": "Answer", "text": plain(a)}} for q, a in pairs]}


for app in APPS:
    for part in PARTS:
        path = SRC / app / part / "index.html"
        page = BLOCK.sub("", path.read_text(encoding="utf-8"))
        graph = [breadcrumbs(app, part)] + ([faq(page)] if part == "support/" else [])
        data = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, indent=2)
        data = data.replace("</", "<\\/").replace("\n", "\n  ")
        block = f'\n  <script type="application/ld+json" data-made-by="make_structured_data">\n  {data}\n  </script>'
        page = page.replace("\n</head>", block + "\n</head>", 1)
        path.write_text(page, encoding="utf-8")
        print(path.relative_to(SRC), len(graph), "entries")
