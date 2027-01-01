# CLAUDE.md

GitHub Pages repo for **vedapuran.com**. Pages serves `main` / `docs/`.

| Path | What | Built by |
| --- | --- | --- |
| `src/` → `docs/` | Hand-written hub: landing page, app pages for `gita/` and the four Vedas (`rigveda/`, `yajurveda/`, `samaveda/`, `atharvaveda/`) (index, privacy, support), 404 | `rsync` (below) |
| `bhagwadgita/` → `docs/bhagwadgita/` | Hugo site: all 701 verses of the Bhagavad Gita, served at **vedapuran.com/bhagwadgita/** | `./publish.sh` |

`docs/` is build output **and** the deploy: whatever is committed there is live
within a minute or two of a push. There is no CI.

## The hand-written pages (`src/`)

`index.html` (the hub), `rigveda/index.html` (the Rigveda app page) and
`404.html` share one stylesheet, `css/vedapuran.css`: palette and rules are
custom properties at its top. Each work is drawn as a palm-leaf manuscript leaf
(a pothi) carrying its Devanagari name and real opening line. The only
JavaScript is `cookies.js`, and there are no third-party requests until a
visitor accepts Google Analytics.

- **Publish:** edit `src/`, then `rsync -a --exclude .DS_Store src/ docs/` and
  commit. Never use `--delete`: `docs/` also holds `CNAME`, `robots.txt` and
  the Gita build.
- **Analytics:** `cookies.js` asks first, then loads Google Analytics
  (`G-BSX18WJ8FC`). It serves the Gita site too, from `/cookies.js`. What it does
  is described in `privacy/index.html`: change both together. The app policies
  under `gita/privacy/` and `rigveda/privacy/` cover the apps only.
- **Hub leaves:** the Gita leaf opens the website and the Rigveda leaf opens
  its page (`rigveda/`). Each also carries an App Store badge (Gita id
  6808530056, Rigveda id 1480430857). Each leaf's main link is `.stretch`, whose `::after` covers
  the leaf; any second link sits above it. Links can't nest, so never wrap a
  leaf in an `<a>`. Use region-less store URLs (`apps.apple.com/app/...`).
- **Font:** Tiro Devanagari Sanskrit (SIL OFL) is self-hosted as
  `fonts/tiro-sanskrit.woff2` and **subset to the characters these pages use**.
  A letter the file lacks silently falls back to another face, so run
  `python3 tools/cut_font.py` after any copy change.
- **Icons:** the gold lotus from the masthead, on kumkum. `favicon.svg` is the
  source; `favicon.ico` (16/32/48), `icon-96.png` (what Google Search shows),
  `apple-touch-icon.png` (180) and `icon-192/512.png` (full bleed, maskable) are
  rasterised from it. After changing one, raise the `?v=` on its links, or
  browsers and Google keep the old one. The Gita site under `bhagwadgita/`
  keeps its own icon, the app's mark.
- **Sitemap:** run `python3 tools/make_sitemap.py` after adding or changing a
  page. It writes `src/sitemap.xml` with dates from git. The Gita site makes its
  own (`layouts/sitemap.xml`).
- **Structured data:** run `python3 tools/make_structured_data.py` after changing a
  question on a support page or adding an app page. It writes the breadcrumbs, and
  the questions and answers as the page words them.
- **404.html** is served at any missing path, so its URLs are root-absolute.
- **Rigveda page** (`rigveda/index.html`) is the app's marketing page, written
  for **version 2.0** (the SwiftUI rebuild: iPhone, iPad and Mac, iOS 17+).
  Its copy follows the app repo's `design/appstore/description.txt`. Its
  screens are the raw captures from that repo's
  `design/screenshots/app-screenshots/v5/raw/iphone/`, converted to WebP at
  360 and 720 wide in `img/rigveda/app/`. When a newer store set lands, take
  its raw captures, not the captioned store frames.
- **Yajurveda, Samaveda and Atharvaveda pages** follow the Rigveda page. Their
  apps are not on the App Store yet: the hub leaves and the pages say so in a
  `.soon` line. When one goes on sale, put the badge and the `apple-itunes-app`,
  `al:ios` and `installUrl` entries in, as on the Rigveda page. Their screens are
  the raw captures in each app repo's `appstore/screenshots/v1/raw/`.
- **Two pages** show only on an open iPhone Duo, or on another iPhone held
  sideways if turned on in Settings. iPad and Mac always show one page: never
  say otherwise. The Duo pictures are real captures from `raw/duo/`.
  Each app page has a section that stays in place while its four theme
  pictures change on scroll (`.themes` in `vedapuran.css`); browsers without
  scroll-driven animation, and readers who ask for less motion, see them in a
  row. When a screen in the apps changes, replace its pictures here and in the
  link previews (`img/*-ios-ipad-mac-app.jpg`), and raise their `?v=`.
- **Wording:** formal, professional English in complete sentences. No slogans,
  chatty phrases, jargon or contractions. Write "please contact us", not "write
  to me". For offline use: "available without an internet connection". For
  privacy: "No signup, no tracking, always on your device".
- **Review after each pass:** after every change to the site, read all the text
  on each changed page again, including titles, descriptions, picture
  descriptions and the cookie notice. Correct anything informal, unclear or
  untrue before showing it or publishing it.
- **Google check:** every time, before publishing or when a review is
  requested, first get the latest version of Google's `modern-web-guidance` skill
  (`claude plugin update modern-web-guidance@googlechrome`, and always call its
  tool as `npx -y modern-web-guidance@latest`), then run it on `src/`: its
  `legacy-scan`, and the guides for anything that changed. Then run Lighthouse
  on the changed pages from a local server. Fix what they find. When publishing, copy to
  `docs/` and push only after that.
- **Silent features:** the flower that marks a mantra also found in the Rig Veda
  is never mentioned on the site.
- `rigveda/support.html` and `rigveda/privacy.html` only redirect to the
  `support/` and `privacy/` folders: old App Store links still use them.
- **Contact:** the public address is contact@vedapuran.com on every page. Never
  put a personal name or address on the site.

---

## The Gita site (`bhagwadgita/`)

Moved here in December 2026 from the `bhagavad-gita` repo, which still holds the
SwiftUI app. It used to be served at the root of `bhagwadgita.info`; that domain
is not being renewed.

### It lives under a path, not at a domain root

`baseURL = "https://vedapuran.com/bhagwadgita/"` and
`publishDir = "../docs/bhagwadgita"`. Everything that names a URL must carry the
`/bhagwadgita/` prefix, and the ways to lose it are subtle:

- **`relURL` ignores a leading slash.** `"/chapter-1/" | relURL` gives
  `/chapter-1/`, which is a 404. Write `"chapter-1/" | relURL`, or use
  `.RelPermalink` / `.Permalink`.
- **`main.js` is fingerprinted, not templated**, so it can't call `relURL`.
  `baseof.html` passes the base on the script tag (`data-base`), and the JS reads
  it once as `BASE` from `document.currentScript`. Build every verse URL in JS as
  `BASE + "chapter-…"`, never `"/chapter-…"`.
- **CSS `url()`s are relative** (`../fonts/…`): the stylesheet publishes to
  `<base>/css/`.
- **`robots.txt` only counts at the domain root.** Hugo's own
  `docs/bhagwadgita/robots.txt` is ignored by crawlers. The sitemap is announced
  in the hub's `docs/robots.txt` instead.
- Pages uses only the root `docs/404.html`; the Gita's own 404 is never served.
- There must be **no `CNAME` under `bhagwadgita/static/`**. Hugo would copy it to
  `docs/bhagwadgita/CNAME`, where it does nothing, and it would mislead whoever
  reads it. The domain lives in `docs/CNAME`.

After any template or JS change, check that nothing escapes the prefix:

```bash
grep -rhoE '(href|src|action)="?/[^/"][^" >]*' --include='*.html' docs/bhagwadgita \
  | grep -vE '^[a-z]+="?/bhagwadgita/' | sort | uniq -c
```

The output should be empty.

### Layout

```
bhagwadgita/
  config.toml          baseURL, publishDir
  content/chapter-N/   sutra-M.md, one per verse (701); generated, don't hand-edit
  data/chapters.toml   chapter names
  themes/book/         vendored theme (not a submodule)
    layouts/           baseof, single (verse), list (chapter), index (home), partials
    assets/            css/main.css, js/main.js, through minify + fingerprint
    static/            og/ share cards, fonts, favicons, krishna art
  main.py              srimad.csv + enriched.sqlite -> content/
  srimad.csv           scraped source text
  enriched.sqlite      translations, meanings, word-by-word (made by the app repo's enrich.py)
  tools/build_db.py    normalize / align_transliteration, shared with main.py
  tools/make_og_images.py  per-verse 1200x630 share cards
```

### Commands

```bash
./publish.sh                        # build, commit everything, push main (= deploy)
cd bhagwadgita && hugo server -D    # preview at localhost:1313/bhagwadgita/
cd bhagwadgita && python3 main.py   # regenerate content/ (offline, no venv needed)
```

To preview the whole site the way Pages serves it (hub plus Gita), build, then
run `python3 -m http.server` from `docs/`.

### Content model and gotchas

- Front matter `chapter` and `sutra` are **ints**. The templates select with
  `where site.RegularPages "Params.chapter" $n`. Never use `GroupByParam`: it
  silently returns zero groups for int params.
- `main.py` overwrites all of `content/`. Fix `srimad.csv`, the database or
  `main.py`, never a verse file.
- The heading "English Translation By Swami  Sivananda" has **two spaces**, and
  that matters: `main.js` maps headings to the gear-menu switches by exact text.
- The shloka and transliteration use `{{< lines >}}` (where a line breaks is
  part of the verse). Translations are fenced blocks that may re-wrap.
- `sideNav.html` is `partialCached` with no variant, so it is shared by all 742
  pages and must not reference the current page. The highlight is applied by
  `main.js` from `location.pathname`.
- The drawer animates `transform`, never `width`. It sits at `left: 0` under the
  rail and clears it with `padding-left`.
- Hugo never deletes stale files from `docs/bhagwadgita/`. Remove leftovers by
  hand: stale output is still served.
- Analytics comes from the hub's `/cookies.js` (`partials/analytics.html`), not
  from Hugo's `googleAnalytics` setting.

### Share cards

```bash
python3 -m venv .venv && .venv/bin/pip install Pillow
cd bhagwadgita && ../.venv/bin/python tools/make_og_images.py   # 702 cards
```

Pillow must have Raqm (`PIL.features.check("raqm")`), or Devanagari conjuncts
break; the script refuses to run without it. Fonts come from macOS system paths.
The card footer prints `SITE` (`vedapuran.com/bhagwadgita`).

### Shared with the app repo

`srimad.csv`, `enriched.sqlite` and `tools/build_db.py` are **copies** of the
ones in the `bhagavad-gita` repo, where the app and `enrich.py` live. When the
enrichment there grows, copy `enriched.sqlite` across and rerun `main.py`.
Don't grow a third version of `build_db.normalize`. Copy the file over.

## Working here

- Never run a command that prints nothing. Pipe a long job through something
  that shows progress.
- macOS has no `timeout` command.
