/* The phone app around the calculators: the home page, one screen for each tool, installing, and new versions. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), T = window.HealthTools, { h, fill } = T;
  const TOOLS = [{ id: 'growth', name: 'Child growth', hint: 'IAP and WHO charts', group: 'Mother and child', words: 'weight height bmi stunting wasting underweight percentile z score ciaf double burden who iap', icon: 'M4 20V4M4 20h16M7 16c4-1 8-4 12-10' },
    { id: 'ses', name: 'Socioeconomic status', hint: 'B.G. Prasad, Kuppuswamy, MPI', group: 'Food and home', words: 'ses class income poverty udai pareek cpi', icon: 'M7 5h10M7 9h10M7 5c7 0 7 8 0 8l7 7' }].concat(T.tools || []);
  const GROUPS = ['Mother and child', 'Adult health', 'Mind and ageing', 'Food and home', 'Work and safety', 'Community and studies'];
  // Names short enough for the bar at the bottom
  const SHORT = { work: 'Workplace', noise: 'Noise', lift: 'Lifting', growth: 'Growth', ses: 'SES', pregnancy: 'Pregnancy', vaccines: 'Vaccines', muac: 'MUAC', bmi: 'BMI', idrs: 'Diabetes', cbac: 'NCD risk', phq9: 'Depression', gds15: 'Low mood', katz: 'Activities', diet: 'Diet', house: 'House', sample: 'Sample', twobytwo: 'Accuracy', rates: 'Rates' };
  const mem = {}; // for a browser that does not let pages save anything
  const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { if (v === undefined) return mem[k] || null; mem[k] = v; } };
  const find = (id) => TOOLS.find((t) => t.id === id);

  // ---- whose calculators come first ----
  // A department opens its own link, for example calc/#paediatrics. Its calculators are then first on that phone.
  const WORK = { paediatrics: ['Paediatrics', ['growth', 'vaccines', 'muac', 'ses']], obstetrics: ['Obstetrics', ['pregnancy', 'diet', 'bmi', 'vaccines']], medicine: ['Medicine', ['cbac', 'bmi', 'idrs', 'ftnd']],
    psychiatry: ['Psychiatry', ['phq9', 'audit', 'ftnd', 'gds15']], community: ['Community medicine', ['ses', 'house', 'diet', 'cbac']], research: ['Research', ['sample', 'twobytwo', 'rates', 'ses']] };
  const WORKKEY = 'epinava-calc-work', USED = 'epinava-calc-used', BAR = 'epinava-calc-bar', BEFORE = 'epinava-calc-before', TOURED = 'epinava-calc-tour';
  const work = () => WORK[keep(WORKKEY)] || null;
  const used = () => { try { return JSON.parse(keep(USED)) || {}; } catch (e) { return {}; } };
  // Each opening counts 1, and older ones fade by a tenth. A department's own calculator starts at 1.5, so one stray opening does not push it out.
  function count(id) { const u = used(), n = {}; Object.keys(u).forEach((k) => { if (find(k) && u[k] > 0.05) n[k] = u[k] * 0.9; }); n[id] = (n[id] || 0) + 1; keep(USED, JSON.stringify(n)); }
  function mine() {
    const u = used(), w = work() ? work()[1] : [], pts = (t) => (u[t.id] || 0) + (w.indexOf(t.id) >= 0 ? 1.5 - w.indexOf(t.id) / 100 : 0);
    return TOOLS.filter((t) => pts(t) > 0).sort((x, y) => pts(y) - pts(x)).slice(0, 4);
  }
  const top = () => { const o = mine().map((t) => t.id); return o.concat(['growth', 'ses'].filter((x) => o.indexOf(x) < 0)).slice(0, 2); };
  // The two middle places at the bottom: the two calculators opened last, or a department's first two when it is chosen.
  // A calculator already there keeps its place. A new one replaces the one opened longer ago (old).
  function bar() { try { const b = JSON.parse(keep(BAR)); if (b.ids.length === 2 && b.ids.every(find) && b.ids[0] !== b.ids[1]) return b; } catch (e) { /* nothing kept yet */ } return { ids: top(), old: 1 }; }
  function drawBar() {
    bar().ids.forEach((id, i) => { const a = document.querySelectorAll('.app-nav a')[i + 1], t = find(id); if (a.hash === '#' + id) return; a.href = '#' + id; fill(a, h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: t.icon })), SHORT[id] || t.name); });
  }
  function opened(id) { const b = bar(); let i = b.ids.indexOf(id); if (i < 0) { i = b.old; b.ids[i] = id; } b.old = 1 - i; keep(BAR, JSON.stringify(b)); count(id); }
  // Choosing a department starts its order afresh, so it shows at once. What was used before is kept aside, and comes back when the choice is undone.
  function choose(k) {
    let was = null; try { was = JSON.parse(keep(BEFORE)); } catch (e) { /* nothing kept */ }
    if (k) {
      if (!was) keep(BEFORE, JSON.stringify({ used: used(), bar: bar() }));
      keep(WORKKEY, k); keep(USED, '{}'); keep(BAR, JSON.stringify({ ids: WORK[k][1].slice(0, 2), old: 1 }));
    } else {
      const u = used(), b = was && was.used || {}; Object.keys(b).forEach((x) => { u[x] = (u[x] || 0) + b[x]; });
      keep(WORKKEY, ''); keep(USED, JSON.stringify(u)); keep(BAR, was && was.bar ? JSON.stringify(was.bar) : ''); keep(BEFORE, '');
    }
    drawBar();
    document.querySelectorAll('.app-work button').forEach((x) => x.setAttribute('aria-pressed', x.value === k ? 'true' : 'false'));
  }
  // A department chosen before this bar followed it
  if (work() && !keep(BAR)) choose(keep(WORKKEY));
  const workChips = (done) => h('div', { class: 'app-work' }, Object.keys(WORK).map((k) => h('button', { type: 'button', value: k, 'aria-pressed': keep(WORKKEY) === k ? 'true' : 'false', onclick: () => {
    const on = keep(WORKKEY) !== k; choose(on ? k : ''); home(); mark(); if (done) done(on ? WORK[k][0] : '');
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
    fill(list, own.length ? h('div', { id: 'app-mine' }, h('h2', {}, 'Your calculators' + (work() ? ': ' + work()[0] : '')), h('div', { class: 'app-tiles' }, own.map(tile))) : null,
      GROUPS.map((g) => [h('h2', {}, g), h('div', { class: 'app-tiles' }, TOOLS.filter((t) => t.group === g).map(tile))]));
  }
  search.addEventListener('input', home);
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const a = search.value.trim() && list.querySelector('a'); if (a) a.click(); } });
  fill($('home'), h('div', { class: 'ht-field app-search' }, search), list);

  // The bar shows where you are
  function mark() { document.querySelectorAll('.app-nav a').forEach((a) => { if (a.hash === '#' + now) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); }
  const at = {};
  let now = null;
  function show() {
    let want = location.hash.slice(1).toLowerCase();
    if (want === 'pediatrics') want = 'paediatrics';
    if (WORK[want]) { choose(want); want = 'home'; history.replaceState(null, '', '#home'); }
    const t = find(want), id = t || want === 'more' ? want : 'home';
    if (now) at[now] = scrollY;
    if (t && !$('view-' + id)) document.querySelector('main').appendChild(h('section', { id: 'view-' + id, class: 'ht ht-panel' }, t.make()));
    now = id;
    document.querySelectorAll('main > section').forEach((s) => { s.hidden = s.id !== 'view-' + id; });
    if (t) opened(id);
    drawBar(); mark();
    $('app-back').hidden = id === 'home'; $('app-logo').hidden = id !== 'home';
    $('app-title').textContent = t ? t.name : id === 'more' ? 'Install and help' : 'Calculators';
    if (id === 'home') { search.value = ''; home(); }
    if (id === 'more') say();
    scrollTo(0, at[id] || 0);
    if (id === 'home' && !keep(TOURED) && !location.search.includes('install')) setTimeout(tour, 300);
  }

  const box = (e) => e.target.matches && e.target.matches('input:not([type=checkbox]):not([type=file])');
  addEventListener('focusin', (e) => document.body.classList.toggle('typing', box(e)));
  addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) document.body.classList.remove('typing'); }, 350));

  // ---- home screen ----
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let ask = null;
  // opened inside Instagram, WhatsApp, Facebook and similar: their browser can't install, so send people to Chrome first
  const inApp = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|WhatsApp|Snapchat|LinkedInApp|Line\/|; wv\)/i.test(navigator.userAgent);
  const android = /Android/i.test(navigator.userAgent);
  const toChrome = () => { location.href = 'intent://' + location.host + location.pathname + location.search + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(location.href) + ';end'; };
  function installState() {
    const b = $('app-install');
    if (inApp && !installed()) { b.hidden = false; b.textContent = android ? 'Open in Chrome' : 'How to install'; }
    else { b.hidden = installed() || !ask; b.textContent = 'Install'; }
    $('app-kept').hidden = !installed(); $('app-how').hidden = installed();
  }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; installState(); });
  addEventListener('appinstalled', () => { ask = null; installState(); });
  $('app-install').addEventListener('click', () => {
    if (inApp && !installed()) { if (android) toChrome(); else location.hash = '#more'; return; }
    if (!ask) return; const a = ask; ask = null; a.prompt(); a.userChoice.then(installState, installState);
  });
  installState();
  // links in posts: epinava.org/calc/?install highlights the Install button (and skips the tour)
  const WANT_INSTALL = new URLSearchParams(location.search).has('install');
  if (WANT_INSTALL) { const b = $('app-install'); b.style.boxShadow = '0 0 0 4px #f2b632'; b.style.animation = 'none'; setTimeout(() => b.scrollIntoView({block: 'center'}), 300); }

  // ---- the tour: once, on the first visit to the home page, and again from Help ----
  let touring = false;
  function tour() {
    if (touring || now !== 'home') return;
    touring = true; keep(TOURED, '1');
    const w = work(), said = h('p', { 'aria-live': 'polite' });
    const steps = [
      [() => search.parentNode, 'Find it by typing', ['Type a word such as EDD, sugar or gutkha. Or scroll: everything is in six groups.']],
      [() => $('app-mine'), 'Yours come first', w ? [w[0] + ' calculators are at the top, and the first two are also at the bottom. The ones you use move up by themselves, so there is nothing to set.'] : ['The ones you use most move to the top by themselves. To start with your own work, tap it:', workChips((n) => { said.textContent = n ? n + ' calculators are now at the top, and the first two are at the bottom.' : ''; paint(); }), said]],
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
  const chosen = h('p', { role: 'status' });
  const say = () => { const w = work(); chosen.textContent = w ? w[0] + ' is chosen. First now: ' + mine().map((t) => SHORT[t.id] || t.name).join(', ') + '.' : 'No department is chosen. The order follows what you use.'; };
  fill($('app-first'), workChips(say), chosen); say();
  fill($('app-send'), Object.keys(WORK).map((k) => h('li', {}, h('span', {}, h('b', {}, WORK[k][0]), h('small', {}, 'epinava.org/calc/#' + k)), h('a', { 'aria-label': 'Send the ' + WORK[k][0] + ' link on WhatsApp', target: '_blank', rel: 'noopener', href: 'https://wa.me/?text=' + encodeURIComponent('Epinava calculators for ' + WORK[k][0].toLowerCase() + '. Free, and they work without internet: ' + SITE + k) }, 'Send'))));

  // Help: survey mode on or off (health-tools/common.js keeps the lists)
  if (T.survey) {
    const sw = h('input', { type: 'checkbox', id: 'app-survey-on', onchange: () => { T.survey.set(sw.checked); sstate(); } }), said = h('p', { role: 'status', class: 'ht-note' });
    const sstate = () => { sw.checked = T.survey.on(); const n = T.survey.unsaved(); said.textContent = (sw.checked ? 'Survey mode is on.' : 'Survey mode is off.') + (n ? ' ' + n + ' people are not downloaded yet: open the calculator and its survey line to download them.' : ''); };
    fill($('app-survey'), h('label', { class: 'app-switch', for: 'app-survey-on' }, sw, h('span', {}, 'Survey mode')), said); sstate();
    document.addEventListener('ht-survey', sstate);
  }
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
