/* SES calculator page: income scales, point scales, MPI, and group files. */
(function () {
  'use strict';
  const T = window.HealthTools, S = window.SesCalc, { h, field, select, number, fill, num } = T;
  const mount = document.getElementById('ses-app');
  if (!mount) return;
  const redraw = [];

  // ---- price index, shared by the income scales ----
  const newest = S.cpiList[0];
  const month = select(S.cpiList.map((c) => [c.id, c.label + ': ' + c.value.toFixed(1)]).concat([['own', 'Enter another value']]), newest.id, cpiChanged);
  const own = number({ min: 1 }), ownBox = field('CPI-IW value (base 2016 = 100)', own, 'All-India general index for the month of your survey');
  ownBox.hidden = true;
  own.addEventListener('input', cpiChanged);
  function cpiChanged() { ownBox.hidden = month.value !== 'own'; redraw.forEach((f) => f()); }
  const cpi = () => month.value === 'own' ? num(own.value) : S.cpiList.find((c) => c.id === month.value).value;
  const cpiName = () => month.value === 'own' ? 'your value' : S.cpiList.find((c) => c.id === month.value).label;
  const cpiPanel = h('section', { class: 'ht-panelbox' }, h('h3', {}, 'Month of your survey'), h('div', { class: 'ht-grid' }, field('Price index (CPI-IW)', month, 'All-India figures from the Labour Bureau, read on 24 December 2026'), ownBox),
    h('p', { class: 'ht-note' }, 'Newer months are on the ', h('a', { href: 'https://labourbureau.gov.in/dashboard/cpi-iw', target: '_blank', rel: 'noopener' }, 'Labour Bureau dashboard'), '. Use only values with base 2016 = 100.'));

  const range = (r) => r.to === null ? T.rupees(r.from) + ' and above' : r.from === 0 ? 'Below ' + T.rupees(r.to + 1) : T.rupees(r.from) + ' to ' + T.rupees(r.to);
  const answer = (big, name, lines) => h('section', { class: 'ht-card ht-letter ok' }, h('p', { class: 'ht-big' }, h('strong', {}, big), ' ' + name), lines.map((l) => h('p', {}, l)));

  function prasad() {
    const income = number({}), members = number({ min: 1, step: 1, inputmode: 'numeric' }), out = h('div', { 'aria-live': 'polite' }), tbl = h('div');
    function draw() {
      const c = cpi(), rows = S.prasadLimits(c);
      fill(tbl, rows ? [h('h4', {}, 'Limits for ' + cpiName() + ' (CPI-IW ' + c + ')'), T.table(['Class', 'Income per person per month', '1961 limit'], rows.map((r) => [r.cls + ' ' + r.name, range(r), r.base ? '\u20B9' + r.base : 'Below \u20B915']))] : h('p', { class: 'ht-warn' }, 'Enter a price index value.'));
      const r = S.prasad(c, num(income.value), num(members.value));
      fill(out, r ? answer('Class ' + r.cls, r.name, [T.rupees(r.perPerson) + ' per person per month: family income \u00F7 members.']) : num(income.value) !== null && num(members.value) !== null ? h('p', { class: 'ht-warn' }, 'Family members must be a whole number, 1 or more.') : null);
    }
    income.addEventListener('input', draw); members.addEventListener('input', draw); redraw.push(draw); draw();
    return h('div', {}, h('p', {}, 'Uses only income per person, so it suits both rural and urban families.'), h('div', { class: 'ht-grid' }, field('Total family income per month (\u20B9)', income), field('Family members', members, 'Count everyone, newborns included')), out, tbl);
  }
  function kuppu() {
    const income = number({}), list = select([['ten', '10 groups (newer, as in sesIndia)'], ['seven', '7 groups (older)']], 'ten', occList), occ = select([]), edu = select([['', 'Choose']].concat(S.EDUCATION.map((e) => [e[0], e[1]])), '', draw), out = h('div', { 'aria-live': 'polite' }), tbl = h('div');
    function occList() { fill(occ, h('option', { value: '' }, 'Choose'), S.OCCUPATION[list.value].map((o) => h('option', { value: o[0] }, o[1]))); draw(); }
    occ.addEventListener('change', () => draw());
    function draw() {
      const c = cpi(), rows = S.kuppuLimits(c);
      fill(tbl, rows ? [h('h4', {}, 'Income scores for ' + cpiName() + ' (CPI-IW ' + c + ')'), T.table(['Score', 'Total family income per month'], rows.map((r) => [r.score, range(r)])),
        h('h4', {}, 'Classes'), T.table(['Total score', 'Class'], [['26 to 29', 'I Upper'], ['16 to 25', 'II Upper middle'], ['11 to 15', 'III Lower middle'], ['5 to 10', 'IV Upper lower'], ['3 to 4', 'V Lower']])] : null);
      const r = S.kuppuswamy(c, num(income.value), num(edu.value), num(occ.value), list.value);
      fill(out, r ? answer('Class ' + r.cls, r.name, ['Total ' + r.total + ' of 29: education ' + r.education + ' + occupation ' + r.occupation + ' + income ' + r.income + '.']) : null);
    }
    income.addEventListener('input', draw); redraw.push(draw); occList();
    return h('div', {}, h('p', {}, 'Made for urban families. Education and occupation are those of the head of the family.'), h('div', { class: 'ht-grid' }, field('Education', edu), field('Occupation', occ), field('Total family income per month (\u20B9)', income), field('Occupation list', list, 'The lists give different scores, so report which one you used')), out, tbl);
  }

  function points(key, intro, note) {
    const sc = S.SCALES[key], ans = {}, out = h('div', { class: 'ht-sticky', 'aria-live': 'polite' });
    const boxes = sc.items.map((it) => {
      if (it.type === 'one') return field(it.name, select([['', 'Choose']].concat(it.opts.map((o, i) => [i, o[0] + ' (' + o[1] + ')'])), '', (e) => { ans[it.id] = e.target.value === '' ? null : +e.target.value; draw(); }));
      ans[it.id] = [];
      return h('fieldset', { class: 'ht-wide' }, h('legend', {}, it.name), h('div', { class: 'ht-checks' }, it.opts.map((o, i) => h('label', { class: 'ht-check' }, h('input', { type: 'checkbox', onchange: (e) => { const a = ans[it.id]; if (e.target.checked) a.push(i); else a.splice(a.indexOf(i), 1); draw(); } }), ' ' + o[0] + ' (' + o[1] + ')'))));
    });
    function draw() {
      const r = S.score(key, ans);
      fill(out, r.missing.length ? h('p', { class: 'ht-note' }, r.missing.length + ' of ' + sc.items.filter((i) => i.type === 'one').length + ' questions left: ' + r.missing.slice(0, 3).join(', ') + (r.missing.length > 3 ? ' and more' : '') + '.') : answer(r.total + ' of ' + sc.max, r.cls, []));
    }
    draw();
    return h('div', {}, h('p', {}, intro), h('div', { class: 'ht-grid' }, boxes), out, h('p', { class: 'ht-note' }, note));
  }

  function mpi() {
    const d = {}, out = h('div', { 'aria-live': 'polite' });
    S.MPI.forEach((i) => { d[i.id] = false; });
    const dims = ['Health', 'Education', 'Standard of living'];
    function draw() {
      const r = S.mpiHousehold(d), pct = (r.score * 100).toFixed(1);
      fill(out, h('section', { class: 'ht-card ht-letter ' + (r.poor ? 'bad' : 'ok') }, h('p', { class: 'ht-big' }, h('strong', {}, pct + '%'), r.poor ? ' Multidimensionally poor' : ' Not multidimensionally poor'), h('p', {}, 'A household is poor when its deprivations add up to one third (33.3%) or more.')));
    }
    draw();
    return h('div', {}, h('p', {}, 'India\'s national Multidimensional Poverty Index, as NITI Aayog defines it. Tick each statement that is true for the household.'),
      dims.map((dim) => h('fieldset', { class: 'ht-wide' }, h('legend', {}, dim + ' (one third)'), S.MPI.filter((i) => i.dim === dim).map((i) => h('label', { class: 'ht-check ht-line' }, h('input', { type: 'checkbox', onchange: (e) => { d[i.id] = e.target.checked; draw(); } }), h('span', {}, h('b', {}, i.name), ' (1/' + 84 / i.w + '): ' + i.q))))), out,
      h('p', { class: 'ht-note' }, 'Undernourished means height-for-age or weight-for-age below \u22122 SD under 5 years, and in adults a BMI below 18.5. A home with no child or no recent birth is not deprived in that indicator. For a survey, use the group file tab: the index itself (H \u00D7 A) describes a population, not one household.'));
  }

  // ---- group files ----
  const yes = (s) => /^(1|y|yes|true|t)$/i.test(s) ? true : /^(0|n|no|false|f)$/i.test(s) ? false : null;
  function incomeFile() {
    const list = select([['ten', '10 groups (codes 1 to 10, as in sesIndia)'], ['seven', '7 groups (scores 1, 2, 3, 4, 5, 6, 10)']], 'ten');
    return T.filePanel({
      intro: 'B.G. Prasad and Kuppuswamy classes for every family in your file.', sampleName: 'made-up-families.csv', sample: famSample,
      fields: [
        { id: 'income', name: 'Total family income per month', words: ['income', 'family_income', 'monthly_income', 'total_income', 'family_income_per_month', 'total_family_income'], hint: 'In rupees' },
        { id: 'members', name: 'Family members', words: ['members', 'family_members', 'family_size', 'household_size', 'hh_size', 'size'], hint: 'Needed for B.G. Prasad' },
        { id: 'per', name: 'Income per person per month', words: ['per_capita_income', 'percapita_income', 'pci', 'income_per_person', 'per_capita'], hint: 'Only if your file already has it' },
        { id: 'edu', name: 'Education of the head (1 to 7)', words: ['education', 'edu', 'education_score', 'head_education'], hint: '7 professional degree ... 1 illiterate' },
        { id: 'occ', name: 'Occupation of the head (code)', words: ['occupation', 'occ', 'occupation_score', 'head_occupation'] }],
      extra: h('div', { class: 'ht-grid' }, field('Occupation codes in my file', list)),
      lacking: (got) => !cpi() ? 'Enter a price index value above.' : got('per') || (got('income') && got('members')) || (got('income') && got('edu') && got('occ')) ? null : 'Match family income and members for B.G. Prasad, or family income, education and occupation for Kuppuswamy.',
      run: (get, t) => {
        const c = cpi(), P = {}, K = {}; let np = 0, nk = 0;
        const rows = t.rows.map((row) => {
          const v = {}, notes = [];
          ['income', 'members', 'per', 'edu', 'occ'].forEach((k) => { const s = get(row, k); v[k] = num(s); if (s !== '' && v[k] === null) notes.push(k + ' is not a number'); });
          const p = v.per !== null ? S.prasad(c, v.per, 1) : S.prasad(c, v.income, v.members), k = S.kuppuswamy(c, v.income, v.edu, v.occ, list.value);
          if (p) { np++; P[p.cls] = (P[p.cls] || 0) + 1; } else if (v.income !== null && v.members !== null) notes.push('check income and members');
          if (k) { nk++; K[k.name] = (K[k.name] || 0) + 1; } else if (v.edu !== null && v.occ !== null) notes.push('check income, education (1 to 7) and occupation codes');
          return row.concat([c, p ? p.perPerson.toFixed(0) : '', p ? p.cls : '', p ? p.name : '', k ? k.income : '', k ? k.total : '', k ? k.cls : '', k ? k.name : '', notes.join('; ')]);
        });
        const names = t.names.concat(['cpi_iw_used', 'income_per_person', 'prasad_class', 'prasad_name', 'kuppuswamy_income_score', 'kuppuswamy_total', 'kuppuswamy_class', 'kuppuswamy_name', 'note']);
        const part = (title, keys, M, n) => n ? [h('h4', {}, title + ' (' + n + ' families)'), T.bars(keys.map((q) => ({ label: q[1], value: (M[q[0]] || 0) / n, text: (M[q[0]] || 0) + ' (' + ((M[q[0]] || 0) / n * 100).toFixed(1) + '%)' })), title)] : null;
        return [h('h3', {}, 'Results'), h('p', { class: 'ht-lead' }, 'Limits for ' + cpiName() + ', CPI-IW ' + c + '.'), T.saveButtons('ses-results.csv', () => T.toCsv(names, rows)), T.preview(names, rows),
          part('B.G. Prasad', [['I', 'I Upper'], ['II', 'II Upper middle'], ['III', 'III Middle'], ['IV', 'IV Lower middle'], ['V', 'V Lower']], P, np), part('Kuppuswamy', [['Upper', 'I Upper'], ['Upper middle', 'II Upper middle'], ['Lower middle', 'III Lower middle'], ['Upper lower', 'IV Upper lower'], ['Lower', 'V Lower']], K, nk),
          np || nk ? null : h('p', { class: 'ht-warn' }, 'No row could be scored. The last column of the download says why.')];
      }
    });
  }
  function mpiFile() {
    return T.filePanel({
      intro: 'One row for each household, with 1 (or yes) where the household is deprived and 0 (or no) where it is not.', sampleName: 'made-up-households.csv', sample: mpiSample,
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
    for (let i = 0; i < 80; i++) { const e = 1 + Math.floor(r() * 7), o = Math.max(1, Math.min(10, Math.round(e * 1.2 + r() * 4 - 1.5))); rows.push(['F' + String(i + 1).padStart(3, '0'), Math.round(4000 * Math.exp(e * 0.33 + r() * 1.3) / 500) * 500, 2 + Math.floor(r() * 6), e, o]); }
    return T.toCsv(['family_id', 'family_income', 'family_members', 'education', 'occupation'], rows);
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
    { name: 'Group (CSV file)', body: (filesBody = files()), shown: () => { cpiPanel.hidden = filesBody.querySelector('select').value !== 'a'; } },
    { name: 'MPI', body: mpi(), shown: noCpi },
    { name: 'Udai Pareek', shown: noCpi, body: points('pareek', 'Made for rural families. The words are those of the scale.', 'The published tables do not say whether possessions are added up or only the highest counts. The highest is used here, because the total then fits the published classes. They also give no class to a score of exactly 43, or a score to more than 6 draught animals.') },
    { name: 'Standard of living', shown: noCpi, body: points('sli', 'The Standard of Living Index from the second National Family Health Survey (NFHS-2). It needs no income question.', 'This index reflects the goods homes owned in 1998-99, so many homes today score high. Use it mainly to compare with older studies.') },
    { name: 'Urban assets', shown: noCpi, body: points('asset', 'A short asset scale built from 500 homes in urban Puducherry.', 'It has been tested only in urban Puducherry. Its agreement with the Kuppuswamy scale there was moderate (correlation 0.52).') }
  ];
  const t = T.tabs(list, 'Socioeconomic scales');
  t.insertBefore(cpiPanel, t.children[1]);
  fill(mount, t);
  list[0].shown();
})();
