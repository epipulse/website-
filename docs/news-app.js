/* Epinava Public Health News as its own phone/computer app (news.webmanifest).
   Pages: public_health_news.html, listen.html, opportunities.html, public_health_calendar.html (the six round tabs).
   - In a browser: an "Install the news app" card on the news page (Chrome's install prompt, or short steps).
   - Opened from the app icon: no website menu or footer; an app bar on top and the five tabs fixed at the
     bottom, like an Android app. The app always starts on the news page (start_url in news.webmanifest).
   The main website app (site.webmanifest) is unchanged on every other page. */
(function () {
  var NEWS = /\/(public_health_news|listen|opportunities|public_health_calendar)\.html$/;
  if (!NEWS.test(location.pathname)) return;
  var q = new URLSearchParams(location.search);
  var store = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } };
  var standalone = function () { return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: minimal-ui)').matches || navigator.standalone === true; };
  if (q.get('app') === 'news') store('epi-app', 'news');
  var inApp = standalone() && store('epi-app') === 'news';
  var page = /listen/.test(location.pathname) ? 'Listen' : /opportunities/.test(location.pathname) ? 'Calls & events' : /calendar/.test(location.pathname) ? 'Calendar' : 'PH News';

  var css = document.createElement('style');
  css.textContent = [
    /* install card (browser) */
    '.na-install{position:relative;display:flex;align-items:center;gap:.7rem;margin:.7rem 0 .2rem;padding:.75rem 2rem .75rem .8rem;border:1px solid #d5e0dc;border-radius:16px;background:#f6faf8}',
    '.na-install.na-want{border:2px solid #f2b632;box-shadow:0 0 0 6px rgba(242,182,50,.25);animation:naPulse 1.6s ease-in-out 3}@keyframes naPulse{50%{box-shadow:0 0 0 12px rgba(242,182,50,.08)}}',
    '.na-install img{width:42px;height:42px;flex:none}',
    '.na-install div{flex:1;min-width:0;line-height:1.25}.na-install b{display:block;color:#0b2f2a;font-size:.95rem;white-space:nowrap}.na-install small{display:block;color:#4a5a55;font-size:.8rem}',
    '.na-install button{flex:none;min-height:42px;padding:.2rem .9rem;font-size:.92rem!important;border:0;border-radius:999px;background:#0e6b61;color:#fff;font:inherit;font-weight:700}',
    '.na-install .na-x{position:absolute;top:0;right:0;width:36px;height:36px;min-height:0;padding:0;background:none;color:#5b6b66;font-size:1.2rem;font-weight:400}',
    '.na-how{margin:.2rem 0 .8rem;padding:.7rem 1rem;border-radius:14px;background:#fff;border:1px solid #d5e0dc;font-size:.94rem}.na-how p{margin:.3rem 0}',
    /* app mode (opened from the app icon) */
    'html.epi-app #quarto-header,html.epi-app footer.footer,html.epi-app .fd-hero,html.epi-app .fd-about,html.epi-app .rp-fab,html.epi-app #quarto-margin-sidebar,html.epi-app .na-install{display:none!important}',
    'html.epi-app body{padding-top:0!important;padding-bottom:calc(78px + env(safe-area-inset-bottom))!important;overscroll-behavior-y:contain;-webkit-tap-highlight-color:transparent}',
    'html.epi-app #quarto-content{margin-top:0!important;padding-top:0!important}',
    '.na-bar{position:sticky;top:0;z-index:1031;display:flex;align-items:center;gap:.6rem;padding:calc(.55rem + env(safe-area-inset-top)) .9rem .55rem;background:#0b2f2a;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.18)}',
    '.na-bar img{width:30px;height:30px;border-radius:50%}',
    '.na-bar h1{flex:1;min-width:0;margin:0;border:0;color:#fff;font-size:1.08rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.na-bar button{width:42px;height:42px;display:grid;place-items:center;border:0;border-radius:50%;background:transparent;color:#fff}',
    '.na-bar button:active{background:rgba(255,255,255,.15)}',
    '.na-bar svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    'html.epi-app .fd-tabs{position:fixed!important;left:0;right:0;bottom:0;z-index:1030;width:auto!important;max-width:none!important;margin:0!important;padding:.35rem .4rem calc(.35rem + env(safe-area-inset-bottom))!important;background:#fff;border-top:1px solid #d5e0dc;box-shadow:0 -2px 10px rgba(11,47,42,.08);user-select:none}',
    'html.epi-app .fd-ic{width:40px!important;height:40px!important}html.epi-app .fd-tabs svg{width:21px;height:21px}',
    'html.epi-app .fd-tabs a{font-size:.72rem}',
    'html.epi-app main.content{padding-top:.4rem}',
    /* the tour */
    '.na-lit{position:relative;z-index:1032;border-radius:14px;background:#fff;box-shadow:0 0 0 .4rem #fff,0 0 0 200vmax rgba(8,30,27,.66)!important}',
    '.na-bar .na-lit,.fd-tabs .na-lit{background:transparent;box-shadow:0 0 0 .25rem #f2b632,0 0 0 200vmax rgba(8,30,27,.66)!important;border-radius:50%}',
    'html.epi-app .fd-tabs:has(.na-lit),.na-bar:has(.na-lit){z-index:1033}',
    'dialog.na-tour{inset:auto 0 0;width:min(100vw - 2rem,440px);max-width:none;margin:auto auto calc(96px + env(safe-area-inset-bottom));padding:1rem 1.1rem;border:0;border-radius:18px;background:#fff;color:#17302c;box-shadow:0 8px 30px rgba(0,0,0,.3)}',
    'dialog.na-tour::backdrop{background:transparent}dialog.na-tour.dark::backdrop{background:rgba(8,30,27,.66)}',
    '.na-tour h2{font-size:1.15rem;margin:0 0 .3rem;border:0;color:#0b2f2a}.na-tour p{margin:.3rem 0;font-size:.98rem}',
    '.na-tour-foot{display:flex;align-items:center;justify-content:flex-end;gap:.8rem;margin-top:.9rem}.na-tour-foot span{margin-right:auto;color:#40544e;font-size:.9rem}',
    '.na-tour-foot button{min-height:44px;padding:.3rem 1rem;border-radius:999px;font:inherit;font-weight:700;border:0}.na-next{background:#0e6b61;color:#fff}.na-skip{background:none;color:#0e6b61}',
    '.na-bar button{flex:none}.na-bar{gap:.25rem}.na-bar img{margin-right:.35rem}',
    /* calls page: the closed Filters sheet must not peek above the bottom tabs */
    'html.epi-app .op-filters:not(.open){visibility:hidden}html.epi-app .op-filters{z-index:1045!important}'
  ].join('\n');
  document.head.appendChild(css);

  if (inApp) {
    document.documentElement.classList.add('epi-app');
    var ready = function () {
      var bar = document.createElement('header');
      bar.className = 'na-bar';
      bar.innerHTML = '<img src="/images/app/site-192.png" alt=""><h1></h1>' +
        '<button type="button" data-a="share" aria-label="Share"><svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg></button>' +
        '<button type="button" data-a="reload" aria-label="Refresh"><svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg></button>' +
        '<button type="button" data-a="tour" aria-label="How to use"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 3.7M12 17.2h.01"/></svg></button>';
      bar.querySelector('h1').textContent = page;
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.a === 'reload') location.reload();
        else if (b.dataset.a === 'tour') tour();
        else if (navigator.share) navigator.share({title: document.title, text: 'Daily public health news, an audio brief and funding calls, free from Epinava. Add it to your home screen:', url: location.href.replace(/[?&]app=news/, '')}).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { b.setAttribute('aria-label', 'Link copied'); });
      });
      document.body.insertBefore(bar, document.body.firstChild);
      var seen = false; try { seen = !!localStorage.getItem('na-tour'); } catch (e) {}
      if (!seen && /public_health_news/.test(location.pathname)) setTimeout(tour, 1500);
    };
    /* the short tour: once, on the first open of the app, and again from the ? button */
    var touring = false;
    var tour = function () {
      if (touring) return;
      if (!/public_health_news/.test(location.pathname)) { location.href = '/public_health_news.html?tour=1'; return; }
      touring = true; try { localStorage.setItem('na-tour', '1'); } catch (e) {}
      var $ = function (s) { return document.querySelector(s); };
      var steps = [
        [null, 'Welcome to PH News', 'Public health headlines from WHO, CDC, ECDC and the Ministry of Health, checked by the Epinava team every morning.'],
        [function () { return $('#news-search'); }, 'Find a story', 'Type a word such as TB, dengue or vaccine.'],
        [function () { return $('#news-prefs'); }, 'Your topics first', 'Open Preferences and pick topics such as NCDs or maternal health. They come to the top, and the choice stays on this phone.'],
        [function () { return $('.news-card'); }, 'Read and swipe', 'Tap a card to read it full screen, then swipe for the next one. Each card links to the original source.'],
        [function () { return $('.fd-tabs a[data-tab=listen]'); }, 'Listen', 'A short audio brief of the day\'s stories, for the bus or the ward round.'],
        [function () { return $('.fd-tabs a[data-tab=calls]'); }, 'Funding, courses and events', 'Grants, fellowships, workshops and conferences, with their closing dates. Calendar has every health day of 2027.'],
        [function () { return $('.na-bar [data-a=share]'); }, 'Share with colleagues', 'Send a story, or this app, on WhatsApp. Tap refresh for the latest news.']
      ];
      var i = 0, lit = null;
      var d = document.createElement('dialog');
      d.className = 'na-tour';
      d.innerHTML = '<h2 tabindex="-1"></h2><p></p><div class="na-tour-foot"><span></span><button type="button" class="na-skip">Skip</button><button type="button" class="na-next">Next</button></div>';
      var paint = function () {
        var s = steps[i], el = s[0] && s[0]();
        if (lit) lit.classList.remove('na-lit');
        lit = el || null; d.classList.toggle('dark', !el);
        if (el) { el.classList.add('na-lit'); var r = el.getBoundingClientRect(); if (!el.closest('.fd-tabs,.na-bar')) if (r.top < 70 || r.bottom > innerHeight - 260) scrollBy({top: r.top - 90, behavior: 'smooth'}); }
        d.querySelector('h2').textContent = s[1]; d.querySelector('p').textContent = s[2];
        d.querySelector('span').textContent = (i + 1) + ' of ' + steps.length;
        d.querySelector('.na-next').textContent = i === steps.length - 1 ? 'Start' : 'Next';
        d.querySelector('.na-skip').hidden = i === steps.length - 1;
      };
      d.querySelector('.na-next').onclick = function () { if (++i < steps.length) paint(); else d.close(); };
      d.querySelector('.na-skip').onclick = function () { d.close(); };
      d.addEventListener('close', function () { touring = false; if (lit) lit.classList.remove('na-lit'); d.remove(); scrollTo({top: 0, behavior: 'smooth'}); });
      document.body.appendChild(d); paint(); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
      d.querySelector('.na-next').focus();
    };
    if (q.get('tour') === '1') setTimeout(function () { tour(); }, 1200);
    if (document.body) ready(); else document.addEventListener('DOMContentLoaded', ready);
    return;
  }

  /* In a browser: offer the app on the news page */
  if (!/public_health_news/.test(location.pathname) || standalone()) return;
  var wantInstall = q.has('install');   // links in posts: epinava.org/public_health_news.html?install
  try { if (!wantInstall && Date.now() - (+localStorage.getItem('na-hide') || 0) < 30 * 864e5) return; } catch (e) {}
  var ask = null;
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; });
  var show = function () {
    var at = document.querySelector('.fd-tabs'); if (!at) return;
    var card = document.createElement('div');
    card.className = 'na-install';
    // inside Instagram, WhatsApp, Facebook and similar, installing only works after opening the page in Chrome
    var inApp = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|WhatsApp|Snapchat|LinkedInApp|Line\/|; wv\)/i.test(navigator.userAgent), android = /Android/i.test(navigator.userAgent);
    card.innerHTML = '<img src="/images/app/news-192.png" alt=""><div><b>' + (inApp ? 'Open in Chrome to install' : 'Get the news app') + '</b><small>' + (inApp ? 'This app\'s browser can\'t add apps to your phone.' : 'Today\'s headlines from your home screen. Free.') + '</small></div>' +
      '<button type="button" class="na-go">' + (inApp ? (android ? 'Chrome' : 'How') : 'Install') + '</button><button type="button" class="na-x" aria-label="Hide">×</button>';
    at.parentNode.insertBefore(card, at.nextSibling);
    var how = null;
    card.querySelector('.na-x').onclick = function () { card.remove(); if (how) how.remove(); try { localStorage.setItem('na-hide', Date.now()); } catch (e) {} };
    card.querySelector('.na-go').onclick = function () {
      if (inApp && android) { location.href = 'intent://' + location.host + location.pathname + location.search + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(location.href) + ';end'; return; }
      if (ask) { ask.prompt(); ask.userChoice.then(function (r) { if (r.outcome === 'accepted') card.remove(); ask = null; }); return; }
      if (how) { how.remove(); how = null; return; }
      how = document.createElement('div');
      how.className = 'na-how';
      how.innerHTML = (inApp ? '<p><b>First open this page in your phone\'s browser:</b> tap the menu (<b>⋮</b> or <b>•••</b>) of this app and choose <b>Open in Chrome</b> (on iPhone, <b>Open in Safari</b>). Then:</p>' : '') + '<p><b>Android (Chrome):</b> tap the menu <b>⋮</b> at the top right, then <b>Add to home screen</b> → <b>Install</b>.</p>' +
        '<p><b>iPhone (Safari):</b> tap <b>Share</b>, then <b>Add to Home Screen</b>.</p>' +
        '<p><b>Computer (Chrome or Edge):</b> click the install icon at the right end of the address bar, or menu <b>⋮</b> → <b>Cast, save and share</b> → <b>Install page as app</b>.</p>' +
        '<p>The app opens on this news page every time, with Listen, Funding, Courses, Events and the health calendar at the bottom.</p>';
      card.parentNode.insertBefore(how, card.nextSibling);
    };
    addEventListener('appinstalled', function () { card.remove(); if (how) how.remove(); });
    if (wantInstall) { card.classList.add('na-want'); setTimeout(function () { card.scrollIntoView({block: 'center', behavior: 'smooth'}); }, 400); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
})();
