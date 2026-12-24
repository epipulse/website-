/* The screens of the other calculators, for the phone app (calc/). The lists and sums are in more-calc.js.
   Each tool is added to T.tools; the app draws the home page from that list and builds a screen when it is first opened. */
(function () {
  'use strict';
  const T = window.HealthTools, M = window.MoreCalc, { h, field, select, number, fill, num } = T;
  const tools = T.tools = [], tool = (o) => tools.push(o);

  // ---- shared pieces ----
  const go = (out) => () => out.scrollIntoView({ block: 'start' });
  const DATE = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };
  const say = (n) => new Date(n * 864e5).toLocaleDateString('en-IN', DATE);
  const span = (a, b) => (say(a).slice(-4) === say(b).slice(-4) ? say(a).slice(0, -5) : say(a)) + ' to ' + say(b);
  const todayNo = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const report = (o) => Object.assign({ date: 'Worked out on ' + T.today(), means: [], who: '', file: 'report', wordFirst: true }, o);
  const form = (...kids) => h('form', { class: 'ht-form', autocomplete: 'off', onsubmit: (e) => e.preventDefault() }, kids);
  const note = (...t) => h('p', { class: 'ht-note' }, t);
  const more = (title, ...kids) => h('details', {}, h('summary', {}, title), kids);
  const again = (words, f) => h('button', { type: 'button', class: 'ht-link', onclick: () => { f(); scrollTo(0, 0); } }, words);
  const seg = (label, opts, value, on, hint) => { const s = T.segment(label, opts, value, on), el = h('div', { class: 'ht-field' }, h('span', { class: 'ht-label' }, label), s, hint ? h('small', {}, hint) : null); el.s = s; return el; };
  const whole = (attrs) => number(Object.assign({ inputmode: 'numeric', step: 1 }, attrs));
  const needText = (list) => { const l = list.filter(Boolean); return 'Still needed: ' + l.join(', ') + '.'; };
  const TOOL = 'This supports clinical judgement and does not replace it.';
  // A row of the result on screen looks the same as in the report
  const rows = (list) => T.rowsOf({ rows: list });
  // A count with minus and plus
  function counter(label, onchange) {
    const box = whole({ value: '', placeholder: '0', 'aria-label': label });
    const bump = (d) => { box.value = Math.max(0, (num(box.value) || 0) + d) || ''; onchange(); };
    box.addEventListener('input', onchange);
    const el = h('div', { class: 'ht-count' }, h('button', { type: 'button', 'aria-label': 'One less: ' + label, onclick: () => bump(-1) }, '\u2212'), box, h('button', { type: 'button', 'aria-label': 'One more: ' + label, onclick: () => bump(1) }, '+'));
    el.get = () => num(box.value) || 0; el.reset = () => { box.value = ''; };
    return el;
  }

  // ---- pregnancy ----
  tool({ id: 'pregnancy', name: 'Pregnancy dates', hint: 'Weeks, due date, visits', group: 'Mother and child', words: 'gestational age edd lmp due date anc antenatal trimester scan weight gain naegele', icon: 'M12 4a3 3 0 1 1 0 .1M9 21v-6c-2-2-1-6 3-6 4 0 6 3 5 6-.6 2-2 2.600-3 3v3', make() {
    const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out));
    const by = seg('Work it out from', [['lmp', 'Last period'], ['scan', 'Scan'], ['edd', 'Due date']], 'lmp', () => { show(); draw(); });
    const lmp = T.dateBoxes('First day of the last period', draw, () => out.scrollIntoView({ block: 'nearest' })), scan = T.dateBoxes('Date of the scan', draw, () => weeks.focus()), edd = T.dateBoxes('Expected date of delivery', draw, () => {});
    const cycle = whole({ value: '28' }), weeks = whole({}), days = whole({}), height = number({}), before = number({}), nowKg = number({});
    const cycleBox = more('Cycle not 28 days?', field('Usual length of the cycle, in days', cycle, '20 to 45. The due date moves by the same number of days.'));
    const scanBox = h('div', { class: 'ht-gap' }, scan, h('div', { class: 'ht-pair' }, field('Weeks on that day', weeks), field('and days (0 to 6)', days)));
    const gain = h('div'), gainBox = more('Weight gain expected', h('div', { class: 'ht-pair' }, field('Height (cm)', height), field('Weight before pregnancy (kg)', before)), field('Weight now (kg)', nowKg), gain);
    T.chain([weeks, days]); T.chain([height, before, nowKg]);
    [cycle, weeks, days, height, before, nowKg].forEach((b) => b.addEventListener('input', () => draw()));
    const on = T.dateBoxes('Work it out for another day', draw, () => {});
    function show() { lmp.hidden = cycleBox.hidden = by.s.value !== 'lmp'; scanBox.hidden = by.s.value !== 'scan'; edd.hidden = by.s.value !== 'edd'; }
    const day = (b) => T.dayNumber(b.text()), at = () => day(on) || todayNo();
    const ask = (b) => M.pregnancy({ by: b, on: at(), lmp: day(lmp), cycle: num(cycle.value), scan: day(scan), weeks: num(weeks.value), days: num(days.value) || 0, edd: day(edd) });
    function draw() {
      const b = by.s.value, r = ask(b), g = M.pregnancyGain(num(height.value), num(before.value)), kg = num(nowKg.value), got = g && kg ? M.round(kg - num(before.value), 1) : null;
      fill(gain, g ? h('p', {}, h('b', {}, g.from + ' to ' + g.to + ' kg'), ' in the whole pregnancy, for a BMI of ' + g.bmi + ' before it (' + g.group.toLowerCase() + ').' + (got !== null ? ' So far: ' + T.signed(got).replace(/0$/, '') + ' kg.' : '')) : null,
        note('For one baby. These are the 2009 Institute of Medicine ranges, which use the WHO BMI groups (18.5, 25, 30) and not the lower Indian cut-offs.'));
      if (!r) { fill(out); bar.set(null, b === 'scan' && !scan.empty() ? 'Enter the scan date and the weeks written on the report.' : ''); return; }
      if (r.error) { fill(out); bar.set(null, r.error === 'before' ? 'This date is after the day you are working it out for. Check it.' : 'This is more than 45 weeks ago. Check the date.'); return; }
      const ga = r.weeks + ' weeks ' + (r.days ? r.days + (r.days === 1 ? ' day' : ' days') : ''), late = r.age > 280, tone = r.age >= 294 ? 'bad' : late ? 'watch' : 'ok', nth = ['First', 'Second', 'Third'][r.trimester - 1] + ' trimester';
      const left = r.left > 0 ? Math.floor(r.left / 7) + ' weeks ' + (r.left % 7 ? r.left % 7 + ' days ' : '') + 'to go' : r.left === 0 ? 'due today' : -r.left + (r.left === -1 ? ' day' : ' days') + ' past the due date';
      const ladder = { title: 'Antenatal visits, at least four', steps: r.visits.map((v, i) => ({ name: v.name + ', ' + v.text, text: i ? (i < 3 ? span(v.from, v.to) : 'from ' + say(v.from)) : 'by ' + say(v.to), on: v.now })) };
      const from = { lmp: 'Last period ' + (b === 'lmp' ? say(day(lmp)) : ''), scan: b === 'scan' ? 'Scan on ' + say(day(scan)) + ': ' + weeks.value + ' weeks ' + (num(days.value) || 0) + ' days' : '', edd: 'From the due date given' }[b];
      const line = [{ name: 'Weeks of pregnancy', value: nth, word: ga.trim(), tone }, { name: 'Expected date of delivery', value: left, word: say(r.edd), tone }];
      bar.set({ big: ga.trim() + ' \u00B7 due ' + say(r.edd), small: nth + ' \u00B7 ' + left, tone, report: () => report({ title: 'Pregnancy dates', who: from + (at() !== todayNo() ? '. For ' + say(at()) : ''), rows: line, ladder,
        means: ['Most babies come within two weeks of the due date, before or after.', late ? 'The due date has passed. See the doctor now.' : ''].filter(Boolean), ref: b === 'scan' ? 'Dates from the ultrasound report, 280 days in all' : 'Last period + 280 days' + (b === 'lmp' && num(cycle.value) !== 28 ? ', cycle of ' + cycle.value + ' days' : ''), note: TOOL, file: 'pregnancy-dates' }) });
      const o1 = b !== 'edd' && ask('lmp'), o2 = b !== 'edd' && ask('scan'), gap = o1 && o2 && !o1.error && !o2.error ? Math.abs(o1.edd - o2.edd) : null;
      fill(out, rows(line), gap !== null ? h('p', { class: gap > 7 ? 'ht-warn' : '' }, 'The last period and the scan give due dates ' + gap + (gap === 1 ? ' day' : ' days') + ' apart. The earlier the scan, the more it can be trusted. The treating doctor decides which date to keep.') : null,
        late ? h('p', { class: 'ht-warn' }, r.term + '. She needs to be seen now.') : null, T.ladderOf(ladder),
        note('At any visit: weight, blood pressure, haemoglobin, urine and the baby\'s growth. ', h('a', { href: '../community_medicine/anc_pnc.html' }, 'Antenatal case: history, iron, calcium and Td')));
    }
    show(); draw();
    return h('div', {}, form(by, lmp, cycleBox, scanBox, edd), out, gainBox, more('Another day than today', on), again('Clear, next woman', () => { [lmp, scan, edd, on].forEach((x) => x.clear()); cycle.value = '28'; [weeks, days, height, before, nowKg].forEach((x) => { x.value = ''; }); draw(); }), bar);
  } });

  // ---- vaccines ----
  tool({ id: 'vaccines', name: 'Vaccines due', hint: 'Dates from the date of birth', group: 'Mother and child', words: 'immunization immunisation uip schedule hpv bcg opv pentavalent mr td', icon: 'M18 3l3 3M16 5l3 3-9 9H7v-3zM4 20l3-3M12 9l3 3', make() {
    const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), given = {};
    const dob = T.dateBoxes('Date of birth', draw, () => out.scrollIntoView({ block: 'nearest' })), sex = seg('Sex', [['f', 'Girl'], ['m', 'Boy']], 'f', draw), je = h('input', { type: 'checkbox', onchange: draw });
    function draw() {
      const b = T.dayNumber(dob.text()), t = todayNo(), list = M.vaccines(b, t, { girl: sex.s.value === 'f', je: je.checked });
      if (!list) { fill(out); bar.set(null, b !== null && b > t ? 'The date of birth is in the future.' : ''); return; }
      const open = list.filter((v) => v.due && !given[v.id]), next = list.find((v) => !v.due), late = open.filter((v) => v.late);
      const big = open.length > 1 ? open.length + ' visits due' : open.length ? 'Due: ' + open[0].name : next ? 'Next: ' + say(next.from) : 'Schedule complete';
      const step = (v) => ({ name: v.name, text: given[v.id] ? 'Given' : v.due ? 'Due since ' + say(v.from) : say(v.from), on: v.due && !given[v.id] });
      bar.set({ big, small: open.length > 1 ? open.map((v) => v.name).join(', ') : open.length ? open[0].list.join(', ') : next ? next.name + ': ' + next.list.join(', ') : 'All visits ticked', tone: late.length ? 'bad' : open.length ? 'watch' : 'ok', report: () => report({ title: 'Vaccines due', who: 'Born on ' + say(b),
        rows: (open.length ? open : next ? [next] : []).slice(0, 4).map((v) => ({ name: v.name, value: v.due ? 'Due now' : say(v.from), word: v.list.join(', '), tone: v.due ? 'watch' : 'ok' })).concat(!open.length && !next ? [{ name: 'Schedule', value: '', word: 'All visits given', tone: 'ok' }] : []),
        ladder: { title: 'All visits', steps: list.map(step) }, means: ['A mild fever after a vaccine is common. Bring the vaccination card to every visit.'], ref: 'National Immunization Schedule, India (Kumar 2024; HPV from 2026)', note: 'Late doses: the health worker decides which can still be given.', file: 'vaccines-due' }) });
      fill(out, h('p', {}, 'Tick the visits already given on the card.'), list.map((v) => h('label', { class: 'ht-check ht-line' + (v.due && !given[v.id] ? ' ht-due' : '') }, h('input', { type: 'checkbox', checked: given[v.id], onchange: (e) => { given[v.id] = e.target.checked; draw(); } }),
        h('span', {}, h('b', {}, v.name), ' \u00B7 ' + (v.to ? span(v.from, v.to) : (v.due ? 'since ' : 'from ') + say(v.from)), h('br'), v.list.join(', ')))),
      note('Some vaccines cannot be started after a certain age. For a child who is late, follow the health worker\'s advice and do not count on these dates alone.'));
    }
    draw();
    return h('div', {}, form(sex, dob, h('label', { class: 'ht-check' }, je, ' District with Japanese encephalitis vaccination')), out, again('Clear, next child', () => { dob.clear(); Object.keys(given).forEach((k) => delete given[k]); draw(); }), bar);
  } });

  // ---- arm circumference ----
  tool({ id: 'muac', name: 'Arm circumference', hint: 'MUAC, 6 months to 5 years', group: 'Mother and child', words: 'muac sam mam malnutrition shakir', icon: 'M4 9c5-5 11-5 16 0v6c-5-5-11-5-16 0zM9 6.500v6M15 6.500v6', make() {
    const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), cm = number({}), swell = h('input', { type: 'checkbox', onchange: draw });
    cm.addEventListener('input', draw); T.chain([cm], go(out));
    function draw() {
      const v = num(cm.value), mm = v === null ? null : v > 40 ? v : v * 10, r = M.muac(mm, swell.checked);
      if (!r) { fill(out); bar.set(null, v === null ? '' : 'Check the measurement: 6 to 26 cm.'); return; }
      const val = v === null ? 'Swelling of both feet' : (mm / 10).toFixed(1) + ' cm', advice = r.tone === 'bad' ? 'Refer today to a facility that treats severe malnutrition.' : r.tone === 'watch' ? 'Needs extra food, a check for illness and follow-up.' : 'Weigh and measure the length as well: a normal arm does not rule out poor growth.';
      const ladder = { title: 'Limits, 6 to 59 months', steps: [['Not in the malnutrition range', '12.5 cm and above', 'ok'], ['Moderate', '11.5 to 12.4 cm', 'watch'], ['Severe', 'below 11.5 cm', 'bad']].map((s) => ({ name: s[0], text: s[1], on: s[2] === r.tone })) };
      bar.set({ big: r.word, small: val, tone: r.tone, report: () => report({ title: 'Arm circumference', who: 'Child of 6 to 59 months', rows: [{ name: 'Arm circumference', value: val, word: r.word, tone: r.tone }], ladder, means: [advice], ref: 'WHO and UNICEF limits, 115 and 125 mm', note: TOOL, file: 'arm-circumference' }) });
      fill(out, h('h3', {}, r.word), h('p', {}, advice), T.ladderOf(ladder), note(h('a', { href: '#growth' }, 'Growth calculator'), ' for weight, length and the double burden index.'));
    }
    draw();
    return h('div', {}, form(field('Mid-upper arm circumference (cm)', cm, 'Left arm, midway between shoulder and elbow, tape snug but not tight. Only from 6 months to 5 years.'), h('label', { class: 'ht-check' }, swell, ' Swelling of both feet that keeps the mark of a finger')), out, again('Clear, next child', () => { cm.value = ''; swell.checked = false; draw(); }), bar);
  } });

  // ---- BMI and waist ----
  tool({ id: 'bmi', name: 'Adult BMI and waist', hint: 'Indian cut-offs', group: 'Adult health', words: 'body mass index obesity overweight waist circumference central obesity', icon: 'M5 20h14V9H5zM9 9a3 3 0 0 1 6 0M12 13l2-2', make() {
    const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), ht = number({}), wt = number({}), wa = number({}), sex = seg('Sex', [['f', 'Woman'], ['m', 'Man']], 'f', draw);
    [ht, wt, wa].forEach((b) => b.addEventListener('input', draw)); T.chain([ht, wt, wa], go(out));
    function draw() {
      const r = M.adultBmi(num(ht.value), num(wt.value)), w = M.waist(sex.s.value, num(wa.value)), WT = { ok: 0, watch: 1, bad: 2 };
      if (!r && !w) { fill(out); bar.set(null, !ht.value && !wt.value && !wa.value ? '' : needText([!num(ht.value) && 'height', !num(wt.value) && 'weight']) .replace('Still needed: .', 'Check the height (100 to 230 cm) and the weight.')); return; }
      const line = [r && { name: 'Body mass index', value: 'BMI ' + r.bmi.toFixed(1), word: r.word, tone: r.tone }, w && { name: 'Waist', value: num(wa.value) + ' cm', score: 'limit ' + w.limit + ' cm', word: w.word, tone: w.tone }].filter(Boolean);
      const top = line.slice().sort((a, b) => WT[b.tone] - WT[a.tone])[0], ladder = r && { title: 'BMI groups for Indian adults', steps: M.BMI.map((b, i) => ({ name: b[1], text: b[2], on: i === r.i })) };
      const means = [r && 'A weight of ' + r.low + ' to ' + r.high + ' kg is in the normal range for this height.', w && w.tone === 'bad' && 'A high waist raises the risk of diabetes and heart disease, even with a normal BMI.'].filter(Boolean);
      bar.set({ big: line.map((l) => l.word).join(' \u00B7 '), small: line.map((l) => l.value).join(' \u00B7 '), tone: top.tone, report: () => report({ title: 'BMI and waist', who: sex.s.value === 'f' ? 'Woman' : 'Man', rows: line, ladder, means, ref: 'Cut-offs for Asian Indian adults (Misra and Shrivastava 2013)', note: 'Not for pregnancy or below 18 years.', file: 'bmi' }) });
      fill(out, rows(line), means.map((m) => h('p', {}, m)), ladder ? T.ladderOf(ladder) : null,
        note('Waist: 90 cm or more in men and 80 cm or more in women is high; from 78 and 72 cm, avoid gaining weight. A 2025 expert paper calls any BMI above 23 obesity and grades it by its effects, so name the cut-offs you used. WHO\'s general limits are 25 and 30.'));
    }
    draw();
    return h('div', {}, form(sex, h('div', { class: 'ht-pair' }, field('Height (cm)', ht), field('Weight (kg)', wt)), field('Waist (cm), if measured', wa, 'Midway between the lowest rib and the hip bone, breathing out')), out, again('Clear, next person', () => { [ht, wt, wa].forEach((b) => { b.value = ''; }); draw(); }), bar);
  } });

  // ---- questionnaires ----
  // One questionnaire, or two in tabs (o.tabs)
  const formTool = (o) => tool({ id: o.id, name: o.name, hint: o.hint, group: o.group, words: o.words, icon: o.icon, make: () => o.tabs ? T.tabs(o.tabs.map((x) => ({ name: x.tab, body: formScreen(x) })), o.name) : formScreen(o) });
  function formScreen(o) {
      const F = M.FORMS[o.id], out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), ans = {}, holder = h('div');
      let sex = 'f', items, qs;
      const dry = () => ans[o.id + 0] === 0;
      function build() {
        items = F.items({ sex });
        qs = T.questions(items.map((it, i) => ({ id: o.id + i, name: it[0], opts: it[1], skip: it[2] === 'drinks' ? dry : null })), ans, () => draw(), () => out.scrollIntoView({ block: 'nearest' }));
        qs.classList.add('ht-long'); fill(holder, qs);
      }
      const list = () => items.map((it, i) => (it[2] === 'drinks' && dry() ? 0 : ans[o.id + i]));
      const pick = o.sex ? seg('Sex', [['f', 'Woman'], ['m', 'Man']], 'f', (v) => { sex = v; const keep = Object.assign({}, ans); build(); Object.assign(ans, keep, { [o.id + F.sexItem]: null }); qs.redraw(items.findIndex((_, i) => ans[o.id + i] === null)); draw(); }) : null;
      function draw() {
        const a = list(), r = M.score(o.id, a), left = a.filter((x) => x === null || x === undefined).length, extra = o.extra && o.extra(a);
        if (!r) { fill(out, extra ? h('div', { class: 'ht-card bad' }, extra.map((t) => h('p', {}, t))) : null); bar.set(null, left === a.length ? '' : left + ' of ' + a.length + ' questions left.'); return; }
        const tone = extra ? 'bad' : r.tone, ladder = { title: o.scale || 'Total score', steps: F.bands.filter((b) => !(o.id === 'katz' && (b[0] === 3 || b[0] === 5))).map((b) => ({ name: b[2], text: b[0] === b[1] ? String(b[0]) : b[0] + ' to ' + (o.id === 'idrs' ? { 29: 20, 59: 50 }[b[1]] || b[1] : b[1]), on: r.total >= b[0] && r.total <= b[1] })) };
        const means = extra ? [] : o.means(r, a), of = r.total + ' of ' + r.max;
        bar.set({ big: extra ? 'Talk about safety today' : r.word, small: o.short + ' \u00B7 ' + of + (extra ? ' \u00B7 ' + r.word.toLowerCase() : ''), tone, report: () => report({ title: o.title || o.name, who: o.who, rows: [{ name: o.short, value: of, word: extra ? 'Please talk with us today' : r.word, tone: extra ? 'watch' : tone }], ladder: extra ? null : ladder, means: extra ? [o.kind] : means, ref: o.ref, note: o.note, file: o.id }) });
        fill(out, extra ? h('div', { class: 'ht-card bad' }, extra.map((t) => h('p', {}, t))) : null, h('h3', {}, r.word), h('p', {}, 'Score ' + of + '.'), means.map((m) => h('p', {}, m)), T.ladderOf(ladder));
      }
      const tail = o.tail ? o.tail() : null;
      build(); draw();
      return h('div', {}, h('p', {}, o.intro), pick ? h('div', { class: 'ht-form' }, pick) : null, holder, out, tail, note(o.note + ' Source: ' + o.ref + '.'), again('Clear, next person', () => { qs.reset(); if (tail && tail.reset) tail.reset(); draw(); }), bar);
  }
  const SCREEN = 'This is a screening score and not a diagnosis.';
  formTool({ id: 'idrs', name: 'Diabetes risk', hint: 'Indian Diabetes Risk Score', group: 'Adult health', words: 'idrs mdrf sugar ncd', icon: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 14a3 3 0 0 0 3 3', sex: true, short: 'IDRS', who: 'Adult not known to have diabetes', intro: 'Four questions, for adults not known to have diabetes and not pregnant.',
    means: (r) => [r.total >= 60 ? 'High risk: test the blood sugar now.' : r.total >= 30 ? 'Moderate risk: test the blood sugar, and work on waist and activity.' : 'Low risk now. Check again as age and waist change.'], ref: 'Mohan 2005, Madras Diabetes Research Foundation, as printed in Sharma 2022', note: SCREEN });
  formTool({ id: 'cbac', name: 'NCD risk', hint: 'CBAC, 30 years and over', group: 'Adult health', words: 'cbac asha npncd community based assessment checklist hypertension cancer screening', icon: 'M12 20C6 16 4 12 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 3-2 7-8 11zM7 11h3l1-2 2 4 1-2h3', sex: true, short: 'CBAC', title: 'NCD risk score', who: 'Adult aged 30 or over', intro: 'The Community Based Assessment Checklist, Part A, that ASHAs fill. Measure the waist at the navel.',
    means: (r) => [r.total > 4 ? 'The score is above 4: check blood pressure and blood sugar, and screen for the common cancers, as a priority.' : 'The score is 4 or below. Screening is still needed.', 'Everyone aged 30 or over is to be screened, whatever the score.'], ref: 'CBAC Part A, NP-NCD, as printed in Kar 2026', note: SCREEN + ' It covers Part A only. Ask the symptom questions of Part B from the form.' });
  formTool({ id: 'ftnd', name: 'Tobacco', hint: 'Smoked or chewed, pack-years', group: 'Adult health', words: 'fagerstrom ftnd smoking cigarette bidi pack years nicotine smokeless chewing gutkha khaini zarda pan masala hans', icon: 'M3 14h13v4H3zM19 14v4M16 10c0-3 3-2 3-5', tabs: [{ id: 'ftnd', tab: 'Smokes', short: 'Fagerstr\u00F6m test', title: 'Nicotine dependence', who: 'Person who smokes cigarettes', intro: 'For people who smoke cigarettes. For gutkha, khaini or zarda, use the other tab.',
    means: (r) => [r.total >= 5 ? 'Offer counselling and medicine to stop, and fix a date to stop.' : 'Offer counselling and fix a date to stop. Every attempt counts.'], ref: 'Fagerstr\u00F6m test, as printed in Gutenkunst 2022', note: 'It measures dependence, not harm: no amount of tobacco is safe.',
    tail() {
      const n = number({}), y = number({}), o = h('p', { 'aria-live': 'polite' }), d = () => { const v = M.packYears(num(n.value), num(y.value)); o.textContent = v === null ? '' : v + ' pack-years: ' + num(n.value) + ' \u00F7 20 \u00D7 ' + num(y.value) + '.'; };
      [n, y].forEach((b) => b.addEventListener('input', d)); T.chain([n, y]);
      const el = more('Pack-years', form(h('div', { class: 'ht-pair' }, field('Cigarettes a day', n), field('Years of smoking', y))), o, note('One pack-year is 20 cigarettes a day for one year. For bidis, write the number and the years: studies convert them in different ways.'));
      el.reset = () => { n.value = y.value = ''; d(); }; return el;
    } },
  { id: 'ftndst', tab: 'Chews', short: 'Fagerstr\u00F6m test, chewed tobacco', title: 'Nicotine dependence', who: 'Person who chews tobacco', intro: 'For people who chew gutkha, khaini, zarda, or paan with tobacco. For a person who smokes as well, fill both tabs.',
    means: (r) => [r.total >= 5 ? 'Offer counselling and medicine to stop, and fix a date to stop.' : 'Offer counselling and fix a date to stop. Every attempt counts.', 'Look inside the mouth for white or red patches and sores that do not heal.'], ref: 'Fagerstr\u00F6m test for smokeless tobacco, as printed in Kokatnur 2026; limit as in Patel 2019', note: 'It measures dependence, not harm: no amount of tobacco is safe.' }] });
  formTool({ id: 'audit', name: 'Alcohol', hint: 'AUDIT or CAGE', group: 'Adult health', words: 'audit cage drinking dependence', icon: 'M6 4h12l-1 8a5 5 0 0 1-10 0zM12 17v4M8 21h8', tabs: [{ id: 'audit', tab: 'AUDIT, 10 questions', short: 'AUDIT', title: 'Alcohol use', who: 'Questions about the past year', intro: 'Ask in private. One standard drink is 10 g of alcohol: about 30 ml of spirits, or 250 ml of beer at 5%.',
    means: (r) => [r.total >= 20 ? 'Refer to a specialist for assessment. Stopping suddenly after heavy daily drinking can be dangerous without medical care.' : r.total >= 16 ? 'Give brief counselling, follow up closely, and refer if there is no change.' : r.total >= 8 ? 'Give simple advice to cut down, and ask again at the next visit.' : 'Share the facts about alcohol. Drinking less is better for health.'],
    ref: 'AUDIT, World Health Organization; zones from Babor 2001, as printed in Lv 2025', note: SCREEN + ' From 15, specialist care can already be an option.'},
  { id: 'cage', tab: 'CAGE, 4 questions', short: 'CAGE', title: 'Alcohol use', who: 'Questions about the whole life', intro: 'Quick, for a busy clinic. Ask in private.',
    means: (r) => r.total >= 2 ? ['Two or more yes answers: ask about the drinking in detail, and use AUDIT to see how severe it is.', 'Stopping suddenly after heavy daily drinking can be dangerous without medical care.'] : ['Fewer than two yes answers. If drinking still seems a concern, use AUDIT.'],
    ref: 'CAGE questionnaire, as printed in Feulner 2024', note: SCREEN + ' CAGE asks about any time in life, so it can be positive in a person who no longer drinks. AUDIT asks about the past year.' }] });
  formTool({ id: 'phq9', name: 'Depression', hint: 'PHQ-9, any adult', group: 'Mind and ageing', words: 'phq mental health mood low sad', icon: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM8.500 16c2-2 5-2 7 0M9 10v.1M15 10v.1', short: 'PHQ-9', title: 'Mood questionnaire', who: 'Questions about the last 2 weeks', intro: 'Ask: over the last 2 weeks, how often have you been bothered by any of these? Sit where nobody else can hear.',
    extra: (a) => a[8] > 0 ? ['The last answer needs a conversation today, whatever the total. Ask gently and directly about thoughts of suicide, about any plan, and about what is within reach.', 'Stay with the person until a doctor or a mental health professional has taken over. Tele-MANAS: 14416. Emergency: 112.'] : null,
    kind: 'You do not have to face this alone. Please talk with the doctor or health worker today. Tele-MANAS, the mental health helpline, is on 14416. In an emergency call 112.',
    means: (r) => [r.total >= 10 ? 'The answers suggest that depression is likely enough to need a proper assessment. It can be treated.' : r.total >= 5 ? 'Some symptoms are present. Talk about them, and ask again in a few weeks.' : 'Few symptoms in the last 2 weeks.'],
    ref: 'Kroenke, Spitzer and Williams 2001', note: SCREEN + ' A doctor decides after talking with the person.' });
  formTool({ id: 'gds15', name: 'Low mood in the elderly', hint: 'GDS-15, yes or no', group: 'Mind and ageing', words: 'gds geriatric depression scale old age', icon: 'M12 7a3 3 0 1 0 0-.1M7 21v-5a5 5 0 0 1 9-3M19 13v8M16.500 13H19', short: 'GDS-15', title: 'Mood in later life', who: 'How the person has felt over the past week', intro: 'Ask: choose the answer that best fits how you have felt over the past week.',
    means: (r) => [r.total > 5 ? 'A follow-up interview is needed. Depression in later life can be treated. Tele-MANAS: 14416.' : 'The answers do not suggest depression now.'], ref: 'Sheikh and Yesavage 1986, Geriatric Depression Scale, short form (public domain)', note: SCREEN });
  formTool({ id: 'katz', name: 'Daily activities', hint: 'Katz index, 6 activities', group: 'Mind and ageing', words: 'adl katz disability function elderly independence', icon: 'M4 20V9M4 16h16v4M20 16v-3a3 3 0 0 0-3-3H9v6', short: 'Katz index', title: 'Independence in daily activities', who: 'What the person does without help', scale: 'Activities done without help', intro: 'For each activity, choose what the person does now, without supervision or help.',
    means: (r, a) => { const l = ['bathing', 'dressing', 'using the toilet', 'moving from bed to chair', 'control of urine and stool', 'eating'].filter((_, i) => !a[i]); return [l.length ? 'Needs help with ' + l.join(', ') + '.' : 'Does all six activities without help.']; }, ref: 'Katz index, as printed in Fenta 2025', note: 'The index has printed readings for 6, 4, and 2 or less. For 5 and 3, report the number and the activities.' });

  // ---- food ----
  // The list of foods eaten. onchange runs with every change; .rows() gives the foods for M.diet
  function foodList(onchange) {
    let list = [];
    const box = h('input', { type: 'search', autocomplete: 'off', placeholder: 'Search 94 foods: ragi, palak, egg', 'aria-label': 'Search a food', enterkeyhint: 'search' }), hits = h('div', { class: 'ht-hits' }), rowsEl = h('div', { class: 'ht-foods' });
    const often = [['quick', 'chapati'], ['quick', 'rice'], ['quick', 'dal'], ['quick', 'tea'], ['L002', 'Milk'], ['M001', 'Egg'], ['T005', 'Oil'], ['DGI-SUGAR', 'Sugar'], ['F006', 'Potato'], ['E012', 'Banana']];
    function put(o) {
      const old = list.find((x) => x.key === o.key);
      if (old) { old.n.value = (num(old.n.value) || 0) + 1; } else {
        const x = Object.assign({ n: number({ value: '1', min: 0, 'aria-label': 'How many: ' + o.name }) }, o);
        x.n.addEventListener('input', () => { paint(x); onchange(); }); T.chain([x.n]);
        if (x.code) { x.m = select(M.measuresOf(x.code).map((m) => [m[1], m[0] + ' (' + m[1] + ' g)']).concat([['1', 'gram']]), undefined, () => { if (x.m.value === '1' && num(x.n.value) < 5) { x.n.value = ''; x.n.focus(); } paint(x); onchange(); }); x.m.setAttribute('aria-label', 'Measure: ' + x.name); }
        x.kcal2 = h('b', {});
        const bump = (d) => { x.n.value = Math.max(0, M.round((num(x.n.value) || 0) + d * (x.m && x.m.value === '1' ? 10 : 1), 2)); if (num(x.n.value) === 0) { list = list.filter((y) => y !== x); x.el.remove(); } else paint(x); onchange(); };
        x.el = h('div', { class: 'ht-food' }, h('div', {}, h('span', {}, x.name), x.kcal2), x.m || h('small', {}, x.say), h('div', { class: 'ht-count' }, h('button', { type: 'button', 'aria-label': 'Less: ' + x.name, onclick: () => bump(-1) }, '\u2212'), x.n, h('button', { type: 'button', 'aria-label': 'More: ' + x.name, onclick: () => bump(1) }, '+')));
        list.push(x); rowsEl.appendChild(x.el);
      }
      paint(old || list[list.length - 1]); onchange();
    }
    const amount = (x) => (x.of ? { of: x.of, n: num(x.n.value) || 0 } : x.code ? { of: [[x.code, +x.m.value]], n: num(x.n.value) || 0 } : { kcal: x.k, protein: x.p, n: num(x.n.value) || 0 });
    const paint = (x) => { x.kcal2.textContent = Math.round(M.diet([amount(x)]).kcal).toLocaleString('en-IN') + ' kcal'; };
    const add = (code) => put({ key: code, code, name: M.byCode[code][1] });
    const quick = (id) => { const q = M.QUICK.find((k) => k.id === id); put({ key: 'q-' + id, of: q.of, name: q.name, say: q.say }); };
    function find() {
      const w = box.value.trim().toLowerCase();
      if (!w) { fill(hits); return; }
      const f = M.FOODS.filter((x) => x[1].toLowerCase().indexOf(w) >= 0).slice(0, 8);
      fill(hits, f.map((x) => h('button', { type: 'button', onclick: () => { add(x[0]); box.value = ''; fill(hits); } }, h('span', {}, x[1]), h('small', {}, x[3] + ' kcal, ' + x[4] + ' g protein in 100 g'))), f.length ? null : note('Not in the list. Use "A food from a packet or your own table" below.'));
    }
    box.addEventListener('input', find);
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const b = hits.querySelector('button'); if (b) b.click(); } });
    const on = h('input', { type: 'text', autocomplete: 'off', maxlength: 40 }), ok = number({}), op = number({});
    T.chain([on, ok, op]);
    const own = more('A food from a packet or your own table', form(field('Name', on), h('div', { class: 'ht-pair' }, field('kcal in one portion', ok), field('Protein in it (g)', op)), h('button', { type: 'button', onclick: () => { const k = num(ok.value); if (k === null) { ok.focus(); return; } const nm = on.value.trim() || 'Own food'; put({ key: 'own-' + nm + k, name: nm, k, p: num(op.value) || 0, say: 'one portion' }); on.value = ok.value = op.value = ''; } }, 'Add')));
    const el = h('div', {}, h('div', { class: 'ht-field' }, h('span', { class: 'ht-label' }, 'Tap what was eaten'), h('div', { class: 'ht-chips' }, often.map((f) => h('button', { type: 'button', onclick: () => (f[0] === 'quick' ? quick(f[1]) : add(f[0])) }, f[0] === 'quick' ? M.QUICK.find((q) => q.id === f[1]).name : f[1])))), h('div', { class: 'ht-field ht-search' }, box, hits), rowsEl, own);
    el.rows = () => list.map(amount).filter((r) => r.n > 0);
    el.names = () => list.filter((x) => num(x.n.value) > 0).map((x) => { const grams = x.m && x.m.value === '1'; return x.name.replace(/ \(.*\)$/, '') + ' ' + x.n.value + (grams ? ' g' : x.m ? ' ' + x.m.selectedOptions[0].textContent.replace(/ \(\d+ g\)$/, '').replace(/ \(.*\)/, '') : ''); });
    el.reset = () => { list = []; fill(rowsEl); };
    return el;
  }
  const FOODREF = 'Foods: Indian Food Composition Tables 2017. Needs: ICMR-NIN 2020', FOODNOTE = 'Amounts are raw weights. Cooked rice, dal, chapati and tea use the amounts written under them, so change them if the family cooks differently, and add the cooking oil.';
  tool({ id: 'diet', name: '24-hour diet', hint: 'Calories and protein, against need', group: 'Food and home', words: 'recall calorie protein food nutrition icmr nin deficit consumption unit family', icon: 'M4 12h16a8 8 0 0 1-16 0zM8 8c0-2 2-2 2-4M13 8c0-2 2-2 2-4', make() {
    const NEED = M.NEEDS.map((n) => [n[0], n[1]]);
    function person() {
      const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), foods = foodList(() => draw());
      const extra = select([['', 'Neither']].concat(M.EXTRA.map((e) => [e[0], e[1]])), '', () => draw()), extraBox = field('Pregnant or breastfeeding?', extra);
      const who = select(NEED, 'woman_mod', () => { extraBox.hidden = !/^woman_(sed|mod|heavy)/.test(who.value); if (extraBox.hidden) extra.value = ''; draw(); });
      function draw() {
        const list = foods.rows(), s = M.diet(list), n = M.need(who.value, extra.value);
        if (!list.length) { fill(out); bar.set(null, 'Needs ' + n.kcal.toLocaleString('en-IN') + ' kcal and ' + n.protein + ' g protein a day.'); return; }
        const e = M.level(s.kcal, n.kcal), p = M.level(s.protein, n.protein), gap = Math.round(n.kcal - s.kcal), pg = M.round(n.protein - s.protein, 1);
        const line = [{ name: 'Energy', value: Math.round(s.kcal).toLocaleString('en-IN') + ' kcal', score: Math.round(e.pct) + '% of ' + n.kcal.toLocaleString('en-IN'), word: e.word, tone: e.tone }, { name: 'Protein', value: M.round(s.protein, 1) + ' g', score: Math.round(p.pct) + '% of ' + n.protein + ' g', word: p.word, tone: p.word === 'Excess' ? 'ok' : p.tone }];
        const plus = s.whole ? [['Iron', s.iron, n.iron, 'mg'], ['Calcium', s.calcium, n.calcium, 'mg'], ['Fibre', s.fibre, n.fibre, 'g']].filter((x) => x[2]) : [];
        const means = [gap > 0 ? 'Short by ' + gap.toLocaleString('en-IN') + ' kcal a day.' : 'Energy is ' + Math.abs(gap).toLocaleString('en-IN') + ' kcal above the need.', pg > 0 ? 'Short by ' + pg + ' g of protein a day.' : 'Protein meets the daily allowance.'];
        bar.set({ big: Math.round(s.kcal).toLocaleString('en-IN') + ' kcal, ' + Math.round(e.pct) + '%', small: 'Protein ' + M.round(s.protein, 1) + ' g, ' + Math.round(p.pct) + '% \u00B7 ' + (gap > 0 ? 'short by ' + gap.toLocaleString('en-IN') + ' kcal' : 'energy need met'), tone: e.tone === 'ok' && p.pct < 90 ? 'watch' : e.tone,
          report: () => report({ title: '24-hour diet', who: n.name, rows: line, means: means.concat('Eaten: ' + foods.names().join(', ') + '.'), ref: FOODREF, note: 'One day\'s food may not be the usual diet. Below 90% is called deficient by teaching convention.', file: '24-hour-diet' }) });
        fill(out, rows(line), means.map((m) => h('p', {}, m)), plus.length ? T.table(['Also in this food', 'Eaten', 'Daily allowance'], plus.map((x) => [x[0], M.round(x[1], x[0] === 'Calcium' ? 0 : 1) + ' ' + x[3], x[2] + ' ' + x[3] + ' (' + Math.round(x[1] / x[2] * 100) + '%)'])) : null,
          more('How this is judged', note('Below 90% of the need is called deficient, 90 to 110% adequate, and more than that excess. This is a teaching convention, as on the site\'s case page. National surveys count intakes below 70%.'),
            note('ICMR-NIN counts about 80% of the protein in a mixed Indian diet as good quality: here ' + M.round(s.protein * 0.8, 1) + ' g, against an average requirement of ' + n.proteinEar + ' g. It uses that average, not the allowance, to judge one person.'), note(FOODNOTE)));
      }
      draw();
      return h('div', {}, form(field('Who is it for?', who), extraBox), foods, out, again('Clear, next person', () => { foods.reset(); draw(); }), bar);
    }
    function family() {
      const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), foods = foodList(() => draw()), counts = M.UNITS.map((u) => counter(u[0], () => draw())), days = whole({ value: '1', min: 1 });
      days.addEventListener('input', () => draw()); T.chain([days]);
      const cu = h('p', { class: 'ht-lead', 'aria-live': 'polite' });
      function draw() {
        const u = M.units(counts.map((c) => c.get())), list = foods.rows(), d = num(days.value), s = M.diet(list);
        cu.textContent = u ? u + ' consumption units' : 'Add the family members.';
        if (!u || !list.length || !(d >= 1)) { fill(out); bar.set(null, u ? u + ' consumption units. Now add the food for the whole family.' : list.length ? 'Add the family members.' : ''); return; }
        const k = s.kcal / u / d, p = s.protein / u / d, e = M.level(k, 2110), pl = M.level(p, 54), size = counts.reduce((a, c) => a + c.get(), 0);
        const line = [{ name: 'Energy per consumption unit', value: Math.round(k).toLocaleString('en-IN') + ' kcal a day', score: Math.round(e.pct) + '% of 2,110', word: e.word, tone: e.tone }, { name: 'Protein per consumption unit', value: M.round(p, 1) + ' g a day', score: Math.round(pl.pct) + '% of 54 g', word: pl.word, tone: pl.word === 'Excess' ? 'ok' : pl.tone }];
        bar.set({ big: Math.round(k).toLocaleString('en-IN') + ' kcal per unit, ' + Math.round(e.pct) + '%', small: u + ' units \u00B7 protein ' + M.round(p, 1) + ' g, ' + Math.round(pl.pct) + '%', tone: e.tone, report: () => report({ title: 'Family diet', who: size + ' members, ' + u + ' consumption units, food for ' + d + (d === 1 ? ' day' : ' days'), rows: line, means: ['One unit is a man doing sedentary work.', 'Food: ' + foods.names().join(', ') + '.'], ref: FOODREF + '. Units: ICMR, as printed in Singh 2015', note: 'It shows the family\'s food, not how it is shared out.', file: 'family-diet' }) });
        fill(out, rows(line), note('Food of the whole family \u00F7 consumption units \u00F7 days, against the need of a sedentary man. It does not show who eats less.'), more('About the amounts', note(FOODNOTE)));
      }
      draw();
      return h('div', {}, h('p', {}, 'For the food cooked for the whole family, or a month\'s ration.'), h('div', { class: 'ht-units' }, M.UNITS.map((u, i) => h('div', {}, h('span', {}, u[0], h('small', {}, u[1] + ' unit')), counts[i]))), note('Children below 1 year are not counted.'), cu, form(field('The food below was for how many days?', days)), foods, out, again('Clear, next family', () => { counts.forEach((c) => c.reset()); foods.reset(); days.value = '1'; draw(); }), bar);
    }
    return T.tabs([{ name: 'One person', body: person() }, { name: 'Whole family', body: family() }], 'Diet');
  } });

  // ---- home and environment ----
  tool({ id: 'house', name: 'Home and environment', hint: 'Crowding, water, toilet, fuel', group: 'Food and home', words: 'overcrowding housing sanitation wash socio environmental scale ventilation fuel water', icon: 'M4 20V11l8-6 8 6v9zM9 20v-5h6v5M12 9v.1', make() {
    const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), ans = {};
    const rooms = whole({ min: 1 }), big = whole({}), small = whole({}), mixed = h('input', { type: 'checkbox', onchange: () => draw() });
    [rooms, big, small].forEach((b) => b.addEventListener('input', () => draw())); T.chain([rooms, big, small]);
    const SRC = [['good', 'Piped, borewell or tube well, protected well or spring, rainwater, packaged or tanker water'], ['open', 'Open dug well or unprotected spring'], ['surface', 'River, tank, pond, stream or canal']];
    const LOO = [['good', 'Flush or pour flush to sewer, septic tank or pit; pit latrine with a slab; composting toilet'], ['poor', 'Pit without a slab, hanging or bucket latrine'], ['none', 'No toilet: open places']];
    const qs = T.questions([{ id: 'h-water', name: 'Drinking water comes from', opts: SRC }, { id: 'h-time', name: 'Time to fetch it, both ways with the queue', opts: [['no', 'At home, or 30 minutes or less'], ['yes', 'More than 30 minutes']], skip: () => ans['h-water'] === 'open' || ans['h-water'] === 'surface' }, { id: 'h-loo', name: 'Toilet used', opts: LOO }, { id: 'h-share', name: 'Shared with another household?', opts: [['no', 'No'], ['yes', 'Yes']], skip: () => ans['h-loo'] === 'poor' || ans['h-loo'] === 'none' },
      { id: 'h-hands', name: 'Place to wash hands at home', opts: [['both', 'With soap and water'], ['part', 'Without soap or without water'], ['none', 'No place']] }, { id: 'h-fuel', name: 'Cooking fuel', opts: [['clean', 'LPG, natural gas, biogas, electricity or solar'], ['both', 'Clean fuel and wood, dung, coal or kerosene'], ['dirty', 'Wood, dung, crop waste, charcoal, coal or kerosene only']] }], ans, () => draw(), () => out.scrollIntoView({ block: 'nearest' }));
    qs.classList.add('ht-long');
    const line = () => {
      const c = M.crowding(num(rooms.value), num(big.value), num(small.value) === null ? 0 : num(small.value), mixed.checked), l = [];
      if (c) l.push({ name: 'Crowding', value: c.perRoom + ' persons a room', score: 'up to ' + c.allowed + ' for ' + rooms.value + (rooms.value === '1' ? ' room' : ' rooms'), word: c.over ? 'Overcrowded' : 'Not overcrowded', tone: c.over ? 'bad' : 'ok', why: c.over && !c.byRoom ? 'sleeping arrangement' : '' });
      const w = ans['h-water'], t = ans['h-loo'], add = (name, r) => l.push({ name, value: '', word: r.word, tone: r.tone });
      if (w && (w !== 'good' || ans['h-time'])) add('Drinking water', M.water(w, ans['h-time'] === 'yes'));
      if (t && (t !== 'good' || ans['h-share'])) add('Toilet', M.toilet(t, ans['h-share'] === 'yes'));
      if (ans['h-hands']) add('Handwashing', M.hands(ans['h-hands']));
      if (ans['h-fuel']) add('Cooking fuel', M.fuel(ans['h-fuel']));
      return l;
    };
    const DO = { Crowding: 'Crowding: use every room for sleeping, keep windows open, and look for cough of 2 weeks or more in the family.', 'Drinking water': 'Water: use a protected source, treat it at home, and store it covered with a ladle or tap.', Toilet: 'Toilet: help the family get and use its own sanitary latrine.', Handwashing: 'Hands: keep soap and water where food is prepared and near the toilet.', 'Cooking fuel': 'Fuel: move to clean fuel; until then cook where smoke can leave, with children away.' };
    function draw() {
      const l = line(), low = l.filter((x) => x.tone !== 'ok');
      if (!l.length) { fill(out); bar.set(null, ''); return; }
      const whole5 = l.length === 5, headline = low.length ? low.length + ' of ' + l.length + (whole5 ? ' need attention' : ' so far need attention') : (whole5 ? 'No gap found' : 'No gap so far, ' + l.length + ' of 5 checked');
      const ladder = null, means = low.map((x) => DO[x.name]);
      bar.set({ big: headline, small: (low.length ? low : l).map((x) => x.name.toLowerCase() + ': ' + x.word.toLowerCase()).join(' \u00B7 '), tone: l.some((x) => x.tone === 'bad') ? 'bad' : low.length ? 'watch' : 'ok', report: () => report({ title: 'Home and environment', who: l.length + ' of 5 points checked', rows: l, ladder, means, ref: 'WHO/UNICEF water, sanitation and hygiene ladders; WHO clean fuels 2025; crowding as in Meena 2022', note: 'Five separate findings. They are not added up, because we found no tested score.', file: 'home-environment' }) });
      fill(out, h('h3', {}, headline), rows(l), means.length ? h('ul', {}, means.map((m) => h('li', {}, m))) : null, l.some((x) => x.why) ? note('Overcrowded because two people over 9 years, of opposite sex and not a couple, have to sleep in one room.') : null);
    }
    draw();
    return h('div', {}, form(field('Living rooms', rooms, 'Rooms used for living and sleeping, not the kitchen or bathroom'), h('div', { class: 'ht-pair' }, field('People over 10 years', big), field('Children 1 to 10', small, 'Counted as half. Leave out babies.')), h('label', { class: 'ht-check' }, mixed, ' Two people over 9 years, of opposite sex and not a couple, have to sleep in one room')), qs, out,
      again('Clear, next home', () => { [rooms, big, small].forEach((b) => { b.value = ''; }); mixed.checked = false; qs.reset(); draw(); }),
      more('Why is there no single score? The case for a socio-environmental scale',
        h('p', {}, 'For income, education and occupation we have Kuppuswamy and B.G. Prasad. For the home a person lives in, we found no tested scale for Indian families (Europe PMC, December 2026). So a case sheet can say "Class IV" in one line, but needs a paragraph for the smoke, the water and the crowding that made the child ill.'),
        h('p', {}, h('b', {}, 'What exists. '), 'Researchers have built indexes from survey data. One used 18 items from the India Human Development Survey (Brahmanandam and Nagarajan 2021). Its weights and groups come from that survey, so it ranks households there and gives no score for the family in front of you. A 2026 socioeconomic index, SESI, includes housing quality, but it measures social standing and not exposure.'),
        h('p', {}, h('b', {}, 'Why it matters. '), 'Two families in the same class can live with very different risks: a rented room with a gas stove and piped water, and a room with a wood fire and a shared toilet. The income limits move with prices every month. A mud floor, an open drain and indoor smoke do not, and they are what a health worker can act on.'),
        h('p', {}, h('b', {}, 'What a good scale would need. ')), h('ul', {}, ['Few items that one visit can check by looking: crowding, ventilation, water, toilet, handwashing, fuel, waste, drainage and vectors.', 'Separate forms or weights for city, village and tribal homes.', 'Limits tied to illness, such as diarrhoea, acute respiratory infection, tuberculosis and dengue, and not only to ranks.', 'Testing for agreement between two observers, in several states and seasons.', 'Reporting beside the socioeconomic class, not mixed into it.'].map((x) => h('li', {}, x))),
        h('p', {}, 'Until then this page reports each part on its own published ladder. Please do not add the parts into a total.'),
        note('Brahmanandam N, Nagarajan R. PLoS One 2021;16(3):e0247465. Saleem SM, Jan SS. Eur J Health Econ 2026, doi 10.1007/s10198-026-01959-8 (abstract read).')), bar);
  } });

  // ---- studies ----
  const LEVEL = [['90', '90%'], ['95', '95%'], ['99', '99%']];
  tool({ id: 'sample', name: 'Sample size', hint: 'Survey or two groups', group: 'Community and studies', words: 'sample size prevalence precision power study thesis design effect', icon: 'M7 8a2 2 0 1 0 0-.1M17 8a2 2 0 1 0 0-.1M12 13a2 2 0 1 0 0-.1M3 18c0-3 8-3 8 0M13 18c0-3 8-3 8 0', make() {
    const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), box = {};
    const B = (k, label, hint, attrs) => { box[k] = number(attrs || {}); box[k].addEventListener('input', () => draw()); return field(label, box[k], hint); };
    const kind = seg('What are you studying?', [['one', 'One group'], ['two', 'Compare %'], ['means', 'Compare means']], 'one', () => { show(); draw(); });
    const lvl = seg('Confidence level', LEVEL, '95', () => draw()), pow = seg('Power', [['80', '80%'], ['90', '90%']], '80', () => draw());
    const rel = seg('The precision is', [['abs', 'In points'], ['rel', '% of the expected']], 'abs', () => draw());
    const one = h('div', {}, h('div', { class: 'ht-pair' }, B('p', 'Expected percentage', 'From an earlier study. Use 50 if unknown.'), B('d', 'Precision', 'For example 5')), rel), two = h('div', { class: 'ht-pair' }, B('p1', 'Percentage in group 1'), B('p2', 'Percentage in group 2')), means = h('div', { class: 'ht-pair' }, B('sd', 'Standard deviation'), B('df', 'Difference to detect'));
    const popBox = B('N', 'Size of the population, if small', 'Leave empty for a large population');
    const extra = more('Design effect, non-response, small population', h('div', { class: 'ht-pair' }, B('deff', 'Design effect', 'Often 1.5 to 2 for cluster samples', { value: '1' }), B('loss', 'Non-response (%)', '', { value: '0' })), popBox);
    T.chain([box.p, box.d]); T.chain([box.p1, box.p2]); T.chain([box.sd, box.df]);
    function show() { const k = kind.s.value; one.hidden = k !== 'one'; two.hidden = k !== 'two'; means.hidden = k !== 'means'; pow.hidden = k === 'one'; popBox.hidden = k !== 'one'; }
    const v = (k) => num(box[k].value);
    function draw() {
      const k = kind.s.value, o = { level: +lvl.s.value, power: +pow.s.value, deff: v('deff') >= 1 ? v('deff') : 1, loss: v('loss') > 0 && v('loss') < 90 ? v('loss') : 0, population: v('N') > 0 ? v('N') : null };
      const d = k === 'one' && rel.s.value === 'rel' ? v('d') * v('p') / 100 : v('d');
      const r = k === 'one' ? M.sampleProportion(v('p'), d, o) : k === 'two' ? M.sampleTwoProportions(v('p1'), v('p2'), o) : M.sampleTwoMeans(v('sd'), v('df'), o);
      if (!r) { fill(out); bar.set(null, k === 'one' && box.p.value && box.d.value ? 'The percentage must be between 0 and 100, and the precision above 0.' : ''); return; }
      const each = k !== 'one', big = r.total.toLocaleString('en-IN') + (each ? ' in each group' : ' people');
      const what = k === 'one' ? 'Expected ' + v('p') + '%, precision ' + M.round(d, 2) + ' points' : k === 'two' ? v('p1') + '% against ' + v('p2') + '%' : 'SD ' + v('sd') + ', difference ' + v('df');
      const steps = [['From the formula', r.first]].concat(r.base !== r.first ? [['After ' + [o.population && 'small population', o.deff > 1 && 'design effect ' + o.deff].filter(Boolean).join(' and '), r.base]] : [], r.total !== r.base ? [['After ' + o.loss + '% non-response', r.total]] : [], each ? [['Both groups together', r.total * 2]] : []);
      const f = k === 'one' ? 'n = z\u00B2 p (100 \u2212 p) \u00F7 d\u00B2' : k === 'two' ? 'n in each group = (z\u03B1 + z\u03B2)\u00B2 [p1(100 \u2212 p1) + p2(100 \u2212 p2)] \u00F7 (p1 \u2212 p2)\u00B2' : 'n in each group = 2 [(z\u03B1 + z\u03B2) SD \u00F7 difference]\u00B2';
      bar.set({ big, small: what + ' \u00B7 ' + o.level + '% confidence' + (each ? ', ' + o.power + '% power' : ''), tone: 'ok', report: () => report({ title: 'Sample size', who: what, rows: steps.map((s, i) => ({ name: s[0], value: '', word: s[1].toLocaleString('en-IN'), tone: 'ok' })), means: [f + '. Confidence ' + o.level + '%' + (each ? ', power ' + o.power + '%' : '') + '.'], ref: 'Standard formulas, z = ' + { 90: 1.645, 95: 1.96, 99: 2.576 }[o.level] + (each ? ' and ' + { 80: 0.84, 90: 1.28 }[o.power] : ''), note: 'Check the design with your statistician before the study starts.', file: 'sample-size' }) });
      fill(out, h('h3', {}, big), T.table(['Step', 'Number'], steps.map((s) => [s[0], s[1].toLocaleString('en-IN')]), 'ht-num'), note(f + '. Always rounded up.'));
    }
    show(); draw();
    return h('div', {}, form(kind, one, two, means, lvl, pow, extra), out, bar);
  } });

  const pc = (w) => (w.p * 100).toFixed(1) + '%', ci = (w) => (w.lo * 100).toFixed(1) + ' to ' + (w.hi * 100).toFixed(1) + '%';
  // Four boxes laid out as a two by two table. cols and side: the words around it
  function square(cols, side, labels, onchange) {
    const b = labels.map((l) => whole({ 'aria-label': l })); b.forEach((x) => x.addEventListener('input', onchange)); T.chain(b);
    const el = h('div', { class: 'ht-square' }, h('span', {}), h('b', {}, cols[0]), h('b', {}, cols[1]), h('b', {}, side[0]), b[0], b[1], h('b', {}, side[1]), b[2], b[3]);
    el.get = () => b.map((x) => num(x.value)); el.reset = () => b.forEach((x) => { x.value = ''; });
    return el;
  }
  tool({ id: 'twobytwo', name: 'Test accuracy and risk', hint: '2 \u00D7 2 table', group: 'Community and studies', words: 'sensitivity specificity ppv npv screening odds ratio relative risk case control cohort likelihood', icon: 'M4 4h16v16H4zM12 4v16M4 12h16', make() {
    function test() {
      const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), sq = square(['Disease', 'No disease'], ['Test +', 'Test \u2212'], ['Test positive, disease present', 'Test positive, no disease', 'Test negative, disease present', 'Test negative, no disease'], draw);
      function draw() {
        const [tp, fp, fn, tn] = sq.get(), r = M.screening(tp, fp, fn, tn);
        if (!r) { fill(out); bar.set(null, [tp, fp, fn, tn].every((x) => x === null) ? '' : 'Fill all four boxes with whole numbers.'); return; }
        const list = [['Sensitivity', r.se], ['Specificity', r.sp], ['Positive predictive value', r.ppv], ['Negative predictive value', r.npv], ['Accuracy', r.acc]].filter((x) => x[1]);
        bar.set({ big: 'Sensitivity ' + pc(r.se), small: 'Specificity ' + pc(r.sp) + (r.ppv ? ' \u00B7 PPV ' + pc(r.ppv) : ''), tone: 'ok', report: () => report({ title: 'Accuracy of a test', who: r.n + ' people, ' + (r.prev * 100).toFixed(1) + '% with the disease', rows: list.map((x) => ({ name: x[0], value: '95% CI', score: ci(x[1]), word: pc(x[1]), tone: 'ok' })), means: ['Predictive values change with how common the disease is.'], ref: 'Wilson 95% confidence intervals', note: 'Compared with the reference test.', file: 'test-accuracy' }) });
        fill(out, T.table(['Measure', 'Result', '95% confidence interval'], list.map((x) => [x[0], pc(x[1]), ci(x[1])])), T.table(['Likelihood ratios', ''], [['Positive', r.lrp === null ? 'Not defined' : r.lrp.toFixed(2)], ['Negative', r.lrn === null ? 'Not defined' : r.lrn.toFixed(2)], ['Disease in these people', (r.prev * 100).toFixed(1) + '%']]), note('Sensitivity: of those with the disease, how many test positive. Predictive value: of those who test positive, how many have it. It changes with how common the disease is.'));
      }
      draw(); return h('div', {}, h('p', {}, 'Compare a screening test with the reference test.'), sq, out, again('Clear', () => { sq.reset(); draw(); }), bar);
    }
    function risk() {
      const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), sq = square(['Ill', 'Not ill'], ['Exposed', 'Not exposed'], ['Exposed and ill', 'Exposed, not ill', 'Not exposed, ill', 'Not exposed, not ill'], draw);
      const kind = seg('Type of study', [['cohort', 'Cohort or survey'], ['cc', 'Case-control']], 'cohort', draw), T3 = (x) => (x.est < 100 ? x.est.toFixed(2) : Math.round(x.est)) + ' (' + x.lo.toFixed(2) + ' to ' + x.hi.toFixed(2) + ')';
      function draw() {
        const [a, b, c, d] = sq.get(), r = M.association(a, b, c, d), cc = kind.s.value === 'cc';
        if (!r) { fill(out); bar.set(null, [a, b, c, d].every((x) => x === null) ? '' : 'Fill all four boxes with whole numbers, with people in every row and column.'); return; }
        const m = cc ? r.or : r.rr;
        if (!m) { fill(out); bar.set(null, 'One of the boxes is 0, so this ratio cannot be worked out.'); return; }
        const word = m.lo > 1 ? 'Higher risk with exposure' : m.hi < 1 ? 'Lower risk with exposure' : 'No clear difference', name = cc ? 'Odds ratio' : 'Relative risk';
        const list = [[name, T3(m)]].concat(cc ? [] : [['Risk if exposed', (r.p1 * 100).toFixed(1) + '%'], ['Risk if not exposed', (r.p0 * 100).toFixed(1) + '%'], ['Risk difference', (r.diff * 100).toFixed(1) + ' points']], cc || !r.or ? [] : [['Odds ratio', T3(r.or)]], [['Chi-square, 1 degree of freedom', r.chi.toFixed(2) + ' (above 3.84: p below 0.05)']]);
        bar.set({ big: name + ' ' + m.est.toFixed(2), small: '95% CI ' + m.lo.toFixed(2) + ' to ' + m.hi.toFixed(2) + ' \u00B7 ' + word.toLowerCase(), tone: 'ok', report: () => report({ title: name, who: (a + b + c + d) + ' people', rows: [{ name, value: '95% CI', score: m.lo.toFixed(2) + ' to ' + m.hi.toFixed(2), word: m.est.toFixed(2), tone: 'ok' }], means: [word + '.', 'Exposed: ' + a + ' ill, ' + b + ' not ill. Not exposed: ' + c + ' ill, ' + d + ' not ill.'], ref: 'Confidence interval on the log scale', note: 'A link is not proof of cause. Think of chance, bias and confounding.', file: 'risk' }) });
        fill(out, h('h3', {}, word), T.table(['Measure', 'Result (95% CI)'], list), note((cc ? 'A case-control study gives the odds ratio, not the risk. ' : '') + 'An interval that includes 1 means no clear difference.' + ([a, b, c, d].some((x) => x < 5) ? ' A box has fewer than 5 people: use Fisher\'s exact test for the p value.' : '')));
      }
      draw(); return h('div', {}, form(kind), sq, out, again('Clear', () => { sq.reset(); draw(); }), bar);
    }
    return T.tabs([{ name: 'Screening test', body: test() }, { name: 'Risk and odds', body: risk() }], '2 by 2 table');
  } });

  tool({ id: 'rates', name: 'Health rates', hint: 'IMR, MMR, birth rate, attack rate', group: 'Community and studies', words: 'infant mortality maternal birth death rate incidence prevalence epidemic outbreak case fatality vital statistics', icon: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', make() {
    const out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out)), x = whole({}), y = number({ inputmode: 'numeric' }), top = field(' ', x), low = field(' ', y), hint = h('p', { class: 'ht-note' });
    const kind = select(M.RATES.map((r) => [r[0], r[1]]), 'imr', () => { show(); draw(); });
    [x, y].forEach((b) => b.addEventListener('input', () => draw())); T.chain([x, y], go(out));
    const now = () => M.RATES.find((r) => r[0] === kind.value);
    function show() { const r = now(); top.querySelector('label').textContent = r[2]; low.querySelector('label').textContent = r[3]; hint.textContent = r[1] + ' = ' + r[2].toLowerCase() + ' \u00F7 ' + r[3].toLowerCase() + ' \u00D7 ' + r[4].toLocaleString('en-IN') + '.'; }
    function draw() {
      const r = now(), v = M.rate(r[0], num(x.value), num(y.value));
      if (!v || v.over) { fill(out); bar.set(null, v ? 'The first number cannot be larger than the second.' : !x.value && !y.value ? '' : 'Fill both boxes.'); return; }
      const t = v.value < 10 ? v.value.toFixed(2) : v.value.toFixed(1), unit = r[5];
      bar.set({ big: r[1] + ' ' + t, small: unit, tone: 'ok', report: () => report({ title: r[1], who: r[2] + ': ' + num(x.value).toLocaleString('en-IN') + '. ' + r[3] + ': ' + num(y.value).toLocaleString('en-IN') + '.', rows: [{ name: r[1], value: '', score: unit, word: t, tone: 'ok' }], means: [hint.textContent], ref: 'Standard definition', note: 'With few events, a rate jumps from year to year.', file: 'health-rate' }) });
      fill(out, h('h3', {}, t + ' ' + unit), num(x.value) < 20 ? note('Fewer than 20 events: the rate can change a lot by chance. Report the numbers too.') : null);
    }
    show(); draw();
    return h('div', {}, form(field('Which rate?', kind), top, low), hint, out, again('Clear', () => { x.value = y.value = ''; draw(); }), bar);
  } });
})();
