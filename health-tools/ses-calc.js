/* Socioeconomic scales for Indian households. No page code here, so the same file runs
   in the browser and in the tests. Sources are listed on ses_calculator.qmd. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.SesCalc = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const has = (x) => typeof x === 'number' && isFinite(x);

  // All-India CPI-IW, 2016 = 100. Labour Bureau dashboard, read on 24 December 2026.
  // Newer months are added in the admin app (Look-ups, CPI-IW) and read by the page, so this file needs no change each month.
  const CPI = {
    2020: [null, null, null, null, null, null, null, null, 118.1, 119.5, 119.9, 118.8],
    2021: [118.2, 119.0, 119.6, 120.1, 120.6, 121.7, 122.8, 123.0, 123.3, 124.9, 125.7, 125.4],
    2022: [125.1, 125.0, 126.0, 127.7, 129.0, 129.2, 129.9, 130.2, 131.3, 132.5, 132.5, 132.3],
    2023: [132.8, 132.7, 133.3, 134.2, 134.7, 136.4, 139.7, 139.2, 137.5, 138.4, 139.1, 138.8],
    2024: [138.9, 139.2, 138.9, 139.4, 139.9, 141.4, 142.7, 142.6, 143.3, 144.5, 144.5, 143.7],
    2025: [143.2, 142.8, 143.0, 143.5, 144.0, 145.0, 146.5, 147.1, 147.3, 147.7, 148.2, 148.2],
    2026: [148.6, 148.5, 149.1, 149.9, 150.8, 151.9, 153.2, 154.4, 155.5, 156.7]
  };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const cpiList = [];
  Object.keys(CPI).sort().forEach((y) => CPI[y].forEach((v, i) => { if (v) cpiList.push({ id: y + '-' + String(i + 1).padStart(2, '0'), label: MONTHS[i] + ' ' + y, value: v }); }));
  cpiList.reverse();

  // '2025-01' from: 2025-01, 01/2025, Jan 2025, January-25, or a full date (year first, or day first as in India)
  function monthId(s) {
    const t = String(s || '').trim().toLowerCase();
    let m, y, mo;
    if ((m = /^(\d{4})[-/. ](\d{1,2})([-/. ]\d{1,2})?([t ].*)?$/.exec(t))) { y = +m[1]; mo = +m[2]; }
    else if ((m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})([t ].*)?$/.exec(t))) { if (+m[1] < 1 || +m[1] > 31) return null; y = +m[3]; mo = +m[2]; }
    else if ((m = /^(\d{1,2})[-/. ](\d{4})$/.exec(t))) { y = +m[2]; mo = +m[1]; }
    else if ((m = /^(?:\d{1,2}[-/. ]+)?([a-z]{3,9})\.?[-/., ]*(\d{4}|'?\d{2})$/.exec(t))) { mo = MONTHS.findIndex((n) => n.toLowerCase().slice(0, 3) === m[1].slice(0, 3) && (n.toLowerCase().indexOf(m[1]) === 0 || m[1] === 'sept')) + 1; y = +m[2].replace("'", ''); if (y < 100) y += 2000; }
    return y >= 1900 && y < 2200 && mo >= 1 && mo <= 12 ? y + '-' + String(mo).padStart(2, '0') : null;
  }
  const monthName = (id) => MONTHS[+id.slice(5) - 1] + ' ' + id.slice(0, 4);
  // Adds lines such as "2026-11, 157.2" to the list. A value more than 10% away from the month before is taken as
  // a typing mistake. Answer: the lines that were not used.
  function addCpi(text) {
    const bad = [];
    String(text).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && l[0] !== '#').forEach((l) => {
      const cut = l.lastIndexOf(','), id = monthId(l.slice(0, cut)), v = Number(l.slice(cut + 1));
      const before = id && cpiList.find((c) => c.id < id);
      if (cut < 1 || !before || !(v > 0) || Math.abs(v / before.value - 1) > 0.1) { bad.push(l); return; }
      const old = cpiList.find((c) => c.id === id);
      if (old) old.value = v; else cpiList.push({ id, label: monthName(id), value: v });
      cpiList.sort((a, b) => (a.id < b.id ? 1 : -1));
    });
    return bad;
  }

  // Joining numbers between the 1960, 1982, 2001 and 2016 series; and the 1976 index on the 1960 series.
  const LINK = 4.93 * 4.63 * 2.88, CPI_1976 = 296;

  const PRASAD = [
    { cls: 'I', name: 'Upper', base: 100 }, { cls: 'II', name: 'Upper middle', base: 50 }, { cls: 'III', name: 'Middle', base: 30 },
    { cls: 'IV', name: 'Lower middle', base: 15 }, { cls: 'V', name: 'Lower', base: 0 }
  ];
  const KUPPU = [[2000, 12], [1000, 10], [750, 6], [500, 4], [300, 3], [101, 2], [0, 1]];
  const limits = (rows, factor) => rows.map((r, i) => Object.assign({}, r, { from: Math.round(r.base * factor), to: i ? Math.round(rows[i - 1].base * factor) - 1 : null }));
  const goodCpi = (c) => has(c) && c > 0;
  const prasadLimits = (cpi) => goodCpi(cpi) ? limits(PRASAD, cpi / 100 * LINK) : null;
  const kuppuLimits = (cpi) => goodCpi(cpi) ? limits(KUPPU.map((k) => ({ base: k[0], score: k[1] })), cpi / 100 * LINK / (CPI_1976 / 100)) : null;
  const pick = (rows, income) => rows.find((r) => income >= r.from);

  function prasad(cpi, familyIncome, members) {
    const rows = prasadLimits(cpi);
    if (!rows || !has(familyIncome) || familyIncome < 0 || !has(members) || members < 1 || members % 1) return null;
    const per = familyIncome / members, r = pick(rows, per);
    return { perPerson: per, cls: r.cls, name: r.name };
  }

  const EDUCATION = [[7, 'Professional degree'], [6, 'Graduate or postgraduate'], [5, 'Intermediate or diploma after high school'], [4, 'High school certificate'], [3, 'Middle school certificate'], [2, 'Primary school certificate'], [1, 'Illiterate']];
  const OCCUPATION = {
    ten: [[10, 'Legislator, senior official or manager'], [9, 'Professional'], [8, 'Technician or associate professional'], [7, 'Clerk'], [6, 'Skilled worker, shop or market sales worker'], [5, 'Skilled agricultural or fishery worker'], [4, 'Craft or related trade worker'], [3, 'Plant or machine operator or assembler'], [2, 'Elementary occupation'], [1, 'Unemployed']],
    seven: [[10, 'Professional'], [6, 'Semi-professional'], [5, 'Clerical, shop owner or farmer'], [4, 'Skilled worker'], [3, 'Semi-skilled worker'], [2, 'Unskilled worker'], [1, 'Unemployed']]
  };
  function kuppuswamy(cpi, familyIncome, education, occupation, list) {
    const rows = kuppuLimits(cpi);
    if (!rows || !has(familyIncome) || familyIncome < 0) return null;
    if (!EDUCATION.some((e) => e[0] === education) || !OCCUPATION[list || 'ten'].some((o) => o[0] === occupation)) return null;
    const income = pick(rows, familyIncome).score, total = income + education + occupation;
    const name = total >= 26 ? 'Upper' : total >= 16 ? 'Upper middle' : total >= 11 ? 'Lower middle' : total >= 5 ? 'Upper lower' : 'Lower';
    return { income, education, occupation, total, name, cls: { Upper: 'I', 'Upper middle': 'II', 'Lower middle': 'III', 'Upper lower': 'IV', Lower: 'V' }[name] };
  }

  /* Scales that add up points. type: 'one' = choose one line, 'many' = tick all that apply. */
  const SCALES = {
    pareek: {
      name: 'Udai Pareek (rural)', max: 48,
      items: [
        { id: 'caste', name: 'Caste (as worded in the scale)', type: 'one', opts: [['Scheduled caste', 1], ['Lower caste', 2], ['Artisan caste', 3], ['Agriculture caste', 4], ['Prestige caste', 5], ['Dominant caste', 6]] },
        { id: 'occ', name: 'Occupation', type: 'one', opts: [['None', 0], ['Labourer', 1], ['Caste occupation', 2], ['Business', 3], ['Independent profession', 4], ['Cultivation', 5], ['Service', 6]] },
        { id: 'edu', name: 'Education', type: 'one', opts: [['Illiterate', 0], ['Can read only', 1], ['Can read and write', 2], ['Primary', 3], ['Middle', 4], ['High school', 5], ['Graduate', 6], ['Above graduate', 7]] },
        { id: 'land', name: 'Land', type: 'one', opts: [['No land', 0], ['Less than 1 acre', 1], ['1 to less than 5 acres', 2], ['5 to less than 10 acres', 3], ['10 to less than 15 acres', 4], ['15 to less than 20 acres', 5], ['20 acres or more', 6]] },
        { id: 'soc', name: 'Social participation', type: 'one', opts: [['None', 0], ['Member of one organisation', 1], ['Member of more than one', 2], ['Office holder', 3], ['Wide public leader', 4]] },
        { id: 'house', name: 'House', type: 'one', opts: [['No house', 0], ['Hut', 1], ['Kutcha', 2], ['Mixed', 3], ['Pucca', 4], ['Mansion', 5]] },
        { id: 'farm', name: 'Farm power', type: 'one', opts: [['No draught animal', 1], ['1 or 2 draught animals', 2], ['3 or 4 draught animals', 4], ['5 or 6 draught animals', 6]] },
        { id: 'things', name: 'Material possessions (highest one owned)', type: 'one', opts: [['Bullock cart or none of these', 0], ['Cycle', 1], ['Radio', 2], ['Chairs', 3], ['Mobile phone', 4], ['Television', 5], ['Refrigerator', 6]] },
        { id: 'fam', name: 'Family members', type: 'one', opts: [['Up to 5', 2], ['More than 5', 1]] }
      ],
      cls: (t) => t > 43 ? 'Upper class' : t === 43 ? 'Between upper middle and upper: the published table gives no class to a score of 43' : t >= 33 ? 'Upper middle class' : t >= 24 ? 'Middle class' : t >= 13 ? 'Lower middle class' : 'Lower class'
    },
    sli: {
      name: 'Standard of Living Index (NFHS-2)', max: 67,
      items: [
        { id: 'house', name: 'House', type: 'one', opts: [['Pucca', 4], ['Semi-pucca', 2], ['Kachha', 0]] },
        { id: 'toilet', name: 'Toilet', type: 'one', opts: [['Own flush toilet', 4], ['Public or shared flush toilet, or own pit toilet', 2], ['Shared or public pit toilet', 1], ['No facility', 0]] },
        { id: 'light', name: 'Main lighting', type: 'one', opts: [['Electricity', 2], ['Kerosene, gas or oil', 1], ['Other', 0]] },
        { id: 'fuel', name: 'Main cooking fuel', type: 'one', opts: [['Electricity, LPG or biogas', 2], ['Coal, charcoal or kerosene', 1], ['Other', 0]] },
        { id: 'water', name: 'Drinking water', type: 'one', opts: [['Pipe, hand pump or well in the home, yard or plot', 2], ['Public tap, hand pump or well', 1], ['Other', 0]] },
        { id: 'room', name: 'Separate room for cooking', type: 'one', opts: [['Yes', 1], ['No', 0]] },
        { id: 'own', name: 'Owns the house', type: 'one', opts: [['Yes', 2], ['No', 0]] },
        { id: 'land', name: 'Agricultural land', type: 'one', opts: [['5 acres or more', 4], ['2.0 to 4.9 acres', 3], ['Less than 2 acres, or acreage not known', 2], ['No agricultural land', 0]] },
        { id: 'irr', name: 'Irrigated land', type: 'one', opts: [['Owns some', 2], ['None', 0]] },
        { id: 'stock', name: 'Livestock', type: 'one', opts: [['Owns livestock', 2], ['None', 0]] },
        { id: 'goods', name: 'Household goods owned', type: 'many', opts: [['Car', 4], ['Tractor', 4], ['Moped, scooter or motorcycle', 3], ['Telephone', 3], ['Refrigerator', 3], ['Colour television', 3], ['Bicycle', 2], ['Electric fan', 2], ['Radio or transistor', 2], ['Sewing machine', 2], ['Black and white television', 2], ['Water pump', 2], ['Bullock cart', 2], ['Thresher', 2], ['Mattress', 1], ['Pressure cooker', 1], ['Chair', 1], ['Cot or bed', 1], ['Table', 1], ['Clock or watch', 1]] }
      ],
      cls: (t) => t >= 25 ? 'High standard of living' : t >= 15 ? 'Medium standard of living' : 'Low standard of living'
    },
    asset: {
      name: 'Urban asset scale (Puducherry)', max: 20,
      items: [{ id: 'assets', name: 'Assets owned by the household', type: 'many', opts: [['Car', 4], ['Refrigerator', 3], ['Microwave oven', 2], ['Wall-mounted water heater', 2], ['Desktop or laptop (self-owned)', 2], ['Inverter', 2], ['Air conditioner', 2], ['Mixer grinder (self-owned)', 1], ['Internet connection', 1], ['Wet grinder (self-owned)', 1]] }],
      cls: (t) => t >= 15 ? 'I, upper' : t >= 12 ? 'II, upper middle' : t >= 9 ? 'III, lower middle' : t >= 7 ? 'IV, upper lower' : 'V, lower'
    }
  };
  // answers: { itemId: option index } for 'one', { itemId: [indexes] } for 'many'
  function score(scale, answers) {
    let total = 0; const missing = [];
    SCALES[scale].items.forEach((it) => {
      const a = answers[it.id];
      if (it.type === 'many') (a || []).forEach((i) => { total += it.opts[i][1]; });
      else if (a === undefined || a === null || !it.opts[a]) missing.push(it.name);
      else total += it.opts[a][1];
    });
    return missing.length ? { missing } : { total, cls: SCALES[scale].cls(total), missing };
  }

  // India's national MPI (NITI Aayog). Weights are in 84ths, so that 1/6, 1/12 and 1/21 stay exact.
  const MPI = [
    { id: 'nutrition', dim: 'Health', w: 14, name: 'Nutrition', q: 'Any child under 5, woman of 15 to 49 or man of 15 to 54 with a measurement is undernourished' },
    { id: 'mortality', dim: 'Health', w: 7, name: 'Child and adolescent mortality', q: 'A family member under 18 died in the past 5 years' },
    { id: 'maternal', dim: 'Health', w: 7, name: 'Maternal health', q: 'A woman who gave birth in the past 5 years had fewer than 4 antenatal visits, or no skilled help at the latest birth' },
    { id: 'schooling', dim: 'Education', w: 14, name: 'Years of schooling', q: 'Nobody aged 10 or older has completed 6 years of school' },
    { id: 'attendance', dim: 'Education', w: 14, name: 'School attendance', q: 'A school-age child is not attending school, up to the age of finishing class 8' },
    { id: 'fuel', dim: 'Standard of living', w: 4, name: 'Cooking fuel', q: 'Cooks mainly with dung, crop waste, shrubs, wood, charcoal or coal' },
    { id: 'sanitation', dim: 'Standard of living', w: 4, name: 'Sanitation', q: 'No toilet, an unimproved toilet, or one shared with other households' },
    { id: 'water', dim: 'Standard of living', w: 4, name: 'Drinking water', q: 'No improved water source, or a round trip of 30 minutes or more on foot' },
    { id: 'electricity', dim: 'Standard of living', w: 4, name: 'Electricity', q: 'No electricity' },
    { id: 'housing', dim: 'Standard of living', w: 4, name: 'Housing', q: 'Natural floor such as mud or dung, or a roof or walls of rudimentary material such as thatch' },
    { id: 'assets', dim: 'Standard of living', w: 4, name: 'Assets', q: 'No car or truck, and no more than one of: radio, TV, telephone, computer, animal cart, bicycle, motorbike, refrigerator' },
    { id: 'bank', dim: 'Standard of living', w: 4, name: 'Bank account', q: 'Nobody has a bank or post office account' }
  ];
  // d: { nutrition: true|false, ... }; every indicator must be known, as in NITI Aayog's method.
  function mpiHousehold(d) {
    if (MPI.some((i) => d[i.id] !== true && d[i.id] !== false)) return null;
    const pts = MPI.reduce((s, i) => s + (d[i.id] ? i.w : 0), 0);
    return { pts, score: pts / 84, poor: pts >= 28 };
  }
  function mpiGroup(rows) { // rows: { d, members }
    let people = 0, poor = 0, sum = 0, used = 0, dropped = 0;
    const each = {}; MPI.forEach((i) => { each[i.id] = { raw: 0, censored: 0 }; });
    rows.forEach((r) => {
      const h = has(r.members) && r.members >= 1 && r.members % 1 === 0 ? mpiHousehold(r.d) : null;
      if (!h) { dropped++; return; }
      used++; people += r.members;
      if (h.poor) { poor += r.members; sum += h.pts * r.members; }
      MPI.forEach((i) => { if (r.d[i.id]) { each[i.id].raw += r.members; if (h.poor) each[i.id].censored += r.members; } });
    });
    if (!people) return { households: 0, dropped };
    const M0 = sum / 84 / people;
    return {
      households: used, dropped, people, poor, H: poor / people, A: poor ? sum / 84 / poor : 0, M0,
      indicators: MPI.map((i) => ({ id: i.id, name: i.name, dim: i.dim, raw: each[i.id].raw / people, censored: each[i.id].censored / people, share: M0 ? (i.w / 84) * (each[i.id].censored / people) / M0 : 0 }))
    };
  }

  return { cpiList, monthId, monthName, addCpi, LINK, prasadLimits, kuppuLimits, prasad, kuppuswamy, EDUCATION, OCCUPATION, SCALES, score, MPI, mpiHousehold, mpiGroup };
});
