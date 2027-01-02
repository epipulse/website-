/* Lessons 2–4: describing data, the normal curve and confidence intervals, and the logic of a test (one-sample t). */
(function () {
  'use strict';
  const {fmt, fr, sq, table, list, int, pick, ints, crit, decide, clear} = Bio;
  const S = BS;
  // Indrayan (4th ed., p. 123) puts the p-th quantile at position n·p; Kirkwood (p. 22–25) at (n + 1)p. Both are accepted.
  const qI = (a, p) => { const s = S.sorted(a), pos = s.length * p; if (pos <= 1) return s[0]; if (pos >= s.length) return s[s.length - 1]; const i = Math.floor(pos), f = pos - i; return s[i - 1] + f * (s[i] - s[i - 1]); };
  const dev = (a, m) => table(['x', 'x − x̄', '(x − x̄)²'], a.map(x => [x, fmt(x - m, 2), fmt((x - m) ** 2, 2)]).concat([['<b>Σ</b>', fmt(0, 2), '<b>' + fmt(S.ss(a), 2) + '</b>']]));
  const CTX = [['systolic BP (mmHg) of', 'adults', 128, 14, 95, 180], ['haemoglobin (g/dL) ×10 of', 'pregnant women', 110, 12, 70, 150], ['days of hospital stay of', 'patients', 6, 3, 1, 20], ['birth weight (×100 g) of', 'newborns', 29, 4, 15, 45], ['fasting glucose (mg/dL) of', 'adults', 104, 16, 70, 200]];

  // ---------- centre ----------
  Bio.lesson({
    id: 'centre', title: 'Mean, median and mode', seed: 3,
    lead: 'One number that stands for the whole group. Which one you pick depends on the shape of the data.',
    when: [['When', 'Any numeric data: age, BP, days in hospital, number of children.'], ['Why', 'The mean uses every value; the median is the middle one and is not pulled by a few very big or very small values.'], ['Pick', 'Symmetric data: mean. Skewed data (income, hospital stay) or outliers: median. Categories: mode.']],
    formula: `Mean x̄ = ${fr('Σx', 'n')} &nbsp;·&nbsp; Median = the value at position ${fr('n + 1', '2')} once the data are in order &nbsp;·&nbsp; Mode = the most frequent value`,
    extra: dotPlot,
    gen(lv, r) {
      const c = pick(r, CTX), n = lv === 'e' ? 5 : lv === 'm' ? 8 : 11;
      let a = ints(r, n, c[2], c[3], c[4], c[5]); if (lv === 'h') a[int(r, 0, n - 1)] = c[5];      // hard: one outlier
      if (lv !== 'e') a[1] = a[0];                     // a repeated value, so there is a mode
      const s = S.sorted(a), pos = (n + 1) / 2, md = S.median(a), m = S.mean(a), mo = S.modes(a);
      const steps = [
        {q: 'Add up all the values: Σx', a: S.sum(a), dp: 0, show: list(a.map(String)).replace(/, /g, ' + '), hint: 'Add every value once.'},
        {q: 'Mean x̄', a: m, dp: 2, show: `${fr(S.sum(a), n)}`, hint: 'Divide the total by how many values there are (n).'},
        {q: `Position of the median: (n + 1) / 2 with n = ${n}`, a: pos, dp: 1, show: fr(`${n} + 1`, 2), hint: 'n + 1, then halve it.'},
        {q: 'Median (put the data in order first)', a: md, dp: 1, show: `In order: ${s.map((x, i) => (i + 1 === pos || (pos % 1 && (i + 1 === Math.floor(pos) || i + 1 === Math.ceil(pos)))) ? `<b class="bio-v">${x}</b>` : x).join(', ')}${pos % 1 ? ' → halfway between the two middle values' : ''}`, hint: 'Sort the values from smallest to largest and count to the median position. If it is .5, take the average of the two values either side.'}
      ];
      if (mo.length === 1) steps.push({q: 'Mode', a: mo[0], dp: 0, show: `${mo[0]} appears most often`, hint: 'Which value appears more than once?'});
      steps.push({q: 'Which is better to report for these data?', choice: ['Mean', 'Median'], ans: Math.abs(m - md) > 0.1 * S.sd(a) && lv === 'h' ? 1 : 0, why: Math.abs(m - md) > 0.1 * S.sd(a) && lv === 'h' ? 'One extreme value pulls the mean away from the middle; the median stays put.' : 'Mean and median are close, so the data are roughly symmetric and the mean (which uses all values) is fine.', hint: 'Is there an extreme value that pulls the mean away from the median?'});
      return {intro: `The ${c[0]} ${n} ${c[1]}: <b>${list(a)}</b>.`, steps, end: `Mean ${fmt(m, 2)}, median ${fmt(md, 1)}. ${m > md + 0.1 * S.sd(a) ? 'Mean above median: skewed to the right (a long tail of high values).' : m < md - 0.1 * S.sd(a) ? 'Mean below median: skewed to the left.' : 'Mean ≈ median: roughly symmetric.'}`};
    }
  });

  // ---------- spread ----------
  Bio.lesson({
    id: 'spread', title: 'Range, variance, SD and IQR', seed: 5,
    lead: 'Two groups can have the same mean and be very different. Spread tells you how far values sit from the centre.',
    note: 'Quartiles: Kirkwood puts Q1 at position (n + 1)/4 (used here); Indrayan puts it at n/4. Small samples give slightly different answers, and both are accepted in the practice problems. Software packages use yet other rules.',
    when: [['When', 'Always report a spread with a centre: mean ± SD, or median (IQR).'], ['Why n − 1?', 'A sample sits closer to its own mean than to the true mean. Dividing by n − 1 (degrees of freedom) corrects this.'], ['Pick', 'SD with the mean for symmetric data; IQR with the median for skewed data.']],
    formula: `s² = ${fr('Σ(x − x̄)²', 'n − 1')} &nbsp;·&nbsp; s = ${sq('s²')} &nbsp;·&nbsp; Q1 at ${fr('n + 1', '4')}, Q3 at ${fr('3(n + 1)', '4')} &nbsp;·&nbsp; IQR = Q3 − Q1 &nbsp;·&nbsp; CV = ${fr('s', 'x̄')} × 100%`,
    gen(lv, r) {
      const c = pick(r, CTX), n = lv === 'e' ? 5 : lv === 'm' ? 7 : 11, a = ints(r, n, c[2], c[3], c[4], c[5]), m = S.mean(a), s = S.sorted(a);
      const steps = [
        {q: 'Range (largest − smallest)', a: s[n - 1] - s[0], dp: 0, show: `${s[n - 1]} − ${s[0]}`},
        {q: 'Mean x̄', a: m, dp: 2, show: fr(S.sum(a), n)},
        {q: 'Sum of squared deviations Σ(x − x̄)²', a: S.ss(a), dp: 2, show: dev(a, m), hint: 'For each value, subtract the mean, square it, then add them up.'},
        {q: `Variance s² (divide by n − 1 = ${n - 1})`, a: S.variance(a), dp: 2, show: fr(fmt(S.ss(a), 2), n - 1)},
        {q: 'Standard deviation s', a: S.sd(a), dp: 2, show: sq(fmt(S.variance(a), 2))}
      ];
      if (lv !== 'e') steps.push(
        {q: `Q1: the value at position (n + 1)/4 = ${fmt((n + 1) / 4, 2)}`, a: S.quantile(a, 0.25), alt: qI(a, 0.25), dp: 2, show: `In order: ${s.join(', ')}. ${(n + 1) / 4 % 1 ? 'Go that fraction of the way between the two values either side.' : ''}`, hint: 'Sort the data and count along. For a position such as 2.5, go halfway between the 2nd and 3rd values.'},
        {q: `Q3: the value at position 3(n + 1)/4 = ${fmt(3 * (n + 1) / 4, 2)}`, a: S.quantile(a, 0.75), alt: qI(a, 0.75), dp: 2, show: 'Same way, from the ordered data.'},
        {q: 'IQR = Q3 − Q1', a: S.quantile(a, 0.75) - S.quantile(a, 0.25), alt: qI(a, 0.75) - qI(a, 0.25), dp: 2, show: `${fmt(S.quantile(a, 0.75), 2)} − ${fmt(S.quantile(a, 0.25), 2)}`});
      if (lv === 'h') steps.push({q: 'Coefficient of variation CV (%)', a: 100 * S.sd(a) / m, dp: 1, show: `${fr(fmt(S.sd(a), 2), fmt(m, 2))} × 100`});
      return {intro: `The ${c[0]} ${n} ${c[1]}: <b>${list(a)}</b>.`, steps, end: `Report as mean ± SD = ${fmt(m, 1)} ± ${fmt(S.sd(a), 1)}. About two-thirds of values lie within 1 SD of the mean when data are roughly normal.`};
    }
  });

  // ---------- z-scores and normal areas ----------
  const Z = [['Haemoglobin (g/dL) in adult women', 12.5, 1.2, 'below', 11, 'anaemic (Hb < 11)'], ['Systolic BP (mmHg) in adults', 122, 15, 'above', 140, 'with systolic BP ≥ 140'], ['Birth weight (kg)', 2.9, 0.45, 'below', 2.5, 'low birth weight (< 2.5 kg)'], ['Serum cholesterol (mg/dL)', 190, 35, 'above', 240, 'with cholesterol ≥ 240'], ['Height of 5-year-old boys (cm)', 109, 4.8, 'below', 100, 'under 100 cm']];
  Bio.lesson({
    id: 'zscore', title: 'z-scores and the normal curve', seed: 2,
    lead: 'Many body measurements follow a bell-shaped curve. A z-score says how many SDs a value is from the mean, and the z table turns that into a proportion.',
    when: [['When', 'A variable is roughly normal and you know its mean and SD: what share of people lie below, above or between values?'], ['Why', 'Every normal curve becomes the same standard curve (mean 0, SD 1) after you convert to z, so one table serves all.'], ['Remember', '68% within ±1 SD, 95% within ±1.96 SD, 99.7% within ±3 SD.']],
    formula: `z = ${fr('x − μ', 'σ')} &nbsp;·&nbsp; area above = 1 − area below &nbsp;·&nbsp; area between = area below z₂ − area below z₁`,
    extra: normalWidget,
    gen(lv, r) {
      let c, x, z, x2, z2;
      for (let k = 0; k < 40; k++) { c = pick(r, Z); const shift = lv === 'e' ? pick(r, [-1, 1]) * pick(r, [1, 1.5, 2]) : (int(r, 50, 220) / 100) * pick(r, [-1, 1]); x = +(c[1] + shift * c[2]).toFixed(c[2] < 2 ? 1 : 0); z = (x - c[1]) / c[2]; if (Math.abs(z) > 0.3 && Math.abs(z) < 3) break; }
      const z2d = Math.round(z * 100) / 100, below = S.normCdf(z2d);
      const steps = [
        {q: 'z-score', a: z, dp: 2, tol: 0.011, show: fr(`${x} − ${c[1]}`, c[2]), hint: 'Subtract the mean, then divide by the SD.'},
        {q: `Area below z = ${fmt(z2d, 2)} (from the z table)`, a: below, dp: 4, tol: 0.003, show: `Row ${fmt(Math.trunc(z2d * 10) / 10, 1)}, column ${fmt(Math.abs(z2d * 100 % 10) / 100, 2)} in the <a href="biostats-tables.html#z" target="_blank" rel="noopener">z table</a>${z2d < 0 ? ' (negative z: 1 − area below |z|)' : ''}`, hint: 'The table gives the area to the LEFT of z. For a negative z, use 1 − (area below the positive z).'},
        {q: `Proportion ${lv === 'e' ? 'below' : 'above'} ${x}`, a: lv === 'e' ? below : 1 - below, dp: 4, tol: 0.003, show: lv === 'e' ? 'The area below is the answer.' : `1 − ${fmt(below, 4)}`, hint: 'Above = 1 − below.'}
      ];
      if (lv === 'h') {
        x2 = +(c[1] + (z < 0 ? 1 : -1) * (int(r, 40, 150) / 100) * c[2]).toFixed(c[2] < 2 ? 1 : 0); z2 = Math.round((x2 - c[1]) / c[2] * 100) / 100;
        const lo = Math.min(z2d, z2), hi = Math.max(z2d, z2);
        steps.push({q: `z for the second value ${x2}`, a: (x2 - c[1]) / c[2], dp: 2, tol: 0.011, show: fr(`${x2} − ${c[1]}`, c[2])},
          {q: `Proportion between ${Math.min(x, x2)} and ${Math.max(x, x2)}`, a: S.normCdf(hi) - S.normCdf(lo), dp: 4, tol: 0.004, show: `area below ${fmt(hi, 2)} − area below ${fmt(lo, 2)} = ${fmt(S.normCdf(hi), 4)} − ${fmt(S.normCdf(lo), 4)}`, hint: 'Subtract the smaller area-below from the bigger one.'});
      }
      return {intro: `${c[0]} is roughly normal with mean μ = ${c[1]} and SD σ = ${c[2]}. ${lv === 'h' ? `What share of people have a value between ${x} and the second value below?` : `What share of people have a value ${lv === 'e' ? 'below' : 'above'} ${x}?`}`, steps,
        end: `So about ${fmt(100 * (lv === 'e' ? below : lv === 'm' ? 1 - below : S.normCdf(Math.max(z2d, z2)) - S.normCdf(Math.min(z2d, z2))), 1)}% of people.`};
    }
  });

  // ---------- confidence interval for a mean ----------
  Bio.lesson({
    id: 'cimean', title: 'Standard error and the 95% confidence interval of a mean', seed: 4,
    lead: 'A sample mean is not the true mean. The standard error says how much sample means would vary; the CI gives a range of plausible true means.',
    when: [['When', 'You report a mean from a sample and want to show how precise it is.'], ['SD or SE?', 'SD describes people (spread of values). SE describes the estimate (how much the mean would change in another sample). SE = SD / √n.'], ['Why t?', 'We estimate σ with s, which adds uncertainty. The t distribution (df = n − 1) allows for it; with large n, t ≈ 1.96.']],
    formula: `SE = ${fr('s', sq('n'))} &nbsp;·&nbsp; 95% CI = x̄ ± t<sub>0.05, n−1</sub> × SE`,
    gen(lv, r) {
      const c = pick(r, CTX), n = lv === 'e' ? int(r, 25, 60) : lv === 'm' ? int(r, 10, 20) : int(r, 6, 9);
      const data = lv === 'h' ? ints(r, n, c[2], c[3], c[4], c[5]) : null, m = data ? S.mean(data) : c[2] + int(r, -3, 3), s = data ? S.sd(data) : Math.max(1, c[3] + int(r, -2, 2)), se = s / Math.sqrt(n), t = S.tInv(0.975, n - 1);
      const steps = [];
      if (data) steps.push({q: 'Mean x̄', a: m, dp: 2, show: fr(S.sum(data), n)}, {q: 'SD s', a: s, dp: 2, show: `${sq(fr(fmt(S.ss(data), 2), n - 1))}`, hint: 'Σ(x − x̄)², divided by n − 1, then the square root.'});
      steps.push({q: 'Standard error SE', a: se, dp: 3, show: fr(fmt(s, 2), sq(n))},
        {q: 'Degrees of freedom', a: n - 1, dp: 0, show: `n − 1 = ${n} − 1`},
        crit(`Critical t (df = ${n - 1}, two-sided 0.05)`, t, 't'),
        {q: 'Margin of error = t × SE', a: t * se, dp: 2, show: `${fmt(t, 3)} × ${fmt(se, 3)}`},
        {q: 'Lower limit', a: m - t * se, dp: 2, show: `${fmt(m, 2)} − ${fmt(t * se, 2)}`},
        {q: 'Upper limit', a: m + t * se, dp: 2, show: `${fmt(m, 2)} + ${fmt(t * se, 2)}`});
      return {intro: data ? `The ${c[0]} ${n} ${c[1]}: <b>${list(data)}</b>. Find the 95% CI of the mean.` : `A sample of n = ${n} ${c[1]} has mean ${c[0].split(' of')[0]} x̄ = ${m} and SD s = ${s}. Find the 95% CI of the mean.`, steps,
        end: `95% CI ${fmt(m - t * se, 2)} to ${fmt(m + t * se, 2)}. Meaning: if we repeated the study many times, 95% of such intervals would contain the true mean. Bigger n → smaller SE → narrower CI.`};
    }
  });

  // ---------- logic of a test ----------
  const H = [
    ['Does a new iron supplement change mean haemoglobin compared with the known population mean of 12 g/dL?', 'Mean Hb = 12 g/dL', 'Mean Hb ≠ 12 g/dL', 'two'],
    ['Is the proportion of smokers among bus drivers different from the national 28%?', 'Proportion = 0.28', 'Proportion ≠ 0.28', 'two'],
    ['Do children in the two districts differ in mean height?', 'The two means are equal', 'The two means differ', 'two'],
    ['Is mean systolic BP lower after 8 weeks of a salt-reduction programme than before? (the study was planned only to look for a fall)', 'Mean change = 0', 'Mean change < 0', 'one']
  ];
  Bio.lesson({
    id: 'logic', title: 'The logic of a hypothesis test', seed: 1,
    lead: 'Every test follows the same five steps. Learn them once and every test in this course is the same story with a different formula.',
    when: [['1. Hypotheses', 'H₀ (null): no difference, no effect. H₁ (alternative): there is one.'], ['2. α', 'The risk of a false alarm you accept, usually 0.05.'], ['3. Test value', 'How far the data are from H₀, in standard-error units: (estimate − H₀ value) / SE.'], ['4. Compare', 'With a critical value from a table, or get the p-value: the chance of data this extreme if H₀ were true.'], ['5. Conclude', 'p < α: reject H₀ (significant). p ≥ α: do not reject H₀. This is never proof that H₀ is true.']],
    formula: `Test value = ${fr('estimate − value under H₀', 'standard error')} &nbsp;·&nbsp; Type I error (α) = rejecting a true H₀ &nbsp;·&nbsp; Type II error (β) = missing a real effect &nbsp;·&nbsp; Power = 1 − β`,
    extra: powerWidget,
    gen(lv, r) {
      const h = pick(r, H), p = pick(r, [0.003, 0.02, 0.04, 0.08, 0.21, 0.5]);
      const steps = [
        {q: h[0] + '<br>Which is the null hypothesis H₀?', choice: [h[2], h[1]], ans: 1, why: 'H₀ always states "no difference" or "equal to the known value". The test looks for evidence against it.', hint: 'The null hypothesis is the "nothing is going on" statement.'},
        {q: 'One-sided or two-sided?', choice: ['Two-sided', 'One-sided'], ans: h[3] === 'two' ? 0 : 1, why: h[3] === 'two' ? 'The question asks about a difference in either direction.' : 'It was planned in advance to look only for a fall. Decide this before seeing the data.', hint: 'Does the question allow a change in either direction?'},
        {q: `The test gives p = ${p}. Decision at α = 0.05?`, choice: ['Reject H₀', 'Do not reject H₀'], ans: p < 0.05 ? 0 : 1, why: `p = ${p} is ${p < 0.05 ? 'less' : 'not less'} than 0.05.`, hint: 'Reject when p is smaller than α.'},
        {q: p < 0.05 ? 'If H₀ were actually true, what mistake would this be?' : 'If there really is an effect, what mistake would this be?', choice: ['Type I error (false positive)', 'Type II error (false negative)'], ans: p < 0.05 ? 0 : 1, why: p < 0.05 ? 'Rejecting a true H₀ is a Type I error; its chance is α.' : 'Missing a real effect is a Type II error; its chance is β. Bigger samples mean more power and fewer Type II errors.', hint: 'Type I: finding an effect that is not there. Type II: missing one that is.'}
      ];
      if (lv !== 'e') steps.push({q: `What does p = ${p} mean?`, choice: [`If H₀ were true, data at least this extreme would occur ${fmt(p * 100, 1)}% of the time`, `There is a ${fmt(p * 100, 1)}% chance that H₀ is true`, `The effect is ${fmt(p * 100, 1)}% large`], ans: 0, why: 'A p-value is calculated assuming H₀ is true. It is not the chance that H₀ is true, and it says nothing about how big or important the effect is; use a CI for that.', hint: 'A p-value is calculated assuming H₀ is true.'});
      if (lv === 'h') steps.push({q: 'A large trial finds mean BP falls by 0.8 mmHg, p = 0.001. Best reading?', choice: ['Statistically significant but probably too small to matter clinically', 'A large, important effect', 'Not significant'], ans: 0, why: 'With a big sample, tiny effects become significant. Always look at the size of the effect and its CI, not only p.'});
      return {intro: 'Work through the five steps.', steps, end: 'Same story in every test: state H₀, choose α, compute the test value, compare, conclude in plain words.'};
    }
  });

  // ---------- one-sample t ----------
  const ONE = [['systolic BP (mmHg)', 'factory workers', 'the national mean of 120', 120, 14], ['haemoglobin (g/dL ×10)', 'adolescent girls', 'the target of 120', 120, 12], ['birth weight (×100 g)', 'babies born in a district hospital', 'the state mean of 29', 29, 4], ['fasting glucose (mg/dL)', 'office workers', 'the normal value of 95', 95, 12]];
  Bio.lesson({
    id: 'onet', title: 'One-sample t-test: your first full test', seed: 11,
    lead: 'Compare the mean of one sample with a known or target value.',
    when: [['When', 'One group, a numeric outcome, and a fixed value to compare with (a national mean, a target).'], ['Check first', 'Data roughly normal (or n ≥ 30). If very skewed with small n, use the Wilcoxon signed-rank test instead.'], ['Why t, not z?', 'σ is unknown and estimated by s, so we use t with n − 1 degrees of freedom.']],
    formula: `t = ${fr('x̄ − μ₀', 's / ' + sq('n'))} &nbsp;·&nbsp; df = n − 1`,
    gen(lv, r) {
      let c, n, a, R, tc;
      for (let k = 0; k < 60; k++) { c = pick(r, ONE); n = lv === 'e' ? 6 : lv === 'm' ? 8 : 10; a = ints(r, n, c[3] + pick(r, [-1, 1]) * int(r, 0, Math.round(c[4] * 0.9)), c[4] * (lv === 'e' ? 0.5 : 0.8)); R = S.oneT(a, c[3]); tc = S.tInv(0.975, n - 1); if (clear(R.t, tc) && R.s > 0) break; }
      return {intro: `Is the mean ${c[0]} of ${c[1]} different from ${c[2]}? Sample: <b>${list(a)}</b>.`, steps: [
        {q: 'H₀', choice: [`μ = ${c[3]}`, `μ ≠ ${c[3]}`], ans: 0, hint: 'The null hypothesis says "no difference".'},
        {q: 'Mean x̄', a: R.m, dp: 2, show: fr(S.sum(a), n)},
        {q: 'SD s', a: R.s, dp: 2, show: `${sq(fr(fmt(S.ss(a), 2), n - 1))}`, hint: 'Square the deviations from the mean, add, divide by n − 1, square root.'},
        {q: 'SE = s / √n', a: R.se, dp: 3, show: fr(fmt(R.s, 2), sq(n))},
        {q: 't', a: R.t, dp: 2, tol: Math.max(0.03, Math.abs(R.t) * 0.02), show: fr(`${fmt(R.m, 2)} − ${c[3]}`, fmt(R.se, 3))},
        {q: 'df', a: n - 1, dp: 0, show: `${n} − 1`},
        crit(`Critical t (df = ${n - 1}, two-sided α = 0.05)`, tc, 't'),
        decide(R.t, tc, 't')], end: `t(${n - 1}) = ${fmt(R.t, 2)}, p = ${fmt(R.p, 3)}. ${R.p < 0.05 ? `The mean differs from ${c[3]}.` : `No evidence that the mean differs from ${c[3]}.`}`};
    }
  });

  // ---------- pictures ----------
  function dotPlot(el) {
    let pts = [4, 6, 7, 7, 9, 10, 12];
    el.innerHTML = `<div class="bio-fig"><div class="cap"><b>Try it:</b> tap the line to add a value, tap a dot to remove it. Watch the mean (▲) and median (■).</div><svg viewBox="0 0 420 120" role="img" aria-label="Dot plot"></svg><div class="cap bio-dp"></div></div>`;
    const svg = el.querySelector('svg'), out = el.querySelector('.bio-dp'), X = v => 20 + v * 19;
    function draw() {
      const cnt = {}; let h = '<line x1="20" y1="90" x2="400" y2="90" stroke="#94a3b8"/>';
      for (let v = 0; v <= 20; v += 2) h += `<text x="${X(v)}" y="106" font-size="10" text-anchor="middle" fill="#64748b">${v}</text>`;
      pts.forEach((v, i) => { cnt[v] = (cnt[v] || 0) + 1; h += `<circle data-i="${i}" cx="${X(v)}" cy="${90 - 9 * cnt[v]}" r="4.5" fill="var(--bc)" style="cursor:pointer"/>`; });
      if (pts.length) { const m = BS.mean(pts), md = BS.median(pts); h += `<path d="M${X(m)} 96l-6 10h12z" fill="#f59e0b"/><rect x="${X(md) - 5}" y="108" width="10" height="10" fill="#0ea5e9"/>`; out.innerHTML = `n = ${pts.length} · mean <b>${fmt(m, 2)}</b> · median <b>${fmt(md, 1)}</b>${pts.length > 1 ? ` · SD <b>${fmt(BS.sd(pts), 2)}</b>` : ''}`; } else out.textContent = 'Add some values.';
      svg.innerHTML = h;
    }
    svg.addEventListener('click', e => {
      if (e.target.dataset.i != null) pts.splice(+e.target.dataset.i, 1);
      else { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const v = Math.round((p.matrixTransform(svg.getScreenCTM().inverse()).x - 20) / 19); if (v >= 0 && v <= 20 && pts.length < 40) pts.push(v); }
      draw();
    });
    draw();
  }
  function curve(svg, shade, extra) {
    const W = 420, H = 150, X = z => 210 + z * 55, Y = y => 130 - y * 280, f = z => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
    let path = '', area = '';
    for (let z = -3.8; z <= 3.8; z += 0.05) path += (path ? 'L' : 'M') + X(z).toFixed(1) + ' ' + Y(f(z)).toFixed(1);
    const [a, b] = shade; if (b > a) { area = `M${X(a)} ${Y(0)}`; for (let z = a; z <= b; z += 0.02) area += `L${X(z).toFixed(1)} ${Y(f(z)).toFixed(1)}`; area += `L${X(b)} ${Y(0)}Z`; }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `<path d="${area}" fill="var(--bc)" opacity=".35"/><path d="${path}" fill="none" stroke="var(--bc)" stroke-width="2"/><line x1="10" y1="${Y(0)}" x2="410" y2="${Y(0)}" stroke="#94a3b8"/>${[-3, -2, -1, 0, 1, 2, 3].map(z => `<text x="${X(z)}" y="145" font-size="10" text-anchor="middle" fill="#64748b">${z}</text>`).join('')}${extra || ''}`;
  }
  function normalWidget(el) {
    el.innerHTML = `<div class="bio-fig"><div class="cap"><b>Try it:</b> move z and see the area below it, the number the z table gives.</div><svg role="img" aria-label="Normal curve"></svg><input type="range" min="-3" max="3" step="0.01" value="1.96" aria-label="z"><div class="cap bio-nz"></div></div>`;
    const svg = el.querySelector('svg'), s = el.querySelector('input'), out = el.querySelector('.bio-nz');
    const draw = () => { const z = +s.value; curve(svg, [-3.8, z]); out.innerHTML = `z = <b>${fmt(z, 2)}</b> → area below = <b>${fmt(BS.normCdf(z), 4)}</b>, area above = ${fmt(1 - BS.normCdf(z), 4)}, area between −|z| and +|z| = ${fmt(2 * BS.normCdf(Math.abs(z)) - 1, 4)}`; };
    s.oninput = draw; draw();
  }
  function powerWidget(el) {
    el.innerHTML = `<div class="bio-fig"><div class="cap"><b>Try it: what gives a study power?</b> Power is the chance of detecting a real difference. Change the true difference, the SD and the sample size.</div><svg role="img" aria-label="Power"></svg>
      <label class="cap">True difference (in SD units): <b class="v1"></b><input type="range" min="0" max="1.2" step="0.05" value="0.5" data-k="d"></label>
      <label class="cap">Sample size per group n: <b class="v2"></b><input type="range" min="5" max="200" step="5" value="30" data-k="n"></label><div class="cap bio-pw"></div></div>`;
    const svg = el.querySelector('svg'), [sd, sn] = el.querySelectorAll('input'), out = el.querySelector('.bio-pw');
    const draw = () => {
      const d = +sd.value, n = +sn.value, shift = d * Math.sqrt(n / 2), zc = 1.96, pw = 1 - BS.normCdf(zc - shift) + BS.normCdf(-zc - shift);
      el.querySelector('.v1').textContent = fmt(d, 2); el.querySelector('.v2').textContent = n;
      const X = z => 210 + z * 40, Y = y => 125 - y * 250, f = (z, m) => Math.exp(-((z - m) ** 2) / 2) / Math.sqrt(2 * Math.PI);
      let p0 = '', p1 = '', a1 = `M${X(zc)} ${Y(0)}`;
      for (let z = -5; z <= 5.2; z += 0.05) { p0 += (p0 ? 'L' : 'M') + X(z).toFixed(1) + ' ' + Y(f(z, 0)).toFixed(1); }
      for (let z = Math.min(-5, shift - 4); z <= shift + 4; z += 0.05) if (X(z) > 0 && X(z) < 420) p1 += (p1 ? 'L' : 'M') + X(z).toFixed(1) + ' ' + Y(f(z, shift)).toFixed(1);
      for (let z = zc; z <= shift + 4 && X(z) < 420; z += 0.03) a1 += `L${X(z).toFixed(1)} ${Y(f(z, shift)).toFixed(1)}`; a1 += `L${Math.min(420, X(shift + 4))} ${Y(0)}Z`;
      svg.setAttribute('viewBox', '0 0 420 140');
      svg.innerHTML = `<path d="${a1}" fill="#16a34a" opacity=".3"/><path d="${p0}" fill="none" stroke="#64748b" stroke-width="2"/><path d="${p1}" fill="none" stroke="#16a34a" stroke-width="2"/><line x1="${X(zc)}" y1="10" x2="${X(zc)}" y2="${Y(0)}" stroke="#dc2626" stroke-dasharray="4 3"/><line x1="0" y1="${Y(0)}" x2="420" y2="${Y(0)}" stroke="#94a3b8"/><text x="${X(0)}" y="138" font-size="10" text-anchor="middle" fill="#64748b">if H₀ true</text><text x="${Math.min(400, X(shift))}" y="138" font-size="10" text-anchor="middle" fill="#16a34a">real effect</text><text x="${X(zc) + 4}" y="20" font-size="10" fill="#dc2626">critical 1.96</text>`;
      out.innerHTML = `Power = <b>${fmt(100 * pw, 0)}%</b> (green area). ${pw < 0.8 ? 'Under 80%: a real effect may well be missed. Add more people or look for a larger effect.' : 'At least 80%: the usual target when planning a study.'}`;
    };
    sd.oninput = sn.oninput = draw; draw();
  }
})();
