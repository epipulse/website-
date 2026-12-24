/* The other calculators: the lists, limits and sums. No screen here, so everything can be tested on its own.
   Where each number comes from is written beside it. Two things rest on the site's own case pages and not on a source
   read for this file: the weeks of the four antenatal visits, and counting children of 1 to 10 years as half a person. */
(function (root) {
  'use strict';
  const DAY = 864e5;
  const iso = (n) => new Date(n * DAY).toISOString().slice(0, 10);
  // Calendar months: 9 months after 31 May is the last day of February
  function addMonths(n, m) {
    const d = new Date(n * DAY), y = d.getUTCFullYear(), mo = d.getUTCMonth() + m, last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    return Math.round(Date.UTC(y, mo, Math.min(d.getUTCDate(), last)) / DAY);
  }
  const round = (v, d) => { const p = Math.pow(10, d || 0); return Math.round((v + Number.EPSILON) * p) / p; };

  // ---- pregnancy ----
  // India's four visits as on the site's antenatal case page. The weeks are completed weeks.
  const VISITS = [['1st visit', 'by 12 weeks', 0, 84], ['2nd visit', '14 to 26 weeks', 98, 182], ['3rd visit', '28 to 34 weeks', 196, 238], ['4th visit', '36 weeks to birth', 252, 280]];
  // o: { by: 'lmp', lmp, cycle } or { by: 'scan', scan, weeks, days } or { by: 'edd', edd }, and on. All dates are day numbers.
  function pregnancy(o) {
    let start = null; // the first day of a period in a 28-day cycle
    if (o.by === 'lmp') { if (o.lmp === null || !(o.cycle >= 20 && o.cycle <= 45)) return null; start = o.lmp + (o.cycle - 28); }
    else if (o.by === 'scan') { if (o.scan === null || o.weeks === null || !(o.weeks >= 4 && o.weeks <= 42) || !(o.days >= 0 && o.days <= 6)) return null; start = o.scan - (o.weeks * 7 + o.days); }
    else { if (o.edd === null) return null; start = o.edd - 280; }
    const age = o.on - start;
    if (age < 0) return { error: 'before' };
    if (age > 315) return { error: 'over' };
    const weeks = Math.floor(age / 7);
    return { start, edd: start + 280, age, weeks, days: age % 7, left: 280 - age, trimester: age < 98 ? 1 : age < 196 ? 2 : 3,
      visits: VISITS.map((v) => ({ name: v[0], text: v[1], from: start + v[2], to: start + v[3], now: age >= v[2] && age <= v[3], past: age > v[3] })),
      term: age < 259 ? 'Before 37 weeks' : age <= 280 ? 'Term' : age < 294 ? 'Past the expected date' : 'Post-term, 42 weeks or more' };
  }
  // IOM 2009, total gain with one baby, by WHO BMI group before pregnancy (as printed in Goldstein 2017, JAMA)
  const GAIN = [[18.5, 'Underweight', 12.5, 18], [25, 'Normal', 11.5, 16], [30, 'Overweight', 7, 11], [Infinity, 'Obese', 5, 9]];
  function pregnancyGain(height, before) {
    if (!(height > 100 && height < 220) || !(before > 25 && before < 200)) return null;
    const bmi = round(before / Math.pow(height / 100, 2), 1), g = GAIN.find((x) => bmi < x[0]);
    return { bmi, group: g[1], from: g[2], to: g[3] };
  }

  // ---- vaccines ----
  // National schedule as printed in Kumar 2024, Vaccines 12(8):941, with the 2023 third fIPV dose; HPV from Zanwar 2026.
  // at: ['d', days] or ['m', months]; to: the last month of the usual window
  const VACCINES = [
    { id: 'birth', name: 'At birth', at: ['d', 0], list: ['BCG', 'OPV birth dose', 'Hepatitis B birth dose'] },
    { id: 'w6', name: '6 weeks', at: ['d', 42], list: ['OPV 1', 'Pentavalent 1', 'Rotavirus 1', 'fIPV 1', 'PCV 1'] },
    { id: 'w10', name: '10 weeks', at: ['d', 70], list: ['OPV 2', 'Pentavalent 2', 'Rotavirus 2'] },
    { id: 'w14', name: '14 weeks', at: ['d', 98], list: ['OPV 3', 'Pentavalent 3', 'Rotavirus 3', 'fIPV 2', 'PCV 2'] },
    { id: 'm9', name: '9 to 12 months', at: ['m', 9], to: 12, list: ['Measles-rubella 1', 'PCV booster', 'fIPV 3'], je: 'JE 1' },
    { id: 'm16', name: '16 to 24 months', at: ['m', 16], to: 24, list: ['Measles-rubella 2', 'DPT booster 1', 'OPV booster'], je: 'JE 2' },
    { id: 'y5', name: '5 to 6 years', at: ['m', 60], to: 72, list: ['DPT booster 2'] },
    { id: 'y10', name: '10 years', at: ['m', 120], list: ['Td'] },
    { id: 'y14', name: '14 years, girls', at: ['m', 168], to: 180, list: ['HPV, one dose'], girl: true },
    { id: 'y16', name: '16 years', at: ['m', 192], list: ['Td'] }];
  function vaccines(born, on, o) {
    if (born === null || on < born) return null;
    return VACCINES.filter((v) => !v.girl || o.girl).map((v) => {
      const from = v.at[0] === 'd' ? born + v.at[1] : addMonths(born, v.at[1]), to = v.to ? addMonths(born, v.to) : null;
      return { id: v.id, name: v.name, list: v.list.concat(o.je && v.je ? [v.je] : []), from, to, due: from <= on, late: from <= on && on - (to === null ? from + 28 : to) > 0 };
    });
  }

  // ---- arm circumference, 6 to 59 months: below 115 mm severe, 115 to below 125 mm moderate; swelling of both feet is severe ----
  const muac = (mm, swelling) => swelling ? { word: 'Severe acute malnutrition', tone: 'bad' } : !(mm >= 60 && mm <= 260) ? null : mm < 115 ? { word: 'Severe acute malnutrition', tone: 'bad' } : mm < 125 ? { word: 'Moderate acute malnutrition', tone: 'watch' } : { word: 'Not in the malnutrition range', tone: 'ok' };

  // ---- adult BMI and waist ----
  // Asian Indian cut-offs: Misra and Shrivastava 2013, Nutrients 5:2708. Waist action level 1: Misra 2006.
  const BMI = [[18.5, 'Underweight', 'Below 18.5', 'watch'], [23, 'Normal', '18.5 to 22.9', 'ok'], [25, 'Overweight', '23 to 24.9', 'watch'], [Infinity, 'Obese', '25 and above', 'bad']];
  function adultBmi(height, weight) {
    if (!(height >= 100 && height <= 230) || !(weight >= 20 && weight <= 300)) return null;
    const m2 = Math.pow(height / 100, 2), bmi = round(weight / m2, 1), i = BMI.findIndex((b) => bmi < b[0]);
    return { bmi, i, word: BMI[i][1], tone: BMI[i][3], low: Math.ceil(18.5 * m2), high: Math.floor(22.9 * m2) };
  }
  function waist(sex, cm) {
    if (!(cm >= 40 && cm <= 200)) return null;
    const hi = sex === 'm' ? 90 : 80, lo = sex === 'm' ? 78 : 72;
    return cm >= hi ? { word: 'High waist', tone: 'bad', limit: hi } : cm >= lo ? { word: 'Watch the waist', tone: 'watch', limit: hi } : { word: 'Waist in range', tone: 'ok', limit: hi };
  }

  // ---- questionnaires ----
  // Each item: [short name or question, [[points, answer], ...]]. bands: [from, to, name, tone].
  const YN = [[1, 'Yes'], [0, 'No']], NY = [[0, 'Yes'], [1, 'No']], OFTEN = [[0, 'Not at all'], [1, 'Several days'], [2, 'More than half the days'], [3, 'Nearly every day']];
  const FREQ = [[0, 'Never'], [1, 'Less than monthly'], [2, 'Monthly'], [3, 'Weekly'], [4, 'Daily or almost daily']], YEAR = [[0, 'No'], [2, 'Yes, but not in the past year'], [4, 'Yes, during the past year']];
  const HELP = [[1, 'Does it without help'], [0, 'Needs help']];
  const FORMS = {
    // Mohan 2005, as reprinted in Sharma 2022, J Family Med Prim Care 11:7077
    idrs: { max: 100, sexItem: 1, items: (o) => [
      ['Age', [[0, 'Below 35 years'], [20, '35 to 49 years'], [30, '50 years or more']]],
      ['Waist', o.sex === 'm' ? [[0, 'Below 90 cm'], [10, '90 to 99 cm'], [20, '100 cm or more']] : [[0, 'Below 80 cm'], [10, '80 to 89 cm'], [20, '90 cm or more']]],
      ['Physical activity', [[0, 'Vigorous exercise or strenuous work'], [10, 'Moderate exercise or work'], [20, 'Mild exercise or work'], [30, 'No exercise and sedentary work']]],
      ['Diabetes in the parents', [[0, 'Neither'], [10, 'One parent'], [20, 'Both parents']]]],
      bands: [[0, 29, 'Low risk', 'ok'], [30, 59, 'Moderate risk', 'watch'], [60, 100, 'High risk', 'bad']] },
    // Gutenkunst 2022, BMC Med Res Methodol 22:145, Table 1
    ftnd: { max: 10, items: () => [
      ['How soon after waking is the first cigarette?', [[3, 'Within 5 minutes'], [2, '6 to 30 minutes'], [1, '31 to 60 minutes'], [0, 'After 60 minutes']]],
      ['Is it hard not to smoke where it is forbidden?', YN],
      ['Which cigarette would be hardest to give up?', [[1, 'The first in the morning'], [0, 'Any other']]],
      ['How many cigarettes a day?', [[0, '10 or less'], [1, '11 to 20'], [2, '21 to 30'], [3, '31 or more']]],
      ['Smokes more in the first hours after waking than in the rest of the day?', YN],
      ['Smokes even when ill in bed most of the day?', YN]],
      bands: [[0, 2, 'Very low dependence', 'ok'], [3, 4, 'Low dependence', 'ok'], [5, 5, 'Medium dependence', 'watch'], [6, 7, 'High dependence', 'bad'], [8, 10, 'Very high dependence', 'bad']] },
    // Smokeless tobacco. Points: Kokatnur 2026, Int J Prev Med 17:18, Table 1. Limit of 5: the same paper and Patel 2019, Indian J Psychiatry 61:472
    ftndst: { max: 10, items: () => [
      ['How soon after waking is the first chew?', [[3, 'Within 5 minutes'], [2, '6 to 30 minutes'], [1, '31 to 60 minutes'], [0, 'After 60 minutes']]],
      ['How often is the tobacco juice swallowed on purpose?', [[2, 'Always'], [1, 'Sometimes'], [0, 'Never']]],
      ['Which chew would be hardest to give up?', [[1, 'The first in the morning'], [0, 'Any other']]],
      ['How many packets or tins a week?', [[2, 'More than 3'], [1, '2 to 3'], [0, '1 or less']]],
      ['Chews more often in the first hours after waking than in the rest of the day?', YN],
      ['Chews even when ill in bed most of the day?', YN]],
      bands: [[0, 4, 'Low to moderate dependence', 'watch'], [5, 10, 'Significant dependence', 'bad']] },
    // CBAC Part A, as in CareGrid (www/js/assess.js) and Kar 2026, Indian J Med Res 164:227, Table I. More than 4 is high.
    cbac: { max: 10, sexItem: 3, items: (o) => [
      ['Age', [[0, '30 to 39 years'], [1, '40 to 49 years'], [2, '50 years or more']]],
      ['Tobacco, smoked or chewed', [[0, 'Never'], [1, 'Used to, or sometimes now'], [2, 'Daily']]],
      ['Drinks alcohol daily', [[0, 'No'], [1, 'Yes']]],
      ['Waist', o.sex === 'm' ? [[0, '90 cm or less'], [1, '91 to 100 cm'], [2, 'More than 100 cm']] : [[0, '80 cm or less'], [1, '81 to 90 cm'], [2, 'More than 90 cm']]],
      ['Physical activity in a week', [[0, '150 minutes or more'], [1, 'Less than 150 minutes']]],
      ['Parent, brother or sister with high blood pressure, diabetes or heart disease', [[0, 'No'], [2, 'Yes']]]],
      bands: [[0, 4, 'Screening is due', 'watch'], [5, 10, 'High risk: screen first', 'bad']] },
    // Questions and points: Feulner 2024, Ochsner J 24:96. 2 or more is positive (Malet 2005, cited there)
    cage: { max: 4, items: () => ['Have you ever felt you should cut down on your drinking?', 'Have people annoyed you by criticizing your drinking?', 'Have you ever felt bad or guilty about your drinking?',
      'Have you ever had a drink first thing in the morning to steady your nerves or to get rid of a hangover?'].map((q) => [q, YN]),
      bands: [[0, 1, 'Below the cut-off', 'ok'], [2, 4, 'Positive: assess the drinking', 'bad']] },
    // Questions: auditscreen.org. Zones: Babor 2001 (WHO), as printed in Lv 2025, World J Psychiatry 15:108165
    audit: { max: 40, items: () => [
      ['How often do you have a drink containing alcohol?', [[0, 'Never'], [1, 'Monthly or less'], [2, '2 to 4 times a month'], [3, '2 to 3 times a week'], [4, '4 or more times a week']]],
      ['How many standard drinks on a typical day when you drink?', [[0, '1 or 2'], [1, '3 or 4'], [2, '5 or 6'], [3, '7 to 9'], [4, '10 or more']], 'drinks'],
      ['How often do you have six or more drinks on one occasion?', FREQ, 'drinks'],
      ['In the past year, how often could you not stop drinking once you had started?', FREQ, 'drinks'],
      ['In the past year, how often did you fail to do what was expected of you because of drinking?', FREQ, 'drinks'],
      ['In the past year, how often did you need a drink in the morning after heavy drinking?', FREQ, 'drinks'],
      ['In the past year, how often did you feel guilt or remorse after drinking?', FREQ, 'drinks'],
      ['In the past year, how often could you not remember the night before because of drinking?', FREQ, 'drinks'],
      ['Have you or someone else been injured because of your drinking?', YEAR],
      ['Has a relative, friend, doctor or health worker been concerned about your drinking or suggested you cut down?', YEAR]],
      bands: [[0, 7, 'Low risk', 'ok'], [8, 15, 'Hazardous drinking', 'watch'], [16, 19, 'Harmful drinking', 'bad'], [20, 40, 'Possible dependence', 'bad']] },
    // Items: Moorthy 2026, Cureus 18:e119040. Bands: Kroenke 2001
    phq9: { max: 27, items: () => ['Little interest or pleasure in doing things', 'Feeling down, depressed, or hopeless', 'Trouble falling or staying asleep, or sleeping too much', 'Feeling tired or having little energy', 'Poor appetite or overeating',
      'Feeling bad about yourself, or that you are a failure or have let yourself or your family down', 'Trouble concentrating on things, such as reading the newspaper or watching television',
      'Moving or speaking so slowly that other people could have noticed, or the opposite: being so fidgety or restless that you have been moving around a lot more than usual',
      'Thoughts that you would be better off dead, or of hurting yourself in some way'].map((q) => [q, OFTEN]),
      bands: [[0, 4, 'Minimal symptoms', 'ok'], [5, 9, 'Mild symptoms', 'watch'], [10, 14, 'Moderate symptoms', 'bad'], [15, 19, 'Moderately severe symptoms', 'bad'], [20, 27, 'Severe symptoms', 'bad']] },
    // Yesavage, web.stanford.edu/~yesavage/GDS.html: above 5 suggests depression, above 10 almost always
    gds15: { max: 15, items: () => [['Are you basically satisfied with your life?', NY], ['Have you dropped many of your activities and interests?', YN], ['Do you feel that your life is empty?', YN], ['Do you often get bored?', YN],
      ['Are you in good spirits most of the time?', NY], ['Are you afraid that something bad is going to happen to you?', YN], ['Do you feel happy most of the time?', NY], ['Do you often feel helpless?', YN],
      ['Do you prefer to stay at home, rather than going out and doing new things?', YN], ['Do you feel you have more problems with memory than most?', YN], ['Do you think it is wonderful to be alive now?', NY],
      ['Do you feel pretty worthless the way you are now?', YN], ['Do you feel full of energy?', NY], ['Do you feel that your situation is hopeless?', YN], ['Do you think that most people are better off than you are?', YN]],
      bands: [[0, 5, 'Does not suggest depression', 'ok'], [6, 10, 'Suggests depression', 'watch'], [11, 15, 'Depression very likely', 'bad']] },
    // Printed readings are 6, 4, and 2 or less (Wallace and Shelkey 2007, in Fenta 2025, Sci Rep 15:1400). 5 and 3 have none.
    katz: { max: 6, items: () => ['Bathing', 'Dressing', 'Using the toilet', 'Moving from bed to chair', 'Control of urine and stool', 'Eating'].map((q) => [q, HELP]),
      bands: [[0, 2, 'Severe loss of function', 'bad'], [3, 3, 'Needs help with 3 activities', 'bad'], [4, 4, 'Moderate loss of function', 'watch'], [5, 5, 'Needs help with 1 activity', 'watch'], [6, 6, 'Independent', 'ok']] }
  };
  // ans: points for each item, in order, null while open. Answer: null, or the total with its band.
  function score(id, ans) {
    const f = FORMS[id];
    if (ans.some((a) => a === null || a === undefined)) return null;
    const total = ans.reduce((s, a) => s + a, 0), b = f.bands.find((x) => total >= x[0] && total <= x[1]);
    return { total, max: f.max, word: b[2], tone: b[3] };
  }
  const packYears = (perDay, years) => (perDay > 0 && perDay <= 200 && years > 0 && years <= 90 ? round(perDay / 20 * years, 1) : null);

  // ---- food ----
  // Foods: Indian Food Composition Tables 2017 (ICMR-NIN), data file @ifct2017/compositions (MIT). Oils and fats at 9 kcal a gram.
  // Sugar: Dietary Guidelines for Indians 2024. Chicken leg: energy worked out from its protein and fat, as the printed value is not possible.
  // Needs: ICMR-NIN 2020 (updated 2024), Tables 1 to 5.
  // [code, name, kind, kcal, protein g, iron mg, calcium mg, fibre g] in 100 g of the raw, edible part
  const FOODS = [
    ["A015", "Rice, white raw (chawal)", "cereal", 356, 7.94, 0.65, 8, 2.81],
    ["A014", "Rice, parboiled (sela / usna chawal)", "cereal", 352, 7.81, 0.72, 8, 3.74],
    ["A013", "Rice, brown raw (bhura chawal)", "cereal", 354, 9.16, 1.02, 11, 4.43],
    ["A011", "Rice flakes, beaten rice (poha / chivda)", "cereal", 354, 7.44, 4.46, 9, 3.46],
    ["A012", "Puffed rice (murmura / muri)", "cereal", 362, 7.47, 4.55, 15, 2.56],
    ["A019", "Wheat flour, whole (atta)", "cereal", 320, 10.6, 4.1, 31, 11.36],
    ["A018", "Refined wheat flour (maida)", "cereal", 352, 10.4, 1.77, 20, 2.76],
    ["A022", "Semolina (sooji / rava)", "cereal", 334, 11.4, 2.98, 29, 9.72],
    ["A023", "Vermicelli, wheat (seviyan)", "cereal", 333, 9.7, 2.02, 19, 9.28],
    ["A010", "Finger millet (ragi / mandua)", "cereal", 321, 7.16, 4.62, 364, 11.18],
    ["A005", "Sorghum (jowar)", "cereal", 334, 9.97, 3.95, 28, 10.22],
    ["A003", "Pearl millet (bajra)", "cereal", 348, 11.0, 6.42, 27, 11.49],
    ["A006", "Maize, dry (makka)", "cereal", 334, 8.8, 2.49, 9, 12.24],
    ["B021", "Red gram dal (arhar / toor dal)", "pulse", 331, 21.7, 3.9, 72, 9.06],
    ["B010", "Green gram dal (moong dal)", "pulse", 326, 23.9, 3.93, 43, 9.37],
    ["B011", "Green gram, whole (sabut moong)", "pulse", 294, 22.5, 4.89, 92, 17.04],
    ["B003", "Black gram dal (urad dal)", "pulse", 324, 23.1, 4.67, 56, 11.93],
    ["B001", "Bengal gram dal (chana dal)", "pulse", 329, 21.6, 6.08, 46, 15.15],
    ["B002", "Bengal gram, whole (kala chana)", "pulse", 287, 18.8, 6.78, 150, 25.22],
    ["B013", "Lentil dal (masoor dal)", "pulse", 322, 24.4, 7.06, 44, 10.43],
    ["B020", "Kidney beans, red (rajma)", "pulse", 299, 19.9, 6.13, 126, 16.57],
    ["B006", "Cowpea, white (lobia)", "pulse", 320, 21.2, 5.04, 84, 11.7],
    ["B012", "Horse gram (kulthi)", "pulse", 330, 21.7, 8.76, 269, 7.88],
    ["B017", "Peas, dry (sukha matar)", "pulse", 303, 20.4, 5.09, 75, 17.01],
    ["B025", "Soya bean", "pulse", 377, 37.8, 8.22, 195, 22.63],
    ["H012", "Groundnut (moongphali)", "nut", 520, 23.6, 3.44, 54, 10.38],
    ["H007", "Coconut, fresh (nariyal)", "nut", 409, 3.84, 1.3, 8, 10.42],
    ["H006", "Coconut, dry (copra / sukha nariyal)", "nut", 624, 7.27, 3.13, 32, 15.88],
    ["H011", "Sesame seeds, white (til)", "nut", 520, 21.7, 15.04, 1283, 16.99],
    ["H001", "Almond (badam)", "nut", 609, 18.4, 4.59, 228, 13.06],
    ["H005", "Cashew nut (kaju)", "nut", 583, 18.8, 5.95, 34, 3.86],
    ["L002", "Milk, cow, whole (gai ka doodh)", "milk", 73, 3.26, 0.15, 118, 0.0],
    ["L001", "Milk, buffalo, whole (bhains ka doodh)", "milk", 107, 3.68, 0.16, 121, 0.0],
    ["L003", "Paneer", "dairy", 258, 18.9, 0.9, 476, 0.0],
    ["L004", "Khoa (khoya, mawa)", "dairy", 316, 16.3, 2.32, 602, 0.0],
    ["M001", "Egg, hen, raw (anda)", "egg", 135, 13.3, 1.82, 49, 0.0],
    ["N003", "Chicken breast, skinless (murgh)", "flesh", 168, 21.8, 0.83, 13, 0.0],
    ["N001", "Chicken leg, skinless (murgh)", "flesh", 191, 19.4, 1.27, 20, 0.0],
    ["O001", "Goat meat, shoulder (bakre ka gosht)", "flesh", 188, 20.3, 1.48, 6, 0.0],
    ["O014", "Sheep meat, shoulder (mutton)", "flesh", 201, 18.2, 1.63, 6, 0.0],
    ["O008", "Goat liver (kaleji)", "flesh", 126, 20.3, 6.56, 6, 0.0],
    ["O027", "Beef, round", "flesh", 157, 22.6, 2.3, 6, 0.0],
    ["O048", "Pork, shoulder", "flesh", 237, 17.4, 0.91, 10, 0.0],
    ["S006", "Rohu fish", "flesh", 102, 19.7, 1.04, 39, 0.0],
    ["P034", "Mackerel (bangda)", "flesh", 101, 21.5, 1.46, 31, 0.0],
    ["P071", "Sardine (tarli / mathi)", "flesh", 152, 17.9, 0.83, 42, 0.0],
    ["S008", "Prawns, big, fresh water (jhinga)", "flesh", 91, 19.2, 0.78, 49, 0.0],
    ["F006", "Potato (aloo)", "veg", 70, 1.54, 0.57, 10, 1.71],
    ["F013", "Sweet potato (shakarkand)", "veg", 109, 1.33, 0.35, 28, 3.99],
    ["F015", "Tapioca (cassava / kappa)", "veg", 80, 1.03, 0.81, 26, 4.61],
    ["F002", "Carrot, orange (gajar)", "veg", 33, 0.95, 0.6, 35, 4.18],
    ["F010", "Radish, white (mooli)", "veg", 32, 0.77, 0.36, 30, 2.65],
    ["F001", "Beetroot (chukandar)", "veg", 36, 1.95, 0.76, 17, 3.31],
    ["G017", "Onion, big (pyaaz)", "veg", 48, 1.5, 0.43, 21, 2.45],
    ["D076", "Tomato, ripe, local (tamatar)", "veg", 20, 0.9, 0.3, 10, 1.77],
    ["D075", "Tomato, ripe, hybrid (tamatar)", "veg", 19, 0.76, 0.22, 9, 1.58],
    ["D031", "Brinjal, all varieties (baingan)", "veg", 25, 1.48, 0.37, 17, 3.98],
    ["D056", "Okra / ladies finger (bhindi)", "veg", 27, 2.08, 0.84, 86, 4.08],
    ["C015", "Cabbage, green (patta gobhi)", "veg", 22, 1.36, 0.35, 52, 2.76],
    ["D036", "Cauliflower (phool gobhi)", "veg", 23, 2.15, 0.96, 25, 3.71],
    ["D050", "French beans (farasbean)", "veg", 22, 2.12, 0.98, 50, 4.18],
    ["D061", "Peas, fresh (hara matar)", "veg", 81, 7.25, 1.58, 28, 6.32],
    ["D007", "Bottle gourd (lauki)", "veg", 11, 0.53, 0.26, 15, 2.12],
    ["D068", "Ridge gourd (turai)", "veg", 13, 0.91, 0.42, 14, 1.81],
    ["D004", "Bitter gourd (karela)", "veg", 21, 1.44, 1.15, 21, 3.78],
    ["D066", "Pumpkin, orange (kaddu)", "veg", 23, 0.84, 0.36, 23, 2.56],
    ["D046", "Drumstick pods (sahjan ki phali)", "veg", 29, 2.62, 0.73, 33, 6.83],
    ["D043", "Cucumber (kheera)", "veg", 20, 0.71, 0.46, 16, 2.14],
    ["D063", "Plantain, green (kachcha kela)", "veg", 80, 1.18, 0.34, 14, 3.6],
    ["C033", "Spinach (palak)", "leaf", 24, 2.14, 2.95, 82, 2.38],
    ["C002", "Amaranth leaves, green (chaulai)", "leaf", 31, 3.29, 4.64, 330, 4.41],
    ["C020", "Fenugreek leaves (methi)", "leaf", 34, 3.68, 5.69, 274, 4.9],
    ["C019", "Drumstick leaves (sahjan ke patte)", "leaf", 67, 6.41, 4.56, 314, 8.21],
    ["G008", "Green chilli, all varieties (hari mirch)", "veg", 42, 2.36, 1.2, 18, 4.77],
    ["G009", "Coriander leaves (hara dhania)", "leaf", 31, 3.52, 5.3, 146, 4.66],
    ["E012", "Banana, robusta (kela)", "fruit", 105, 1.23, 0.28, 5, 1.94],
    ["E036", "Mango, ripe, banganapalli (aam)", "fruit", 42, 0.54, 0.51, 16, 1.88],
    ["E001", "Apple, big (seb)", "fruit", 62, 0.29, 0.26, 14, 2.59],
    ["E049", "Papaya, ripe (papita)", "fruit", 24, 0.42, 0.23, 15, 2.83],
    ["E028", "Guava, white flesh (amrood)", "fruit", 32, 1.44, 0.32, 18, 8.59],
    ["E047", "Orange (santra)", "fruit", 37, 0.7, 0.81, 20, 1.29],
    ["E065", "Watermelon (tarbooz)", "fruit", 20, 0.6, 0.22, 5, 0.7],
    ["E026", "Grapes, green seedless (angoor)", "fruit", 54, 0.62, 0.24, 14, 1.28],
    ["E060", "Sapota (chikoo)", "fruit", 73, 0.92, 0.49, 18, 9.6],
    ["E030", "Jackfruit, ripe (kathal)", "fruit", 72, 2.74, 0.36, 35, 3.62],
    ["T005", "Groundnut oil (moongphali ka tel)", "oil", 900, 0.0, 0.0, 0, 0.0],
    ["T006", "Mustard oil (sarson ka tel)", "oil", 900, 0.0, 0.0, 0, 0.0],
    ["T001", "Coconut oil (nariyal ka tel)", "oil", 900, 0.0, 0.0, 0, 0.0],
    ["T012", "Sunflower oil (surajmukhi ka tel)", "oil", 900, 0.0, 0.0, 0, 0.0],
    ["T007", "Palm oil", "oil", 900, 0.0, 0.0, 0, 0.0],
    ["T013", "Ghee", "oil", 900, 0.0, 0.0, 0, 0.0],
    ["T014", "Vanaspati (dalda)", "oil", 900, 0.0, 0.0, 0, 0.0],
    ["I001", "Jaggery, cane (gud)", "sugar", 354, 1.85, 4.63, 107, 0.0],
    ["DGI-SUGAR", "Sugar, white (cheeni)", "sugar", 400, 0, 0, 0, 0]
  ];
  // [id, name, energy kcal, protein RDA g, protein EAR g, iron RDA mg, calcium RDA mg, fibre g, reference weight kg]
  const NEEDS = [
    ["man_sed", "Man, sedentary", 2110, 54, 43, 19, 1000, 30, 65],
    ["man_mod", "Man, moderate", 2710, 54, 43, 19, 1000, 40, 65],
    ["man_heavy", "Man, heavy", 3470, 54, 43, 19, 1000, 50, 65],
    ["woman_sed", "Woman, sedentary", 1660, 46, 36, 29, 1000, 25, 55],
    ["woman_mod", "Woman, moderate", 2130, 46, 36, 29, 1000, 30, 55],
    ["woman_heavy", "Woman, heavy", 2720, 46, 36, 29, 1000, 40, 55],
    ["inf_6_12", "Infant 6 to 12 months", 660, 10.5, 9, 3, 300, null, 8.5],
    ["ch_1_3", "Child 1 to 3 years", 1110, 12.5, 10, 8, 500, 15, 12.9],
    ["ch_4_6", "Child 4 to 6 years", 1360, 16, 13, 11, 550, 20, 18.3],
    ["ch_7_9", "Child 7 to 9 years", 1700, 23, 19, 15, 650, 26, 25.3],
    ["boy_10_12", "Boy 10 to 12 years", 2220, 32, 27, 16, 850, 33, 34.9],
    ["girl_10_12", "Girl 10 to 12 years", 2060, 33, 27, 28, 850, 30, 36.4],
    ["boy_13_15", "Boy 13 to 15 years", 2860, 45, 36, 22, 1000, 43, 50.5],
    ["girl_13_15", "Girl 13 to 15 years", 2400, 43, 35, 30, 1000, 36, 49.6],
    ["boy_16_18", "Boy 16 to 18 years", 3320, 55, 45, 26, 1050, 50, 64.4],
    ["girl_16_18", "Girl 16 to 18 years", 2500, 46, 37, 32, 1050, 38, 55.7],
    ["man_60", "Man 60 years and over", 1700, 54, 43, 19, 1200, 30, null],
    ["woman_60", "Woman 60 years and over", 1500, 46, 36.3, 19, 1200, 25, null]
  ];
  const EXTRA = [
    ["preg_t2", "Pregnancy, 2nd trimester", 350, 9.5, 7.6],
    ["preg_t3", "Pregnancy, 3rd trimester", 350, 22, 17.6],
    ["lact_0_6", "Lactation, 0 to 6 months", 600, 17, 13.6],
    ["lact_7_12", "Lactation, 7 to 12 months", 520, 13, 10.6]
  ];
  // Household measures in grams of raw food, from Dietary Guidelines for Indians 2024, Annexures I and II, where marked *
  const MEASURES = {
    cereal: [['tablespoon', 10], ['teaspoon', 5]], pulse: [['tablespoon', 15], ['teaspoon', 5]], leaf: [['katori (200 ml), chopped', 25]], veg: [['katori (200 ml), cut', 100], ['half katori', 50]],
    fruit: [['katori (200 ml), cut', 100], ['half katori', 50]], milk: [['small glass (100 ml)', 100]], dairy: [], egg: [['egg', 50]], flesh: [['tablespoon', 20]], oil: [['teaspoon', 5], ['tablespoon', 10]], sugar: [['teaspoon', 5]], nut: [['teaspoon', 5]] };
  const OWN = { A019: [['chapati', 30]], E012: [['small banana', 50]], E047: [['orange', 100]], H012: [['teaspoon (11 nuts)', 5]], H001: [['teaspoon (3 nuts)', 5]], H005: [['teaspoon (3 nuts)', 5]] };
  // Cooked dishes said in raw food, so that the count is quick. These amounts are assumptions and the screen says so.
  const QUICK = [
    { id: 'chapati', name: 'Chapati', of: [['A019', 30]], say: '30 g atta each' },
    { id: 'rice', name: 'Cooked rice', of: [['A015', 30]], say: '30 g raw rice a katori' },
    { id: 'dal', name: 'Cooked dal', of: [['B021', 20]], say: '20 g raw toor dal a katori' },
    { id: 'tea', name: 'Tea with milk', of: [['L002', 50], ['DGI-SUGAR', 5]], say: '50 ml milk and 1 teaspoon sugar a cup' }];
  const byCode = {}; FOODS.forEach((f) => { byCode[f[0]] = f; });
  const measuresOf = (code) => (OWN[code] || []).concat(MEASURES[byCode[code][2]]);
  // rows: [{ of: [[code, grams], ...], n }] or [{ kcal, protein, n }] for a food typed in
  function diet(rows) {
    const s = { kcal: 0, protein: 0, iron: 0, calcium: 0, fibre: 0, whole: true };
    rows.forEach((r) => {
      if (!r.of) { s.kcal += r.kcal * r.n; s.protein += r.protein * r.n; s.whole = false; return; }
      r.of.forEach((p) => { const f = byCode[p[0]], g = p[1] * r.n / 100; s.kcal += f[3] * g; s.protein += f[4] * g; s.iron += f[5] * g; s.calcium += f[6] * g; s.fibre += f[7] * g; });
    });
    return s;
  }
  function need(id, extra) {
    const n = NEEDS.find((x) => x[0] === id), e = EXTRA.find((x) => x[0] === extra), preg = extra && extra.slice(0, 4) === 'preg';
    return { name: n[1] + (e ? ', ' + e[1].toLowerCase() : ''), kcal: n[2] + (e ? e[2] : 0), protein: n[3] + (e ? e[3] : 0), proteinEar: round(n[4] + (e ? e[4] : 0), 1), iron: e ? (preg ? 27 : 23) : n[5], calcium: e ? (preg ? 1000 : 1200) : n[6], fibre: e ? null : n[7] };
  }
  // Teaching convention used on the site's case pages: below 90% deficient, 90 to 110% adequate, above 110% excess
  // Judged on the whole percent that is shown, so 89.6% reads as 90% and adequate
  function level(has, wants) { const p = Math.round(has / wants * 100); return { pct: p, word: p < 90 ? 'Deficient' : p <= 110 ? 'Adequate' : 'Excess', tone: p < 90 ? (p < 70 ? 'bad' : 'watch') : p <= 110 ? 'ok' : 'watch' }; }
  // ICMR consumption units, as printed in Singh 2015, BMC Nutrition 1:22, Table 1
  const UNITS = [['Man, sedentary', 1], ['Man, moderate work', 1.2], ['Man, heavy work', 1.6], ['Woman, sedentary', 0.8], ['Woman, moderate work', 0.9], ['Woman, heavy work', 1.2], ['12 to 21 years', 1], ['9 to 11 years', 0.8], ['7 to 8 years', 0.7], ['5 to 6 years', 0.6], ['3 to 4 years', 0.5], ['1 to 2 years', 0.4]];
  const units = (counts) => round(counts.reduce((s, c, i) => s + (c || 0) * UNITS[i][1], 0), 2);

  // ---- home and environment ----
  // Overcrowding: Meena 2022, J Family Med Prim Care 11:182. Infants not counted and children 1 to 10 as half: site's case page.
  function crowding(rooms, adults, children, mixed) {
    if (!(rooms >= 1) || rooms % 1 || adults === null || children === null) return null;
    const persons = adults + children / 2, allowed = rooms <= 5 ? [2, 3, 5, 7, 10][rooms - 1] : 10 + 2 * (rooms - 5);
    return { persons, allowed, byRoom: persons > allowed, mixed, over: persons > allowed || mixed, perRoom: round(persons / rooms, 1) };
  }
  // WHO/UNICEF JMP ladders, washdata.org, read 24 December 2026
  function water(source, long) {
    if (source === 'surface') return { word: 'Surface water', tone: 'bad' };
    if (source === 'open') return { word: 'Unimproved', tone: 'bad' };
    return long ? { word: 'Limited', tone: 'watch' } : { word: 'At least basic', tone: 'ok' };
  }
  function toilet(kind, shared) {
    if (kind === 'none') return { word: 'Open defecation', tone: 'bad' };
    if (kind === 'poor') return { word: 'Unimproved', tone: 'bad' };
    return shared ? { word: 'Limited, shared', tone: 'watch' } : { word: 'At least basic', tone: 'ok' };
  }
  const hands = (k) => ({ both: { word: 'Basic', tone: 'ok' }, part: { word: 'Limited', tone: 'watch' }, none: { word: 'No facility', tone: 'bad' } })[k];
  const fuel = (k) => (k === 'clean' ? { word: 'Clean fuel', tone: 'ok' } : k === 'both' ? { word: 'Clean and polluting', tone: 'watch' } : { word: 'Polluting fuel', tone: 'bad' });

  // ---- studies ----
  const Z = { 90: 1.645, 95: 1.96, 99: 2.576 }, POWER = { 80: 0.84, 90: 1.28 };
  const grow = (n, o) => { // finite population, design effect, then non-response
    let v = n; if (o.population) v = v / (1 + (v - 1) / o.population);
    v *= o.deff || 1; const base = Math.ceil(round(v, 6)); return { base, total: Math.ceil(round(v / (1 - (o.loss || 0) / 100), 6)) };
  };
  function sampleProportion(p, d, o) { // percent, percent
    if (!(p > 0 && p < 100) || !(d > 0 && d < 50)) return null;
    const z = Z[o.level || 95], n = z * z * p * (100 - p) / (d * d); return Object.assign({ first: Math.ceil(round(n, 6)) }, grow(n, o));
  }
  function sampleTwoProportions(p1, p2, o) {
    if (!(p1 > 0 && p1 < 100) || !(p2 > 0 && p2 < 100) || p1 === p2) return null;
    const k = Z[o.level || 95] + POWER[o.power || 80], n = k * k * (p1 * (100 - p1) + p2 * (100 - p2)) / Math.pow(p1 - p2, 2); return Object.assign({ first: Math.ceil(round(n, 6)) }, grow(n, { deff: o.deff, loss: o.loss }));
  }
  function sampleTwoMeans(sd, diff, o) {
    if (!(sd > 0) || !(diff > 0)) return null;
    const k = Z[o.level || 95] + POWER[o.power || 80], n = 2 * Math.pow(k * sd / diff, 2); return Object.assign({ first: Math.ceil(round(n, 6)) }, grow(n, { deff: o.deff, loss: o.loss }));
  }
  function wilson(x, n) {
    if (!(n > 0)) return null;
    const z = 1.96, p = x / n, d = 1 + z * z / n, c = p + z * z / (2 * n), e = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return { p, lo: Math.max(0, (c - e) / d), hi: Math.min(1, (c + e) / d) };
  }
  const whole = (v) => v !== null && v >= 0 && v % 1 === 0;
  // tp, fp, fn, tn against the reference test
  function screening(tp, fp, fn, tn) {
    if (![tp, fp, fn, tn].every(whole) || !(tp + fn) || !(fp + tn)) return null;
    const n = tp + fp + fn + tn, se = wilson(tp, tp + fn), sp = wilson(tn, tn + fp);
    return { n, se, sp, ppv: wilson(tp, tp + fp), npv: wilson(tn, tn + fn), acc: wilson(tp + tn, n), prev: (tp + fn) / n, lrp: sp.p < 1 ? se.p / (1 - sp.p) : null, lrn: sp.p > 0 ? (1 - se.p) / sp.p : null };
  }
  // a exposed ill, b exposed well, c unexposed ill, d unexposed well
  function association(a, b, c, d) {
    if (![a, b, c, d].every(whole) || !(a + b) || !(c + d) || !(a + c) || !(b + d)) return null;
    const p1 = a / (a + b), p0 = c / (c + d), ci = (est, se) => ({ est, lo: Math.exp(Math.log(est) - 1.96 * se), hi: Math.exp(Math.log(est) + 1.96 * se) });
    const zero = !a || !b || !c || !d, n = a + b + c + d;
    return { p1, p0, diff: p1 - p0, rr: a && c ? ci(p1 / p0, Math.sqrt(1 / a - 1 / (a + b) + 1 / c - 1 / (c + d))) : null, or: zero ? null : ci(a * d / (b * c), Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d)),
      chi: n * Math.pow(a * d - b * c, 2) / ((a + b) * (c + d) * (a + c) * (b + d)) };
  }
  // [id, name, numerator, denominator, multiplier, multiplier in words]
  const RATES = [
    ['cbr', 'Crude birth rate', 'Live births in the year', 'Mid-year population', 1000, 'per 1,000 population'],
    ['cdr', 'Crude death rate', 'Deaths in the year', 'Mid-year population', 1000, 'per 1,000 population'],
    ['imr', 'Infant mortality rate', 'Deaths under 1 year of age', 'Live births in the same year', 1000, 'per 1,000 live births'],
    ['nmr', 'Neonatal mortality rate', 'Deaths in the first 28 days', 'Live births in the same year', 1000, 'per 1,000 live births'],
    ['u5', 'Under-five deaths', 'Deaths under 5 years of age', 'Live births in the same year', 1000, 'per 1,000 live births'],
    ['mmr', 'Maternal mortality ratio', 'Maternal deaths', 'Live births in the same period', 100000, 'per 1,00,000 live births'],
    ['gfr', 'General fertility rate', 'Live births in the year', 'Women aged 15 to 49, mid-year', 1000, 'per 1,000 women'],
    ['prev', 'Prevalence', 'People who have the disease now', 'People examined', 100, 'per 100 people'],
    ['inc', 'Incidence rate', 'New cases in the period', 'Person-years at risk', 1000, 'per 1,000 person-years'],
    ['ar', 'Attack rate', 'New cases in the outbreak', 'People at risk at the start', 100, 'per 100 people'],
    ['sar', 'Secondary attack rate', 'Contacts who fell ill within one incubation period', 'Susceptible contacts', 100, 'per 100 contacts'],
    ['cfr', 'Case fatality rate', 'Deaths from the disease', 'People with the disease', 100, 'per 100 cases']];
  function rate(id, x, y) { const r = RATES.find((k) => k[0] === id); return whole(x) && y > 0 ? { value: round(x / y * r[4], 6), over: id !== 'inc' && x > y } : null; }

  const api = { iso, addMonths, round, pregnancy, pregnancyGain, vaccines, muac, adultBmi, waist, BMI, FORMS, score, packYears, FOODS, NEEDS, EXTRA, QUICK, byCode, measuresOf, diet, need, level, UNITS, units, crowding, water, toilet, hands, fuel,
    sampleProportion, sampleTwoProportions, sampleTwoMeans, screening, association, wilson, RATES, rate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MoreCalc = api;
})(this);
