/* Growth calculator page: one child, and a group from a CSV file. */
(function () {
  'use strict';
  const T = window.HealthTools, G = window.GrowthCalc, { h, field, select, number, fill, num } = T;
  const mount = document.getElementById('growth-app');
  if (!mount) return;

  const LETTERS = { kuiti: 'Kuiti and Bose 2018, used with NFHS-5: G = stunted and overweight, H = overweight only', bejarano: 'Bejarano 2019: G = overweight only, H = stunted and overweight' };
  const INDICATORS = [['haz', 'Height-for-age'], ['waz', 'Weight-for-age'], ['whz', 'Weight-for-height'], ['baz', 'BMI-for-age'], ['hcz', 'Head circumference-for-age']];
  const IAP_NAMES = { height: 'Height-for-age', weight: 'Weight-for-age', bmi: 'BMI-for-age' };
  const UNIT = { haz: 'cm', waz: 'kg', whz: 'kg', baz: 'kg/m\u00B2', hcz: 'cm', height: 'cm', weight: 'kg', bmi: 'kg/m\u00B2' };

  // ---- everything about one child, used by the form and by the file ----
  function assess(c, opt) {
    const w = G.whoScores(c), years = c.days !== null && c.days !== undefined ? c.days / 365.25 : c.months / 12;
    const bmi = c.weight > 0 && c.height > 0 ? c.weight / Math.pow(c.height / 100, 2) : null;
    const r = { w, years, bmi, iap: {}, failure: G.failure(w, c.months, opt.over5) };
    r.iap.height = G.iapScore('height', c.sex, years, c.height);
    r.iap.weight = c.oedema ? null : G.iapScore('weight', c.sex, years, c.weight);
    r.iap.bmi = c.oedema ? null : G.iapScore('bmi', c.sex, years, bmi);
    r.iap.bmiClass = c.oedema ? null : G.iapBmiClass(c.sex, years, bmi);
    r.waist = G.waistScore(c.sex, years, c.wc);
    r.whtr = c.wc > 0 && c.height > 0 ? c.wc / c.height : null;
    r.bp = G.bpScore(c.sex, c.months, c.height, c.sbp, c.dbp);
    return r;
  }
  const iapText = (s) => s.side === 'in' ? T.pctText(s.pct) : s.side === 'below' ? 'below the ' + T.ordinal(s.limit) + ' percentile' : 'above the ' + T.ordinal(s.limit) + ' percentile';
  const IAP_BMI = { thin: 'Thinness (below the 3rd percentile)', normal: 'Normal range', overweight: 'Overweight (at or above the adult-23 line)', obese: 'Obesity (at or above the adult-27 line)' };

  const lower = (t) => t.replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase()); // BMI stays BMI

  // ---- growth charts ----
  function growthChart(ref, key, sex, points, lying) {
    const who = sex === 'm' ? 'Boys' : 'Girls';
    if (ref === 'iap') {
      const p = G.iapCurves(key, sex, 10).p;
      const lineName = (i) => key === 'bmi' && i >= 5 ? (i === 5 ? 'Adult 23' : 'Adult 27') : T.ordinal(p[i]);
      return T.chart({
        title: who + ', ' + lower(IAP_NAMES[key]) + ', IAP 2015', xName: 'Age in years', yName: UNIT[key], xs: [5, 18], digits: 1, step: 0.5, pad: key === 'bmi' ? 60 : 40,
        lines: p.map((q, i) => ({ name: lineName(i), cls: q === 50 ? 'mid' : key === 'bmi' && i === 5 ? 'warn' : key === 'bmi' && i === 6 ? 'far' : 'base', f: (x) => { const c = G.iapCurves(key, sex, Math.min(18, x)); return c && c.v[i]; } })),
        points, xText: (x) => 'Age ' + x.toFixed(1) + ' years'
      });
    }
    const zs = [-3, -2, 0, 2, 3], cls = { '-3': 'far', '-2': 'warn', 0: 'mid', 2: 'warn', 3: 'far' };
    const name = (z) => z === 0 ? 'Median' : (z > 0 ? '+' : '\u2212') + Math.abs(z) + ' SD';
    if (key === 'whz') {
      return T.chart({
        title: who + ', weight-for-' + (lying ? 'length (lying, under 2 years)' : 'height (standing, 2 to 5 years)') + ', WHO 2006', xName: (lying ? 'Length' : 'Height') + ' in cm', yName: 'kg', xs: lying ? [45, 110] : [65, 120], digits: 1, step: 0.5, pad: 52,
        lines: zs.map((z) => ({ name: name(z), cls: cls[z], f: (x) => G.whoCurveByHeight(sex, x, z, lying) })), points, xText: (x) => x.toFixed(1) + ' cm'
      });
    }
    const young = ref === 'who5', end = key === 'waz' ? 120 : 228;
    return T.chart({
      title: who + ', ' + lower(INDICATORS.find((i) => i[0] === key)[1]) + (young ? ', WHO 2006 (0 to 5 years)' : ', WHO 2007 (5 to ' + end / 12 + ' years)'), xName: young ? 'Age in months' : 'Age in years', yName: UNIT[key],
      xs: young ? [0, 59.95] : [60, end], digits: 1, step: 1, pad: 52, xTicks: young ? [0, 12, 24, 36, 48, 60].map((m) => Math.min(m, 59.95)) : Array.from({ length: end / 12 - 4 }, (_, i) => 60 + 12 * i).filter((m, i) => key === 'waz' || i % 2 === 0),
      xTick: (m) => young ? Math.round(m) : m / 12,
      lines: zs.map((z) => ({ name: name(z), cls: cls[z], f: (x) => G.whoCurve(key, sex, x, z) })), points,
      xText: (x) => young ? 'Age ' + x.toFixed(1).replace('.0', '') + ' months' : 'Age ' + Math.floor(x / 12) + ' years ' + Math.round(x % 12) + ' months'
    });
  }
  // list: [{ c, r, label }]. Which charts can be drawn for these children, and with which points.
  const CHARTS = [
    { id: 'iap-height', name: 'Height-for-age, IAP 2015', ref: 'iap', key: 'height' }, { id: 'iap-weight', name: 'Weight-for-age, IAP 2015', ref: 'iap', key: 'weight' }, { id: 'iap-bmi', name: 'BMI-for-age, IAP 2015', ref: 'iap', key: 'bmi' }
  ].concat(INDICATORS.filter((i) => i[0] !== 'whz').map((i) => ({ id: 'who5-' + i[0], name: i[1] + ', WHO 0 to 5 years', ref: 'who5', key: i[0] })),
    [{ id: 'who5-wfl', name: 'Weight-for-length, WHO under 2 years', ref: 'who5', key: 'whz', lying: true }, { id: 'who5-wfh', name: 'Weight-for-height, WHO 2 to 5 years', ref: 'who5', key: 'whz', lying: false }],
    ['haz', 'waz', 'baz'].map((k) => ({ id: 'who19-' + k, name: INDICATORS.find((i) => i[0] === k)[1] + ', WHO ' + (k === 'waz' ? '5 to 10' : '5 to 19') + ' years', ref: 'who19', key: k })));
  function pointFor(ch, x) {
    const { c, r } = x;
    if (ch.ref === 'iap') { const v = { height: c.height, weight: c.weight, bmi: r.bmi }[ch.key]; return r.iap[ch.key] ? { x: r.years, y: v } : null; }
    if ((ch.ref === 'who5') !== (c.months < 60) || !r.w[ch.key]) return null;
    if (ch.key === 'whz') return ch.lying === (Math.floor((c.days !== null && c.days !== undefined ? c.days : c.months * G.DAYS_PER_MONTH) + 0.5) < 731) ? { x: r.w.height, y: c.weight } : null;
    return { x: c.months, y: { haz: r.w.height, waz: c.weight, baz: r.w.bmi, hcz: c.hc }[ch.key] };
  }
  function chartPicker(list, sexes, first, onpick) {
    const usable = CHARTS.filter((ch) => list.some((x) => pointFor(ch, x)));
    if (!usable.length) return null;
    const start = usable.some((c) => c.id === first) ? first : usable[0].id;
    const holder = h('div'), pick = select(usable.map((c) => [c.id, c.name]), start, () => { if (onpick) onpick(pick.value); draw(); }), sex = select([['f', 'Girls'], ['m', 'Boys']], list[0].c.sex, draw);
    function draw() {
      const ch = usable.find((c) => c.id === pick.value), pts = [];
      let more = 0;
      list.forEach((x) => { if (x.c.sex !== sex.value) return; const p = pointFor(ch, x); if (p) { if (pts.length < 1500) pts.push({ x: p.x, y: p.y, label: x.label + ': ' + p.y.toFixed(1) + ' ' + UNIT[ch.key] }); else more++; } });
      fill(holder, growthChart(ch.ref, ch.key, sex.value, pts, ch.lying), list.length > 1 ? h('p', { class: 'ht-note' }, (pts.length + more) + ' children on this chart.' + (more ? ' The first 1,500 are drawn.' : '')) : null);
    }
    draw();
    const el = h('div', {}, h('div', { class: 'ht-grid' }, field('Chart', pick), sexes ? field('Sex', sex) : null), holder);
    el.spec = () => holder.querySelector('.ht-chart').spec;
    return el;
  }

  // ---- the answer in a few lines, for the bar, the patient view and the shared report ----
  const PLAIN = {
    'Severely stunted': 'Very short for age', Stunted: 'Short for age', 'Not stunted': 'Height as expected',
    'Severely underweight': 'Very low weight for age', Underweight: 'Low weight for age', 'Not underweight': 'Weight not low for age',
    'Severely wasted': 'Very thin for height', Wasted: 'Thin for height', 'Severe thinness': 'Very thin', Thinness: 'Thin', 'Normal range': 'Weight suits height', Overweight: 'Heavy for height', Obese: 'Very heavy for height',
    'Below -2 SD': 'Head small for age', 'Above +2 SD': 'Head large for age', 'Within 2 SD': 'Head size as expected'
  };
  const SHORT = { haz: 'HAZ', waz: 'WAZ', whz: 'WHZ', baz: 'BAZ', hcz: 'HCZ' };
  function toneOf(k, z, under5) {
    if (!z) return '';
    const hi = k === 'haz' || k === 'waz' ? 99 : k === 'baz' && !under5 ? 1 : 2;
    return z.flag || z.z < -3 || z.z > hi + 1 ? 'bad' : z.z < -2 || z.z > hi ? 'watch' : 'ok';
  }
  const IAP_SAY = { height: ['Short stature', 'Short for age', 'Not short', 'Height as expected'], weight: ['Below the 3rd percentile', 'Low weight for age', 'Not below the 3rd percentile', 'Weight not low for age'] };
  const IAP_BMI_SAY = { thin: ['Thinness', 'Thin'], normal: ['Normal range', 'Weight suits height'], overweight: ['Overweight', 'Heavy for height'], obese: ['Obesity', 'Very heavy for height'] };
  // rows: { key, name, value, score, brief, word, plain, tone, chart }
  function summary(c, r) {
    const under5 = c.months < 60, rows = [];
    const who = (k, name, value, chart) => {
      const z = r.w[k]; if (!z) return;
      const word = z.flag ? 'Check the measurement' : G.WORDS[k](z.z, c.months);
      rows.push({ key: k, name, value, score: T.signed(z.z) + ' SD', brief: SHORT[k] + ' ' + T.signed(z.z), word, plain: z.flag ? 'Measure again' : PLAIN[word], tone: toneOf(k, z, under5), chart });
    };
    const iap = (k, name, value) => {
      const s = r.iap[k]; if (!s) return false;
      const low = s.side === 'below', say = k === 'bmi' ? IAP_BMI_SAY[r.iap.bmiClass] : IAP_SAY[k].slice(low ? 0 : 2, low ? 2 : 4);
      rows.push({ key: k, name, value, score: iapText(s), brief: (k === 'bmi' ? 'BMI' : name.split('-')[0]) + ' ' + iapText(s).replace(' percentile', ''), word: say[0], plain: say[1], tone: k === 'bmi' ? { thin: 'watch', normal: 'ok', overweight: 'watch', obese: 'bad' }[r.iap.bmiClass] : low ? 'watch' : 'ok', chart: 'iap-' + k });
      return true;
    };
    const kg = c.weight + '\u00A0kg', cm = c.height + '\u00A0cm', set = under5 ? 'who5-' : 'who19-';
    if (!iap('height', 'Height-for-age', cm)) who('haz', c.months < 24 ? 'Length-for-age' : 'Height-for-age', cm, set + 'haz');
    if (!iap('weight', 'Weight-for-age', kg)) who('waz', 'Weight-for-age', kg, set + 'waz');
    if (r.w.whz) who('whz', c.months < 24 ? 'Weight-for-length' : 'Weight-for-height', kg + ', ' + cm, c.months < 24 ? 'who5-wfl' : 'who5-wfh');
    else if (!iap('bmi', 'BMI-for-age', r.bmi && r.bmi.toFixed(1))) who('baz', 'BMI-for-age', r.w.bmi && r.w.bmi.toFixed(1), set + 'baz');
    if (c.oedema) rows.push({ key: 'oedema', name: 'Swelling of both feet', value: 'Yes', score: '', brief: 'Swelling', word: 'Severely malnourished, refer the child', plain: 'Needs referral', tone: 'bad' });
    who('hcz', 'Head circumference', c.hc + ' cm', 'who5-hcz');
    if (r.waist) rows.push({ key: 'waist', name: 'Waist', value: c.wc + ' cm', score: T.pctText(r.waist.pct), brief: 'Waist ' + T.pctText(r.waist.pct).replace(' percentile', ''), word: r.waist.high ? 'Waist at or above the 90th percentile' : 'Waist below the 90th percentile', plain: r.waist.high ? 'Large waist for age' : 'Waist as expected', tone: r.waist.high ? 'watch' : 'ok' });
    if (r.bp) rows.push({ key: 'bp', name: 'Blood pressure', value: c.sbp + '/' + c.dbp, score: 'mmHg', brief: 'BP ' + c.sbp + '/' + c.dbp, word: r.bp.cls, plain: ['Normal', 'A little high, check again', 'High, check again', 'Very high, check again'][r.bp.level], tone: ['ok', 'watch', 'watch', 'bad'][r.bp.level] });
    return rows;
  }
  // Between two dates the age is counted by the calendar, as people say it. The scores use the exact days.
  function calendarAge(a, b) {
    const p = new Date(a * 864e5), q = new Date(b * 864e5);
    return (q.getUTCFullYear() - p.getUTCFullYear()) * 12 + q.getUTCMonth() - p.getUTCMonth() - (q.getUTCDate() < p.getUTCDate() ? 1 : 0);
  }
  const ageText = (x) => ageWords(x.said === undefined ? x : { months: x.said }, x.days);
  const ageWords = (c, days) => c.months < 1 && days !== undefined && days !== null ? days + (days === 1 ? ' day' : ' days') : c.months < 24 ? Math.floor(c.months + 1e-9) + (Math.floor(c.months + 1e-9) === 1 ? ' month' : ' months') : Math.floor(c.months / 12 + 1e-9) + ' years ' + Math.floor(c.months % 12 + 1e-9) + ' months';
  function reportOf(c, r, rows, date, chart) {
    const iap = rows.some((x) => /^(height|weight|bmi)$/.test(x.key)), who = rows.some((x) => SHORT[x.key]), means = [], ref = [];
    if (who) { means.push('SD shows how far the child is from the middle of the WHO chart. Below \u22122 SD is low and below \u22123 SD is very low.'); ref.push(c.months < 60 ? 'WHO Child Growth Standards 2006' : 'WHO Growth Reference 2007'); }
    if (iap) { means.push('The 50th percentile is the middle of Indian children of the same age and sex. Below the 3rd is low. For BMI, overweight and obesity start at the lines that reach 23 and 27 in adults.'); ref.push('IAP growth charts 2015'); }
    if (r.waist) ref.push('CNNS 2016-18 (waist)');
    if (r.bp) { means.push('High blood pressure needs readings on at least three occasions.'); ref.push('US Fourth Report 2004 (blood pressure)'); }
    return { title: 'Growth report', who: [c.sex === 'm' ? 'Boy' : 'Girl', ageText(c)].join(', '), date: 'Measured on ' + date, rows, chart, means, ref: ref.join('; '), note: 'One reading cannot show growth over time. Repeat an unexpected measurement before acting on it.', file: 'growth-report' };
  }

  // ---- one child ----
  function oneChild() {
    const now = new Date(), today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    let how = 'dob'; try { how = localStorage.getItem('epinava-age-from') === 'age' ? 'age' : 'dob'; } catch (e) { /* no storage */ }
    const startAge = () => (how === 'dob' ? dob.start() : yy.focus());
    const sex = T.segment('Sex', [['f', 'Girl'], ['m', 'Boy']], '', (v, keys) => { calc(); if (!keys && !(how === 'dob' ? dob.ok() : yy.value)) startAge(); });
    const mode = T.segment('Age from', [['dob', 'Date of birth'], ['age', 'Age']], how, (v, keys) => { how = v; try { localStorage.setItem('epinava-age-from', v); } catch (e) { /* no storage */ } showAge(); calc(); if (!keys) startAge(); });
    const dob = T.dateBoxes('Date of birth', calcSoon, () => f.weight.focus()), visit = T.dateBoxes('Date measured', calcSoon, () => f.weight.focus());
    const whole = { step: 1, inputmode: 'numeric' }, yy = number(Object.assign({ max: 19 }, whole)), mm = number(Object.assign({ max: 11 }, whole));
    const f = { weight: number({}), height: number({}), hc: number({}), wc: number({}), sbp: number(whole), dbp: number(whole) };
    const measured = T.segment('Height measured', [['', 'Usual way'], ['l', 'Lying'], ['s', 'Standing']], '', calc);
    const oedema = h('input', { type: 'checkbox', onchange: calc });
    const visitBox = h('div', { hidden: true }, visit), visitLine = h('p', { class: 'ht-note ht-today' }, 'Measured today. ', h('button', { type: 'button', class: 'ht-link', onclick: () => { visitBox.hidden = false; visitLine.hidden = true; visit.setText(today); visit.start(); } }, 'Change the date'));
    const byDob = h('div', {}, dob, visitLine, visitBox), byAge = h('div', { class: 'ht-pair' }, field('Years', yy), field('Months', mm));
    function showAge() { byDob.hidden = how !== 'dob'; byAge.hidden = how === 'dob'; }
    const letters = select(Object.keys(LETTERS).map((k) => [k, LETTERS[k]]), 'kuiti', () => calc());
    const htField = field('Height (cm)', f.height, ' '), htHint = htField.querySelector('small'), htLabel = htField.querySelector('label');
    const out = h('div', { class: 'ht-out' }), bar = T.answerBar(() => out.scrollIntoView({ block: 'start' }));
    const more = h('details', {}, h('summary', {}, 'More measurements'), h('div', { class: 'ht-field' }, h('span', { class: 'ht-label' }, 'Height measured'), measured, h('small', {}, 'Usual: lying under 2 years, standing from 2 years')),
      h('div', { class: 'ht-pair' }, field('Head circumference (cm)', f.hc, 'Birth to 5 years'), field('Waist (cm)', f.wc, '5 to 19 years')), h('div', { class: 'ht-pair' }, field('Upper BP (systolic)', f.sbp, '2 to 17 years, needs height'), field('Lower BP (diastolic)', f.dbp)),
      h('label', { class: 'ht-check' }, oedema, ' Swelling (oedema) of both feet'));
    let timer, chartId = null, picked = false;
    T.chain([yy, mm, f.weight, f.height, f.hc, f.wc, f.sbp, f.dbp], () => out.firstChild && out.scrollIntoView({ block: 'start' }));
    // Years: a second digit is only possible after 1
    yy.addEventListener('input', () => { if ((yy.value.length === 2 || +yy.value > 1) && document.activeElement === yy) mm.focus(); });
    mm.addEventListener('input', () => { if ((mm.value.length === 2 || +mm.value > 1) && document.activeElement === mm) f.weight.focus(); });
    function calcSoon() { clearTimeout(timer); timer = setTimeout(calc, 250); }

    function calc() {
      clearTimeout(timer);
      const need = [], wrong = [];
      let months = null, days = null, said;
      if (!sex.value) need.push('girl or boy');
      if (how === 'dob') {
        const a = T.dayNumber(dob.text()), when = visitBox.hidden ? today : visit.text(), b = T.dayNumber(when);
        dob.say(''); visit.say('');
        if (a === null) { need.push('date of birth'); if (dob.text()) { dob.say('This date does not exist.', true); wrong.push('Check the date of birth'); } }
        else if (b === null) { need.push('date measured'); if (visit.text()) { visit.say('This date does not exist.', true); wrong.push('Check the date measured'); } }
        else if (b < a) { dob.say(new Date(a * 864e5).toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) + ' is after the date measured.', true); wrong.push('Check the dates'); }
        else { days = b - a; months = days / G.DAYS_PER_MONTH; said = calendarAge(a, b); dob.say(new Date(a * 864e5).toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) + ': ' + ageText({ months, said, days })); }
      } else {
        const y = num(yy.value), m = num(mm.value) || 0;
        if (y === null && !mm.value) need.push('age'); else if (m > 11) wrong.push('Months must be 0 to 11'); else months = (y || 0) * 12 + m;
      }
      if (months !== null && months >= 229) { wrong.push('These charts end at 19 years'); }
      const lying = months !== null && (measured.value === 'l' || (!measured.value && months < 24));
      htLabel.textContent = lying ? 'Length (cm)' : 'Height (cm)'; htHint.textContent = months === null || months >= 60 ? '' : lying ? 'Lying down' : 'Standing';
      const c = { sex: sex.value, months, days, said, measured: measured.value || null, oedema: oedema.checked };
      for (const k in f) c[k] = num(f[k].value);
      if (!Object.keys(f).some((k) => c[k] > 0)) need.push('weight or height');
      if ((c.sbp > 0) !== (c.dbp > 0)) wrong.push('Enter both blood pressure numbers');
      const started = sex.value || !dob.empty() || yy.value || mm.value || Object.keys(f).some((k) => f[k].value);
      fresh.hidden = !started;
      if (need.length || wrong.length) { fill(out); bar.set(null, !started ? '' : wrong.length ? wrong[0] + '.' : 'Still needed: ' + need.join(', ') + '.'); return; }
      show(c, assess(c, { over5: 1 }));
    }
    function card(title, value, lines, tone) {
      return h('section', { class: 'ht-card ' + (tone || '') }, h('h4', {}, title, h('span', {}, value)), lines.filter(Boolean).map((l) => h('p', {}, h('b', {}, l[0] + ': '), l[1])));
    }
    function show(c, r) {
      const w = r.w, under5 = c.months < 60, cards = [];
      const whoLine = (k) => w[k] && ['WHO', T.signed(w[k].z) + ' SD, ' + T.pctText(w[k].pct) + '. ' + (w[k].flag ? 'Outside WHO\'s plausible range, so check the measurement.' : G.WORDS[k](w[k].z, c.months) + '.')];
      const iapLine = (k, extra) => r.iap[k] && ['IAP', iapText(r.iap[k]) + '.' + (extra ? ' ' + extra + '.' : '')];
      const tone = (k) => toneOf(k, w[k], under5);
      const lowIap = (k) => r.iap[k] && r.iap[k].side === 'below' ? 'watch' : 'ok';
      if (c.height > 0) cards.push(card(under5 && c.months < 24 ? 'Length-for-age' : 'Height-for-age', c.height + ' cm', [iapLine('height', r.iap.height && r.iap.height.side === 'below' ? 'Short stature by the IAP chart' : ''), whoLine('haz'), w.height && Math.abs(w.height - c.height) > 0.01 && ['Adjusted', w.height.toFixed(1) + ' cm was used, because of how the child was measured']], under5 ? tone('haz') : lowIap('height')));
      if (c.weight > 0 && (w.waz || r.iap.weight)) cards.push(card('Weight-for-age', c.weight + ' kg', [iapLine('weight'), whoLine('waz')], under5 ? tone('waz') : lowIap('weight')));
      if (w.whz) cards.push(card('Weight-for-' + (c.months < 24 ? 'length' : 'height'), c.weight + ' kg at ' + w.height.toFixed(1) + ' cm', [whoLine('whz')], tone('whz')));
      if (w.baz || r.iap.bmi) cards.push(card('BMI-for-age', (under5 ? w.bmi : r.bmi).toFixed(1) + ' kg/m\u00B2', [iapLine('bmi', IAP_BMI[r.iap.bmiClass]), whoLine('baz')], under5 ? tone('baz') : { thin: 'watch', normal: 'ok', overweight: 'watch', obese: 'bad' }[r.iap.bmiClass] || tone('baz')));
      if (w.hcz) cards.push(card('Head circumference', c.hc + ' cm', [whoLine('hcz')], tone('hcz')));
      if (r.waist || (r.whtr && r.years >= 5)) cards.push(card('Waist', c.wc + ' cm', [r.waist && ['CNNS', T.pctText(r.waist.pct) + ', ' + T.signed(r.waist.z) + ' SD.' + (r.waist.high ? ' At or above the 90th percentile.' : '')], r.whtr && ['Waist \u00F7 height', r.whtr.toFixed(2) + (r.whtr >= 0.5 ? '. 0.5 or more suggests central obesity.' : '. Below 0.5.')]], (r.waist && r.waist.high) || r.whtr >= 0.5 ? 'watch' : 'ok'));
      if (r.bp) cards.push(card('Blood pressure', c.sbp + '/' + c.dbp + ' mmHg', [['Fourth Report', r.bp.cls + ', at the ' + r.bp.htBand + 'th height percentile column'], ['Limits at age ' + r.bp.year, '90th ' + r.bp.sbpLimits.p90 + '/' + r.bp.dbpLimits.p90 + ', 95th ' + r.bp.sbpLimits.p95 + '/' + r.bp.dbpLimits.p95 + ', 99th ' + r.bp.sbpLimits.p99 + '/' + r.bp.dbpLimits.p99], r.bp.aap && ['AAP 2017 (13 years and over)', r.bp.aap], ['Next', 'High blood pressure needs readings on at least three occasions']], ['ok', 'watch', 'watch', 'bad'][r.bp.level]));
      const g = r.failure.group, notes = [];
      if (c.sbp > 0 && !r.bp) notes.push('Blood pressure needs a height and an age of 2 to 17 years.');
      if (c.wc > 0 && !r.waist) notes.push('The waist reference covers 5 to 19 years.');
      if (c.hc > 0 && !w.hcz) notes.push('The head circumference reference covers birth to 5 years.');
      if (c.oedema) notes.push('With swelling of both feet, weight does not show nutrition, so no weight-based result is given. WHO counts such a child as severely malnourished: refer the child.');
      const rows = summary(c, r), rank = { bad: 0, watch: 1, ok: 2 }, worst = rows.slice().sort((a, b) => rank[a.tone] - rank[b.tone]), problems = worst.filter((x) => x.tone !== 'ok');
      const best = picked ? chartId : (worst.find((x) => x.chart) || {}).chart, charts = chartPicker([{ c, r, label: 'This child' }], false, best, (id) => { picked = true; chartId = id; });
      const visitDay = how === 'dob' && !visitBox.hidden ? visit.text() : today, date = new Date(visitDay + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
      const report = () => reportOf(c, r, rows, date, charts && charts.spec());
      if (rows.length) bar.set({ big: problems.length ? problems.map((x) => x.word).filter((x, i, a) => a.indexOf(x) === i).join(', ') : rows.length === 1 ? rows[0].word : 'All in the expected range', small: rows.map((x) => x.brief).join(' \u00B7 '), tone: worst[0].tone, report });
      else bar.set(null, notes[0] || 'No chart covers these numbers at this age.');
      fill(out,
        h('p', { class: 'ht-lead' }, (c.sex === 'm' ? 'Boy' : 'Girl') + ', ' + ageText(c) + '. ' + (under5 ? 'IAP recommends the WHO standards under 5 years.' : r.years <= 18 ? 'IAP 2015 is the Indian reference for 5 to 18 years. WHO 2007 is shown beside it.' : 'IAP charts end at 18 years, so only WHO is shown.')),
        T.rowsOf({ rows }), notes.map((n) => h('p', { class: 'ht-warn' }, n)), charts,
        h('h3', {}, 'Each result in detail'), h('div', { class: 'ht-cards' }, cards),
        g || c.months < 121 ? h('section', { class: 'ht-card ht-letter ' + (g ? (g.key === 'none' ? 'ok' : 'watch') : '') }, h('h4', {}, 'Double burden group (extended CIAF)'),
          g ? h('p', { class: 'ht-big' }, h('strong', {}, g[letters.value] || 'No letter'), ' ' + g.name + (g[letters.value] ? '' : '. The published lists have no letter for this combination.')) : h('p', {}, r.failure.why + '.'),
          g ? field('Letters used', letters) : null) : null);
    }
    function reset() {
      sex.set(''); measured.set(''); dob.clear(); visit.clear(); visitBox.hidden = true; visitLine.hidden = false; yy.value = mm.value = ''; for (const k in f) f[k].value = ''; oedema.checked = false; more.open = false; picked = false; chartId = null;
      calc(); (mount.closest('main') || mount).scrollIntoView({ block: 'start' }); sex.querySelector('button').focus({ preventScroll: true });
    }
    const fresh = h('button', { type: 'button', class: 'ht-link', onclick: reset, hidden: true }, 'Clear, next child');
    const form = h('form', { class: 'ht-form', autocomplete: 'off', onsubmit: (e) => e.preventDefault(), oninput: calcSoon },
      sex, h('div', { class: 'ht-agehead' }, mode), byDob, byAge, h('div', { class: 'ht-pair' }, field('Weight (kg)', f.weight), htField), more, fresh);
    showAge(); calc();
    return h('div', {}, form, out, bar);
  }

  // ---- group ----
  const FIELDS = [
    { id: 'id', name: 'Name or ID', words: ['id', 'name', 'child_id', 'childid', 'serial', 's_no', 'sno', 'sl_no'] },
    { id: 'sex', name: 'Sex', needed: true, words: ['sex', 'gender'], hint: 'm/f, male/female, boy/girl, or 1 = male and 2 = female' },
    { id: 'age', name: 'Age', words: ['age', 'age_months', 'age_in_months', 'agemons', 'age_mo', 'age_years', 'age_yrs', 'ageyr', 'age_in_years', 'age_days'], hint: 'Or use the two dates below' },
    { id: 'dob', name: 'Date of birth', words: ['dob', 'date_of_birth', 'birth_date', 'birthdate'], hint: 'Year first, or day first as in 31/05/2020' },
    { id: 'visit', name: 'Date measured', words: ['dov', 'date', 'visit_date', 'date_measured', 'date_of_visit', 'measurement_date'] },
    { id: 'weight', name: 'Weight (kg)', words: ['weight', 'wt', 'weight_kg', 'wt_kg'] },
    { id: 'height', name: 'Height or length (cm)', words: ['height', 'ht', 'height_cm', 'ht_cm', 'stature', 'length', 'lenhei', 'length_cm'] },
    { id: 'measured', name: 'Lying or standing', words: ['measure', 'measured', 'position'], hint: 'l = lying, h or s = standing' },
    { id: 'hc', name: 'Head circumference (cm)', words: ['hc', 'headc', 'head_circumference', 'head_circumference_cm'] },
    { id: 'wc', name: 'Waist (cm)', words: ['wc', 'waist', 'waist_circumference', 'wc_cm', 'waist_cm'] },
    { id: 'sbp', name: 'Systolic pressure', words: ['sbp', 'systolic', 'systolic_bp', 'sbp_mmhg'] },
    { id: 'dbp', name: 'Diastolic pressure', words: ['dbp', 'diastolic', 'diastolic_bp', 'dbp_mmhg'] },
    { id: 'oedema', name: 'Oedema of both feet', words: ['oedema', 'edema'], hint: 'y or n' }
  ];
  const sexOf = (s) => ({ m: 'm', male: 'm', boy: 'm', boys: 'm', 1: 'm', f: 'f', female: 'f', girl: 'f', girls: 'f', 2: 'f' })[s.toLowerCase()] || null;
  const NEW = ['age_months_used', 'bmi', 'who_reference', 'who_height_for_age_z', 'who_weight_for_age_z', 'who_weight_for_height_z', 'who_bmi_for_age_z', 'who_head_circumference_z', 'who_out_of_range', 'who_stunting', 'who_underweight', 'who_wasting_or_bmi', 'iap_height_percentile', 'iap_height_z', 'iap_weight_percentile', 'iap_weight_z', 'iap_bmi_percentile', 'iap_bmi_z', 'iap_bmi_class', 'waist_percentile_cnns', 'waist_z_cnns', 'waist_to_height', 'bp_class_fourth_report', 'bp_class_aap_2017', 'double_burden_group', 'double_burden_name', 'note'];

  function group() {
    const unit = select([['months', 'Months'], ['years', 'Years'], ['days', 'Days']], 'months'), letters = select(Object.keys(LETTERS).map((k) => [k, LETTERS[k]]), 'kuiti');
    const over5 = select([['1', 'BMI-for-age above +1 SD (WHO)'], ['2', 'BMI-for-age above +2 SD (Bejarano 2019 table)']], '1');
    return T.filePanel({
      intro: 'Score a whole class, village or survey at once. You get WHO and IAP results for every child, the prevalence of each problem, and the double burden groups.',
      blank: { name: 'blank-children.csv', heads: [['id', 'Any name, number or code'], ['sex', 'm or f'], ['date_of_birth', 'Day first or year first: 31/05/2020 or 2020-05-31'], ['date_measured', 'Written the same way'], ['age_months', 'Only when the date of birth is not known'], ['weight_kg', 'In kilograms, such as 12.4'], ['height_cm', 'In centimetres, such as 91.5'],
        ['measured', 'l = lying, s = standing. Leave empty if lying under 2 years and standing after'], ['head_circumference_cm', 'Birth to 5 years, optional'], ['waist_cm', '5 to 19 years, optional'], ['sbp', 'Systolic pressure, optional'], ['dbp', 'Diastolic pressure, optional'], ['oedema', 'y if both feet are swollen, otherwise n']] },
      fields: FIELDS, sample, sampleName: 'made-up-children.csv',
      extra: h('div', { class: 'ht-grid' }, field('Age in my file is in', unit, 'Not used when both dates are matched'), field('Double burden letters', letters), field('Overweight from 5 years', over5)),
      lacking: (got) => !got('sex') ? 'Match the sex column.' : !got('age') && !(got('dob') && got('visit')) ? 'Match an age column, or both date columns.' : !['weight', 'height', 'hc', 'wc', 'sbp'].some(got) ? 'Match at least one measurement.' : null,
      run: (get, t) => run(get, t, { unit: unit.value, letters: letters.value, over5: +over5.value })
    });
  }
  function run(get, t, o) {
    const kids = [], rows = t.rows.map((row, i) => {
      const notes = [], c = { sex: sexOf(get(row, 'sex')), months: null, days: null, oedema: /^(y|yes|1|true)$/i.test(get(row, 'oedema')) };
      if (!c.sex) notes.push('sex not understood');
      const a = T.dayNumber(get(row, 'dob')), b = T.dayNumber(get(row, 'visit')), age = num(get(row, 'age'));
      if (a !== null && b !== null && b >= a) { c.days = b - a; c.months = c.days / G.DAYS_PER_MONTH; }
      else if (age !== null && age >= 0) { if (o.unit === 'days') { c.days = age; c.months = age / G.DAYS_PER_MONTH; } else c.months = o.unit === 'years' ? age * 12 : age; }
      if (c.months === null) notes.push('age missing or not understood');
      else if (c.months >= 229) notes.push('older than 19 years, check the age unit');
      ['weight', 'height', 'hc', 'wc', 'sbp', 'dbp'].forEach((k) => { const s = get(row, k); c[k] = num(s); if (s !== '' && c[k] === null) notes.push(k + ' is not a number'); if (c[k] !== null && c[k] <= 0) { c[k] = null; notes.push(k + ' is zero or less'); } });
      const p = get(row, 'measured').toLowerCase()[0]; c.measured = p === 'l' ? 'l' : p === 'h' || p === 's' ? 's' : null;
      let extra = NEW.map(() => '');
      if (c.sex && c.months !== null && c.months < 229) {
        const r = assess(c, { over5: o.over5 }), w = r.w, z = (k) => (w[k] ? w[k].z : ''), say = (k) => (w[k] ? (w[k].flag ? 'out of range' : G.WORDS[k](w[k].z, c.months)) : '');
        kids.push({ c, r, label: get(row, 'id') || 'Row ' + (i + 2) });
        const iap = (k) => { const s = r.iap[k]; return !s ? ['', ''] : s.side === 'in' ? [s.pct.toFixed(1), s.z.toFixed(2)] : [(s.side === 'below' ? '<' : '>') + s.limit, '']; };
        const flags = INDICATORS.filter((x) => w[x[0]] && w[x[0]].flag).map((x) => x[1]), g = r.failure.group;
        if (c.weight && c.height && !g && c.months < 121 && !flags.length) notes.push(c.oedema ? 'oedema, weight-based results left out' : 'outside the weight-for-height table');
        extra = [c.months.toFixed(2), r.bmi ? r.bmi.toFixed(2) : '', w.set || '', z('haz'), z('waz'), z('whz'), z('baz'), z('hcz'), flags.join('; '), say('haz'), say('waz'), say(c.months < 60 ? 'whz' : 'baz')]
          .concat(iap('height'), iap('weight'), iap('bmi'), [r.iap.bmiClass || '', r.waist ? r.waist.pct.toFixed(1) : '', r.waist ? r.waist.z : '', r.whtr ? r.whtr.toFixed(3) : '', r.bp ? r.bp.cls : '', r.bp && r.bp.aap ? r.bp.aap : '', g ? g[o.letters] || 'no letter' : '', g ? g.name : '', '']);
      }
      extra[extra.length - 1] = notes.join('; ');
      return row.concat(extra);
    });
    const names = t.names.concat(NEW.map((n) => (t.names.indexOf(n) >= 0 ? n + '_new' : n)));
    return [h('h3', {}, 'Results'), h('p', { class: 'ht-lead' }, kids.length + ' of ' + rows.length + ' rows were scored.' + (kids.length < rows.length ? ' The last column of the download says what was missing in the others.' : '')),
      T.saveButtons('growth-results.csv', () => T.toCsv(names, rows)), T.preview(names, rows), prevalence(kids), burden(kids, o), spread(kids), h('h3', {}, 'Children on the growth chart'), chartPicker(kids, true)];
  }
  function share(name, list, test) {
    const n = list.length, k = list.filter(test).length, ci = G.wilson(k, n);
    return n ? [name, k + ' of ' + n, (k / n * 100).toFixed(1) + '%', ci[0].toFixed(1) + ' to ' + ci[1].toFixed(1)] : null;
  }
  function prevalence(kids) {
    const ok = (k, sub) => sub.filter((x) => x.r.w[k] && !x.r.w[k].flag), z = (k) => (x) => x.r.w[k].z;
    const u5 = kids.filter((x) => x.c.months < 60), o5 = kids.filter((x) => x.c.months >= 60), block = (title, rows) => { rows = rows.filter(Boolean); return rows.length ? [h('h4', {}, title), T.table(['', 'Children', 'Share', '95% interval'], rows, 'ht-num')] : null; };
    const swell = u5.filter((x) => x.c.oedema);
    const wasteBase = ok('whz', u5).concat(swell), underBase = ok('waz', u5).concat(swell);
    const zw = (x) => x.c.oedema ? -9 : x.r.w.whz.z, zu = (x) => x.c.oedema ? -9 : x.r.w.waz.z;
    const iap = kids.filter((x) => x.r.iap.bmiClass), ih = kids.filter((x) => x.r.iap.height), wc = kids.filter((x) => x.r.waist), bp = kids.filter((x) => x.r.bp);
    return [h('h3', {}, 'How common each problem is'),
      block('Under 5 years, WHO 2006', [share('Stunted', ok('haz', u5), (x) => z('haz')(x) < -2), share('Severely stunted', ok('haz', u5), (x) => z('haz')(x) < -3), share('Underweight', underBase, (x) => zu(x) < -2), share('Severely underweight', underBase, (x) => zu(x) < -3), share('Wasted', wasteBase, (x) => zw(x) < -2), share('Severely wasted', wasteBase, (x) => zw(x) < -3), share('Overweight, obesity included', wasteBase, (x) => zw(x) > 2), share('Obese', wasteBase, (x) => zw(x) > 3)]),
      block('5 to 19 years, WHO 2007', [share('Stunted', ok('haz', o5), (x) => z('haz')(x) < -2), share('Underweight (to 10 years)', ok('waz', o5), (x) => z('waz')(x) < -2), share('Thinness', ok('baz', o5), (x) => z('baz')(x) < -2), share('Severe thinness', ok('baz', o5), (x) => z('baz')(x) < -3), share('Overweight, obesity included', ok('baz', o5), (x) => z('baz')(x) > 1), share('Obese', ok('baz', o5), (x) => z('baz')(x) > 2)]),
      block('5 to 18 years, IAP 2015', [share('Short stature (below 3rd)', ih, (x) => x.r.iap.height.side === 'below'), share('Thinness (BMI below 3rd)', iap, (x) => x.r.iap.bmiClass === 'thin'), share('Overweight, obesity included', iap, (x) => x.r.iap.bmiClass === 'overweight' || x.r.iap.bmiClass === 'obese'), share('Obese', iap, (x) => x.r.iap.bmiClass === 'obese')]),
      block('Waist and blood pressure', [share('Waist at or above the 90th (CNNS)', wc, (x) => x.r.waist.high), share('Blood pressure at or above the 95th', bp, (x) => x.r.bp.level >= 2)]),
      h('p', { class: 'ht-note' }, 'Z-scores outside WHO\'s plausible range are left out. Children under 5 with oedema count as severely underweight and severely wasted. The 95% interval treats the file as a simple random sample; a cluster survey needs its own analysis.')];
  }
  function burden(kids, o) {
    const list = kids.filter((x) => x.r.failure.group), n = list.length;
    if (!n) return [h('h3', {}, 'Double burden groups'), h('p', {}, 'No child had the age (under 10 years), sex, weight and height that this index needs.')];
    const count = (f) => list.filter((x) => f(x.r.failure.group)).length, pc = (k) => (k / n * 100).toFixed(1) + '%';
    const rows = G.GROUPS.map((g) => ({ g, k: count((q) => q === g) })).filter((r) => r.k || r.g.kuiti).sort((a, b) => ((a.g[o.letters] || 'zz') < (b.g[o.letters] || 'zz') ? -1 : 1));
    const fails = n - count((g) => g.key === 'none');
    return [h('h3', {}, 'Double burden groups'),
      h('p', { class: 'ht-lead' }, pc(fails) + ' of ' + n + ' children have at least one form of failure (extended CIAF).'),
      T.table(['', 'Children', 'Share'], [['Undernutrition only (groups B to F and Y)', count((g) => g.under && !g.over), pc(count((g) => g.under && !g.over))], ['Overweight, alone or with undernutrition', count((g) => g.over), pc(count((g) => g.over))], ['Both in the same child', count((g) => g.both), pc(count((g) => g.both))]], 'ht-num'),
      T.bars(rows.map((r) => ({ label: (r.g[o.letters] || 'No letter') + '. ' + r.g.name, value: r.k / n, text: r.k + ' (' + pc(r.k) + ')' })), 'Children in each group'),
      h('p', { class: 'ht-note' }, 'Letters: ' + LETTERS[o.letters] + '. From 5 years, BMI-for-age takes the place of weight-for-height. Children of 10 years and over are left out, because weight-for-age ends there.')];
  }
  function spread(kids) {
    const holder = h('div'), avail = INDICATORS.filter((i) => kids.filter((x) => x.r.w[i[0]] && !x.r.w[i[0]].flag).length >= 5);
    if (!avail.length) return null;
    const pick = select(avail, avail[0][0], draw);
    function draw() {
      const zs = kids.map((x) => x.r.w[pick.value]).filter((z) => z && !z.flag).map((z) => z.z), n = zs.length, bars = [];
      for (let a = -6; a < 6; a += 0.5) { const k = zs.filter((z) => z >= a && z < a + 0.5).length; bars.push({ x0: a, x1: a + 0.5, y: k / n * 100, text: k + ' children (' + (k / n * 100).toFixed(1) + '%) from ' + T.signed(a) + ' to ' + T.signed(a + 0.5) }); }
      const mean = zs.reduce((s, z) => s + z, 0) / n, sd = n > 1 ? Math.sqrt(zs.reduce((s, z) => s + (z - mean) * (z - mean), 0) / (n - 1)) : 0;
      fill(holder, T.chart({ title: avail.find((a) => a[0] === pick.value)[1] + ': this group (bars) and the WHO reference (line)', xName: 'WHO z-score', yName: '% of children', xs: [-6, 6], digits: 1, step: 0.5, yFrom0: true, endLabels: false, points: [], bars, xTicks: [-6, -4, -2, 0, 2, 4, 6], lines: [{ name: 'WHO reference', cls: 'mid', f: (x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) * 50 }], xText: (x) => String(x) }),
        h('p', { class: 'ht-note' }, 'Mean ' + T.signed(mean) + ', SD ' + sd.toFixed(2) + ', ' + n + ' children. Bars to the left of the line mean the group is lower than the reference.'));
    }
    draw();
    return [h('h3', {}, 'Spread of z-scores'), h('div', { class: 'ht-grid' }, field('Indicator', pick)), holder];
  }
  // 160 made-up children, a little shorter and lighter than the references, some heavier
  function sample() {
    const r = T.seeded(11), n = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(6.283185 * r()), rows = [];
    for (let i = 0; i < 160; i++) {
      const sex = r() < 0.5 ? 'm' : 'f', m = i < 90 ? 6 + Math.floor(r() * 54) : 60 + Math.floor(r() * 150), hz = -1.1 + n() * 1.05, bz = (r() < 0.15 ? 1.6 : -0.5) + n() * 0.95;
      const ht = G.whoCurve('haz', sex, m, hz), bmi = G.whoCurve('baz', sex, m, Math.max(-3.5, Math.min(3.5, bz)));
      const bp = m >= 60 ? [Math.round(92 + m / 9 + n() * 8), Math.round(56 + m / 14 + n() * 7)] : ['', ''];
      rows.push(['C' + String(i + 1).padStart(3, '0'), sex, m, (bmi * ht * ht / 1e4).toFixed(1), ht.toFixed(1), m >= 60 ? (G.whoCurve('baz', sex, m, bz * 0.8) * 2.1 + ht * 0.17).toFixed(1) : ''].concat(bp));
    }
    return T.toCsv(['id', 'sex', 'age_months', 'weight_kg', 'height_cm', 'waist_cm', 'sbp', 'dbp'], rows);
  }

  fill(mount, T.tabs([{ name: 'One child', body: oneChild() }, { name: 'Group (CSV file)', body: group() }], 'Growth calculator'));
})();
