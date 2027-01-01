// Google Analytics for the whole of vedapuran.com, only for visitors who say yes.
// Nothing is fetched from Google Analytics before that. Loaded by the hub pages and
// by the Gita reader, which have separate stylesheets, so the notice brings its own.
(() => {
  const ANALYTICS_ID = 'G-BSX18WJ8FC';
  const KEY = 'analytics';

  function startAnalytics() {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', ANALYTICS_ID, {
      cookie_expires: 365 * 24 * 60 * 60,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + ANALYTICS_ID;
    document.head.append(tag);
  }

  function stopAnalytics() {
    window['ga-disable-' + ANALYTICS_ID] = true;
    for (const cookie of document.cookie.split('; ')) {
      const name = cookie.split('=')[0];
      if (!name.startsWith('_ga')) continue;
      for (const domain of ['', '; domain=.' + location.hostname]) document.cookie = `${name}=; max-age=0; path=/${domain}`;
    }
  }

  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const save = (answer) => { try { localStorage.setItem(KEY, answer); } catch { /* Asked again next time. */ } };
  const make = (tag, properties, ...children) => {
    const element = Object.assign(document.createElement(tag), properties);
    element.append(...children);
    return element;
  };

  document.head.append(make('style', {}, `
    .cookies { position: fixed; z-index: 64; inset: auto 1rem calc(1rem + env(safe-area-inset-bottom)) auto; margin: 0; box-sizing: border-box; width: min(22rem, 100vw - 2rem); padding: 1.125rem; border: 1px solid #E0B04A; border-radius: 1rem; background: #3F0D0D; color: #F5E6C4; font: 1rem/1.45 system-ui, sans-serif; text-align: left; box-shadow: 0 1rem 3rem rgb(0 0 0 / .45); }
    .cookies[hidden] { display: none; }
    .cookies p { margin: 0; color: inherit; font: inherit; }
    .cookies a { color: #F2CB6E; text-decoration: underline; }
    .cookies div { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr)); gap: .625rem; margin-top: .875rem; }
    .cookies button { min-height: 2.75rem; border: 1px solid transparent; border-radius: 99px; background: #E9CF94; color: #2A1709; font: inherit; font-weight: 600; cursor: pointer; }
    .cookies button:hover { background: #F5E6C4; }
    .cookies button:focus-visible, .cookies a:focus-visible, .cookies-open:focus-visible { outline: 3px solid #F39A1E; outline-offset: 3px; }
    .cookies-open { min-height: 44px; padding: 0 .35rem; border: 0; background: none; color: inherit; font: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
    footer a + .cookies-open { margin-left: .8rem; }
    .footer__links .cookies-open { margin-left: 0; padding: 0 8px; color: var(--ink-soft); text-decoration: none; }
    .cookies-open:hover { color: var(--gold); }
    /* Above the Gita reader's bottom toolbar on phones. */
    @media (max-width: 60rem) { body:has(> .rail) .cookies { bottom: calc(5.25rem + env(safe-area-inset-bottom)); } }
    @media (forced-colors: active) { .cookies, .cookies button { border-color: CanvasText; } }
    @media print { .cookies { display: none; } }
  `));

  const supportsPopover = Object.hasOwn(HTMLElement.prototype, 'popover');
  const banner = make('section', { className: 'cookies' },
    make('p', {}, 'May we use Google Analytics cookies to count visits? ', make('a', { href: '/privacy/' }, 'Privacy')),
    make('div', {}, make('button', { type: 'button', value: 'no' }, 'Decline'), make('button', { type: 'button', value: 'yes' }, 'Accept')),
  );
  banner.setAttribute('aria-label', 'Cookies');
  if (supportsPopover) banner.setAttribute('popover', 'manual');
  document.body.append(banner);

  const showBanner = () => {
    if (supportsPopover) {
      banner.hidden = false;
      try { banner.showPopover(); } catch { /* already open */ }
    } else {
      banner.hidden = false;
    }
  };
  const hideBanner = () => {
    if (supportsPopover) {
      try { banner.hidePopover(); } catch { /* already hidden */ }
    }
    banner.hidden = true;
  };

  if (read() === null) showBanner(); else hideBanner();

  let opener;
  banner.addEventListener('click', ({ target }) => {
    if (!target.value) return;
    const before = read();
    save(target.value);
    hideBanner();
    // Opened from the footer, it hands the keyboard back there.
    opener?.focus();
    opener = null;
    if (target.value === before) return;
    if (target.value === 'yes') startAnalytics(); else stopAnalytics();
    // Analytics that is already running only stops fully with a fresh page.
    if (before === 'yes') location.reload();
  });
  if (read() === 'yes') startAnalytics();

  // The way back to the question, in the footer.
  const link = make('button', { type: 'button', className: 'cookies-open' }, 'Cookies');
  link.addEventListener('click', () => { opener = link; showBanner(); banner.querySelector('button').focus(); });
  (document.querySelector('.footer__links') || document.querySelector('footer'))?.append(link);
})();
