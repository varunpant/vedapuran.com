/*
 * Bhagavad Gita Reader — Mere-Bible-inspired controls, Vedapuran themes,
 * touch swipe navigation, keyboard shortcuts, and verse-detail presets.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "VERSE";
  var THEME_KEY = "gita:theme";
  var SIZE_KEY = "gita:size";
  var PART_KEY = "gita:parts";
  var BOOKMARK_KEY = "gita:bookmarks";
  var LANG_KEY = "gita:lang";
  var root = document.documentElement;
  var BASE = (document.currentScript && document.currentScript.dataset.base) || "/";
  var CHAPTER_LENGTHS = [47, 72, 43, 42, 29, 47, 30, 28, 34, 42, 55, 20, 34, 27, 20, 24, 28, 78];
  var currentLang = stored(LANG_KEY, "en") === "hi" ? "hi" : "en";

  function toDeva(val) {
    return String(val).replace(/[0-9]/g, function (d) {
      return "\u0966\u0967\u0968\u0969\u096a\u096b\u096c\u096d\u096e\u096f"[parseInt(d, 10)];
    });
  }

  function stored(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
  }

  function remember(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }

  function parseVerse(path) {
    var m = /\/chapter-(\d+)\/sutra-(\d+)/.exec(path || "");
    return m ? { chapter: m[1], sutra: m[2] } : null;
  }

  /* ---------- panel manager (only one popover open at a time) ------- */

  var PANEL_IDS = ["appearance", "settings", "jump", "bookmarks"];

  function setPanel(id, open, fromDock) {
    for (var i = 0; i < PANEL_IDS.length; i++) {
      var pid = PANEL_IDS[i];
      var el = document.getElementById(pid);
      var shouldOpen = pid === id && open;
      if (el) {
        el.hidden = !shouldOpen;
        if (shouldOpen) {
          el.classList.toggle("panel--dock", !!fromDock);
        }
      }
      var btns = document.querySelectorAll("[data-" + pid + "-toggle]");
      for (var b = 0; b < btns.length; b++) {
        btns[b].setAttribute("aria-expanded", shouldOpen ? "true" : "false");
      }
      if (shouldOpen && pid === "jump" && el) {
        var inp = el.querySelector("input");
        if (inp) inp.focus();
      }
      if (shouldOpen && pid === "bookmarks") {
        renderBookmarks();
      }
    }
  }

  function closeAllPanels() {
    setPanel("", false, false);
  }

  for (var p = 0; p < PANEL_IDS.length; p++) {
    (function (pid) {
      var btns = document.querySelectorAll("[data-" + pid + "-toggle]");
      for (var b = 0; b < btns.length; b++) {
        btns[b].addEventListener("click", function (e) {
          e.stopPropagation();
          var el = document.getElementById(pid);
          if (!el) return;
          if (root.classList.contains("nav-open")) setNav(false);
          var fromDock = !!(this.closest && this.closest(".reader-dock"));
          setPanel(pid, el.hidden, fromDock);
        });
      }
    })(PANEL_IDS[p]);
  }

  var crosses = document.querySelectorAll("[data-close-panel]");
  for (var x = 0; x < crosses.length; x++) {
    crosses[x].addEventListener("click", function () {
      closeAllPanels();
    });
  }

  document.addEventListener("click", function (e) {
    for (var i = 0; i < PANEL_IDS.length; i++) {
      var el = document.getElementById(PANEL_IDS[i]);
      if (el && !el.hidden && !el.contains(e.target)) {
        closeAllPanels();
        break;
      }
    }
  });

  /* ---------- chapter & verse drawer -------------------------------- */

  var toggles = document.querySelectorAll("[data-nav-toggle]");
  var closers = document.querySelectorAll("[data-nav-close]");
  var backdrop = document.querySelector(".nav-backdrop");
  var nav = document.getElementById("sidenav");

  function setNav(open) {
    if (open) closeAllPanels();
    root.classList.toggle("nav-open", open);
    if (backdrop) backdrop.hidden = !open;
    for (var i = 0; i < toggles.length; i++) {
      toggles[i].setAttribute("aria-expanded", open ? "true" : "false");
    }
    if (open && nav) {
      var current = nav.querySelector(".verse.is-current");
      if (current) {
        setTimeout(function () { current.scrollIntoView({ block: "center" }); }, 60);
      }
    }
  }

  for (var t = 0; t < toggles.length; t++) {
    toggles[t].addEventListener("click", function (e) {
      e.stopPropagation();
      setNav(!root.classList.contains("nav-open"));
    });
  }
  for (var c = 0; c < closers.length; c++) {
    closers[c].addEventListener("click", function () { setNav(false); });
  }

  /* ---------- highlight + open current chapter in drawer ------------ */

  var here = parseVerse(location.pathname);
  if (nav && here) {
    var link = nav.querySelector('.verse[data-chapter="' + here.chapter + '"][data-sutra="' + here.sutra + '"]');
    if (link) {
      link.classList.add("is-current");
      link.setAttribute("aria-current", "page");
    }
    var chapter = nav.querySelector('.chapter[data-chapter="' + here.chapter + '"]');
    if (chapter) {
      chapter.open = true;
      chapter.classList.add("is-current-chapter");
    }
  }

  var chapters = nav ? nav.querySelectorAll(".chapter") : [];
  for (var d = 0; d < chapters.length; d++) {
    chapters[d].addEventListener("toggle", function () {
      if (!this.open) return;
      for (var j = 0; j < chapters.length; j++) {
        if (chapters[j] !== this) chapters[j].open = false;
      }
    });
  }

  /* ---------- remember reading position ----------------------------- */

  if (here) {
    remember(STORAGE_KEY, here.chapter + "," + here.sutra);
  }

  var resume = document.querySelector("[data-resume]");
  function updateResumeLink() {
    if (!resume || here) return;
    var saved = stored(STORAGE_KEY, "");
    if (saved && /^\d+,\d+$/.test(saved)) {
      var parts = saved.split(",");
      var a = resume.matches("[data-resume-link]") ? resume : resume.querySelector("[data-resume-link]");
      a.href = BASE + "chapter-" + parts[0] + "/sutra-" + parts[1] + "/";
      a.textContent = currentLang === "hi"
        ? "\u092a\u0922\u093c\u0928\u093e \u091c\u093e\u0930\u0940 \u0930\u0916\u0947\u0902 \u2014 " + toDeva(parts[0]) + "." + toDeva(parts[1])
        : "Continue reading \u2014 " + parts[0] + "." + parts[1];
      resume.hidden = false;
    }
  }
  updateResumeLink();

  /* ---------- theme & typography controls --------------------------- */

  var THEME_COLORS = {
    vedapuran: "#5B1616",
    sepia: "#F2E5C6",
    light: "#F5F1E8",
    dark: "#120E0D"
  };

  function applyTheme(name) {
    var theme = name in THEME_COLORS ? name : "vedapuran";
    if (theme === "vedapuran") {
      root.removeAttribute("data-theme");
    } else {
      root.setAttribute("data-theme", theme);
    }
    remember(THEME_KEY, theme);
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", THEME_COLORS[theme]);
    var swatches = document.querySelectorAll("[data-set-theme]");
    for (var i = 0; i < swatches.length; i++) {
      swatches[i].setAttribute("aria-pressed", swatches[i].getAttribute("data-set-theme") === theme ? "true" : "false");
    }
  }

  function applySize(scale) {
    var val = scale || "1";
    root.style.setProperty("--read-scale", val);
    remember(SIZE_KEY, val);
    var btns = document.querySelectorAll("[data-set-size]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", btns[i].getAttribute("data-set-size") === val ? "true" : "false");
    }
  }

  applyTheme(stored(THEME_KEY, "vedapuran"));
  applySize(stored(SIZE_KEY, "1"));

  var themeBtns = document.querySelectorAll("[data-set-theme]");
  for (var tb = 0; tb < themeBtns.length; tb++) {
    themeBtns[tb].addEventListener("click", function () {
      applyTheme(this.getAttribute("data-set-theme"));
    });
  }

  var sizeBtns = document.querySelectorAll("[data-set-size]");
  for (var sb = 0; sb < sizeBtns.length; sb++) {
    sizeBtns[sb].addEventListener("click", function () {
      applySize(this.getAttribute("data-set-size"));
    });
  }

  /* ---------- go to a verse ----------------------------------------- */

  var jumpForm = document.querySelector("[data-jump-form]");
  var jumpHint = document.querySelector("[data-jump-hint]");
  if (jumpForm) {
    jumpForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var raw = jumpForm.querySelector("input").value.trim();
      var nums = raw.split(/[^0-9]+/).filter(Boolean);
      var ch = parseInt(nums[0], 10);
      var su = parseInt(nums[1], 10);
      var ok = nums.length === 2 && ch >= 1 && ch <= 18 && su >= 1 && su <= CHAPTER_LENGTHS[ch - 1];
      if (!ok) {
        if (jumpHint) {
          jumpHint.textContent = raw
            ? "There is no verse " + raw + " in the Gita."
            : "Enter chapter and verse, like 2.47.";
          jumpHint.className = "jump__hint jump__hint--error";
        }
        return;
      }
      window.location.href = BASE + "chapter-" + ch + "/sutra-" + su + "/";
    });
  }

  /* ---------- verse sections & strict language separation ----------- */

  var PARTS = {
    "Transliteration": { id: "translit", lang: "en", label: "Transliteration" },
    "अनुवाद": { id: "hi-rendering", lang: "hi", label: "सरल अनुवाद" },
    "Translation": { id: "en-rendering", lang: "en", label: "Modern Translation" },
    "Hindi Translation By Swami Ramsukhdas": { id: "hi-translation", lang: "hi", label: "स्वामी रामसुखदास — अनुवाद" },
    "Hindi Commentary By Swami Chinmayananda": { id: "hi-commentary", lang: "hi", label: "स्वामी चिन्मयानन्द — भाष्य" },
    "भावार्थ": { id: "hi-meaning", lang: "hi", label: "भावार्थ" },
    "शब्दार्थ": { id: "hi-words", lang: "hi", label: "शब्दार्थ" },
    "English Translation By Swami  Sivananda": { id: "en-translation", lang: "en", label: "Swami Sivananda" },
    "English Translation By Swami Sivananda": { id: "en-translation", lang: "en", label: "Swami Sivananda" },
    "Meaning": { id: "en-meaning", lang: "en", label: "Meaning" },
    "Word by word": { id: "en-words", lang: "en", label: "Word by word" }
  };

  var LANG_PARTS = {
    en: ["translit", "en-translation", "en-rendering", "en-meaning", "en-words"],
    hi: ["hi-translation", "hi-commentary", "hi-rendering", "hi-meaning", "hi-words"]
  };

  var PART_DEFAULTS = {
    translit: true,
    "hi-rendering": true,
    "en-rendering": true,
    "hi-translation": true,
    "hi-commentary": true,
    "hi-meaning": true,
    "hi-words": false,
    "en-translation": true,
    "en-meaning": true,
    "en-words": false
  };

  function readParts() {
    var chosen = {};
    for (var key in PART_DEFAULTS) chosen[key] = PART_DEFAULTS[key];
    try {
      var savedParts = JSON.parse(localStorage.getItem(PART_KEY) || "{}");
      for (var k in savedParts) {
        if (k in chosen) chosen[k] = !!savedParts[k];
      }
    } catch (e) {}
    return chosen;
  }

  function collectSections(pageEl) {
    var sections = {};
    var headings = pageEl.querySelectorAll(".verse-body > h3");
    for (var i = 0; i < headings.length; i++) {
      var heading = headings[i];
      var key = heading.textContent.trim().replace(/\s+/g, " ");
      var meta = PARTS[heading.textContent.trim()] || PARTS[key];
      if (!meta) continue;
      if (meta.label) heading.textContent = meta.label;
      heading.setAttribute("data-section-lang", meta.lang);
      heading.setAttribute("data-section-id", meta.id);
      if (!sections[meta.id]) sections[meta.id] = { lang: meta.lang, nodes: [] };
      sections[meta.id].nodes.push(heading);

      var node = heading.nextElementSibling;
      while (node && node.tagName !== "H3") {
        node.setAttribute("data-section-lang", meta.lang);
        node.setAttribute("data-section-id", meta.id);
        sections[meta.id].nodes.push(node);
        node = node.nextElementSibling;
      }
    }
    return sections;
  }

  var pageEl = document.querySelector(".verse-page");
  var shlokaHeading = document.querySelector(".shloka-sanctuary h3");
  var chosen = readParts();
  var sections = pageEl ? collectSections(pageEl) : {};

  function syncDockAndBoxes() {
    var boxes = document.querySelectorAll("[data-part]");
    for (var b = 0; b < boxes.length; b++) {
      boxes[b].checked = !!chosen[boxes[b].getAttribute("data-part")];
    }
    var activeKeys = LANG_PARTS[currentLang] || LANG_PARTS.en;
    var enabled = 0;
    for (var i = 0; i < activeKeys.length; i++) {
      if (chosen[activeKeys[i]]) enabled++;
    }
    var cnt = document.querySelector("[data-dock-count]");
    if (cnt) {
      cnt.textContent = currentLang === "hi"
        ? toDeva(enabled) + "/" + toDeva(activeKeys.length)
        : enabled + "/" + activeKeys.length;
    }
  }

  function applyParts() {
    for (var part in sections) {
      var group = sections[part];
      var show = group.lang === currentLang && !!chosen[part];
      for (var i = 0; i < group.nodes.length; i++) {
        group.nodes[i].hidden = !show;
      }
    }
    syncDockAndBoxes();
  }

  function applyLang(lang) {
    currentLang = lang === "hi" ? "hi" : "en";
    root.setAttribute("data-lang", currentLang);
    remember(LANG_KEY, currentLang);

    var langBtns = document.querySelectorAll("[data-set-lang]");
    for (var i = 0; i < langBtns.length; i++) {
      var isActive = langBtns[i].getAttribute("data-set-lang") === currentLang;
      langBtns[i].setAttribute("aria-pressed", isActive ? "true" : "false");
    }

    if (shlokaHeading) {
      shlokaHeading.textContent = currentLang === "hi" ? "मूल श्लोक" : "Sanskrit Shloka";
      shlokaHeading.setAttribute("lang", currentLang === "hi" ? "sa" : "en");
    }

    applyParts();
    updateResumeLink();
    var bmPanel = document.getElementById("bookmarks");
    if (bmPanel && !bmPanel.hidden) renderBookmarks();
  }

  var langSwitchBtns = document.querySelectorAll("[data-set-lang]");
  for (var lb = 0; lb < langSwitchBtns.length; lb++) {
    langSwitchBtns[lb].addEventListener("click", function () {
      applyLang(this.getAttribute("data-set-lang"));
    });
  }

  applyLang(currentLang);

  var boxes = document.querySelectorAll("[data-part]");
  for (var b = 0; b < boxes.length; b++) {
    boxes[b].addEventListener("change", function () {
      chosen[this.getAttribute("data-part")] = this.checked;
      applyParts();
      remember(PART_KEY, JSON.stringify(chosen));
    });
  }

  /* ---------- bookmarks (localStorage, sorted in book order) -------- */

  function readBookmarks() {
    try {
      var arr = JSON.parse(localStorage.getItem(BOOKMARK_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function writeBookmarks(list) {
    list.sort(function (a, b) { return a.ch !== b.ch ? a.ch - b.ch : a.su - b.su; });
    remember(BOOKMARK_KEY, JSON.stringify(list));
  }

  function isBookmarked(list, ch, su) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].ch === ch && list[i].su === su) return true;
    }
    return false;
  }

  var toastEl = null;
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "reader-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("is-visible");
    }, 1800);
  }

  function syncBookmarkButtons() {
    var list = readBookmarks();
    var btns = document.querySelectorAll("[data-bookmark-current]");
    for (var i = 0; i < btns.length; i++) {
      var ch = parseInt(btns[i].getAttribute("data-bm-ch"), 10);
      var su = parseInt(btns[i].getAttribute("data-bm-su"), 10);
      var saved = isBookmarked(list, ch, su);
      btns[i].classList.toggle("is-saved", saved);
      btns[i].setAttribute("aria-pressed", saved ? "true" : "false");
      btns[i].setAttribute("aria-label", saved ? "Remove bookmark for " + ch + "." + su : "Bookmark verse " + ch + "." + su);
    }
  }

  function renderBookmarks() {
    var listEl = document.querySelector("[data-bookmarks-list]");
    var emptyEl = document.querySelector("[data-bookmarks-empty]");
    if (!listEl || !emptyEl) return;
    var list = readBookmarks();
    listEl.innerHTML = "";
    emptyEl.hidden = list.length > 0;
    for (var i = 0; i < list.length; i++) {
      (function (item) {
        var li = document.createElement("li");
        li.className = "bookmarks__item";
        var a = document.createElement("a");
        a.className = "bookmarks__link";
        a.href = BASE + "chapter-" + item.ch + "/sutra-" + item.su + "/";
        var ref = document.createElement("span");
        ref.className = "bookmarks__ref";
        var chLabel = currentLang === "hi" ? (item.chSa || item.chName || "") : (item.chEn || "");
        var refNum = currentLang === "hi" ? (toDeva(item.ch) + "." + toDeva(item.su)) : (item.ch + "." + item.su);
        ref.textContent = refNum + (chLabel ? " \u00b7 " + chLabel : "");
        a.appendChild(ref);
        if (item.sa) {
          var snip = document.createElement("span");
          snip.className = "bookmarks__snip";
          snip.textContent = item.sa;
          a.appendChild(snip);
        }
        var rm = document.createElement("button");
        rm.type = "button";
        rm.className = "bookmarks__rm";
        rm.setAttribute("aria-label", "Remove bookmark " + item.ch + "." + item.su);
        rm.innerHTML = "&times;";
        rm.addEventListener("click", function (e) {
          e.stopPropagation();
          var next = readBookmarks().filter(function (x) { return !(x.ch === item.ch && x.su === item.su); });
          writeBookmarks(next);
          syncBookmarkButtons();
          renderBookmarks();
        });
        li.appendChild(a);
        li.appendChild(rm);
        listEl.appendChild(li);
      })(list[i]);
    }
  }

  var bmBtns = document.querySelectorAll("[data-bookmark-current]");
  for (var bm = 0; bm < bmBtns.length; bm++) {
    bmBtns[bm].addEventListener("click", function (e) {
      e.stopPropagation();
      var ch = parseInt(this.getAttribute("data-bm-ch"), 10);
      var su = parseInt(this.getAttribute("data-bm-su"), 10);
      var chSa = this.getAttribute("data-bm-ch-sa") || "";
      var chEn = this.getAttribute("data-bm-ch-en") || "";
      var list = readBookmarks();
      if (isBookmarked(list, ch, su)) {
        list = list.filter(function (x) { return !(x.ch === ch && x.su === su); });
        writeBookmarks(list);
        showToast(currentLang === "hi"
          ? "बुकमार्क " + toDeva(ch) + "." + toDeva(su) + " हटाया गया"
          : "Removed bookmark " + ch + "." + su);
      } else {
        var code = document.querySelector(".shloka-sanctuary pre.verse-lines code");
        var firstLine = code ? code.textContent.trim().split("\n")[0].trim() : "";
        list.push({ ch: ch, su: su, chSa: chSa, chEn: chEn, sa: firstLine });
        writeBookmarks(list);
        showToast(currentLang === "hi"
          ? "श्लोक " + toDeva(ch) + "." + toDeva(su) + " सहेजा गया"
          : "Bookmarked verse " + ch + "." + su);
      }
      syncBookmarkButtons();
      renderBookmarks();
    });
  }

  syncBookmarkButtons();

  /* ---------- horizontal touch swipe + keyboard navigation ---------- */

  var swipeStage = document.querySelector("[data-swipe-stage]");
  var prevUrl = swipeStage ? swipeStage.getAttribute("data-prev-url") : "";
  var nextUrl = swipeStage ? swipeStage.getAttribute("data-next-url") : "";

  if (swipeStage && pageEl && (prevUrl || nextUrl)) {
    var startX = 0;
    var startY = 0;
    var dx = 0;
    var locked = null; /* "h" | "v" | null */
    var prevHint = swipeStage.querySelector(".swipe-hint--prev");
    var nextHint = swipeStage.querySelector(".swipe-hint--next");

    swipeStage.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) return;
      if (root.classList.contains("nav-open")) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      dx = 0;
      locked = null;
      pageEl.classList.remove("is-sliding");
    }, { passive: true });

    swipeStage.addEventListener("touchmove", function (e) {
      if (e.touches.length !== 1 || locked === "v") return;
      var curX = e.touches[0].clientX - startX;
      var curY = e.touches[0].clientY - startY;

      if (locked === null) {
        if (Math.abs(curX) < 14 && Math.abs(curY) < 14) return;
        if (Math.abs(curX) > Math.abs(curY) * 1.35) {
          locked = "h";
        } else {
          locked = "v";
          return;
        }
      }

      /* Resist when there is no page in that direction. */
      if ((curX > 0 && !prevUrl) || (curX < 0 && !nextUrl)) {
        dx = curX * 0.18;
      } else {
        dx = Math.max(-140, Math.min(140, curX * 0.55));
      }

      pageEl.style.transform = "translate3d(" + dx + "px, 0, 0)";
      if (prevHint) prevHint.style.opacity = curX > 24 && prevUrl ? Math.min(1, curX / 90) : 0;
      if (nextHint) nextHint.style.opacity = curX < -24 && nextUrl ? Math.min(1, -curX / 90) : 0;
    }, { passive: true });

    function finishSwipe() {
      if (locked !== "h") return;
      var threshold = 52;
      pageEl.classList.add("is-sliding");
      if (dx > threshold && prevUrl) {
        pageEl.style.transform = "translate3d(42%, 0, 0)";
        pageEl.style.opacity = "0";
        setTimeout(function () { window.location.href = prevUrl; }, 160);
      } else if (dx < -threshold && nextUrl) {
        pageEl.style.transform = "translate3d(-42%, 0, 0)";
        pageEl.style.opacity = "0";
        setTimeout(function () { window.location.href = nextUrl; }, 160);
      } else {
        pageEl.style.transform = "";
        if (prevHint) prevHint.style.opacity = 0;
        if (nextHint) nextHint.style.opacity = 0;
      }
      locked = null;
      dx = 0;
    }

    swipeStage.addEventListener("touchend", finishSwipe, { passive: true });
    swipeStage.addEventListener("touchcancel", finishSwipe, { passive: true });
  }

  /* ---------- auto-hide reader chrome on inactivity (2 min) --------- */

  if (pageEl) {
    var IDLE_MS = 120000; /* 2 minutes of inactivity */
    var idleTimer = null;

    function anyOverlayOpen() {
      if (root.classList.contains("nav-open")) return true;
      for (var i = 0; i < PANEL_IDS.length; i++) {
        var el = document.getElementById(PANEL_IDS[i]);
        if (el && !el.hidden) return true;
      }
      return false;
    }

    function wakeChrome() {
      if (root.classList.contains("is-idle")) {
        root.classList.remove("is-idle");
      }
      clearTimeout(idleTimer);
      idleTimer = setTimeout(function () {
        if (!anyOverlayOpen()) root.classList.add("is-idle");
      }, IDLE_MS);
    }

    var wakeEvents = ["pointerdown", "pointermove", "touchstart", "scroll", "keydown", "wheel"];
    for (var w = 0; w < wakeEvents.length; w++) {
      window.addEventListener(wakeEvents[w], wakeChrome, { passive: true });
    }
    wakeChrome();
  }

  /* Keyboard shortcuts: Escape closes modals, Left/Right turn verses, 'g' jumps. */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (root.classList.contains("nav-open")) setNav(false);
      closeAllPanels();
      return;
    }
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === "ArrowLeft" && prevUrl) {
      window.location.href = prevUrl;
    } else if (e.key === "ArrowRight" && nextUrl) {
      window.location.href = nextUrl;
    } else if (e.key === "g" || e.key === "G") {
      e.preventDefault();
      setPanel("jump", true);
    }
  });
})();
