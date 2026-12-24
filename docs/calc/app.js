/* The phone app around the calculators: the three views, installing, and new versions. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), VIEWS = { growth: 'Growth', ses: 'Socioeconomic status', more: 'Install and help' };
  const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const at = {};
  let now = null;
  function show() {
    const want = location.hash.slice(1), id = VIEWS[want] ? want : keep('epinava-calc-view') === 'ses' ? 'ses' : 'growth';
    if (now) at[now] = scrollY;
    now = id;
    for (const v in VIEWS) $('view-' + v).hidden = v !== id;
    document.querySelectorAll('.app-nav a').forEach((a) => { if (a.hash === '#' + id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('app-title').textContent = VIEWS[id];
    scrollTo(0, at[id] || 0);
    if (id !== 'more') keep('epinava-calc-view', id);
  }
  addEventListener('hashchange', show); show();

  const box = (e) => e.target.matches && e.target.matches('input:not([type=checkbox]):not([type=file])');
  addEventListener('focusin', (e) => document.body.classList.toggle('typing', box(e)));
  addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) document.body.classList.remove('typing'); }, 350));

  // ---- home screen ----
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let ask = null;
  function installState() { $('app-install').hidden = installed() || !ask; $('app-kept').hidden = !installed(); $('app-how').hidden = installed(); }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; installState(); });
  addEventListener('appinstalled', () => { ask = null; installState(); });
  $('app-install').addEventListener('click', () => { if (!ask) return; const a = ask; ask = null; a.prompt(); a.userChoice.then(installState, installState); });
  installState();

  // ---- working offline, and never on an old copy when the site can be reached (sw.js) ----
  if ('serviceWorker' in navigator && window.isSecureContext && window.top === window) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { /* works as an ordinary page */ });
    navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'newer') $('app-new').hidden = false; });
    // Opened days ago and still in memory: look again when it comes back to the front
    let seen = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - seen < 36e5) return;
      seen = Date.now();
      const w = navigator.serviceWorker.controller; if (w) w.postMessage('look');
    });
  }
  $('app-new').querySelector('button').addEventListener('click', () => location.reload());
})();
