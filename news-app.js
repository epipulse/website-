/* Epinava Public Health News as its own phone/computer app (news.webmanifest).
   Pages: public_health_news.html, listen.html, opportunities.html (the five round tabs).
   - In a browser: an "Install the news app" card on the news page (Chrome's install prompt, or short steps).
   - Opened from the app icon: no website menu or footer; an app bar on top and the five tabs fixed at the
     bottom, like an Android app. The app always starts on the news page (start_url in news.webmanifest).
   The main website app (site.webmanifest) is unchanged on every other page. */
(function () {
  var NEWS = /\/(public_health_news|listen|opportunities)\.html$/;
  if (!NEWS.test(location.pathname)) return;
  var q = new URLSearchParams(location.search);
  var store = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } };
  var standalone = function () { return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: minimal-ui)').matches || navigator.standalone === true; };
  if (q.get('app') === 'news') store('epi-app', 'news');
  var inApp = standalone() && store('epi-app') === 'news';
  var page = /listen/.test(location.pathname) ? 'Listen' : /opportunities/.test(location.pathname) ? 'Calls and events' : 'Public health news';

  var css = document.createElement('style');
  css.textContent = [
    /* install card (browser) */
    '.na-install{display:flex;align-items:center;gap:.8rem;margin:.7rem 0 .2rem;padding:.75rem .9rem;border:1px solid #d5e0dc;border-radius:16px;background:#f6faf8}',
    '.na-install img{width:48px;height:48px;flex:none}',
    '.na-install div{flex:1;min-width:0;line-height:1.3}.na-install b{display:block;color:#0b2f2a}.na-install small{color:#4a5a55;font-size:.86rem}',
    '.na-install button{flex:none;min-height:44px;padding:.3rem 1.1rem;border:0;border-radius:999px;background:#0e6b61;color:#fff;font:inherit;font-weight:700}',
    '.na-install .na-x{background:none;color:#5b6b66;padding:.3rem .5rem;min-height:44px;font-size:1.2rem;font-weight:400}',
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
        '<button type="button" data-a="reload" aria-label="Refresh"><svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg></button>';
      bar.querySelector('h1').textContent = page;
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.a === 'reload') location.reload();
        else if (navigator.share) navigator.share({title: document.title, url: location.href.replace(/[?&]app=news/, '')}).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { b.setAttribute('aria-label', 'Link copied'); });
      });
      document.body.insertBefore(bar, document.body.firstChild);
    };
    if (document.body) ready(); else document.addEventListener('DOMContentLoaded', ready);
    return;
  }

  /* In a browser: offer the app on the news page */
  if (!/public_health_news/.test(location.pathname) || standalone()) return;
  try { if (Date.now() - (+localStorage.getItem('na-hide') || 0) < 30 * 864e5) return; } catch (e) {}
  var ask = null;
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; });
  var show = function () {
    var at = document.querySelector('.fd-tabs'); if (!at) return;
    var card = document.createElement('div');
    card.className = 'na-install';
    card.innerHTML = '<img src="/images/app/news-192.png" alt=""><div><b>Get the news app</b><small>Today\'s headlines from your home screen. Free.</small></div>' +
      '<button type="button" class="na-go">Install</button><button type="button" class="na-x" aria-label="Hide">×</button>';
    at.parentNode.insertBefore(card, at.nextSibling);
    var how = null;
    card.querySelector('.na-x').onclick = function () { card.remove(); if (how) how.remove(); try { localStorage.setItem('na-hide', Date.now()); } catch (e) {} };
    card.querySelector('.na-go').onclick = function () {
      if (ask) { ask.prompt(); ask.userChoice.then(function (r) { if (r.outcome === 'accepted') card.remove(); ask = null; }); return; }
      if (how) { how.remove(); how = null; return; }
      how = document.createElement('div');
      how.className = 'na-how';
      how.innerHTML = '<p><b>Android (Chrome):</b> tap the menu <b>⋮</b> at the top right, then <b>Add to home screen</b> → <b>Install</b>.</p>' +
        '<p><b>iPhone (Safari):</b> tap <b>Share</b>, then <b>Add to Home Screen</b>.</p>' +
        '<p><b>Computer (Chrome or Edge):</b> click the install icon at the right end of the address bar, or menu <b>⋮</b> → <b>Cast, save and share</b> → <b>Install page as app</b>.</p>' +
        '<p>The app opens on this news page every time, with Listen, Funding, Courses and Events at the bottom.</p>';
      card.parentNode.insertBefore(how, card.nextSibling);
    };
    addEventListener('appinstalled', function () { card.remove(); if (how) how.remove(); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
})();
