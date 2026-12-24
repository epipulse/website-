/* The phone app around the calculators: the home page, one screen for each tool, installing, and new versions. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), T = window.HealthTools, { h, fill } = T;
  const TOOLS = [{ id: 'growth', name: 'Child growth', hint: 'IAP and WHO charts', group: 'Mother and child', words: 'weight height bmi stunting wasting underweight percentile z score ciaf double burden who iap', icon: 'M4 20V4M4 20h16M7 16c4-1 8-4 12-10' },
    { id: 'ses', name: 'Socioeconomic status', hint: 'B.G. Prasad, Kuppuswamy, MPI', group: 'Food and home', words: 'ses class income poverty udai pareek cpi', icon: 'M7 5h10M7 9h10M7 5c7 0 7 8 0 8l7 7' }].concat(T.tools || []);
  const GROUPS = ['Mother and child', 'Adult health', 'Mind and ageing', 'Food and home', 'Community and studies'], NAV = ['home', 'growth', 'ses', 'more'];
  const mem = {}; // for a browser that does not let pages save anything
  const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { if (v === undefined) return mem[k] || null; mem[k] = v; } };
  const find = (id) => TOOLS.find((t) => t.id === id);

  // ---- whose calculators come first ----
  // A department opens its own link, for example calc/#paediatrics. Its calculators are then first on that phone.
  const WORK = { paediatrics: ['Paediatrics', ['growth', 'vaccines', 'muac', 'ses']], obstetrics: ['Obstetrics', ['pregnancy', 'diet', 'bmi', 'vaccines']], medicine: ['Medicine', ['cbac', 'bmi', 'idrs', 'ftnd']],
    psychiatry: ['Psychiatry', ['phq9', 'audit', 'ftnd', 'gds15']], community: ['Community medicine', ['ses', 'house', 'diet', 'cbac']], research: ['Research', ['sample', 'twobytwo', 'rates', 'ses']] };
  const WORKKEY = 'epinava-calc-work', USED = 'epinava-calc-used', TOURED = 'epinava-calc-tour';
  const work = () => WORK[keep(WORKKEY)] || null;
  const used = () => { try { return JSON.parse(keep(USED)) || {}; } catch (e) { return {}; } };
  // Each opening counts 1, and older ones fade by a tenth. A department's own calculator starts at 1.5, so one stray opening does not push it out.
  function count(id) { const u = used(), n = {}; Object.keys(u).forEach((k) => { if (find(k) && u[k] > 0.05) n[k] = u[k] * 0.9; }); n[id] = (n[id] || 0) + 1; keep(USED, JSON.stringify(n)); }
  function mine() {
    const u = used(), w = work() ? work()[1] : [], pts = (t) => (u[t.id] || 0) + (w.indexOf(t.id) >= 0 ? 1.5 - w.indexOf(t.id) / 100 : 0);
    return TOOLS.filter((t) => pts(t) > 0).sort((x, y) => pts(y) - pts(x)).slice(0, 4);
  }
  const workChips = (done) => h('div', { class: 'app-work' }, Object.keys(WORK).map((k) => h('button', { type: 'button', 'aria-pressed': keep(WORKKEY) === k ? 'true' : 'false', onclick: (e) => {
    const on = keep(WORKKEY) !== k; keep(WORKKEY, on ? k : ''); e.target.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', on && b === e.target)); home(); if (done) done(on ? WORK[k][0] : '');
  } }, WORK[k][0])));

  // ---- home: search, your own four, and everything in groups ----
  const tile = (t) => h('a', { class: 'app-tile', href: '#' + t.id }, h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: t.icon })), h('span', {}, h('b', {}, t.name), h('small', {}, t.hint)));
  const search = h('input', { type: 'search', autocomplete: 'off', placeholder: 'Search: EDD, diet, sugar, IMR', 'aria-label': 'Search the calculators', enterkeyhint: 'go' }), list = h('div', { 'aria-live': 'polite' });
  function home() {
    const w = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (w.length) {
      const hit = TOOLS.filter((t) => { const all = (t.name + ' ' + t.hint + ' ' + t.words + ' ' + t.group).toLowerCase(); return w.every((x) => all.indexOf(x) >= 0); });
      fill(list, hit.length ? h('div', { class: 'app-tiles' }, hit.map(tile)) : h('p', {}, 'No calculator has these words. Try a shorter word.')); return;
    }
    const own = mine();
    fill(list, own.length ? h('div', { id: 'app-mine' }, h('h2', {}, 'Your calculators'), h('div', { class: 'app-tiles' }, own.map(tile))) : null,
      GROUPS.map((g) => [h('h2', {}, g), h('div', { class: 'app-tiles' }, TOOLS.filter((t) => t.group === g).map(tile))]));
  }
  search.addEventListener('input', home);
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const a = search.value.trim() && list.querySelector('a'); if (a) a.click(); } });
  fill($('home'), h('div', { class: 'ht-field app-search' }, search), list);

  const at = {};
  let now = null;
  function show() {
    let want = location.hash.slice(1).toLowerCase();
    if (want === 'pediatrics') want = 'paediatrics';
    if (WORK[want]) { keep(WORKKEY, want); want = 'home'; history.replaceState(null, '', '#home'); }
    const t = find(want), id = t || want === 'more' ? want : 'home';
    if (now) at[now] = scrollY;
    if (t && !$('view-' + id)) document.querySelector('main').appendChild(h('section', { id: 'view-' + id, class: 'ht ht-panel' }, t.make()));
    now = id;
    document.querySelectorAll('main > section').forEach((s) => { s.hidden = s.id !== 'view-' + id; });
    const tab = NAV.indexOf(id) >= 0 ? id : 'home';
    document.querySelectorAll('.app-nav a').forEach((a) => { if (a.hash === '#' + tab) a.setAttribute('aria-current', id === tab ? 'page' : 'true'); else a.removeAttribute('aria-current'); });
    $('app-back').hidden = id === 'home'; $('app-logo').hidden = id !== 'home';
    $('app-title').textContent = t ? t.name : id === 'more' ? 'Install and help' : 'Calculators';
    if (t) count(id);
    if (id === 'home') { search.value = ''; home(); }
    scrollTo(0, at[id] || 0);
    if (id === 'home' && !keep(TOURED)) setTimeout(tour, 300);
  }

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

  // ---- the tour: once, on the first visit to the home page, and again from Help ----
  let touring = false;
  function tour() {
    if (touring || now !== 'home') return;
    touring = true; keep(TOURED, '1');
    const w = work(), said = h('p', { 'aria-live': 'polite' });
    const steps = [
      [() => search.parentNode, 'Find it by typing', ['Type a word such as EDD, sugar or gutkha. Or scroll: everything is in five groups.']],
      [() => $('app-mine'), 'Yours come first', w ? [w[0] + ' calculators are at the top. The ones you use most move up by themselves, so there is nothing to set.'] : ['The ones you use most move to the top by themselves. To start with your own work, tap it:', workChips((n) => { said.textContent = n ? n + ' calculators are now at the top.' : ''; paint(); }), said]],
      [null, 'The answer stays in view', ['It appears at the bottom while you type.', h('div', { class: 'app-demo', 'aria-hidden': 'true' }, h('span', {}, h('b', {}, '29 weeks 3 days'), ' due 8 Mar 2027'), h('i', {}, 'Show'), h('i', {}, 'Share')), h('span', {}, h('b', {}, 'Show'), ' fills the screen for the patient. ', h('b', {}, 'Share'), ' sends the chart and values, on WhatsApp too.')]],
      [() => document.querySelector('.app-nav a[href="#more"]'), 'Keep it on your phone', [installed() ? 'It is on your home screen already, and works without internet.' : 'Add it to the home screen and it opens like an app, even without internet. Help shows how.', 'What you enter about a patient is never saved.']]
    ];
    let i = 0, lit = null;
    const text = h('div'), nth = h('span'), next = h('button', { type: 'button', class: 'ht-main', onclick: () => { if (++i < steps.length) paint(true); else d.close(); } });
    const put = !installed() && ask ? h('button', { type: 'button', onclick: () => { d.close(); $('app-install').click(); } }, 'Install now') : null;
    const d = h('dialog', { class: 'app-tour ht', 'aria-label': 'Short tour' }, text, h('div', { class: 'app-tour-foot' }, nth, h('button', { type: 'button', class: 'ht-link', onclick: () => d.close() }, 'Skip'), put, next));
    function paint(moved) {
      const s = steps[i], el = s[0] && s[0]();
      if (lit) lit.classList.remove('app-lit');
      lit = el || null; d.classList.toggle('dark', !el);
      if (el) { el.classList.add('app-lit'); if (moved !== undefined) scrollTo(0, 0); }
      if (moved !== undefined) fill(text, h('h2', { tabindex: '-1' }, s[1]), s[2].map((x) => x.nodeType ? x : h('p', {}, x)));
      nth.textContent = (i + 1) + ' of ' + steps.length; next.textContent = i === steps.length - 1 ? 'Start' : 'Next';
      if (put) put.hidden = i !== steps.length - 1;
      d.querySelector('.ht-link').hidden = i === steps.length - 1;
    }
    d.addEventListener('close', () => { touring = false; if (lit) lit.classList.remove('app-lit'); d.remove(); });
    document.body.appendChild(d); paint(true); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    next.focus();
  }
  fill($('app-again'), h('button', { type: 'button', class: 'ht-main', onclick: () => { location.hash = '#home'; setTimeout(tour, 200); } }, 'Show the tour'));
  // Help: whose calculators come first here, and a link to send to each department
  const SITE = 'https://epinava.org/calc/#';
  fill($('app-first'), workChips());
  fill($('app-send'), Object.keys(WORK).map((k) => h('li', {}, h('a', { target: '_blank', rel: 'noopener', href: 'https://wa.me/?text=' + encodeURIComponent('Epinava calculators for ' + WORK[k][0].toLowerCase() + '. Free, and they work without internet: ' + SITE + k) }, WORK[k][0]), h('small', {}, 'epinava.org/calc/#' + k))));

  addEventListener('hashchange', show); show();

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
