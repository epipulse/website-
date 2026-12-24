/* The phone app around the calculators: the home page, one screen for each tool, installing, and new versions. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), T = window.HealthTools, { h, fill } = T;
  const TOOLS = [{ id: 'growth', name: 'Child growth', hint: 'IAP and WHO charts', group: 'Mother and child', words: 'weight height bmi stunting wasting underweight percentile z score ciaf double burden who iap', icon: 'M4 20V4M4 20h16M7 16c4-1 8-4 12-10' },
    { id: 'ses', name: 'Socioeconomic status', hint: 'B.G. Prasad, Kuppuswamy, MPI', group: 'Food and home', words: 'ses class income poverty udai pareek cpi', icon: 'M7 5h10M7 9h10M7 5c7 0 7 8 0 8l7 7' }].concat(T.tools || []);
  const GROUPS = ['Mother and child', 'Adult health', 'Mind and ageing', 'Food and home', 'Community and studies'], NAV = ['home', 'growth', 'ses', 'more'];
  const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const find = (id) => TOOLS.find((t) => t.id === id);

  // ---- home: search, the last three used, and everything in groups ----
  const LATELY = 'epinava-calc-lately', lately = () => (keep(LATELY) || '').split(',').map(find).filter(Boolean);
  const tile = (t) => h('a', { class: 'app-tile', href: '#' + t.id }, h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: t.icon })), h('span', {}, h('b', {}, t.name), h('small', {}, t.hint)));
  const search = h('input', { type: 'search', autocomplete: 'off', placeholder: 'Search: EDD, diet, sugar, IMR', 'aria-label': 'Search the calculators', enterkeyhint: 'go' }), list = h('div', { 'aria-live': 'polite' });
  function home() {
    const w = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (w.length) {
      const hit = TOOLS.filter((t) => { const all = (t.name + ' ' + t.hint + ' ' + t.words + ' ' + t.group).toLowerCase(); return w.every((x) => all.indexOf(x) >= 0); });
      fill(list, hit.length ? h('div', { class: 'app-tiles' }, hit.map(tile)) : h('p', {}, 'No calculator has these words. Try a shorter word.')); return;
    }
    const last = lately();
    fill(list, last.length ? [h('h2', {}, 'Used lately'), h('div', { class: 'app-lately' }, last.map((t) => h('a', { href: '#' + t.id }, t.name)))] : null,
      GROUPS.map((g) => [h('h2', {}, g), h('div', { class: 'app-tiles' }, TOOLS.filter((t) => t.group === g).map(tile))]));
  }
  search.addEventListener('input', home);
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const a = search.value.trim() && list.querySelector('a'); if (a) a.click(); } });
  fill($('home'), h('div', { class: 'ht-field app-search' }, search), list);

  const at = {};
  let now = null;
  function show() {
    const want = location.hash.slice(1), t = find(want), id = t || want === 'more' ? want : 'home';
    if (now) at[now] = scrollY;
    if (t && !$('view-' + id)) document.querySelector('main').appendChild(h('section', { id: 'view-' + id, class: 'ht ht-panel' }, t.make()));
    now = id;
    document.querySelectorAll('main > section').forEach((s) => { s.hidden = s.id !== 'view-' + id; });
    const tab = NAV.indexOf(id) >= 0 ? id : 'home';
    document.querySelectorAll('.app-nav a').forEach((a) => { if (a.hash === '#' + tab) a.setAttribute('aria-current', id === tab ? 'page' : 'true'); else a.removeAttribute('aria-current'); });
    $('app-back').hidden = id === 'home'; $('app-logo').hidden = id !== 'home';
    $('app-title').textContent = t ? t.name : id === 'more' ? 'Install and help' : 'Calculators';
    if (t) keep(LATELY, [id].concat(lately().map((x) => x.id).filter((x) => x !== id)).slice(0, 3).join(','));
    if (id === 'home') { search.value = ''; home(); }
    scrollTo(0, at[id] || 0);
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
