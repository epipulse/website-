/* Research basics: ten stops, one shown at a time. The plain text in the page is what shows without JavaScript;
   each block below replaces the text of one stop with something to try. The sums are in basics-math.js. */
(function () {
  'use strict';
  const M = window.BasicsMath, box = document.getElementById('rb');
  if (!M || !box) return;

  // ---------- small helpers ----------
  const NS = 'http://www.w3.org/2000/svg';
  function put(e, kids) { kids.flat(9).forEach(k => { if (k != null && k !== false) e.append(k.nodeType ? k : String(k)); }); return e; }
  function set(e, a) {
    for (const k in a || {}) {
      const v = a[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    return e;
  }
  const h = (t, a, ...kids) => put(set(document.createElement(t), a), kids);
  const s = (t, a, ...kids) => put(set(document.createElementNS(NS, t), a), kids);
  const fill = (e, ...kids) => { e.textContent = ''; return put(e, kids); };
  const say = () => h('div', { class: 'rb-say', 'aria-live': 'polite' });
  const press = (btns, on) => btns.forEach(b => b.setAttribute('aria-pressed', b === on));
  const link = (url, text) => h('a', { href: url }, text);
  const go = (id, text) => h('a', { href: '#' + id }, text);
  const pct = x => { const v = x * 100; return ((v > 0 && v < 10) || (v > 99 && v < 100) ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v)) + '%'; };
  const two = x => x >= 100 ? Math.round(x).toLocaleString('en-IN') : x >= 10 ? x.toFixed(1) : x.toFixed(2);
  const TEAL = '#008f78', HOT = '#c2410c';
  const icon = d => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s('path', { d }));

  const person = (x, y, c, k = 1) => s('g', { transform: `translate(${x} ${y}) scale(${k})`, fill: c }, s('circle', { cx: 6, cy: 4, r: 3.4 }), s('path', { d: 'M0 20v-5a6 6 0 0 1 12 0v5z' }));
  const COLOR = { i: HOT, w: TEAL, q: '#8ea39c' };   // ill, well, not known yet
  const crowd = who => s('svg', { viewBox: '0 0 58 22', 'aria-hidden': 'true' }, [...who].map((c, i) => person(1 + i * 15 + (4 - who.length) * 7.5, 1, COLOR[c])));

  // ---------- the map and moving between stops ----------
  const STOPS = [
    ['question', 'Question', 'M9 9a3 3 0 1 1 4.2 2.7c-.9.4-1.2 1-1.2 1.8M12 17h.01M21 12a9 9 0 1 1-4-7.5'],
    ['design', 'Design', 'M12 3v6M12 9 5 15M12 9l7 6M3 15h4v5H3zM17 15h4v5h-4z'],
    ['sample', 'Sample', 'M5 5h.01M12 5h.01M19 5h.01M5 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0'],
    ['bias', 'Bias', 'M12 4v16M8 20h8M4 8l16-3M4 8l-2 6h5zM20 5l-2 6h5z'],
    ['ethics', 'Ethics', 'M12 3l8 3v6c0 5-3.500 7.500-8 9-4.500-1.500-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5'],
    ['risk', 'Risk', 'M4 4h16v16H4zM12 4v16M4 12h16'],
    ['chance', 'Chance', 'M4 4h16v16H4zM8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01'],
    ['tests', 'Tests', 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.500 15h9'],
    ['report', 'Report', 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6'],
    ['authors', 'Authors', 'M9 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0M5 21c0-4 3-7 7-7s7 3 7 7']
  ];
  const secs = STOPS.map(([id]) => document.getElementById(id));
  if (secs.some(x => !x)) return;
  const KEY = 'epinava-basics';
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { /* no storage: ticks last for this visit */ }
  if (!Array.isArray(seen)) seen = [];

  box.classList.add('rb-js');
  const tiles = STOPS.map(([id, name, d]) => h('a', { href: '#' + id }, icon(d), name));
  box.prepend(h('nav', { 'aria-label': 'The ten stops' }, h('ol', { class: 'rb-map' }, tiles.map(t => h('li', null, t)))));
  secs.forEach((sec, i) => {
    const h2 = sec.querySelector('h2');
    h2.tabIndex = -1;
    sec.append(h('nav', { class: 'rb-move', 'aria-label': 'Next and previous stop' },
      i ? h('a', { href: '#' + STOPS[i - 1][0], 'aria-label': 'Back to ' + STOPS[i - 1][1] }, 'Back') : null,
      i < 9 ? h('a', { class: 'next', href: '#' + STOPS[i + 1][0] }, 'Next: ' + STOPS[i + 1][1]) : h('a', { class: 'next', href: '#further' }, 'Go further')));
  });

  function show(move) {
    let at = STOPS.findIndex(x => '#' + x[0] === location.hash);
    if (at < 0) { if (move) return; at = 0; }      // a link to another part of the page
    secs.forEach((x, i) => { x.hidden = i !== at; });
    if (!seen.includes(STOPS[at][0])) seen.push(STOPS[at][0]);
    try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) { /* as above */ }
    tiles.forEach((t, i) => {
      if (i === at) t.setAttribute('aria-current', 'step'); else t.removeAttribute('aria-current');
      t.classList.toggle('done', i !== at && seen.includes(STOPS[i][0]));
    });
    if (move) { const h2 = secs[at].querySelector('h2'); h2.focus({ preventScroll: true }); h2.scrollIntoView({ block: 'start' }); }
  }
  addEventListener('hashchange', () => show(true));

  const spot = id => { const e = document.getElementById('rb-' + id); e.textContent = ''; return e; };

  // ---------- 1. question ----------
  (function () {
    const root = spot('question');
    const ASK = [['P', 'Who is studied?', 'Population'], ['I', 'What happens to them?', 'Intervention or exposure'], ['C', 'Compared with what?', 'Comparison'], ['O', 'What is measured?', 'Outcome'], ['T', 'When?', 'Time']];
    const BITS = ['In ', ['P', 'adults with high blood pressure in a rural block'], ', does ', ['I', 'a monthly home visit by a health worker'], ', compared with ', ['C', 'usual clinic care'], ', lower ', ['O', 'systolic blood pressure'], ' ', ['T', 'at six months'], '?'];
    let at = 0;
    const ask = h('h3', { 'aria-live': 'polite' });
    const btns = [];
    const line = h('p', { class: 'rb-sentence' }, BITS.map(b => {
      if (typeof b === 'string') return b;
      // a span and not a button, so that long parts wrap with the sentence
      const el = h('span', { role: 'button', tabindex: 0, onclick: () => tap(b[0], el), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(b[0], el); } } }, b[1]);
      btns.push(el);
      return el;
    }));
    const out = say();
    function next() { ask.textContent = at < 5 ? 'Tap: ' + ASK[at][1] : 'That is PICOT, the parts of a good question'; }
    function tap(k, el) {
      if (at > 4 || el.classList.contains('right')) return;
      btns.forEach(b => b.classList.remove('wrong'));
      if (k === ASK[at][0]) {
        el.classList.add('right');
        el.prepend(h('i', null, k));
        fill(out, h('b', null, ASK[at][2] + '. '), at < 4 ? 'Yes.' : 'All five found.');
        at++;
        next();
      } else { el.classList.add('wrong'); fill(out, 'Not that one. ', h('b', null, ASK[at][1]), ' Try again.'); }
    }
    next();
    fill(out, 'This question has five parts.');

    const WRITE = [['In', 'Who', 'children under five in Guntur'], ['does', 'What happens', 'iron syrup each week'], ['compared with', 'Compared with', 'no syrup'], ['change', 'Result', 'haemoglobin'], ['', 'When', 'at three months']];
    const mine = h('p', { class: 'rb-say', 'aria-live': 'polite' });
    const boxes = WRITE.map(([, label, eg], i) => h('input', { type: 'text', id: 'rb-w' + i, placeholder: eg, maxlength: 120, autocomplete: 'off', oninput: write }));
    function write() {
      const v = boxes.map((b, i) => b.value.trim() || WRITE[i][2]);
      mine.textContent = `In ${v[0]}, does ${v[1]}, compared with ${v[2]}, change ${v[3]} ${v[4]}?`;
    }
    write();
    const FINER = [['F', 'Feasible', 'You have enough people, skill, time and money.'], ['I', 'Interesting', 'You and others want the answer.'], ['N', 'Novel', 'It confirms, corrects or adds to what is known.'], ['E', 'Ethical', 'An ethics committee would approve it.'], ['R', 'Relevant', 'It matters to patients, policy or later research.']];
    const fin = say();
    const letters = FINER.map(([l, w, t]) => { const b = h('button', { type: 'button', 'aria-label': w, onclick: () => { press(letters, b); fill(fin, h('b', null, w + '. '), t); } }, l); return b; });
    put(root, [ask, line, out, h('hr'), h('h3', null, 'Is it worth doing? Tap each letter'), h('div', { class: 'rb-row even letters' }, letters), fin,
      h('hr'), h('details', null, h('summary', null, 'Write your own question'), WRITE.map(([, label], i) => h('label', { class: 'rb-field', for: 'rb-w' + i }, label, boxes[i])), mine)]);
    letters[0].click();
  })();

  // ---------- 2. design ----------
  // cols: each column is a list of [words, people]; ways: how one column leads to the next (< means looking back)
  const DESIGNS = {
    cross: { name: 'Cross-sectional study', cols: [[['Everyone, once', 'qqqq']], [['Exposed?', 'qq'], ['Ill?', 'iww']]], when: ['Today', 'Same day'], do: 'Ask about exposure and disease at the same time.', get: 'Prevalence', mind: 'It cannot show which came first.' },
    case: { name: 'Case-control study', cols: [[['Exposed before?', 'qqq'], ['Exposed before?', 'qqq']], [['Has the disease', 'iii'], ['Does not', 'www']]], back: true, when: ['Past', 'Start here'], do: 'Start with ill and well people, then look back.', get: 'Odds ratio', mind: ['Ill people may remember more. ', go('bias', 'See bias')] },
    cohort: { name: 'Cohort study', cols: [[['Exposed', 'qqq'], ['Not exposed', 'qqq']], [['Who falls ill?', 'iiw'], ['Who falls ill?', 'iww']]], when: ['Start here', 'Later'], do: 'Start with exposed and unexposed people, then count who falls ill.', get: 'Risk ratio', mind: ['The two groups may differ in other ways. ', go('bias', 'See confounding')] },
    trial: { name: 'Randomised controlled trial', cols: [[['Chance decides', 'qqqq']], [['New treatment', 'qqq'], ['Usual care', 'qqq']], [['Result?', 'iww'], ['Result?', 'iiw']]], when: ['Start', 'Treat', 'Later'], do: 'Let chance decide who gets the treatment, then compare results.', get: 'Risk ratio and risk difference', mind: ['Register it before the first person joins. ', go('ethics', 'See ethics')] },
    given: { name: 'Non-randomised intervention study', cols: [[['People or place decides', 'qqqq']], [['Programme', 'qqq'], ['No programme', 'qqq']], [['Result?', 'iww'], ['Result?', 'iiw']]], when: ['Start', 'Give', 'Later'], do: 'Give a treatment or programme to one group, without chance choosing it.', get: 'Difference between groups', mind: ['The groups may differ from the start. ', go('bias', 'See confounding')] },
    test: { name: 'Diagnostic accuracy study', cols: [[['Same people', 'qqqq']], [['New test', 'iiw'], ['Best test we have', 'iww']], [['Do they agree?', '']]], when: ['Start', 'Test twice', 'Compare'], do: 'Give everyone the new test and the reference test.', get: 'Sensitivity and specificity', mind: ['A positive result means less when the disease is rare. ', go('tests', 'See tests')] },
    talk: { name: 'Qualitative study', cols: [[['People who lived it', 'qqq']], [['Interviews, groups', '']], [['Themes', '']]], when: ['Choose', 'Listen', 'Make sense'], do: 'Listen to people and look for themes in what they say.', get: 'Reasons and experiences', mind: 'It tells you why, not how many.' },
    review: { name: 'Systematic review', cols: [[['All studies found', '']], [['Judge each one', '']], [['One summary', '']]], when: ['Search', 'Sift', 'Combine'], do: 'Find, judge and sum up every study on one question.', get: 'The whole evidence in one place', mind: [link('srma_tutorial.html', 'Our step by step training'), ' takes you through one.'] },
    report: { name: 'Case report', cols: [[['One patient', 'i']], [['What was unusual', '']]], when: ['Seen', 'Told'], do: 'Describe one patient, or a few, in detail.', get: 'A first signal', mind: 'With no comparison group, it cannot show a cause.' }
  };
  function arrows(n, m, back) {
    const Y = { 1: [86], 2: [40, 132] }, lines = [];
    (n === m ? Y[n].map(y => [y, y]) : Y[n].flatMap(a => Y[m].map(b => [a, b]))).forEach(([a, b]) => {
      lines.push(s('path', { d: `M3 ${a}C13 ${a} 11 ${b} 21 ${b}`, fill: 'none', stroke: '#4b5a55', 'stroke-width': 2 }));
      lines.push(s('path', { d: back ? `M8 ${a - 5}L2 ${a}l6 5` : `M17 ${b - 5}l6 5-6 5`, fill: 'none', stroke: '#4b5a55', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    });
    return s('svg', { viewBox: '0 0 26 172', 'aria-hidden': 'true' }, lines);
  }
  function picture(d) {
    const flow = h('div', { class: 'rb-flow' });
    d.cols.forEach((c, i) => {
      if (i) flow.append(arrows(d.cols[i - 1].length, c.length, d.back));
      flow.append(h('div', null, c.map(([words, who]) => h('div', { class: 'rb-node' }, who ? crowd(who) : null, words))));
    });
    return [flow, h('p', { class: 'rb-when' }, d.when.map(w => h('span', null, w)))];
  }
  (function () {
    const root = spot('design');
    const TREE = {
      start: ['What do you want to know?', [['How common something is, or what it is linked to', 'link'], ['Whether a treatment or programme works', 'works'], ['Whether a test finds a disease', '=test'], ['How people feel, think or decide', '=talk'], ['What all past studies say together', '=review'], ['What happened to one unusual patient', '=report']]],
      link: ['How will you start?', [['One group, asked everything once', '=cross'], ['People with the disease and people without it', '=case'], ['People exposed and not exposed, followed over time', '=cohort']]],
      works: ['Can chance decide who gets it?', [['Yes', '=trial'], ['No', '=given']]]
    };
    const step = h('div'), pick = h('select', { id: 'rb-pick', onchange: () => { if (pick.value) result(pick.value, true); } }, h('option', { value: '' }, 'Choose a design'), Object.keys(DESIGNS).map(k => h('option', { value: k }, DESIGNS[k].name)));
    function question(k, focus) {
      const head = h('h3', { tabindex: -1 }, TREE[k][0]);
      fill(step, head, h('div', { class: 'rb-list' }, TREE[k][1].map(([t, to]) => h('button', { type: 'button', onclick: () => to[0] === '=' ? result(to.slice(1)) : question(to, true) }, t))),
        k === 'start' ? null : h('div', { class: 'rb-row' }, h('button', { type: 'button', onclick: () => question('start', true) }, 'Start again')));
      if (focus) { pick.value = ''; head.focus(); }
    }
    function result(k, stay) {
      const d = DESIGNS[k], head = h('h3', { tabindex: -1 }, d.name);
      fill(step, head, picture(d), h('dl', null, h('dt', null, 'Do'), h('dd', null, d.do), h('dt', null, 'Get'), h('dd', null, d.get), h('dt', null, 'Watch for'), h('dd', null, d.mind)),
        h('div', { class: 'rb-row' }, h('button', { type: 'button', onclick: () => question('start', true) }, 'Start again')));
      pick.value = k;
      if (!stay) head.focus();
    }
    question('start');
    put(root, [step, h('hr'), h('label', { class: 'rb-field', for: 'rb-pick' }, 'Or go straight to a design', pick),
      h('p', { class: 'rb-note' }, h('b', { style: 'color:' + HOT }, 'Orange'), ' people are ill, ', h('b', { style: 'color:#00705e' }, 'green'), ' are well, grey is not known yet.')]);
  })();

  // ---------- 3. sample ----------
  (function () {
    const root = spot('sample');
    const WAYS = [['simple', 'Simple random', 'Every house has the same chance, like names from a bag.'], ['systematic', 'Systematic', 'Start at a random house, then take every 4th along the road.'], ['stratified', 'Stratified', 'Draw separately in forest and road hamlets, so both are always there.'], ['cluster', 'Cluster', 'Pick 2 whole hamlets and visit every house. Less travel, less precise: you need more people.']];
    let way = 0;
    const map = h('div'), out = say();
    const place = i => { const g = Math.floor(i / 12), n = i % 12; return [8 + (g % 4) * 80 + (n % 4) * 16.5, 20 + Math.floor(g / 4) * 88 + Math.floor(n / 4) * 21]; };
    function run() {
      const got = new Set(M.draw(WAYS[way][0], Math.random)), forest = [...got].filter(i => i >= M.FOREST).length;
      fill(map, s('svg', { class: 'rb-village', viewBox: '0 0 326 192', role: 'img', 'aria-label': `Village map. ${got.size} of 96 houses picked, ${forest} of them in the forest hamlets.` },
        Array.from({ length: 8 }, (_, g) => s('rect', { x: 2 + (g % 4) * 80, y: 14 + Math.floor(g / 4) * 88, width: 76, height: 72, rx: 9, fill: g > 5 ? '#d3e8dc' : '#f1f4f2', stroke: g > 5 ? '#6fa98f' : '#dfe8e4' })),
        s('text', { x: 162, y: 189 }, 'Forest hamlets'),
        Array.from({ length: M.HOUSES }, (_, i) => { const [x, y] = place(i), on = got.has(i); return s('path', { d: `M${x} ${y + 7}l6.500-6.500 6.500 6.500v8.500h-13z`, fill: on ? HOT : '#fff', stroke: on ? HOT : '#8ea39c', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }); })));
      fill(out, h('p', null, h('b', null, WAYS[way][1] + '. '), WAYS[way][2]), h('p', null, 'Forest houses picked: ', h('b', null, forest), '. Their fair share is 6.'));
    }
    const btns = WAYS.map(([, name], i) => h('button', { type: 'button', onclick: () => { way = i; press(btns, btns[i]); run(); } }, name));
    press(btns, btns[0]);
    run();

    const F = [['p', 'Prevalence, %', 15], ['d', 'Error, ± %', 5], ['e', 'Design effect', 1], ['l', 'Refusals, %', 10]];
    const f = {}, need = say();
    F.forEach(([k, , v]) => { f[k] = h('input', { type: 'number', inputmode: 'decimal', id: 'rb-n' + k, value: v, min: k === 'e' ? 1 : 0, max: k === 'e' ? 20 : 99, step: 'any', oninput: count }); });
    const num = e => e.value.trim() === '' ? NaN : +e.value;
    function count() {
      const p = num(f.p), d = num(f.d), e = num(f.e), l = num(f.l), r = M.sampleSize(p, d, e, l);
      if (!r) { fill(need, 'Prevalence and error need a number between 0 and 100, and the design effect is 1 or more.'); return; }
      const N = x => x.toLocaleString('en-IN');
      fill(need, h('b', { class: 'big' }, N(r.total) + ' people'),
        h('p', null, `${N(r.base)} for ${p}% ± ${d}%` + (e > 1 ? `, ${N(r.cluster)} with the design effect` : '') + (l > 0 ? `, then more because ${l}% will not take part.` : '.')),
        d >= p || d >= 100 - p ? h('p', null, h('b', null, 'The error is as large as the prevalence itself. Choose a smaller one.')) : null);
    }
    count();
    put(root, [h('div', { class: 'rb-row two' }, btns), map, h('div', { class: 'rb-row' }, h('button', { type: 'button', class: 'go', onclick: run }, 'Draw again')), out,
      h('hr'), h('h3', null, 'How many people for a prevalence survey?'),
      h('div', { class: 'rb-grid' }, F.map(([k, label]) => h('label', { class: 'rb-field', for: 'rb-n' + k }, label, f[k]))), need,
      h('p', { class: 'rb-note', style: 'margin-top:.7rem' }, 'Keep the design effect at 1 for a simple random sample. The UN guide uses 2 for cluster surveys when nothing better is known. This is for 95% confidence.')]);
  })();

  // ---------- 4. bias ----------
  (function () {
    const root = spot('bias');
    // made-up numbers: ill and all, for readers and for others
    const YOUNG = [[5, 100], [20, 400]], OLD = [[120, 400], [30, 100]], ALL = [0, 1].map(i => [YOUNG[i][0] + OLD[i][0], YOUNG[i][1] + OLD[i][1]]);
    const bars = h('div', { class: 'rb-bars' }), out = say();
    const bar = ([ill, n], name, cls) => h('div', { class: 'rb-bar' + cls }, h('span', null, name), h('span', { class: 'rb-track' }, h('i', { style: `width:${ill / n * 100 / .32}%` })), h('b', null, pct(ill / n)));
    const pair = (t, g) => [h('h4', null, t), bar(g[0], 'Read it daily', ''), bar(g[1], 'Do not', ' b')];
    function view(split) {
      press([b1, b2], split ? b2 : b1);
      fill(bars, split ? [pair('Under 45', YOUNG), pair('45 and over', OLD)] : pair('Everyone', ALL));
      fill(out, split ? [h('p', null, h('b', null, 'The difference is gone.'), ' Older people read newspapers more, and have more high blood pressure.'), h('p', null, 'Age was the confounder: linked to the reading and a cause of the disease.')]
        : h('p', null, h('b', null, 'Readers have 2.5 times the risk.'), ' Does the newspaper do it? Tap Split by age.'));
    }
    const b1 = h('button', { type: 'button', onclick: () => view(false) }, 'Everyone'), b2 = h('button', { type: 'button', onclick: () => view(true) }, 'Split by age');
    view(false);

    const NAMES = ['Recall bias', 'Selection bias', 'Detection bias', 'Confounding'];
    const CARDS = [
      ['Mothers of babies born with a defect remember every tablet they took. Other mothers remember fewer.', 0, 'The two groups remember differently.'],
      ['Four in ten people refuse a survey on alcohol. Heavy drinkers refuse most often.', 1, 'Those who answer are not like those who refuse.'],
      ['The doctor knows who smokes, and sends smokers for more chest scans.', 2, 'More looking finds more disease in one group.'],
      ['Coffee drinkers have more lung cancer. More of them also smoke.', 3, 'Smoking is linked to coffee and causes the disease.']
    ];
    let at = 0;
    const quiz = h('div');
    function card(focus) {
      const [t, right, why] = CARDS[at], res = say(), head = h('h3', { tabindex: -1 }, `What went wrong? ${at + 1} of ${CARDS.length}`);
      res.hidden = true;
      const btns = NAMES.map((n, i) => h('button', { type: 'button', onclick: () => {
        press(btns, btns[i]); res.hidden = false;
        if (i !== right) { fill(res, h('b', null, 'Not quite. '), 'Look at which group is seen, asked or measured differently.'); return; }
        fill(res, h('p', null, h('b', null, 'Yes, ' + n.toLowerCase() + '. '), why), h('div', { class: 'rb-row', style: 'margin:0' }, h('button', { type: 'button', class: 'go', onclick: () => { at = (at + 1) % CARDS.length; card(true); } }, at < 3 ? 'Next one' : 'Start over')));
      } }, n));
      fill(quiz, head, h('p', null, t), h('div', { class: 'rb-row two' }, btns), res);
      if (focus) head.focus();
    }
    card();
    put(root, [h('div', { class: 'rb-row even' }, b1, b2), h('h3', { style: 'margin:0' }, 'Share with high blood pressure'), bars, out, h('p', { class: 'rb-note', style: 'margin-top:.6rem' }, 'Made-up numbers, 1,000 people. In a real study: restrict, match, split into groups, or adjust in the analysis.'), h('hr'), quiz,
      h('p', { class: 'rb-note', style: 'margin-top:.8rem' }, 'The four stories are made up. A bigger sample does not remove bias, and it usually cannot be repaired after the study.')]);
  })();

  // ---------- 5. ethics ----------
  (function () {
    const root = spot('ethics');
    const SEND = 'Send it to the committee. ';
    const LIST = [
      ['Old records', 'Old records, names removed', ['Likely a quick (expedited) review', SEND + 'Records that cannot identify anyone are usually no more than minimal risk.'], ['Ask for a waiver', 'If the risk is less than minimal, the committee can waive consent.'], ['Optional', 'You can register before you start collecting the data.']],
      ['Questionnaire', 'Questionnaire for adult patients', ['Quick or full review, by risk', SEND + 'More than minimal risk, or people who are vulnerable, means full review.'], ['Written and voluntary', 'In a language they understand, before the first question.'], ['Optional', 'Any type of study can be registered. It is free.']],
      ['School survey', 'Health survey of school children', ['Full review', SEND + 'Children are a vulnerable group.'], ['Parent consents, child agrees', 'A child may say no. The school may have to agree too.'], ['Optional', 'Any type of study can be registered. It is free.']],
      ['Medicine trial', 'Trial of a medicine', ['Full review', SEND + 'It carries more than minimal risk.'], ['Written and voluntary', 'Before any study procedure.'], ['Yes, before the first person joins', 'CTRI does not register trials that have already begun. You need the ethics approval to register.']],
      ['Ward audit', 'Quality audit in my ward', ['Likely exempt', SEND + 'It decides that it is exempt, not you.'], ['Ask the committee', 'It depends on what you collect.'], ['Optional', 'Any type of study can be registered.']],
      ['Systematic review', 'Systematic review of published papers', ['No submission needed', 'If the protocol follows standard guidelines and is registered first (ICMR, 2024).'], ['None', 'No one is recruited.'], ['Yes, the protocol', 'In a registry such as PROSPERO, before you start.']]
    ];
    const ICON = ['M12 3l8 3v6c0 5-3.500 7.500-8 9-4.500-1.500-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5', 'M4 20l1-4L16 5l3 3L8 19zM13 20h7', 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h3'];
    const ASK = ['Ethics committee', 'Consent', 'Register'];
    const out = h('div', { 'aria-live': 'polite' });
    const btns = LIST.map((x, i) => h('button', { type: 'button', onclick: () => {
      press(btns, btns[i]);
      fill(out, h('h3', null, x[1]), ASK.map((a, j) => h('div', { class: 'rb-gate' }, icon(ICON[j]), h('p', null, h('span', null, a), h('b', null, x[j + 2][0]), x[j + 2][1]))));
    } }, x[0]));
    put(root, [h('div', { class: 'rb-row two' }, btns), out, h('p', { class: 'rb-note' }, 'This is a guide. Your own ethics committee has the last word.')]);
    btns[1].click();
  })();

  // ---------- 6. risk ----------
  (function () {
    const root = spot('risk');
    const EG = [['TB in a prison', ['East wing', 28, 157], ['West wing', 4, 137], 'TB'], ['Chickenpox', ['Vaccinated', 18, 152], ['Not vaccinated', 3, 7], 'chickenpox']];
    let names = ['Exposed', 'Not exposed'];
    const I = [0, 1, 2, 3].map(i => h('input', { type: 'number', inputmode: 'numeric', min: 0, step: 1, id: 'rb-r' + i, oninput: () => { names = ['Exposed', 'Not exposed']; press(egs, null); calc(); } }));
    const rows = [h('th', { scope: 'row' }), h('th', { scope: 'row' })], pics = h('div', { class: 'rb-hundreds' }), out = say();
    const cc = h('input', { type: 'checkbox', id: 'rb-cc', onchange: calc });
    function load(e, b) { names = [e[1][0], e[2][0]]; [e[1][1], e[1][2], e[2][1], e[2][2]].forEach((v, i) => { I[i].value = v; }); cc.checked = false; press(egs, b); calc(); }
    const egs = EG.map(e => { const b = h('button', { type: 'button', onclick: () => load(e, b) }, e[0]); return b; });
    const hundred = (r, name, c) => { const k = Math.round(r * 100); return h('div', null, s('svg', { viewBox: '0 0 100 100', role: 'img', 'aria-label': `${name}: about ${k} in 100 ill` }, Array.from({ length: 100 }, (_, i) => s('circle', { cx: 5 + i % 10 * 10, cy: 5 + Math.floor(i / 10) * 10, r: 3.7, fill: i < k ? HOT : '#d5e0dc' }))), h('p', null, name, h('b', null, pct(r)))); };
    function calc() {
      rows[0].textContent = names[0]; rows[1].textContent = names[1];
      I.forEach((e, i) => e.setAttribute('aria-label', names[i < 2 ? 0 : 1] + (i % 2 ? ', all people' : ', ill')));
      const t = M.twoByTwo(...I.map(e => e.value.trim() === '' ? NaN : +e.value));
      pics.hidden = !t || cc.checked;
      if (!t) { fill(out, 'Fill all four boxes with whole numbers. The ill cannot be more than all.'); return; }
      fill(pics, hundred(t.r1, names[0]), hundred(t.r0, names[1]));
      const cc1 = cc.checked, est = cc1 ? t.or : t.rr, ci = cc1 ? t.orCI : t.rrCI, word = cc1 ? 'Odds ratio' : 'Risk ratio';
      if (est == null) { fill(out, `The ${word.toLowerCase()} cannot be worked out with a zero in the table.`); return; }
      const clear = ci[0] > 1 || ci[1] < 1;
      fill(out, h('b', { class: 'big' }, `${word} ${two(est)}`),
        h('p', null, `95% confidence interval ${two(ci[0])} to ${two(ci[1])}. `, clear ? 'It leaves out 1, the value for no difference.' : 'It includes 1, so no difference is still possible.'),
        cc1 ? h('p', null, 'You chose how many ill and well people to include, so the risks and the risk ratio cannot be worked out.')
          : h('p', null, `Per 100 people: ${Math.abs(t.diff * 100).toFixed(1)} ${t.diff >= 0 ? 'more' : 'fewer'} ill.`, t.or == null ? '' : ` Odds ratio ${two(t.or)}` + (Math.abs(Math.log(t.or / t.rr)) > .1 ? ', further from 1 because the disease is not rare here.' : ', close to the risk ratio.')),
        t.small ? h('p', { class: 'rb-note' }, 'One group in the table has fewer than 5 people, so the interval is only rough.') : null);
    }
    put(root, [h('div', { class: 'rb-row even' }, egs),
      h('table', null, h('thead', null, h('tr', null, h('td', null, h('span', { class: 'visually-hidden' }, 'Group')), h('th', { scope: 'col' }, 'Ill'), h('th', { scope: 'col' }, 'All'))), h('tbody', null, h('tr', null, rows[0], h('td', null, I[0]), h('td', null, I[1])), h('tr', null, rows[1], h('td', null, I[2]), h('td', null, I[3])))),
      pics, out, h('label', { class: 'rb-tick', for: 'rb-cc' }, cc, 'This was a case-control study: I chose people because they were ill or well')]);
    load(EG[0], egs[0]);
  })();

  // ---------- 7. chance ----------
  (function () {
    const root = spot('chance'), TRUE = .3;
    let n = 200, done = 0, missed = 0, last = [];
    const pic = h('div'), out = say();
    const X = p => 10 + p / .68 * 300;
    function one() {
      const x = M.binomial(n, TRUE, Math.random), ci = M.interval(x, n), miss = ci[0] > TRUE || ci[1] < TRUE;
      done++; if (miss) missed++;
      last.push([x / n, ci, miss]); last = last.slice(-20);
    }
    function paint() {
      fill(pic, s('svg', { class: 'rb-ci', viewBox: '0 0 320 252', role: 'img', 'aria-label': `The last ${last.length} surveys. ${last.filter(l => l[2]).length} of their intervals miss the true 30%.` },
        s('line', { x1: X(TRUE), x2: X(TRUE), y1: 18, y2: 232, stroke: '#0b2f2a', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }), s('text', { x: X(TRUE), y: 12, 'text-anchor': 'middle' }, 'True value 30%'),
        last.map(([p, ci, miss], i) => { const y = 27 + i * 10.4, c = miss ? HOT : TEAL; return s('g', { stroke: c, fill: c, 'stroke-width': miss ? 3.4 : 2 }, s('line', { x1: X(ci[0]), x2: X(ci[1]), y1: y, y2: y, 'stroke-linecap': 'round' }), miss ? s('path', { d: `M${X(p)} ${y - 4}l4 4-4 4-4-4z`, stroke: 'none' }) : s('circle', { cx: X(p), cy: y, r: 3, stroke: 'none' })); }),
        [0, .2, .4, .6].map(p => s('text', { x: X(p), y: 248, 'text-anchor': p ? 'middle' : 'start' }, p * 100 + '%'))));
      fill(out, h('b', { class: 'big' }, `${missed} of ${done} missed`), h('p', null, 'Orange intervals miss the truth. In the long run about 5 in 100 do. In real life you run one survey and cannot see which kind you got.'));
    }
    const many = k => { for (let i = 0; i < k; i++) one(); paint(); };
    const sizes = [50, 200, 800].map(k => { const b = h('button', { type: 'button', onclick: () => { n = k; done = missed = 0; last = []; press(sizes, b); many(20); } }, k + ' people'); return b; });

    const TF = [['P = 0.03 means there is a 3% chance that the result is due to chance.', false, 'P is worked out as if there were no real difference. It cannot tell you how likely that is.'], ['P = 0.30 proves the treatment does not work.', false, 'A large P is not evidence of no effect. The study may have been too small.'], ['A very small P can go with an effect too small to matter.', true, 'P does not measure size or importance. Look at the effect and its interval.']];
    let at = 0;
    const quiz = h('div');
    function card(focus) {
      const [t, right, why] = TF[at], res = say(), head = h('h3', { tabindex: -1 }, `P values: true or false? ${at + 1} of 3`);
      res.hidden = true;
      const btns = [true, false].map(v => h('button', { type: 'button', onclick: () => {
        press(btns, btns[v ? 0 : 1]); res.hidden = false;
        fill(res, h('p', null, h('b', null, (v === right ? 'Right, it is ' : 'No, it is ') + right + '. '), why), h('div', { class: 'rb-row', style: 'margin:0' }, h('button', { type: 'button', class: 'go', onclick: () => { at = (at + 1) % 3; card(true); } }, at < 2 ? 'Next one' : 'Start over')));
      } }, v ? 'True' : 'False'));
      fill(quiz, head, h('p', null, t), h('div', { class: 'rb-row even' }, btns), res);
      if (focus) head.focus();
    }
    card();
    put(root, [h('div', { class: 'rb-row even', role: 'group', 'aria-label': 'People in each survey' }, sizes), pic, h('div', { class: 'rb-row even' }, h('button', { type: 'button', onclick: () => many(1) }, '1 more survey'), h('button', { type: 'button', class: 'go', onclick: () => many(20) }, '20 more')), out, h('hr'), quiz]);
    sizes[0].click();
  })();

  // ---------- 8. tests ----------
  (function () {
    const root = spot('tests');
    const S = [['prev', 'How common the disease is', 1, 1, 80], ['sens', 'Sensitivity: ill people it finds', 90, 50, 99], ['spec', 'Specificity: well people it clears', 90, 50, 99]], v = {}, o = {};
    const LOOK = { tp: [HOT, HOT, 'Ill, test positive'], fn: ['#fbe3d6', HOT, 'Ill, but missed'], fp: ['#2f6fb0', '#2f6fb0', 'Well, but positive'], tn: ['#e3ebe8', '#e3ebe8', 'Well, test negative'] };
    const pic = h('div'), key = h('ul', { class: 'rb-key' }), out = say(), more = h('p', { style: 'margin:0' });
    out.style.margin = '0 0 .8rem';
    function calc() {
      S.forEach(([k]) => { o[k].textContent = v[k].value + '%'; });
      const q = [+v.sens.value / 100, +v.spec.value / 100, +v.prev.value / 100], g = M.screen(...q, 1000), r = M.predictive(...q), pos = g.tp + g.fp, neg = g.tn + g.fn;
      const kinds = ['tp', 'fn', 'fp', 'tn'].flatMap(k => Array(g[k]).fill(k));
      fill(pic, s('svg', { class: 'rb-people', viewBox: '0 0 400 250', role: 'img', 'aria-label': `1,000 people: ${g.tp} ill and positive, ${g.fn} ill but missed, ${g.fp} well but positive, ${g.tn} well and negative.` }, kinds.map((k, i) => s('rect', { x: Math.floor(i / 25) * 10 + 1, y: i % 25 * 10 + 1, width: 8, height: 8, rx: 1.5, fill: LOOK[k][0], stroke: k === 'fn' ? HOT : null, 'stroke-width': k === 'fn' ? 1.4 : null }))));
      fill(key, Object.keys(LOOK).map(k => h('li', null, h('i', { style: `background:${LOOK[k][0]};border-color:${LOOK[k][1]}` }), h('span', null, h('b', null, g[k]), ' ' + LOOK[k][2]))));
      fill(out, h('b', { class: 'big' }, `Positive: ${pct(r.ppv)} are ill`), h('p', null, `${g.tp} of the ${pos} who test positive.`));
      fill(more, `Of the ${neg} who test negative, ${pct(r.npv)} are well.`, r.ppv < .5 ? ' Most positives are false here, because the disease is uncommon.' : '');
    }
    const sliders = S.map(([k, label, val, min, max]) => { o[k] = h('output', { for: 'rb-t' + k }); v[k] = h('input', { type: 'range', id: 'rb-t' + k, min, max, value: val, oninput: calc }); return h('div', { class: 'rb-slide' }, h('label', { for: 'rb-t' + k }, label, o[k]), v[k]); });
    const jump = (t, p) => h('button', { type: 'button', onclick: () => { v.prev.value = p; calc(); } }, t);
    calc();
    put(root, [out, pic, key, h('div', { class: 'rb-row even' }, jump('Rare: 1%', 1), jump('Common: 40%', 40)), sliders, more]);
  })();

  // ---------- 9. report ----------
  (function () {
    const root = spot('report'), E = 'https://equator-network.org/reporting-guidelines/';
    const G = [['Randomised trial', [['CONSORT', 'consort/', 'the finished trial'], ['SPIRIT', 'spirit', 'its protocol']]], ['Observational', [['STROBE', 'strobe', 'cohort, case-control and cross-sectional studies, 22 items']]], ['Systematic review', [['PRISMA', 'prisma', 'the review and its flow diagram']]], ['Diagnostic test', [['STARD', 'stard/', 'test accuracy studies']]], ['Qualitative', [['SRQR', 'srqr/', 'all qualitative studies'], ['COREQ', 'coreq/', 'interviews and focus groups']]], ['Case report', [['CARE', 'care/', 'one patient’s story']]], ['Not randomised', [['TREND', 'trend/', 'non-randomised evaluations']]]];
    const out = h('div', { 'aria-live': 'polite' });
    const btns = G.map(([n, l], i) => h('button', { type: 'button', onclick: () => { press(btns, btns[i]); fill(out, h('h3', null, n), h('div', { class: 'rs-tools', style: 'margin-bottom:0' }, l.map(([a, u, t]) => h('p', null, h('a', { href: E + u }, h('strong', null, a), 'For ' + t))))); } }, n));
    put(root, [h('div', { class: 'rb-row two' }, btns), out]);
    btns[1].click();
  })();

  // ---------- 10. authors ----------
  (function () {
    const root = spot('authors');
    const RULE = ['A real part in the idea, the design or the data', 'Wrote the paper or reviewed it critically', 'Approved the final version', 'Answers for all of the work'];
    const WHO = [['Me', []], ['Did all of it', [0, 1, 2, 3]], ['Collected data', [0]], ['Got the funding', []], ['Heads the unit', []], ['Fixed the English', []], ['An AI tool', null]];
    const out = say();
    const T = RULE.map((r, i) => h('input', { type: 'checkbox', id: 'rb-a' + i, onchange: () => { press(btns, btns[0]); judge(false); } }));
    function judge(ai) {
      const n = T.filter(t => t.checked).length;
      if (ai) fill(out, h('b', { class: 'big' }, 'Never an author'), h('p', null, 'It cannot answer for the work. Say in the paper how you used it.'));
      else if (n === 4) fill(out, h('b', { class: 'big' }, 'Author'), h('p', null, 'All four rules are met.'));
      else if (T[0].checked) fill(out, h('b', { class: 'big' }, 'Not yet an author'), h('p', null, 'They had a real part, so give them the chance to review the draft and approve it. Otherwise, thank them in the acknowledgements.'));
      else fill(out, h('b', { class: 'big' }, n ? 'Acknowledge' : 'Tick what applies'), h('p', null, n ? 'An author meets all four. Thank them by name and say what they did.' : 'All four are needed.'));
    }
    const btns = WHO.map(([name, set], i) => h('button', { type: 'button', onclick: () => {
      press(btns, btns[i]);
      T.forEach((t, j) => { t.checked = !!set && set.includes(j); });
      if (i && set && !set.length) fill(out, h('b', { class: 'big' }, 'Acknowledge'), h('p', null, 'This alone does not make an author. Thank them by name and say what they did.'));
      else judge(!set);
    } }, name));
    put(root, [h('div', { class: 'rb-row two' }, btns), RULE.map((r, i) => h('label', { class: 'rb-tick', for: 'rb-a' + i }, T[i], r)), out, h('p', { class: 'rb-note', style: 'margin-top:.7rem' }, 'Agree on the authors when you plan the study, not when you submit.')]);
    btns[1].click();
  })();

  show(STOPS.some(x => '#' + x[0] === location.hash));
})();
