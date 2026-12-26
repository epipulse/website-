/* Work and safety: a workplace walk-through checklist and a daily noise dose. Added to T.tools like more-page.js.
   Sources are named on screen and in the report (occupational_health.html has the full list). */
(function () {
  'use strict';
  const T = window.HealthTools, { h, number, field, fill, num } = T;
  const tool = (o) => T.tools.push(o);
  const go = (out) => () => out.scrollIntoView({ block: 'start' });
  const report = (o) => Object.assign({ date: 'Worked out on ' + T.today(), means: [], who: '', file: 'report', wordFirst: true }, o);
  const note = (...t) => h('p', { class: 'ht-note' }, t);
  const more = (title, ...kids) => h('details', {}, h('summary', {}, title), kids);
  const again = (words, f) => h('button', { type: 'button', class: 'ht-link', onclick: () => { f(); scrollTo(0, 0); } }, words);

  // ---- workplace walk-through ----
  // [id, group, question, what to do if not in place]
  const CHECK = window.WORK_CHECK = [
    ['w-list', 'Hazards', 'Hazards of each job are listed, and workers have been told about them', 'List the hazards of each job and explain them to the workers, in their language.'],
    ['w-chem', 'Hazards', 'Chemicals are labelled, and their safety data sheets are at hand', 'Label every container and keep the safety data sheets where the chemicals are used.'],
    ['w-mach', 'Hazards', 'Moving parts of machines are guarded', 'Guard moving parts; never remove a guard to work faster.'],
    ['w-noise', 'Hazards', 'People can talk at arm\u2019s length without shouting', 'Measure the noise (use the Noise dose calculator), quieten or enclose the source, and give ear protection meanwhile.'],
    ['w-dust', 'Hazards', 'Dust, fumes and vapours are controlled at the source (exhaust, wet methods, enclosure)', 'Control dust and fumes at the source; masks are the last line, not the first.'],
    ['w-heat', 'Hazards', 'In hot work: shade, cool drinking water and rest breaks', 'Give shade, cool water and rest breaks; shift heavy work to the cooler hours.'],
    ['w-ergo', 'Hazards', 'Heavy lifting and awkward postures have been reduced (trolleys, adjustable seats)', 'Use trolleys and lifting aids, adjust work heights, and rotate tasks.'],
    ['w-light', 'Hazards', 'Lighting and ventilation are enough for the work', 'Improve lighting at the work point and add ventilation.'],
    ['w-ppe', 'Protection', 'The right protective equipment is given free, fits, and is worn', 'Provide the right equipment free, in the right sizes, and train workers to use it.'],
    ['w-fire', 'Protection', 'Exits are clear and marked; fire extinguishers are in date', 'Clear and mark the exits, service the extinguishers, and hold a drill.'],
    ['w-aid', 'Protection', 'A stocked first-aid box and a trained first-aider are on every shift', 'Stock a first-aid box and train at least one first-aider per shift.'],
    ['w-water', 'Welfare', 'Safe drinking water is close to the work', 'Provide safe, cool drinking water near the work.'],
    ['w-loo', 'Welfare', 'Clean toilets and washing places, separate for women', 'Provide clean toilets and washing places, separate for women.'],
    ['w-check', 'Health', 'Workers get pre-placement and regular health check-ups suited to their hazards', 'Arrange check-ups suited to the hazard (hearing, lungs, blood lead and so on) and keep the records.'],
    ['w-rec', 'Health', 'Injuries, near misses and work-related illnesses are recorded and reported', 'Record every injury, near miss and work-related illness, and report as the law requires.'],
    ['w-train', 'People', 'Workers are trained in safe work and can raise a concern or stop unsafe work', 'Train workers when they join and yearly, and give them a way to raise concerns without fear.']
  ];
  tool({ id: 'work', name: 'Workplace checklist', hint: 'Walk-through, 16 points', group: 'Work and safety', words: 'occupational health safety osh code factory hygiene walk through inspection hazard ppe', icon: 'M4 21h16M6 21V9l6-4 6 4v12M10 21v-5h4v5M9 11h.1M15 11h.1', make() {
    const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), ans = {};
    const items = CHECK.map((c) => ({ id: c[0], name: c[2], opts: [['yes', 'Yes'], ['no', 'No'], ['na', 'Does not apply here']] }));
    const qs = T.questions(items, ans, () => draw());
    qs.classList.add('ht-long');
    const place = h('input', { type: 'text', placeholder: 'For example: brick kiln, Ward 4', maxlength: 80 });
    function draw() {
      const done = CHECK.filter((c) => ans[c[0]]), apply = done.filter((c) => ans[c[0]] !== 'na'), gaps = apply.filter((c) => ans[c[0]] === 'no');
      if (!done.length) { fill(out); bar.set(null, ''); return; }
      const all = done.length === CHECK.length, okN = apply.length - gaps.length;
      const big = gaps.length ? gaps.length + (gaps.length === 1 ? ' gap' : ' gaps') + (all ? '' : ' so far') : (all ? 'No gap found' : 'No gap so far');
      const small = okN + ' of ' + apply.length + ' in place' + (all ? '' : ' \u00B7 ' + done.length + ' of ' + CHECK.length + ' checked');
      const tone = gaps.some((c) => /w-(mach|fire|aid|chem)/.test(c[0])) ? 'bad' : gaps.length ? 'watch' : 'ok';
      const rows = CHECK.filter((c) => ans[c[0]]).map((c) => ({ name: c[2], value: '', word: ans[c[0]] === 'yes' ? 'In place' : ans[c[0]] === 'no' ? 'Gap' : 'Does not apply', tone: ans[c[0]] === 'no' ? 'watch' : 'ok' }));
      bar.set({ big, small, tone, report: () => report({ title: 'Workplace checklist', who: place.value.trim() || 'Workplace', rows, means: gaps.map((c) => c[3]), ref: 'Epinava walk-through checklist, built from the OSH Code, 2020 (sections 6 and 23), the MoHFW heat advisory 2026 and the ILO/IEA Ergonomic checkpoints' }) });
      fill(out, h('h3', {}, big), gaps.length ? [h('p', {}, 'To do first:'), h('ol', {}, gaps.map((c) => h('li', {}, c[3])))] : null);
    }
    draw();
    return h('div', {}, h('form', { class: 'ht-form', autocomplete: 'off', onsubmit: (e) => e.preventDefault() }, field('Workplace (optional)', place, 'Not saved unless you add it to a survey or share the report')),
      qs, out, again('Clear, next workplace', () => { qs.reset(); place.value = ''; draw(); }),
      note('Walk through the place where the work is done, ask the workers, then answer. "Gap" items are listed with what to do first. It does not replace an inspection under the law.'),
      more('What the OSH Code asks of employers', h('p', {}, 'Read the short guide: ', h('a', { href: '../occupational_health.html#code' }, 'The OSH Code in brief'), '.')),
      bar);
  } });

  // ---- daily noise dose ----
  // Permitted hours at L dBA: Model Factories Rules (DGFASLI, Schedule XXIV): 85 dBA for 8 h, halved for every 5 dB, nothing above 110.
  // NIOSH REL (1998): 85 dBA for 8 h, halved for every 3 dB, nothing above 140. Dose D = 100 x sum(C/T).
  const RULES = {
    india: { name: 'India, Model Factories Rules', crit: 85, ex: 5, top: 110, ref: 'DGFASLI Model Rules under the Factories Act, Schedule XXIV (85 dBA, 5 dB exchange, ceiling 110 dBA); your State\u2019s rules set the legal limit' },
    niosh: { name: 'NIOSH', crit: 85, ex: 3, top: 140, ref: 'NIOSH Criteria for a Recommended Standard: Occupational Noise Exposure, 1998 (85 dBA, 3 dB exchange)' }
  };
  const hm = (t) => t >= 24 ? 'all day' : t >= 1 ? (Math.round(t * 10) / 10) + ' h' : Math.max(1, Math.round(t * 60)) + ' min';
  const allowed = (L, r) => 8 / Math.pow(2, (L - r.crit) / r.ex);
  tool({ id: 'noise', name: 'Noise dose', hint: 'Daily dose from dB(A) and hours', group: 'Work and safety', words: 'noise dba decibel hearing loss nihl twa dose sound level factory', icon: 'M4 10v4h3l5 4V6L7 10zM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12', make() {
    const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out));
    let rule = 'india';
    const pick = T.segment('Limit used', [['india', 'India (85 dBA, 5 dB)'], ['niosh', 'NIOSH (85 dBA, 3 dB)']], 'india', (v) => { rule = v; draw(); });
    const rowsBox = h('div', { class: 'ht-noise' }), lines = [];
    function addLine() {
      const L = number({ placeholder: 'e.g. 92', 'aria-label': 'Sound level in dB(A), part ' + (lines.length + 1) }), H = number({ placeholder: 'e.g. 3', 'aria-label': 'Hours at that level, part ' + (lines.length + 1) });
      [L, H].forEach((b) => b.addEventListener('input', () => draw()));
      lines.push({ L, H }); rowsBox.append(h('div', { class: 'ht-pair' }, field(lines.length === 1 ? 'Sound level, dB(A)' : 'Next level, dB(A)', L), field('Hours a day at it', H)));
    }
    addLine(); addLine();
    function draw() {
      const r = RULES[rule], parts = lines.map((x) => ({ L: num(x.L.value), C: num(x.H.value) })).filter((x) => x.L > 0 && x.C > 0);
      if (!parts.length) { fill(out); bar.set(null, ''); return; }
      const hours = parts.reduce((a, x) => a + x.C, 0);
      if (hours > 24) { fill(out); bar.set(null, 'The hours add up to more than 24.'); return; }
      const over = parts.filter((x) => x.L > r.top), quiet = parts.filter((x) => x.L < r.crit - 2 * r.ex);
      const D = 100 * parts.reduce((a, x) => a + (x.L >= r.crit - 2 * r.ex ? x.C / allowed(x.L, r) : 0), 0);
      const twa = D > 0 ? (r.ex === 3 ? 10 : 16.61) * Math.log10(D / 100) + r.crit : null;
      const tone = over.length || D > 100 ? 'bad' : D >= 50 ? 'watch' : 'ok';
      const big = over.length ? 'Above the ceiling of ' + r.top + ' dB(A)' : 'Dose ' + Math.round(D) + '%' + (D > 100 ? ', over the limit' : D >= 50 ? ', below the limit' : ', well below the limit');
      const small = (twa ? '8-hour average ' + twa.toFixed(1) + ' dB(A) \u00B7 ' : '') + r.name;
      const rows = parts.map((x) => ({ name: x.L + ' dB(A) for ' + x.C + ' h', value: '', word: x.L > r.top ? 'Not allowed at any time' : 'Allowed ' + hm(allowed(x.L, r)) + ' a day', tone: x.L > r.top ? 'bad' : x.C > allowed(x.L, r) ? 'bad' : 'ok' }));
      const means = (tone === 'ok' ? ['Keep checking when machines or shifts change.'] : ['Quieten the source first: maintenance, enclosures, silencers, distance; then shorter time in noisy areas.', 'Meanwhile give ear plugs or muffs that fit, and check they are worn.', 'Hearing check (audiometry) on joining and every year for exposed workers.']).concat(quiet.length ? ['Levels below ' + (r.crit - 2 * r.ex) + ' dB(A) add almost nothing and are left out.'] : []);
      bar.set({ big, small, tone, report: () => report({ title: 'Daily noise dose', who: hours + ' hours a day', rows: rows.concat([{ name: 'Daily dose', value: Math.round(D) + '%', word: D > 100 ? 'Over the limit' : 'Within the limit', tone }]), means, ref: r.ref }) });
      fill(out, h('h3', {}, big), T.rowsOf({ rows }), h('ul', {}, means.map((m) => h('li', {}, m))));
    }
    draw();
    return h('div', {}, h('form', { class: 'ht-form', autocomplete: 'off', onsubmit: (e) => e.preventDefault() }, h('div', { class: 'ht-field' }, h('span', { class: 'ht-label' }, 'Limit used'), pick), rowsBox,
      h('button', { type: 'button', class: 'ht-link', onclick: () => { addLine(); } }, '+ Another level')),
      out, again('Clear, next worker', () => { lines.forEach((x) => { x.L.value = ''; x.H.value = ''; }); draw(); }),
      note('Use a sound level meter set to A-weighting, at the worker\u2019s ear. Rule of thumb: if you must shout to be heard at arm\u2019s length, it is probably 85 dB(A) or more. India\u2019s Model Factories Rules: 85 dB(A) for 8 hours, half the time for every 5 dB more, never above 110 dB(A); your State\u2019s rules set the legal limit.'),
      bar);
  } });

  // ---- lifting (revised NIOSH lifting equation, NIOSH Pub. 94-110, 2021 revision) ----
  // RWL = 23 kg x HM x VM x DM x AM x FM x CM; lifting index = load / RWL
  const FM = [[0.2, 1.0, 1.0, 0.95, 0.95, 0.85, 0.85], [0.5, 0.97, 0.97, 0.92, 0.92, 0.81, 0.81], [1.0, 0.94, 0.94, 0.88, 0.88, 0.75, 0.75], [2.0, 0.91, 0.91, 0.84, 0.84, 0.65, 0.65], [3.0, 0.88, 0.88, 0.79, 0.79, 0.55, 0.55], [4.0, 0.84, 0.84, 0.72, 0.72, 0.45, 0.45], [5.0, 0.8, 0.8, 0.6, 0.6, 0.35, 0.35], [6.0, 0.75, 0.75, 0.5, 0.5, 0.27, 0.27], [7.0, 0.7, 0.7, 0.42, 0.42, 0.22, 0.22], [8.0, 0.6, 0.6, 0.35, 0.35, 0.18, 0.18], [9.0, 0.52, 0.52, 0.3, 0.3, 0.0, 0.15], [10.0, 0.45, 0.45, 0.26, 0.26, 0.0, 0.13], [11.0, 0.41, 0.41, 0.0, 0.23, 0.0, 0.0], [12.0, 0.37, 0.37, 0.0, 0.21, 0.0, 0.0], [13.0, 0.0, 0.34, 0.0, 0.0, 0.0, 0.0], [14.0, 0.0, 0.31, 0.0, 0.0, 0.0, 0.0], [15.0, 0.0, 0.28, 0.0, 0.0, 0.0, 0.0]]; // [lifts a minute, <=1 h V<75, V>=75, 1-2 h V<75, V>=75, 2-8 h V<75, V>=75]
  function fmOf(f, col) {
    if (f > 15) return 0;
    f = Math.max(0.2, f);
    for (let i = 1; i < FM.length; i++) if (f <= FM[i][0]) { const a = FM[i - 1], b = FM[i], t = (f - a[0]) / (b[0] - a[0]); return (b[col] === 0 && f > a[0]) ? (t === 1 ? 0 : a[col] + t * (b[col] - a[col])) : a[col] + t * (b[col] - a[col]); }
    return FM[FM.length - 1][col];
  }
  const CM = { good: [1, 1], fair: [0.95, 1], poor: [0.9, 0.9] };
  function rwl(o) {
    const H = Math.max(25, o.H), D = Math.max(25, o.D), hi = o.V >= 75 ? 1 : 0, col = 1 + { short: 0, mid: 2, long: 4 }[o.dur] + hi;
    const m = { HM: H > 63 ? 0 : 25 / H, VM: o.V > 175 ? 0 : 1 - 0.003 * Math.abs(o.V - 75), DM: D > 175 ? 0 : 0.82 + 4.5 / D, AM: o.A > 135 ? 0 : 1 - 0.0032 * o.A, FM: fmOf(o.F, col), CM: CM[o.grip][hi] };
    return { m, rwl: 23 * m.HM * m.VM * m.DM * m.AM * m.FM * m.CM };
  }
  window.WorkLift = rwl; // for the tests
  tool({ id: 'lift', name: 'Lifting', hint: 'Safe weight, NIOSH equation', group: 'Work and safety', words: 'lifting niosh manual handling back pain ergonomics rwl lifting index load', icon: 'M7 20h10M9 20l1-7h4l1 7M12 13V9M8 9h8l-1-4H9z', make() {
    const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), box = {};
    const B = (k, label, hint, attrs) => { box[k] = number(attrs || {}); box[k].addEventListener('input', () => draw()); return field(label, box[k], hint); };
    let dur = 'long', grip = 'fair';
    const durS = T.segment('Lifting time in the day', [['short', '1 h or less'], ['mid', '1 to 2 h'], ['long', '2 to 8 h']], dur, (v) => { dur = v; draw(); });
    const gripS = T.segment('Grip on the load', [['good', 'Good'], ['fair', 'Fair'], ['poor', 'Poor']], grip, (v) => { grip = v; draw(); });
    function draw() {
      if (!box.F) return; // the boxes are made after the first call
      const v = (k) => num(box[k].value), need = ['load', 'H', 'V', 'D', 'F'].filter((k) => v(k) === null);
      if (need.length) { fill(out); bar.set(null, need.length < 5 ? 'Fill in all the measurements.' : ''); return; }
      const o = { H: v('H'), V: v('V'), D: v('D'), A: v('A') || 0, F: v('F'), dur, grip }, r = rwl(o), li = r.rwl > 0 ? v('load') / r.rwl : Infinity;
      const zero = Object.keys(r.m).filter((k) => r.m[k] === 0);
      const NAME = { HM: 'Reach (hands to ankles)', VM: 'Starting height', DM: 'Height moved', AM: 'Twist', FM: 'How often', CM: 'Grip' };
      const tone = li > 3 ? 'bad' : li > 1 ? 'watch' : 'ok';
      const big = zero.length ? 'Not safe to lift this way' : 'Safe limit ' + r.rwl.toFixed(1) + ' kg \u00B7 index ' + (Math.round(li * 10) / 10).toFixed(1);
      const small = zero.length ? 'Outside the limits: ' + zero.map((k) => NAME[k].toLowerCase()).join(', ') : li > 3 ? 'High risk for nearly all workers' : li > 1 ? 'Raised risk for some workers' : 'Within the recommended limit';
      const rows = Object.keys(r.m).map((k) => ({ name: NAME[k], value: r.m[k].toFixed(2), word: r.m[k] === 0 ? 'Out of range' : r.m[k] < 0.7 ? 'Main cause' : '', tone: r.m[k] < 0.7 ? 'watch' : 'ok' }));
      const worst = Object.keys(r.m).sort((a, b) => r.m[a] - r.m[b])[0];
      const FIX = { HM: 'Bring the load closer: remove obstacles, use smaller boxes.', VM: 'Raise loads off the floor and keep them below shoulder height.', DM: 'Keep pick-up and put-down at similar heights.', AM: 'Turn the feet, not the back: change the layout so there is no twist.', FM: 'Lift less often, or share and rotate the task.', CM: 'Use boxes with handles or a better grip.' };
      const means = tone === 'ok' ? ['Check again if the load, layout or pace changes.'] : [FIX[worst], 'Consider a trolley, hoist or a two-person lift.'];
      bar.set({ big, small, tone, report: () => report({ title: 'Lifting (NIOSH equation)', who: v('load') + ' kg load, ' + o.F + ' lifts a minute', rows: rows.concat([{ name: 'Recommended weight limit', value: r.rwl.toFixed(1) + ' kg', word: '' }, { name: 'Lifting index', value: isFinite(li) ? li.toFixed(1) : '\u2014', word: small, tone }]), means, ref: 'Revised NIOSH Lifting Equation, Applications Manual, NIOSH Pub. No. 94-110 (revised September 2021)' }) });
      fill(out, h('h3', {}, big), T.rowsOf({ rows }), h('ul', {}, means.map((m) => h('li', {}, m))));
    }
    draw();
    return h('div', {}, h('form', { class: 'ht-form', autocomplete: 'off', onsubmit: (e) => e.preventDefault() },
      B('load', 'Weight of the load (kg)'),
      h('div', { class: 'ht-pair' }, B('H', 'Reach (cm)', 'Ankles to hands, across the floor'), B('V', 'Starting height (cm)', 'Floor to hands at the start')),
      h('div', { class: 'ht-pair' }, B('D', 'Height moved (cm)', 'Up or down, start to end'), B('A', 'Twist (degrees)', '0 if facing the load', { value: '0' })),
      B('F', 'Lifts a minute', 'For example 2. Once in 5 minutes = 0.2'),
      h('div', { class: 'ht-field' }, h('span', { class: 'ht-label' }, 'Lifting time in the day'), durS),
      h('div', { class: 'ht-field' }, h('span', { class: 'ht-label' }, 'Grip on the load'), gripS, h('small', {}, 'Good: handles that fit. Fair: no handles, fingers can curl under. Poor: bulky, sagging or sharp loads.'))),
      out, again('Clear, next task', () => { Object.values(box).forEach((b) => { b.value = ''; }); box.A.value = '0'; draw(); }),
      note('For two-handed lifting while standing, of loads that are not too hot, cold or slippery. Index 1.0 or less: suitable for nearly all workers. Above 3.0: high risk for nearly all.'),
      bar);
  } });
})();
