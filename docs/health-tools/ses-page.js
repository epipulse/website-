/* SES calculator page: income scales, point scales, MPI, and group files. */
(function () {
  'use strict';
  const T = window.HealthTools, S = window.SesCalc, { h, field, select, number, fill, num } = T;
  const mount = document.getElementById('ses-app');
  if (!mount) return;
  const redraw = [];

  // ---- price index, shared by the income scales ----
  const newest = S.cpiList[0];
  const monthOpts = () => S.cpiList.map((c) => h('option', { value: c.id }, c.label + ': ' + c.value.toFixed(1))).concat(h('option', { value: 'own' }, 'Enter another value'));
  const month = select([], undefined, cpiChanged), upTo = h('span', {}, newest.label);
  fill(month, monthOpts()); month.value = newest.id;
  const own = number({ min: 1 }), ownBox = field('CPI-IW value (base 2016 = 100)', own, 'All-India general index for the month of your survey');
  ownBox.hidden = true;
  own.addEventListener('input', cpiChanged);
  function cpiChanged() { ownBox.hidden = month.value !== 'own'; redraw.forEach((f) => f()); }
  const cpi = () => month.value === 'own' ? num(own.value) : S.cpiList.find((c) => c.id === month.value).value;
  const cpiName = () => month.value === 'own' ? 'your value' : S.cpiList.find((c) => c.id === month.value).label;
  const checked = h('p', { class: 'ht-note', hidden: true });
  const cpiPanel = h('section', { class: 'ht-prices' }, h('div', { class: 'ht-grid' }, field('Month of the income', month), ownBox), checked,
    h('details', {}, h('summary', {}, 'About the price index'), h('p', { class: 'ht-note' }, 'All-India CPI-IW from the Labour Bureau, up to ', upTo, '. Newer months are on the ', h('a', { href: 'https://labourbureau.gov.in/dashboard/cpi-iw', target: '_blank', rel: 'noopener' }, 'Labour Bureau dashboard'), '. Use only values with base 2016 = 100.')));

  // Months added in the admin app since this page was made. Only those numbers are read; nothing is sent.
  // The last answer is kept on this device for use without internet, and is never used while the site can be reached.
  const here = (document.currentScript || {}).src || location.href, KEEP = 'epinava-cpi';
  function useCpi(text) {
    S.addCpi(text);
    const was = month.value, last = S.cpiList[0], before = upTo.dataset.id || newest.id;
    fill(month, monthOpts()); month.value = was === before ? last.id : was; upTo.textContent = last.label; upTo.dataset.id = last.id; cpiChanged();
  }
  fetch(new URL('../firebase-config.json', here)).then((r) => r.json()).then((c) => fetch('https://firestore.googleapis.com/v1/projects/' + c.projectId + '/databases/(default)/documents/public/added?mask.fieldPaths=looks.cpiiw.cpi&key=' + c.apiKey))
    .then((r) => { if (!r.ok) throw new Error('not read'); return r.json(); }).then((d) => {
      let m = d.fields; ['looks', 'cpiiw', 'cpi'].forEach((k) => { m = m && m[k] && m[k].mapValue && m[k].mapValue.fields; });
      const text = Object.keys(m || {}).sort().map((k) => k + ',' + (m[k].doubleValue !== undefined ? m[k].doubleValue : m[k].integerValue)).join('\n');
      try { localStorage.setItem(KEEP, JSON.stringify({ on: new Date().toISOString().slice(0, 10), text })); } catch (e) { /* no storage */ }
      if (text) useCpi(text);
    }).catch(() => {
      let k = null; try { k = JSON.parse(localStorage.getItem(KEEP)); } catch (e) { /* no storage */ }
      if (!k) return;
      if (k.text) useCpi(k.text);
      checked.hidden = false; checked.textContent = 'Newer prices could not be checked just now. Last checked on ' + new Date(k.on + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) + '.';
    });

  const range = (r) => r.to === null ? T.rupees(r.from) + ' and above' : r.from === 0 ? 'Below ' + T.rupees(r.to + 1) : T.rupees(r.from) + ' to ' + T.rupees(r.to);
  const go = (out) => () => out.scrollIntoView({ block: 'start' });
  const NOTE = 'For the month of the income shown. The limits change with prices.';
  const report = (o) => Object.assign({ title: 'Socioeconomic status', date: 'Worked out on ' + T.today(), means: [], file: 'socioeconomic-status' }, o);
  // The family income typed on one scale is there on the other too
  const incomes = [];
  function incomeBox(draw) {
    const el = number({ inputmode: 'numeric' }), f = field('Total family income per month (\u20B9)', el, ' '), hint = f.querySelector('small');
    const say = () => { const v = num(el.value); hint.textContent = v === null ? 'Add up everyone who earns' : T.rupees(v) + ' a month'; };
    incomes.push({ el, say, draw });
    el.addEventListener('input', () => incomes.forEach((o) => { if (o.el !== el) o.el.value = el.value; o.say(); o.draw(); }));
    say();
    return { el, f, clear: () => incomes.forEach((o) => { o.el.value = ''; o.say(); o.draw(); }) };
  }
  const again = (f) => h('button', { type: 'button', class: 'ht-link', onclick: () => { f(); mount.scrollIntoView({ block: 'start' }); } }, 'Clear, next family');

  function prasad() {
    const out = h('div', { class: 'ht-out' }), tbl = h('div'), bar = T.answerBar(go(out));
    const many = number({ min: 1, step: 1, inputmode: 'numeric' }), manyBox = field('How many members?', many); manyBox.hidden = true;
    const members = T.segment('Family members', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => [String(n), String(n)]).concat([['more', '12+']]), '', (v, keys) => { manyBox.hidden = v !== 'more'; draw(); if (!keys) (v === 'more' ? many : income.el).focus(); });
    members.classList.add('six');
    const size = () => (members.value === 'more' ? num(many.value) : num(members.value));
    const income = incomeBox(() => draw());
    many.addEventListener('input', () => draw());
    T.chain([many, income.el], go(out));
    function draw() {
      const c = cpi(), rows = S.prasadLimits(c), n = size(), inc = num(income.el.value), r = S.prasad(c, inc, n);
      const steps = rows && rows.map((x) => ({ name: x.cls + ' ' + x.name, text: range(x), on: !!r && x.cls === r.cls }));
      fill(tbl, rows ? h('details', {}, h('summary', {}, 'Limits for ' + cpiName() + ' (CPI-IW ' + c + ')'), T.table(['Class', 'Income per person per month', '1961 limit'], rows.map((x) => [x.cls + ' ' + x.name, range(x), x.base ? '\u20B9' + x.base : 'Below \u20B915']))) : null);
      if (!rows) { fill(out); bar.set(null, 'Enter a price index value.'); return; }
      if (!r) { fill(out); bar.set(null, n === null && inc === null ? '' : n !== null && (n < 1 || n % 1) ? 'Family members must be a whole number, 1 or more.' : 'Still needed: ' + [n === null && 'family members', inc === null && 'family income'].filter(Boolean).join(', ') + '.'); return; }
      const ladder = { title: 'Income per person per month, limits for ' + cpiName(), steps }, per = T.rupees(r.perPerson) + ' per person';
      bar.set({ big: 'Class ' + r.cls + ', ' + r.name, small: 'B.G. Prasad \u00B7 ' + per + ' \u00B7 ' + cpiName(), tone: 'ok', report: () => report({ who: 'Family of ' + n + ', ' + T.rupees(inc) + ' a month', rows: [{ name: 'B.G. Prasad class', value: 'Class ' + r.cls, score: per, word: r.name, tone: 'ok' }], ladder,
        means: ['Family income is divided by the number of members. The class shows where that amount falls among the five groups.'], ref: 'B.G. Prasad scale, CPI-IW ' + c + ' (' + cpiName() + ', 2016 = 100)', note: NOTE }) });
      fill(out, h('h3', {}, 'Class ' + r.cls + ', ' + r.name), h('p', {}, per + ' per month: family income \u00F7 members.'), T.ladderOf(ladder));
    }
    redraw.push(draw); draw();
    return h('div', {}, h('form', { class: 'ht-form', autocomplete: 'off', onsubmit: (e) => e.preventDefault() }, h('div', { class: 'ht-field' }, h('span', { class: 'ht-label' }, 'Family members'), members, h('small', {}, 'Count everyone, newborns included')), manyBox, income.f), out, tbl,
      again(() => { members.set(''); many.value = ''; manyBox.hidden = true; income.clear(); draw(); }), bar);
  }
  const KCLASS = [['26 to 29', 'I', 'Upper'], ['16 to 25', 'II', 'Upper middle'], ['11 to 15', 'III', 'Lower middle'], ['5 to 10', 'IV', 'Upper lower'], ['3 to 4', 'V', 'Lower']];
  function kuppu() {
    const ans = {}, out = h('div', { class: 'ht-out' }), tbl = h('div'), bar = T.answerBar(go(out)), holder = h('div'), income = incomeBox(() => draw());
    const list = select([['ten', '10 groups (newer, as in sesIndia)'], ['seven', '7 groups (older)']], 'ten', () => { build(ans.edu); draw(); });
    let qs;
    function build(edu) {
      qs = T.questions([{ id: 'edu', name: 'Education of the head', opts: S.EDUCATION.map((e) => [e[0], e[1]]) }, { id: 'occ', name: 'Occupation of the head', opts: S.OCCUPATION[list.value].map((o) => [o[0], o[1]]) }], ans, () => draw(), () => { if (!income.el.value) income.el.focus(); });
      if (edu !== undefined && edu !== null) { ans.edu = edu; qs.redraw(1); }
      fill(holder, qs);
    }
    T.chain([income.el], go(out));
    function draw() {
      const c = cpi(), rows = S.kuppuLimits(c), inc = num(income.el.value), r = S.kuppuswamy(c, inc, ans.edu, ans.occ, list.value);
      fill(tbl, rows ? h('details', {}, h('summary', {}, 'Scores and limits for ' + cpiName() + ' (CPI-IW ' + c + ')'), T.table(['Income score', 'Total family income per month'], rows.map((x) => [x.score, range(x)])), T.table(['Total score', 'Class'], KCLASS.map((k) => [k[0], k[1] + ' ' + k[2]]))) : null);
      if (!rows) { fill(out); bar.set(null, 'Enter a price index value.'); return; }
      const need = [ans.edu === null && 'education', ans.occ === null && 'occupation', inc === null && 'family income'].filter(Boolean);
      if (!r) { fill(out); bar.set(null, need.length === 3 ? '' : 'Still needed: ' + need.join(', ') + '.'); return; }
      const sum = 'education ' + r.education + ' + occupation ' + r.occupation + ' + income ' + r.income, ladder = { title: 'Total score', steps: KCLASS.map((k) => ({ name: k[1] + ' ' + k[2], text: k[0], on: k[1] === r.cls })) };
      const words = (o, v) => (o.find((x) => x[0] === v) || [])[1];
      bar.set({ big: 'Class ' + r.cls + ', ' + r.name, small: 'Kuppuswamy \u00B7 ' + r.total + ' of 29 \u00B7 ' + cpiName(), tone: 'ok', report: () => report({ who: T.rupees(inc) + ' a month. ' + words(S.EDUCATION, ans.edu) + '. ' + words(S.OCCUPATION[list.value], ans.occ) + '.', rows: [{ name: 'Kuppuswamy class', value: 'Class ' + r.cls, score: r.total + ' of 29', word: r.name, tone: 'ok' }], ladder,
        means: ['Total ' + r.total + ': ' + sum + '.'], ref: 'Modified Kuppuswamy scale, ' + (list.value === 'ten' ? '10' : '7') + '-group occupation list, CPI-IW ' + c + ' (' + cpiName() + ', 2016 = 100)', note: NOTE }) });
      fill(out, h('h3', {}, 'Class ' + r.cls + ', ' + r.name), h('p', {}, 'Total ' + r.total + ' of 29: ' + sum + '.'), T.ladderOf(ladder));
    }
    build(); redraw.push(draw); draw();
    return h('div', {}, h('p', { class: 'ht-note' }, 'For urban families.'), h('form', { class: 'ht-form', autocomplete: 'off', onsubmit: (e) => e.preventDefault() }, holder, income.f), out, tbl,
      h('details', {}, h('summary', {}, 'Occupation list used'), h('div', { class: 'ht-grid' }, field('Occupation list', list, 'The lists give different scores, so report which one you used'))), again(() => { qs.reset(); income.clear(); draw(); }), bar);
  }

  function points(key, intro, note) {
    const sc = S.SCALES[key], ans = {}, out = h('div', { class: 'ht-out' }), bar = T.answerBar(go(out));
    const items = sc.items.map((it) => ({ id: it.id, name: it.name, many: it.type === 'many', opts: it.opts.map((o, i) => [i, o[0] + ' (' + o[1] + ')']) }));
    const qs = T.questions(items, ans, () => draw(), () => out.scrollIntoView({ block: 'nearest' }));
    function draw() {
      const r = S.score(key, ans), left = items.filter((it) => (it.many ? !it.seen : ans[it.id] === null));
      if (left.length) { fill(out); bar.set(null, left.length === items.length ? '' : left.length + ' of ' + items.length + ' left: ' + left.slice(0, 2).map((i) => i.name).join(', ') + (left.length > 2 ? ' and more' : '') + '.'); return; }
      const title = r.total + ' of ' + sc.max;
      bar.set({ big: r.cls, small: sc.name + ' \u00B7 ' + title, tone: 'ok', report: () => report({ who: sc.name, rows: [{ name: 'Class', value: title, score: 'points', word: r.cls, tone: 'ok' }], ref: sc.name, note }) });
      fill(out, h('h3', {}, r.cls), h('p', {}, title + ' points.'));
    }
    draw();
    return h('div', {}, h('p', {}, intro), qs, out, h('p', { class: 'ht-note' }, note), again(() => { qs.reset(); draw(); }), bar);
  }

  function mpi() {
    const d = {}, bar = T.answerBar(() => box.scrollIntoView({ block: 'start' })), dims = ['Health', 'Education', 'Standard of living'];
    S.MPI.forEach((i) => { d[i.id] = false; });
    const note = 'A household is poor when its deprivations add up to one third (33.3%) or more.';
    function draw() {
      const r = S.mpiHousehold(d), pct = (r.score * 100).toFixed(1) + '%', yesNo = r.poor ? 'Multidimensionally poor' : 'Not multidimensionally poor', on = S.MPI.filter((i) => d[i.id]);
      bar.set({ big: yesNo, small: 'Deprivation score ' + pct + ', ' + on.length + ' of 12 ticked', tone: r.poor ? 'bad' : 'ok', report: () => report({ title: 'Multidimensional poverty', who: 'One household', rows: [{ name: 'Deprivation score', value: pct, word: yesNo, tone: r.poor ? 'bad' : 'ok' }], means: [note, on.length ? 'Deprived in: ' + on.map((i) => i.name.toLowerCase()).join(', ') + '.' : 'Not deprived in any of the 12 indicators.'], ref: 'India\'s national MPI, NITI Aayog', note: 'The index for a village or survey needs many households.', file: 'poverty-index' }) });
    }
    const box = h('div', {}, dims.map((dim) => h('fieldset', { class: 'ht-wide' }, h('legend', {}, dim + ' (one third)'), S.MPI.filter((i) => i.dim === dim).map((i) => h('label', { class: 'ht-check ht-line' }, h('input', { type: 'checkbox', onchange: (e) => { d[i.id] = e.target.checked; draw(); } }), h('span', {}, h('b', {}, i.name), ' (1/' + 84 / i.w + '): ' + i.q))))));
    draw();
    return h('div', {}, h('p', {}, 'Tick each statement that is true for the household. ' + note), box,
      h('p', { class: 'ht-note' }, 'This is India\'s national Multidimensional Poverty Index, as NITI Aayog defines it. Undernourished means height-for-age or weight-for-age below \u22122 SD under 5 years, and in adults a BMI below 18.5. A home with no child or no recent birth is not deprived in that indicator. For a survey, use the group file tab: the index itself (H \u00D7 A) describes a population, not one household.'),
      again(() => { box.querySelectorAll('input').forEach((i) => { i.checked = false; }); S.MPI.forEach((i) => { d[i.id] = false; }); draw(); }), bar);
  }

  // ---- group files ----
  const yes = (s) => /^(1|y|yes|true|t)$/i.test(s) ? true : /^(0|n|no|false|f)$/i.test(s) ? false : null;
  function incomeFile() {
    const list = select([['ten', '10 groups (codes 1 to 10, as in sesIndia)'], ['seven', '7 groups (scores 1, 2, 3, 4, 5, 6, 10)']], 'ten');
    return T.filePanel({
      intro: 'B.G. Prasad and Kuppuswamy classes for every family in your file. If the survey ran over several months, include the survey month or date. Otherwise the month chosen above is used for everyone.', sampleName: 'made-up-families.csv', sample: famSample,
      fields: [
        { id: 'income', name: 'Total family income per month', words: ['income', 'family_income', 'monthly_income', 'total_income', 'family_income_per_month', 'total_family_income'], hint: 'In rupees' },
        { id: 'members', name: 'Family members', words: ['members', 'family_members', 'family_size', 'household_size', 'hh_size', 'size'], hint: 'Needed for B.G. Prasad' },
        { id: 'per', name: 'Income per person per month', words: ['per_capita_income', 'percapita_income', 'pci', 'income_per_person', 'per_capita'], hint: 'Only if your file already has it' },
        { id: 'month', name: 'Survey month or date', words: ['month', 'survey_month', 'interview_month', 'income_month', 'month_year', 'date', 'survey_date', 'interview_date', 'date_of_survey', 'date_of_interview', 'visit_date'], hint: 'The month the income is for, such as 2025-01, Jan 2025 or 15/01/2025. Each family then gets the limits of its own month' },
        { id: 'edu', name: 'Education of the head (1 to 7)', words: ['education', 'edu', 'education_score', 'head_education'], hint: '7 professional degree ... 1 illiterate' },
        { id: 'occ', name: 'Occupation of the head (code)', words: ['occupation', 'occ', 'occupation_score', 'head_occupation'] }],
      blank: { name: 'blank-families.csv', heads: [['family_id', 'Any number or code'], ['survey_month', 'The month the income is for: 2025-01, Jan 2025 or 15/01/2025'], ['family_income', 'Total for the family for one month, in rupees'], ['family_members', 'Everyone in the family'],
        ['education', 'Head of the family. ' + S.EDUCATION.map((e) => e[0] + ' = ' + e[1]).join(', ')], ['occupation', 'Head of the family. ' + S.OCCUPATION.ten.map((e) => e[0] + ' = ' + e[1]).join(', ')]] },
      extra: h('div', { class: 'ht-grid' }, field('Occupation codes in my file', list)),
      lacking: (got) => !cpi() && !got('month') ? 'Enter a price index value above.' : got('per') || (got('income') && got('members')) || (got('income') && got('edu') && got('occ')) ? null : 'Match family income and members for B.G. Prasad, or family income, education and occupation for Kuppuswamy.',
      run: (get, t) => {
        const one = cpi(), oneId = month.value, P = {}, K = {}, used = {}, byMonth = t.rows.some((r) => get(r, 'month') !== '');
        let np = 0, nk = 0, moved = 0, blank = 0;
        const rows = t.rows.map((row) => {
          const v = {}, notes = [], when = get(row, 'month');
          ['income', 'members', 'per', 'edu', 'occ'].forEach((k) => { const s = get(row, k); v[k] = num(s); if (s !== '' && v[k] === null) notes.push(k + ' is not a number'); });
          let c = one, id = oneId;
          if (when !== '') {
            id = S.monthId(when); const hit = id && S.cpiList.find((x) => x.id === id);
            c = hit ? hit.value : null;
            if (!id) notes.push('survey month not understood'); else if (!hit) notes.push('no CPI value for ' + S.monthName(id));
          } else if (byMonth) { blank++; notes.push('no survey month, so ' + cpiName() + ' was used'); }
          const inc = (x) => v.per !== null ? S.prasad(x, v.per, 1) : S.prasad(x, v.income, v.members);
          const p = inc(c), k = S.kuppuswamy(c, v.income, v.edu, v.occ, list.value);
          if (p) { np++; P[p.cls] = (P[p.cls] || 0) + 1; const q = inc(one); if (q && q.cls !== p.cls) moved++; } else if (c && v.income !== null && v.members !== null) notes.push('check income and members');
          if (k) { nk++; K[k.name] = (K[k.name] || 0) + 1; } else if (c && v.edu !== null && v.occ !== null) notes.push('check income, education (1 to 7) and occupation codes');
          if (p || k) used[id] = (used[id] || 0) + 1;
          return row.concat([c ? (id === 'own' ? 'own value' : id) : '', c || '', p ? p.perPerson.toFixed(0) : '', p ? p.cls : '', p ? p.name : '', k ? k.income : '', k ? k.total : '', k ? k.cls : '', k ? k.name : '', notes.join('; ')]);
        });
        const names = t.names.concat(['cpi_month_used', 'cpi_iw_used', 'income_per_person', 'prasad_class', 'prasad_name', 'kuppuswamy_income_score', 'kuppuswamy_total', 'kuppuswamy_class', 'kuppuswamy_name', 'note']);
        const months = Object.keys(used).sort(), nameOf = (id) => (id === 'own' ? 'Your own value' : S.monthName(id));
        const part = (title, keys, M, n) => n ? [h('h4', {}, title + ' (' + n + ' families)'), T.bars(keys.map((q) => ({ label: q[1], value: (M[q[0]] || 0) / n, text: (M[q[0]] || 0) + ' (' + ((M[q[0]] || 0) / n * 100).toFixed(1) + '%)' })), title)] : null;
        return [h('h3', {}, 'Results'), h('p', { class: 'ht-lead' }, byMonth ? 'Each family was scored with the limits of its own survey month.' : 'Limits for ' + cpiName() + ', CPI-IW ' + one + ', for every family.'),
          byMonth && np && one ? h('p', {}, 'Using ' + cpiName() + ' for everyone would have put ' + moved + ' of ' + np + ' families in a different B.G. Prasad class.') : null,
          blank ? h('p', { class: 'ht-warn' }, blank + (blank === 1 ? ' family has' : ' families have') + ' no survey month. The month chosen above was used for them.') : null, T.saveButtons('ses-results.csv', () => T.toCsv(names, rows)), T.preview(names, rows),
          part('B.G. Prasad', [['I', 'I Upper'], ['II', 'II Upper middle'], ['III', 'III Middle'], ['IV', 'IV Lower middle'], ['V', 'V Lower']], P, np), part('Kuppuswamy', [['Upper', 'I Upper'], ['Upper middle', 'II Upper middle'], ['Lower middle', 'III Lower middle'], ['Upper lower', 'IV Upper lower'], ['Lower', 'V Lower']], K, nk),
          byMonth && months.length ? h('details', {}, h('summary', {}, 'Survey months in this file'), T.table(['Month', 'CPI-IW', 'Families'], months.map((id) => [nameOf(id), id === 'own' ? one : S.cpiList.find((x) => x.id === id).value.toFixed(1), used[id]]), 'ht-num')) : null,
          np || nk ? null : h('p', { class: 'ht-warn' }, 'No row could be scored. The last column of the download says why.')];
      }
    });
  }
  function mpiFile() {
    return T.filePanel({
      intro: 'One row for each household, with 1 (or yes) where the household is deprived and 0 (or no) where it is not.', sampleName: 'made-up-households.csv', sample: mpiSample,
      blank: { name: 'blank-households.csv', heads: [['household', 'Any number or code'], ['members', 'Everyone in the household']].concat(S.MPI.map((i) => [i.id, '1 if true, 0 if not: ' + i.q])) },
      fields: [{ id: 'members', name: 'Household members', needed: true, words: ['members', 'household_size', 'hh_size', 'family_size', 'size'] }].concat(S.MPI.map((i) => ({ id: i.id, name: i.name, needed: true, words: [i.id, i.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')] }))),
      lacking: (got) => got('members') && S.MPI.every((i) => got(i.id)) ? null : 'Match household members and all 12 indicators. NITI Aayog leaves out households with a missing indicator.',
      run: (get, t) => {
        const list = [], rows = t.rows.map((row) => {
          const d = {}; S.MPI.forEach((i) => { d[i.id] = yes(get(row, i.id)); });
          const m = num(get(row, 'members')), r = S.mpiHousehold(d); list.push({ d, members: m });
          return row.concat(r && m >= 1 && m % 1 === 0 ? [(r.score * 100).toFixed(1), r.poor ? 1 : 0, ''] : ['', '', 'left out: a missing or unclear value']);
        });
        const names = t.names.concat(['deprivation_score_percent', 'multidimensionally_poor', 'note']), g = S.mpiGroup(list);
        if (!g.households) return h('p', { class: 'ht-warn' }, 'No household had all 12 indicators and its number of members.');
        const p1 = (x) => (x * 100).toFixed(1) + '%';
        return [h('h3', {}, 'Results'), h('p', { class: 'ht-lead' }, 'MPI ' + g.M0.toFixed(3) + ' for ' + g.people.toLocaleString('en-IN') + ' people in ' + g.households + ' households.'),
          T.table(['', 'Value'], [['People who are poor (H)', p1(g.H)], ['Average deprivation among the poor (A)', p1(g.A)], ['MPI = H \u00D7 A', g.M0.toFixed(3)], ['Households left out', g.dropped]], 'ht-num'),
          T.saveButtons('mpi-results.csv', () => T.toCsv(names, rows)), T.preview(names, rows),
          h('h4', {}, 'People who are poor and deprived in each indicator'), T.bars(g.indicators.map((i) => ({ label: i.name, value: i.censored, text: p1(i.censored) })), 'Poor and deprived'),
          h('h4', {}, 'What makes up the MPI'), T.table(['Indicator', 'All deprived people', 'Share of the MPI'], g.indicators.map((i) => [i.name, p1(i.raw), p1(i.share)]), 'ht-num'),
          h('p', { class: 'ht-note' }, 'People are counted, not households. Survey weights are not used here.')];
      }
    });
  }
  function famSample() {
    const r = T.seeded(5), rows = [];
    for (let i = 0; i < 80; i++) { const e = 1 + Math.floor(r() * 7), o = Math.max(1, Math.min(10, Math.round(e * 1.2 + r() * 4 - 1.5))); rows.push(['F' + String(i + 1).padStart(3, '0'), S.cpiList[Math.floor(i / 80 * 24)].id, Math.round(4000 * Math.exp(e * 0.33 + r() * 1.3) / 500) * 500, 2 + Math.floor(r() * 6), e, o]); }
    return T.toCsv(['family_id', 'survey_month', 'family_income', 'family_members', 'education', 'occupation'], rows);
  }
  function mpiSample() {
    const r = T.seeded(9), rows = [];
    for (let i = 0; i < 60; i++) { const q = r() * 0.6; rows.push(['H' + String(i + 1).padStart(3, '0'), 2 + Math.floor(r() * 6)].concat(S.MPI.map((x) => (r() < q * (x.id === 'mortality' ? 0.15 : x.id === 'electricity' || x.id === 'bank' ? 0.4 : 1) ? 1 : 0)))); }
    return T.toCsv(['household', 'members'].concat(S.MPI.map((i) => i.id)), rows);
  }
  function files() {
    const a = h('div', {}, incomeFile()), b = h('div', { hidden: true }, mpiFile());
    return h('div', {}, h('div', { class: 'ht-grid' }, field('What is in your file?', select([['a', 'Income, education and occupation'], ['b', 'MPI indicators']], 'a', (e) => { a.hidden = e.target.value !== 'a'; b.hidden = e.target.value === 'a'; cpiPanel.hidden = e.target.value !== 'a'; }))), a, b);
  }

  const withCpi = () => { cpiPanel.hidden = false; }, noCpi = () => { cpiPanel.hidden = true; };
  let filesBody;
  const list = [
    { name: 'B.G. Prasad', body: prasad(), shown: withCpi }, { name: 'Kuppuswamy', body: kuppu(), shown: withCpi },
    { name: 'MPI', body: mpi(), shown: noCpi },
    { name: 'Udai Pareek', shown: noCpi, body: points('pareek', 'Made for rural families. The words are those of the scale.', 'The published tables do not say whether possessions are added up or only the highest counts. The highest is used here, because the total then fits the published classes. They also give no class to a score of exactly 43, or a score to more than 6 draught animals.') },
    { name: 'Standard of living', shown: noCpi, body: points('sli', 'The Standard of Living Index from the second National Family Health Survey (NFHS-2). It needs no income question.', 'This index reflects the goods homes owned in 1998-99, so many homes today score high. Use it mainly to compare with older studies.') },
    { name: 'Urban assets', shown: noCpi, body: points('asset', 'A short asset scale built from 500 homes in urban Puducherry.', 'It has been tested only in urban Puducherry. Its agreement with the Kuppuswamy scale there was moderate (correlation 0.52).') },
    { name: 'Group (CSV file)', body: (filesBody = files()), shown: () => { cpiPanel.hidden = filesBody.querySelector('select').value !== 'a'; } }
  ];
  const t = T.tabs(list, 'Socioeconomic scales');
  t.insertBefore(cpiPanel, t.children[1]);
  fill(mount, t);
  list[0].shown();
})();
