/*
 * Bhagavad Gita Reader — Mere-Bible-inspired controls, Vedapuran themes,
 * lazy 701-verse drawer, 5-second circular reading progress tracker,
 * pure Hindi/English toggle, touch swipe navigation, and bookmarks.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "VERSE";
  var THEME_KEY = "gita:theme";
  var SIZE_KEY = "gita:size";
  var PART_KEY = "gita:parts:v2";
  var BOOKMARK_KEY = "gita:bookmarks";
  var LANG_KEY = "gita:lang";
  var READ_KEY = "gita:read";

  var root = document.documentElement;
  var BASE = (document.currentScript && document.currentScript.dataset.base) || "/";
  var CHAPTER_LENGTHS = [47, 72, 43, 42, 29, 47, 30, 28, 34, 42, 55, 20, 34, 27, 20, 24, 28, 78];
  var TOTAL_VERSES = 701;
  var READ_DELAY_MS = 5000;

  var HDR_CIRC = 91.11;   /* 2 * pi * 14.5 */
  var PANEL_CIRC = 314.16; /* 2 * pi * 50   */
  var CH_CIRC = 97.39;    /* 2 * pi * 15.5 */
  var VERSE_CIRC = 87.96; /* 2 * pi * 14   */

  function stored(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
  }

  function remember(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }

  function parseVerse(path) {
    var m = /\/chapter-(\d+)\/sutra-(\d+)/.exec(path || "");
    return m ? { chapter: parseInt(m[1], 10), sutra: parseInt(m[2], 10) } : null;
  }

  function toDeva(val) {
    return String(val).replace(/[0-9]/g, function (d) {
      return "\u0966\u0967\u0968\u0969\u096a\u096b\u096c\u096d\u096e\u096f"[parseInt(d, 10)];
    });
  }

  function fmtNum(val) {
    return currentLang === "hi" ? toDeva(val) : String(val);
  }

  var currentLang = stored(LANG_KEY, "en") === "hi" ? "hi" : "en";
  var here = parseVerse(location.pathname);

  /* ---------- toast notifications (always centered) ----------------- */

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
    }, 2200);
  }

  /* ---------- reading progress (localStorage + 5s timer + rings) ---- */

  function readSetFromStorage() {
    var set = {};
    try {
      var arr = JSON.parse(localStorage.getItem(READ_KEY) || "[]");
      if (Array.isArray(arr)) {
        for (var i = 0; i < arr.length; i++) {
          if (typeof arr[i] === "string") set[arr[i]] = true;
        }
      }
    } catch (e) {}
    return set;
  }

  var readSet = readSetFromStorage();

  function persistReadSet() {
    var keys = Object.keys(readSet);
    keys.sort(function (a, b) {
      var pa = a.split("."), pb = b.split(".");
      var ca = parseInt(pa[0], 10), cb = parseInt(pb[0], 10);
      return ca !== cb ? ca - cb : parseInt(pa[1], 10) - parseInt(pb[1], 10);
    });
    remember(READ_KEY, JSON.stringify(keys));
  }

  function isVerseRead(ch, su) {
    return !!readSet[ch + "." + su];
  }

  function countChapterRead(ch) {
    var prefix = ch + ".";
    var n = 0;
    for (var k in readSet) {
      if (k.indexOf(prefix) === 0) n++;
    }
    return n;
  }

  function totalReadCount() {
    return Object.keys(readSet).length;
  }

  function syncProgressUI() {
    var count = totalReadCount();
    var frac = Math.min(1, count / TOTAL_VERSES);
    var pct = count > 0 && frac < 0.01 ? 1 : Math.round(frac * 100);

    /* Top-right header circular ring */
    var hdrArc = document.querySelector("[data-header-ring-arc]");
    if (hdrArc) hdrArc.style.strokeDashoffset = (HDR_CIRC * (1 - frac)).toFixed(2);
    var hdrTxt = document.querySelector("[data-header-ring-text]");
    if (hdrTxt) hdrTxt.textContent = count === TOTAL_VERSES ? "\u2713" : fmtNum(pct) + "%";

    /* Progress popover large circular ring */
    var panelArc = document.querySelector("[data-panel-ring-arc]");
    if (panelArc) panelArc.style.strokeDashoffset = (PANEL_CIRC * (1 - frac)).toFixed(2);
    var panelPct = document.querySelector("[data-panel-ring-pct]");
    if (panelPct) panelPct.textContent = fmtNum(pct) + "%";
    var panelCnt = document.querySelector("[data-panel-ring-count]");
    if (panelCnt) {
      panelCnt.textContent = fmtNum(count) + " / " + fmtNum(TOTAL_VERSES);
    }

    /* Drawer overall progress bar */
    var navTxt = document.querySelector("[data-nav-progress-text]");
    if (navTxt) {
      navTxt.textContent = currentLang === "hi"
        ? fmtNum(count) + " / " + fmtNum(TOTAL_VERSES) + " श्लोक पढ़े गए"
        : count + " / " + TOTAL_VERSES + " verses read";
    }
    var navFill = document.querySelector("[data-nav-progress-fill]");
    if (navFill) navFill.style.width = (frac * 100).toFixed(1) + "%";

    /* Per-chapter rings & counts inside drawer */
    for (var ch = 1; ch <= 18; ch++) {
      var chTotal = CHAPTER_LENGTHS[ch - 1];
      var chRead = countChapterRead(ch);
      var chFrac = chTotal > 0 ? chRead / chTotal : 0;
      var ring = document.querySelector('[data-ch-ring="' + ch + '"]');
      if (ring) ring.style.strokeDashoffset = (CH_CIRC * (1 - chFrac)).toFixed(2);
      var cntEl = document.querySelector('[data-ch-count="' + ch + '"]');
      if (cntEl) {
        cntEl.textContent = chRead > 0
          ? fmtNum(chRead) + "/" + fmtNum(chTotal)
          : fmtNum(chTotal);
        cntEl.classList.toggle("is-complete", chRead >= chTotal);
      }
    }

    /* Reset button visibility */
    var resetBtn = document.querySelector("[data-reset-progress]");
    if (resetBtn) resetBtn.hidden = count === 0;

    /* Current verse status inside #progress panel & shloka sanctuary */
    var chInfo = document.querySelector("[data-panel-chapter]");
    var curToggle = document.querySelector("[data-toggle-current-read]");
    var shlokaReadBtn = document.querySelector("[data-read-current]");
    if (here) {
      var curRead = isVerseRead(here.chapter, here.sutra);
      var cTotal = CHAPTER_LENGTHS[here.chapter - 1];
      var cRead = countChapterRead(here.chapter);
      if (chInfo) {
        chInfo.hidden = false;
        chInfo.textContent = currentLang === "hi"
          ? "अध्याय " + fmtNum(here.chapter) + " · " + fmtNum(cRead) + " / " + fmtNum(cTotal) + " पढ़े गए"
          : "Chapter " + here.chapter + " \u00b7 " + cRead + " of " + cTotal + " read";
      }
      if (curToggle) {
        curToggle.hidden = false;
        curToggle.classList.toggle("is-read", curRead);
        curToggle.textContent = curRead
          ? (currentLang === "hi" ? "\u2713 श्लोक " + fmtNum(here.chapter) + "." + fmtNum(here.sutra) + " पढ़ा गया (हटाएँ)" : "\u2713 Verse " + here.chapter + "." + here.sutra + " read (undo)")
          : (currentLang === "hi" ? "श्लोक " + fmtNum(here.chapter) + "." + fmtNum(here.sutra) + " पढ़ा हुआ चिह्नित करें" : "Mark verse " + here.chapter + "." + here.sutra + " as read");
      }
      if (shlokaReadBtn) {
        shlokaReadBtn.classList.toggle("is-read", curRead);
        shlokaReadBtn.setAttribute("aria-pressed", curRead ? "true" : "false");
        shlokaReadBtn.setAttribute("aria-label", curRead
          ? "Verse " + here.chapter + "." + here.sutra + " marked as read. Activate to undo."
          : "Reading verse " + here.chapter + "." + here.sutra + ". Marks as read after 5 seconds.");
        var vArc = shlokaReadBtn.querySelector("[data-verse-ring-arc]");
        if (vArc && curRead) vArc.style.strokeDashoffset = "0";
      }
    }

    /* Highlight read verse chips on directory / chapter pages & already-built drawer grids */
    var chips = document.querySelectorAll("[data-verse-key]");
    for (var j = 0; j < chips.length; j++) {
      chips[j].classList.toggle("is-read", !!readSet[chips[j].getAttribute("data-verse-key")]);
    }
  }

  function setVerseRead(ch, su, read, silent) {
    var key = ch + "." + su;
    if (read) {
      readSet[key] = true;
    } else {
      delete readSet[key];
    }
    persistReadSet();
    syncProgressUI();
    if (!silent) {
      showToast(read
        ? (currentLang === "hi" ? "श्लोक " + fmtNum(ch) + "." + fmtNum(su) + " पढ़ा गया" : "Verse " + ch + "." + su + " marked as read")
        : (currentLang === "hi" ? "श्लोक " + fmtNum(ch) + "." + fmtNum(su) + " अपठित चिह्नित" : "Verse " + ch + "." + su + " marked unread"));
    }
  }

  /* 5-second visibility-aware auto-read timer with smooth circular ring animation */
  var readTimerCanceled = false;
  var readRafId = null;

  function stopAutoReadTimer() {
    readTimerCanceled = true;
    if (readRafId) {
      cancelAnimationFrame(readRafId);
      readRafId = null;
    }
  }

  if (here && !isVerseRead(here.chapter, here.sutra)) {
    var verseArc = document.querySelector("[data-verse-ring-arc]");
    var elapsed = 0;
    var lastTick = performance.now();

    function stepReadTimer(now) {
      if (readTimerCanceled || isVerseRead(here.chapter, here.sutra)) return;
      if (document.visibilityState === "visible") {
        elapsed += Math.min(250, Math.max(0, now - lastTick));
        var progress = Math.min(1, elapsed / READ_DELAY_MS);
        if (verseArc) {
          verseArc.style.strokeDashoffset = (VERSE_CIRC * (1 - progress)).toFixed(2);
        }
        if (elapsed >= READ_DELAY_MS) {
          setVerseRead(here.chapter, here.sutra, true, false);
          return;
        }
      }
      lastTick = now;
      readRafId = requestAnimationFrame(stepReadTimer);
    }

    document.addEventListener("visibilitychange", function () {
      lastTick = performance.now();
    });
    readRafId = requestAnimationFrame(stepReadTimer);
  }

  /* Manual toggle on shloka ring or progress popover button */
  function toggleCurrentVerseRead() {
    if (!here) return;
    stopAutoReadTimer();
    var next = !isVerseRead(here.chapter, here.sutra);
    if (!next) {
      var vArc = document.querySelector("[data-verse-ring-arc]");
      if (vArc) vArc.style.strokeDashoffset = String(VERSE_CIRC);
    }
    setVerseRead(here.chapter, here.sutra, next, false);
  }

  var shlokaReadBtnEl = document.querySelector("[data-read-current]");
  if (shlokaReadBtnEl) {
    shlokaReadBtnEl.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleCurrentVerseRead();
    });
  }

  var panelReadToggle = document.querySelector("[data-toggle-current-read]");
  if (panelReadToggle) {
    panelReadToggle.addEventListener("click", function () {
      toggleCurrentVerseRead();
    });
  }

  /* Two-tap reset progress (no intrusive browser confirm dialog) */
  var resetBtnEl = document.querySelector("[data-reset-progress]");
  var resetArmed = false;
  var resetArmTimer = null;
  if (resetBtnEl) {
    resetBtnEl.addEventListener("click", function () {
      if (!resetArmed) {
        resetArmed = true;
        resetBtnEl.classList.add("is-armed");
        resetBtnEl.textContent = currentLang === "hi"
          ? "पुष्टि के लिए पुनः दबाएँ"
          : "Tap again to confirm reset";
        clearTimeout(resetArmTimer);
        resetArmTimer = setTimeout(function () {
          resetArmed = false;
          resetBtnEl.classList.remove("is-armed");
          resetBtnEl.textContent = currentLang === "hi" ? "प्रगति रीसेट करें" : "Reset progress";
        }, 4000);
        return;
      }
      resetArmed = false;
      clearTimeout(resetArmTimer);
      stopAutoReadTimer();
      readSet = {};
      persistReadSet();
      var vArc = document.querySelector("[data-verse-ring-arc]");
      if (vArc) vArc.style.strokeDashoffset = String(VERSE_CIRC);
      resetBtnEl.classList.remove("is-armed");
      resetBtnEl.textContent = currentLang === "hi" ? "प्रगति रीसेट करें" : "Reset progress";
      syncProgressUI();
      showToast(currentLang === "hi" ? "पठन प्रगति रीसेट की गई" : "Reading progress reset");
    });
  }

  /* ---------- panel manager (native Popover API + fallback) --------- */

  var PANEL_IDS = ["appearance", "settings", "bookmarks", "progress"];
  var SUPPORTS_POPOVER = typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");
  var lastPanelTrigger = null;

  function isPanelOpen(el) {
    if (!el) return false;
    return SUPPORTS_POPOVER ? el.matches(":popover-open") : el.classList.contains("is-open");
  }

  function syncPanelAria(pid, isOpen) {
    var btns = document.querySelectorAll("[data-" + pid + "-toggle]");
    for (var b = 0; b < btns.length; b++) {
      btns[b].setAttribute("aria-expanded", isOpen ? "true" : "false");
    }
  }

  if (SUPPORTS_POPOVER) {
    for (var pi = 0; pi < PANEL_IDS.length; pi++) {
      (function (pid) {
        var el = document.getElementById(pid);
        if (!el) return;
        el.addEventListener("toggle", function (e) {
          var opened = e.newState === "open";
          syncPanelAria(pid, opened);
          if (opened && pid === "bookmarks") renderBookmarks();
          if (opened && pid === "progress") syncProgressUI();
        });
      })(PANEL_IDS[pi]);
    }
  }

  function setPanel(id, open, fromDock, triggerEl) {
    if (SUPPORTS_POPOVER) {
      if (!open || !id) {
        for (var i = 0; i < PANEL_IDS.length; i++) {
          var openEl = document.getElementById(PANEL_IDS[i]);
          if (openEl && openEl.matches(":popover-open")) {
            try { openEl.hidePopover(); } catch (e) {}
          }
        }
        return;
      }
      var target = document.getElementById(id);
      if (!target) return;
      if (triggerEl) lastPanelTrigger = triggerEl;
      target.classList.toggle("panel--dock", !!fromDock);
      target.classList.toggle("panel--right", id === "progress" && !fromDock);
      try { target.showPopover(); } catch (e) {}
      return;
    }

    for (var k = 0; k < PANEL_IDS.length; k++) {
      var pid = PANEL_IDS[k];
      var el = document.getElementById(pid);
      var shouldOpen = pid === id && open;
      if (el) {
        el.classList.toggle("is-open", shouldOpen);
        if (shouldOpen) {
          el.classList.toggle("panel--dock", !!fromDock);
          el.classList.toggle("panel--right", pid === "progress" && !fromDock);
        }
      }
      syncPanelAria(pid, shouldOpen);
      if (shouldOpen && pid === "bookmarks") renderBookmarks();
      if (shouldOpen && pid === "progress") syncProgressUI();
    }
  }

  function closeAllPanels(restoreFocus) {
    setPanel("", false, false);
    if (restoreFocus && lastPanelTrigger) {
      lastPanelTrigger.focus({ preventScroll: true });
      lastPanelTrigger = null;
    }
  }

  for (var p = 0; p < PANEL_IDS.length; p++) {
    (function (pid) {
      var btns = document.querySelectorAll("[data-" + pid + "-toggle]");
      for (var b = 0; b < btns.length; b++) {
        btns[b].addEventListener("click", function (e) {
          var el = document.getElementById(pid);
          if (!el) return;
          if (root.classList.contains("nav-open")) setNav(false);
          var fromDock = !!(this.closest && this.closest(".reader-dock"));
          if (SUPPORTS_POPOVER) {
            /* Positioning classes before native popovertarget toggles the popover */
            el.classList.toggle("panel--dock", fromDock);
            el.classList.toggle("panel--right", pid === "progress" && !fromDock);
            lastPanelTrigger = this;
          } else {
            e.stopPropagation();
            setPanel(pid, !isPanelOpen(el), fromDock, this);
          }
        });
      }
    })(PANEL_IDS[p]);
  }

  if (!SUPPORTS_POPOVER) {
    var crosses = document.querySelectorAll("[data-close-panel]");
    for (var x = 0; x < crosses.length; x++) {
      crosses[x].addEventListener("click", function () {
        closeAllPanels(true);
      });
    }
    document.addEventListener("click", function (e) {
      for (var i = 0; i < PANEL_IDS.length; i++) {
        var el = document.getElementById(PANEL_IDS[i]);
        if (isPanelOpen(el) && !el.contains(e.target)) {
          closeAllPanels(false);
          break;
        }
      }
    });
  }

  /* ---------- Mere-Bible-style left drawer + lazy 701-verse grid ---- */

  var toggles = document.querySelectorAll("[data-nav-toggle]");
  var closers = document.querySelectorAll("[data-nav-close]");
  var backdrop = document.querySelector(".nav-backdrop");
  var nav = document.getElementById("sidenav");
  var lastNavTrigger = null;

  function populateChapterGrid(chapterEl) {
    var grid = chapterEl.querySelector("[data-verse-grid]");
    if (!grid || grid.dataset.built === "1") return;
    var ch = parseInt(grid.getAttribute("data-verse-grid"), 10);
    var count = parseInt(grid.getAttribute("data-count"), 10) || CHAPTER_LENGTHS[ch - 1] || 0;
    var frag = document.createDocumentFragment();
    for (var s = 1; s <= count; s++) {
      var a = document.createElement("a");
      var key = ch + "." + s;
      a.className = "verse";
      a.href = BASE + "chapter-" + ch + "/sutra-" + s + "/";
      a.setAttribute("data-chapter", String(ch));
      a.setAttribute("data-sutra", String(s));
      a.setAttribute("data-verse-key", key);
      a.title = "Verse " + key;
      a.textContent = String(s);
      if (here && here.chapter === ch && here.sutra === s) {
        a.classList.add("is-current");
        a.setAttribute("aria-current", "page");
      }
      if (readSet[key]) a.classList.add("is-read");
      frag.appendChild(a);
    }
    grid.replaceChildren(frag);
    grid.dataset.built = "1";
  }

  function setNavTab(tabName) {
    if (!nav) return;
    var tabs = nav.querySelectorAll("[data-nav-tab]");
    var panels = nav.querySelectorAll("[data-nav-panel]");
    for (var i = 0; i < tabs.length; i++) {
      var active = tabs[i].getAttribute("data-nav-tab") === tabName;
      tabs[i].classList.toggle("is-active", active);
      tabs[i].setAttribute("aria-selected", active ? "true" : "false");
      if (active) {
        tabs[i].setAttribute("focusgroupstart", "");
      } else {
        tabs[i].removeAttribute("focusgroupstart");
      }
    }
    for (var j = 0; j < panels.length; j++) {
      panels[j].hidden = panels[j].getAttribute("data-nav-panel") !== tabName;
    }
    if (tabName === "bookmarks") renderBookmarks();
  }

  if (nav) {
    var navTabBtns = nav.querySelectorAll("[data-nav-tab]");
    for (var nt = 0; nt < navTabBtns.length; nt++) {
      navTabBtns[nt].addEventListener("click", function () {
        setNavTab(this.getAttribute("data-nav-tab"));
      });
    }
    var navTabList = nav.querySelector(".sidenav__tabs");
    if (navTabList && !Object.hasOwn(HTMLElement.prototype, "focusGroup")) {
      navTabList.addEventListener("keydown", function (e) {
        var idx = Array.prototype.indexOf.call(navTabBtns, document.activeElement);
        if (idx === -1) return;
        var nextIdx = -1;
        if (e.key === "ArrowRight") nextIdx = (idx + 1) % navTabBtns.length;
        else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + navTabBtns.length) % navTabBtns.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = navTabBtns.length - 1;
        if (nextIdx !== -1) {
          e.preventDefault();
          e.stopPropagation();
          navTabBtns[nextIdx].focus();
          setNavTab(navTabBtns[nextIdx].getAttribute("data-nav-tab"));
        }
      });
    }
  }

  var backgroundLandmarks = document.querySelectorAll("header.header, nav.rail, main#content, footer.footer, nav.reader-dock, .side-nav");

  function setNav(open, triggerEl) {
    if (open) {
      closeAllPanels(false);
      if (triggerEl) lastNavTrigger = triggerEl;
      syncProgressUI();
      if (nav && here) {
        var curCh = nav.querySelector('.chapter[data-chapter="' + here.chapter + '"]');
        if (curCh) {
          populateChapterGrid(curCh);
          curCh.open = true;
          curCh.classList.add("is-current-chapter");
        }
      }
    }
    root.classList.toggle("nav-open", open);
    if (nav) {
      nav.setAttribute("aria-hidden", open ? "false" : "true");
      nav.inert = !open;
    }
    for (var bg = 0; bg < backgroundLandmarks.length; bg++) {
      backgroundLandmarks[bg].inert = open;
    }
    if (backdrop) backdrop.hidden = !open;
    for (var i = 0; i < toggles.length; i++) {
      toggles[i].setAttribute("aria-expanded", open ? "true" : "false");
    }
    if (open && nav) {
      var current = nav.querySelector(".verse.is-current");
      if (current) {
        setTimeout(function () { current.scrollIntoView({ block: "center" }); }, 70);
      }
      var closeBtn = nav.querySelector(".sidenav__close");
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    } else if (!open && lastNavTrigger) {
      lastNavTrigger.focus({ preventScroll: true });
      lastNavTrigger = null;
    }
  }

  for (var t = 0; t < toggles.length; t++) {
    toggles[t].addEventListener("click", function (e) {
      e.stopPropagation();
      setNav(!root.classList.contains("nav-open"), this);
    });
  }
  for (var c = 0; c < closers.length; c++) {
    closers[c].addEventListener("click", function () { setNav(false); });
  }

  /* Swipe-left on Mere-Bible drawer to close natively on touch screens */
  if (nav) {
    var navTouchX = 0;
    var navTouchY = 0;
    nav.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) return;
      navTouchX = e.touches[0].clientX;
      navTouchY = e.touches[0].clientY;
    }, { passive: true });
    nav.addEventListener("touchend", function (e) {
      if (!root.classList.contains("nav-open") || e.changedTouches.length !== 1) return;
      var dx = e.changedTouches[0].clientX - navTouchX;
      var dy = e.changedTouches[0].clientY - navTouchY;
      if (dx < -64 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        setNav(false);
      }
    }, { passive: true });
  }

  /* Accordion toggle: lazy-populate chapter verses (+ exclusive fallback if details[name] unsupported) */
  var SUPPORTS_DETAILS_NAME = typeof HTMLDetailsElement !== "undefined" && Object.hasOwn(HTMLDetailsElement.prototype, "name");
  var chapters = nav ? nav.querySelectorAll(".chapter") : [];
  for (var d = 0; d < chapters.length; d++) {
    chapters[d].addEventListener("toggle", function () {
      if (!this.open) return;
      populateChapterGrid(this);
      if (!SUPPORTS_DETAILS_NAME) {
        for (var j = 0; j < chapters.length; j++) {
          if (chapters[j] !== this) chapters[j].open = false;
        }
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

  /* ---------- theme, color-scheme & typography controls ------------- */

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
    var metaScheme = document.querySelector('meta[name="color-scheme"]');
    if (metaScheme) metaScheme.setAttribute("content", (theme === "sepia" || theme === "light") ? "light" : "dark");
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

  /* ---------- verse sections & strict language separation ----------- */

  var PARTS = {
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
    en: ["en-translation", "en-rendering", "en-meaning", "en-words"],
    hi: ["hi-translation", "hi-commentary", "hi-rendering", "hi-meaning", "hi-words"]
  };

  var PART_DEFAULTS = {
    "hi-rendering": true,
    "en-rendering": true,
    "hi-translation": true,
    "hi-commentary": true,
    "hi-meaning": true,
    "hi-words": true,
    "en-translation": true,
    "en-meaning": true,
    "en-words": true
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

    applyParts();
    updateResumeLink();
    syncProgressUI();
    renderBookmarks();
  }

  var langSwitchBtns = document.querySelectorAll("[data-set-lang]");
  for (var lb = 0; lb < langSwitchBtns.length; lb++) {
    langSwitchBtns[lb].addEventListener("click", function () {
      applyLang(this.getAttribute("data-set-lang"));
    });
  }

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
    var countBadges = document.querySelectorAll("[data-bm-count]");
    for (var c = 0; c < countBadges.length; c++) {
      countBadges[c].hidden = list.length === 0;
      countBadges[c].textContent = fmtNum(list.length);
    }
  }

  function buildBookmarkNodes(list) {
    var frag = document.createDocumentFragment();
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
        var refNum = fmtNum(item.ch) + "." + fmtNum(item.su);
        ref.textContent = refNum + (chLabel ? " \u00b7 " + chLabel : "");
        a.appendChild(ref);
        var snippetText = currentLang === "hi" ? (item.sa || item.iast || "") : (item.iast || item.sa || "");
        if (snippetText) {
          var snip = document.createElement("span");
          snip.className = "bookmarks__snip" + (currentLang === "en" && item.iast ? " bookmarks__snip--en" : "");
          snip.textContent = snippetText;
          a.appendChild(snip);
        }
        var rm = document.createElement("button");
        rm.type = "button";
        rm.className = "bookmarks__rm";
        rm.setAttribute("aria-label", "Remove bookmark " + item.ch + "." + item.su);
        rm.textContent = "\u00d7";
        rm.addEventListener("click", function (e) {
          e.stopPropagation();
          var next = readBookmarks().filter(function (x) { return !(x.ch === item.ch && x.su === item.su); });
          writeBookmarks(next);
          syncBookmarkButtons();
          renderBookmarks();
        });
        li.appendChild(a);
        li.appendChild(rm);
        frag.appendChild(li);
      })(list[i]);
    }
    return frag;
  }

  function renderBookmarks() {
    var list = readBookmarks();
    var pairs = [
      ["[data-bookmarks-list]", "[data-bookmarks-empty]"],
      ["[data-drawer-bookmarks-list]", "[data-drawer-bookmarks-empty]"]
    ];
    for (var p = 0; p < pairs.length; p++) {
      var listEl = document.querySelector(pairs[p][0]);
      var emptyEl = document.querySelector(pairs[p][1]);
      if (!listEl || !emptyEl) continue;
      listEl.replaceChildren(buildBookmarkNodes(list));
      emptyEl.hidden = list.length > 0;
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
          ? "बुकमार्क " + fmtNum(ch) + "." + fmtNum(su) + " हटाया गया"
          : "Removed bookmark " + ch + "." + su);
      } else {
        var saEl = document.querySelector(".shloka-lines--sa");
        var iastEl = document.querySelector(".shloka-lines--iast");
        var firstSa = saEl ? saEl.textContent.trim().split("\n")[0].trim() : "";
        var firstIast = iastEl ? iastEl.textContent.trim().split("\n")[0].trim() : "";
        list.push({ ch: ch, su: su, chSa: chSa, chEn: chEn, sa: firstSa, iast: firstIast });
        writeBookmarks(list);
        showToast(currentLang === "hi"
          ? "श्लोक " + fmtNum(ch) + "." + fmtNum(su) + " सहेजा गया"
          : "Bookmarked verse " + ch + "." + su);
      }
      syncBookmarkButtons();
      renderBookmarks();
    });
  }

  /* Initialize language, bookmarks, and progress state */
  applyLang(currentLang);
  syncBookmarkButtons();

  /* Stay in sync if theme, language, or reading progress changes in another tab */
  window.addEventListener("storage", function (e) {
    if (e.key === THEME_KEY) applyTheme(stored(THEME_KEY, "vedapuran"));
    if (e.key === LANG_KEY) applyLang(stored(LANG_KEY, "en"));
    if (e.key === READ_KEY) { readSet = readSetFromStorage(); syncProgressUI(); }
    if (e.key === BOOKMARK_KEY) { syncBookmarkButtons(); renderBookmarks(); }
  });

  /* ---------- horizontal touch swipe + keyboard navigation ---------- */

  var REDUCED_MOTION = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  var swipeStage = document.querySelector("[data-swipe-stage]");
  var prevUrl = swipeStage ? swipeStage.getAttribute("data-prev-url") : "";
  var nextUrl = swipeStage ? swipeStage.getAttribute("data-next-url") : "";

  if (swipeStage && pageEl && (prevUrl || nextUrl)) {
    var startX = 0;
    var startY = 0;
    var dx = 0;
    var locked = null;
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

      if ((curX > 0 && !prevUrl) || (curX < 0 && !nextUrl)) {
        dx = curX * 0.18;
      } else {
        dx = Math.max(-140, Math.min(140, curX * 0.55));
      }

      if (!REDUCED_MOTION || !REDUCED_MOTION.matches) {
        pageEl.style.transform = "translate3d(" + dx + "px, 0, 0)";
      }
      if (prevHint) prevHint.style.opacity = curX > 24 && prevUrl ? Math.min(1, curX / 90) : 0;
      if (nextHint) nextHint.style.opacity = curX < -24 && nextUrl ? Math.min(1, -curX / 90) : 0;
    }, { passive: true });

    function finishSwipe() {
      if (locked !== "h") return;
      var threshold = 52;
      var reduce = REDUCED_MOTION && REDUCED_MOTION.matches;
      if (dx > threshold && prevUrl) {
        if (reduce) {
          window.location.href = prevUrl;
        } else {
          pageEl.classList.add("is-sliding");
          pageEl.style.transform = "translate3d(42%, 0, 0)";
          pageEl.style.opacity = "0";
          setTimeout(function () { window.location.href = prevUrl; }, 160);
        }
      } else if (dx < -threshold && nextUrl) {
        if (reduce) {
          window.location.href = nextUrl;
        } else {
          pageEl.classList.add("is-sliding");
          pageEl.style.transform = "translate3d(-42%, 0, 0)";
          pageEl.style.opacity = "0";
          setTimeout(function () { window.location.href = nextUrl; }, 160);
        }
      } else {
        pageEl.classList.add("is-sliding");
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

  function anyOverlayOpen() {
    if (root.classList.contains("nav-open")) return true;
    for (var i = 0; i < PANEL_IDS.length; i++) {
      var el = document.getElementById(PANEL_IDS[i]);
      if (isPanelOpen(el)) return true;
    }
    return false;
  }

  if (pageEl) {
    var IDLE_MS = 120000;
    var idleTimer = null;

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

  /* Keyboard shortcuts: Escape closes modals/drawer, Left/Right turn verses. */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (root.classList.contains("nav-open")) setNav(false);
      if (!SUPPORTS_POPOVER) closeAllPanels(true);
      return;
    }
    if (anyOverlayOpen()) return;
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === "ArrowLeft" && prevUrl) {
      window.location.href = prevUrl;
    } else if (e.key === "ArrowRight" && nextUrl) {
      window.location.href = nextUrl;
    }
  });
})();
