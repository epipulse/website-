/* Lessons 5–8: proportions, chi-square family (2×2, r×c, Fisher, McNemar), t-tests (pooled, Welch, paired) and one-way ANOVA. */
(function () {
  'use strict';
  const {fmt, fr, sq, table, list, int, pick, ints, crit, decide, clear} = Bio;
  const S = BS;
  const tab2 = (rows, cols, t, tot) => table(['', ...cols, ...(tot ? ['Total'] : [])], t.map((r, i) => [`<b>${rows[i]}</b>`, ...r.map(v => typeof v === 'number' ? fmt(v, Number.isInteger(v) ? 0 : 2) : v), ...(tot ? [S.sum(r)] : [])]).concat(tot ? [['<b>Total</b>', ...t[0].map((_, j) => S.sum(t.map(r => r[j]))), S.sum(t.flat())]] : []));

  // ---------- one proportion ----------
  const PR = [['households using iodised salt', 'households'], ['children fully immunised', 'children aged 12–23 months'], ['adults with hypertension', 'adults screened'], ['pregnant women with anaemia', 'pregnant women']];
  Bio.lesson({
    id: 'propci', title: 'A proportion and its 95% confidence interval', seed: 3,
    lead: 'Prevalence surveys report a percentage. The CI shows how precise it is.',
    note: 'This is the Wald interval (Indrayan eq. 12.11; Kirkwood p. 143), fine when n·p and n·(1 − p) are both at least 10. For smaller samples Indrayan recommends the Wilson interval, or the exact (Clopper–Pearson) interval when n is very small.',
    when: [['When', 'Yes/no outcome in one sample: prevalence, coverage, proportion cured.'], ['Check first', 'n·p and n·(1 − p) both at least 10, so the normal approximation works.'], ['Why', 'A survey of 200 people does not give the exact population value; the CI gives the plausible range.']],
    formula: `p = ${fr('x', 'n')} &nbsp;·&nbsp; SE = ${sq(fr('p(1 − p)', 'n'))} &nbsp;·&nbsp; 95% CI = p ± 1.96 × SE`,
    gen(lv, r) {
      const c = pick(r, PR), n = lv === 'e' ? pick(r, [100, 200, 400]) : int(r, 120, 600), x = Math.round(n * int(r, 15, 75) / 100), R = S.propCI(x, n);
      const steps = [{q: 'Proportion p', a: R.p, dp: 3, tol: 0.002, show: fr(x, n)}, {q: 'SE', a: R.se, dp: 4, tol: 0.0006, show: sq(fr(`${fmt(R.p, 3)} × ${fmt(1 - R.p, 3)}`, n)), hint: 'Multiply p by (1 − p), divide by n, then take the square root.'},
        {q: 'Margin = 1.96 × SE', a: 1.96 * R.se, dp: 4, tol: 0.0012, show: `1.96 × ${fmt(R.se, 4)}`}, {q: 'Lower limit (as a %)', a: 100 * R.lo, dp: 1, tol: 0.2, show: `(${fmt(R.p, 3)} − ${fmt(1.96 * R.se, 4)}) × 100`}, {q: 'Upper limit (as a %)', a: 100 * R.hi, dp: 1, tol: 0.2, show: `(${fmt(R.p, 3)} + ${fmt(1.96 * R.se, 4)}) × 100`}];
      if (lv === 'h') steps.push({q: 'To halve the width of this CI, the sample size must be…', choice: ['doubled', 'made 4 times bigger', 'halved'], ans: 1, why: 'SE depends on 1/√n, so halving SE needs 4 × n.'});
      return {intro: `In a survey, ${x} of ${n} ${c[1]} were ${c[0].split(' ').slice(1).join(' ') ? c[0] : c[0]}. Estimate the proportion ${c[0]} with a 95% CI.`, steps, end: `${fmt(100 * R.p, 1)}% (95% CI ${fmt(100 * R.lo, 1)}% to ${fmt(100 * R.hi, 1)}%).`};
    }
  });

  // ---------- two proportions ----------
  Bio.lesson({
    id: 'twoprop', title: 'Comparing two proportions (z-test)', seed: 5,
    lead: 'Is the proportion the same in two groups? The z-test and the 2×2 chi-square give the same answer (z² = χ²).',
    when: [['When', 'Yes/no outcome in two independent groups: cure rate with drug A vs B, prevalence in urban vs rural.'], ['Check first', 'At least 5 expected in each cell; otherwise use Fisher\'s exact test.'], ['Why pooled p?', 'Under H₀ both groups share one proportion, so we estimate it from both groups together.']],
    formula: `p̂ = ${fr('x₁ + x₂', 'n₁ + n₂')} &nbsp;·&nbsp; SE = ${sq('p̂(1 − p̂)(1/n₁ + 1/n₂)')} &nbsp;·&nbsp; z = ${fr('p₁ − p₂', 'SE')}`,
    gen(lv, r) {
      let n1, n2, x1, x2, R;
      for (let k = 0; k < 80; k++) { n1 = lv === 'e' ? 100 : int(r, 60, 250); n2 = lv === 'e' ? 100 : int(r, 60, 250); const base = int(r, 20, 60) / 100; x1 = Math.round(n1 * base); x2 = Math.round(n2 * Math.min(0.9, base + pick(r, [-1, 1]) * int(r, 3, 20) / 100)); R = S.twoProp(x1, n1, x2, n2); if (clear(R.z, 1.96)) break; }
      return {intro: `Cured: drug A ${x1}/${n1}, drug B ${x2}/${n2}. Do the cure rates differ?`, steps: [
        {q: 'p₁ (drug A)', a: R.p1, dp: 3, tol: 0.002, show: fr(x1, n1)}, {q: 'p₂ (drug B)', a: R.p2, dp: 3, tol: 0.002, show: fr(x2, n2)},
        {q: 'Pooled p̂', a: R.pp, dp: 3, tol: 0.002, show: fr(`${x1} + ${x2}`, `${n1} + ${n2}`)},
        {q: 'SE', a: R.se, dp: 4, tol: 0.001, show: sq(`${fmt(R.pp, 3)} × ${fmt(1 - R.pp, 3)} × (${fr(1, n1)} + ${fr(1, n2)})`)},
        {q: 'z', a: R.z, dp: 2, tol: Math.max(0.05, Math.abs(R.z) * 0.03), show: fr(`${fmt(R.p1, 3)} − ${fmt(R.p2, 3)}`, fmt(R.se, 4))},
        {q: 'Critical z (two-sided α = 0.05)', a: 1.96, dp: 2, tol: 0.01, show: 'Always 1.96 for a two-sided 5% test.'},
        decide(R.z, 1.96, 'z')], end: `z = ${fmt(R.z, 2)}, p = ${fmt(R.p, 3)}. Difference in cure rates ${fmt(100 * (R.p1 - R.p2), 1)} percentage points.`};
    }
  });

  // ---------- chi-square 2×2 ----------
  const C2 = [['Smoker', 'Non-smoker', 'Lung disease', 'No disease'], ['Vaccinated', 'Not vaccinated', 'Got measles', 'Did not'], ['Urban', 'Rural', 'Obese', 'Not obese'], ['Bed net', 'No bed net', 'Malaria', 'No malaria']];
  Bio.lesson({
    id: 'chi2', title: 'Chi-square test for a 2×2 table', seed: 2,
    lead: 'The workhorse of epidemiology: is there an association between exposure and disease?',
    note: 'Table layout follows Gordis: exposure in rows (exposed on top), disease in columns (disease on the left), so a = exposed with disease. Indrayan sets the table the other way round (outcome in rows), which swaps b and c; check the layout before using a formula. Yates\' correction (hard level): Kirkwood offers it, mainly when N < 40; Indrayan does not use it for independent samples because it can be too conservative.',
    when: [['When', 'Two categorical variables, independent people (each person counted once).'], ['Check first', 'Indrayan: every expected count ≥ 5. Kirkwood (Cochran): chi-square is fine if N > 40; use Fisher\'s exact test if N < 20, or if N is 20–40 and the smallest expected count is below 5.'], ['Idea', 'Expected = what we would see if there were no association. Big gaps between observed and expected → large χ².']],
    formula: `E = ${fr('row total × column total', 'grand total')} &nbsp;·&nbsp; χ² = Σ ${fr('(O − E)²', 'E')} &nbsp;·&nbsp; Yates: Σ ${fr('(|O − E| − 0.5)²', 'E')} &nbsp;·&nbsp; df = (r − 1)(c − 1) = 1`,
    gen(lv, r) {
      let t, R, y = lv === 'h', lab = pick(r, C2), c0 = S.chi2Inv(0.95, 1);
      for (let k = 0; k < 100; k++) { const n1 = lv === 'e' ? int(r, 4, 8) * 10 : int(r, 30, 120), n2 = lv === 'e' ? int(r, 4, 8) * 10 : int(r, 30, 120), p1 = int(r, 15, 60) / 100, p2 = Math.min(0.9, p1 + pick(r, [-1, 1]) * int(r, 0, 30) / 100); const a = Math.round(n1 * p1), c = Math.round(n2 * p2); t = [[a, n1 - a], [c, n2 - c]]; if (t.flat().some(v => v < 1)) continue; R = S.chiSq(t, y); if (Math.min(...R.E.flat()) >= 5 && clear(R.x2, c0)) break; }
      const cell = (i, j) => `(${fmt(Math.abs(t[i][j] - R.E[i][j]) - (y ? 0.5 : 0), 2)})² / ${fmt(R.E[i][j], 2)}`;
      const names = ['a (top left)', 'b (top right)', 'c (bottom left)', 'd (bottom right)'];
      return {intro: `${tab2([lab[0], lab[1]], [lab[2], lab[3]], t, true)}Is ${lab[2].toLowerCase()} associated with ${lab[0].toLowerCase()} status?${y ? ' Use Yates\' correction.' : ''}`, steps: [
        ...[0, 1, 2, 3].map(k => { const i = k >> 1, j = k & 1; return {q: `Expected count for cell ${names[k]}`, a: R.E[i][j], dp: 2, show: fr(`${R.R[i]} × ${R.C[j]}`, R.N), hint: 'Row total × column total ÷ grand total.'}; }),
        ...[0, 1, 2, 3].map(k => { const i = k >> 1, j = k & 1; return {q: `${y ? '(|O − E| − 0.5)²/E' : '(O − E)²/E'} for cell ${names[k]}`, a: R.parts[i][j], dp: 3, tol: Math.max(0.01, R.parts[i][j] * 0.03), show: cell(i, j)}; }),
        {q: 'χ² (add the four)', a: R.x2, dp: 2, tol: Math.max(0.03, R.x2 * 0.02), show: R.parts.flat().map(v => fmt(v, 3)).join(' + ')},
        {q: 'df', a: 1, dp: 0, show: '(2 − 1)(2 − 1)'}, crit('Critical χ² (df = 1, α = 0.05)', c0, 'chi'), decide(R.x2, c0, 'χ²')],
        end: `χ²(1) = ${fmt(R.x2, 2)}, p = ${fmt(R.p, 3)}. ${R.p < 0.05 ? 'There is an association.' : 'No evidence of an association.'} Chi-square tells you whether there is an association, not how strong: report the relative risk or odds ratio too.`};
    }
  });

  // ---------- chi-square r×c ----------
  Bio.lesson({
    id: 'chirc', title: 'Chi-square test for bigger tables (r × c)', seed: 8,
    lead: 'Same idea with more rows or columns, for example education level (3 groups) against a yes/no outcome.',
    when: [['When', 'Two categorical variables with more than 2 categories in either.'], ['Check first', 'No expected count below 1 and no more than 20% below 5 (Cochran\'s rule). Otherwise merge categories.'], ['After', 'A significant result says the groups differ somewhere; look at the table to see where.']],
    formula: `E = ${fr('row total × column total', 'N')} &nbsp;·&nbsp; χ² = Σ ${fr('(O − E)²', 'E')} over all cells &nbsp;·&nbsp; df = (r − 1)(c − 1)`,
    gen(lv, r) {
      const cols = lv === 'h' ? ['Primary', 'Secondary', 'Graduate'] : ['Primary', 'Secondary', 'Graduate'], rows = lv === 'h' ? ['Good', 'Average', 'Poor'] : ['Aware', 'Not aware'];
      let t, R, c0;
      for (let k = 0; k < 100; k++) { t = rows.map(() => cols.map(() => int(r, lv === 'e' ? 10 : 8, lv === 'e' ? 40 : 60))); R = S.chiSq(t); c0 = S.chi2Inv(0.95, R.df); if (Math.min(...R.E.flat()) >= 5 && clear(R.x2, c0)) break; }
      const steps = [{q: 'Expected count, first row, first column', a: R.E[0][0], dp: 2, show: fr(`${R.R[0]} × ${R.C[0]}`, R.N)}, {q: 'Expected count, last row, last column', a: R.E[rows.length - 1][2], dp: 2, show: fr(`${R.R[rows.length - 1]} × ${R.C[2]}`, R.N)},
        {q: 'χ² (sum of (O − E)²/E over all cells)', a: R.x2, dp: 2, tol: Math.max(0.05, R.x2 * 0.02), show: 'Expected counts:' + tab2(rows, cols, R.E.map(rr => rr.map(v => +v.toFixed(2)))) + 'Each (O − E)²/E:' + tab2(rows, cols, R.parts.map(rr => rr.map(v => +v.toFixed(3)))), hint: 'Work out E for every cell, then (O − E)²/E for each, and add them all.'},
        {q: 'df', a: R.df, dp: 0, show: `(${rows.length} − 1)(${cols.length} − 1)`}, crit(`Critical χ² (df = ${R.df}, α = 0.05)`, c0, 'chi'), decide(R.x2, c0, 'χ²')];
      return {intro: `Health awareness by education:${tab2(rows, cols, t, true)}`, steps, end: `χ²(${R.df}) = ${fmt(R.x2, 2)}, p = ${fmt(R.p, 3)}.`};
    }
  });

  // ---------- Fisher ----------
  const lf = n => { let s = 1; for (let i = 2; i <= n; i++) s *= i; return s; };
  Bio.lesson({
    id: 'fisher', title: 'Fisher\'s exact test', seed: 4,
    lead: 'For small 2×2 tables, where expected counts are below 5 and chi-square is not reliable.',
    note: 'Two-sided p here adds every table no more likely than the one observed (Kirkwood\'s approach I, p. 170). Kirkwood also allows doubling the one-tail p; Indrayan (p. 327) doubles only when margins are symmetric and otherwise adds the two tails. The answers are usually close.',
    when: [['When', '2×2 table with any expected count below 5 (small studies, rare outcomes).'], ['Idea', 'Keep the row and column totals fixed and list every table that could have happened. Add the probabilities of the tables as unlikely as, or less likely than, yours.'], ['Why exact', 'No approximation: the probabilities come straight from counting (the hypergeometric distribution).']],
    formula: `P(table) = ${fr('(a+b)! (c+d)! (a+c)! (b+d)!', 'N! a! b! c! d!')} &nbsp;·&nbsp; p = sum of P for all tables with P ≤ P(observed)`,
    gen(lv, r) {
      let a, b, c, d, R;
      for (let k = 0; k < 100; k++) { a = int(r, 0, 6); b = int(r, 1, 7); c = int(r, 1, 7); d = int(r, 0, 6); const n = a + b + c + d; if (n < 8 || n > (lv === 'e' ? 12 : lv === 'm' ? 15 : 18)) continue; R = S.fisher2x2(a, b, c, d); if (Math.abs(R.p - 0.05) > 0.01) break; }
      const n = a + b + c + d, r1 = a + b, c1 = a + c;
      return {intro: `${tab2(['Treated', 'Control'], ['Improved', 'Not improved'], [[a, b], [c, d]], true)}`, steps: [
        {q: 'Probability of this exact table P(observed)', a: R.p0, dp: 4, tol: Math.max(0.0006, R.p0 * 0.01), show: fr(`${r1}! × ${c + d}! × ${c1}! × ${b + d}!`, `${n}! × ${a}! × ${b}! × ${c}! × ${d}!`) + ` = ${fr(lf(r1) * lf(c + d) * lf(c1) * lf(b + d), lf(n) * lf(a) * lf(b) * lf(c) * lf(d))}`, hint: 'Remember 0! = 1. Cancel factorials before multiplying.'},
        {q: 'Two-sided p: add P of every table with P ≤ P(observed)', a: R.p, dp: 4, tol: Math.max(0.001, R.p * 0.01), show: 'All possible tables with the same totals (a = top-left count):' + table(['a', 'b', 'c', 'd', 'P', 'Counted?'], R.all.map(([x, q]) => [x, r1 - x, c1 - x, n - r1 - c1 + x, fmt(q, 4), q <= R.p0 * (1 + 1e-7) ? '✓' : ''])), hint: 'Change a from its smallest to largest possible value, keeping the totals fixed, and work out P each time.'},
        {q: 'Decision at α = 0.05', choice: ['Reject H₀: significant', 'Do not reject H₀: not significant'], ans: R.p < 0.05 ? 0 : 1, why: `p = ${fmt(R.p, 4)} is ${R.p < 0.05 ? 'below' : 'not below'} 0.05.`}], end: `Fisher's exact p = ${fmt(R.p, 4)}.`};
    }
  });

  // ---------- McNemar ----------
  Bio.lesson({
    id: 'mcnemar', title: 'McNemar\'s test for paired yes/no data', seed: 6,
    lead: 'The same people measured twice (before and after), or matched pairs in a case-control study.',
    note: 'With the −1 continuity correction, as in Indrayan (eq. 13.12). Kirkwood (p. 218) uses (b − c)²/(b + c) without it. For b + c below 10, use the exact binomial test. The matched odds ratio is b/c (Gordis p. 252).',
    when: [['When', 'Paired or matched yes/no outcomes: positive before vs after training, two tests on the same patients.'], ['Idea', 'Pairs that agree tell us nothing about change. Only the discordant pairs (b and c) count.'], ['Check first', 'b + c at least 10 for the chi-square version; otherwise use the exact binomial version.']],
    formula: `χ² = ${fr('(|b − c| − 1)²', 'b + c')} (with continuity correction) &nbsp;·&nbsp; df = 1`,
    gen(lv, r) {
      let b, c, R, c0 = S.chi2Inv(0.95, 1);
      for (let k = 0; k < 80; k++) { b = int(r, 3, lv === 'e' ? 20 : 40); c = int(r, 3, lv === 'e' ? 20 : 40); R = S.mcnemar(b, c, true); if (b + c >= 10 && clear(R.x2, c0)) break; }
      const a = int(r, 20, 60), d = int(r, 20, 60);
      return {intro: `Health workers' knowledge (pass/fail) before and after training:${tab2(['Before: pass', 'Before: fail'], ['After: pass', 'After: fail'], [[a, b], [c, d]], false)}`, steps: [
        {q: 'Which cells are used?', choice: ['b and c (the pairs that changed)', 'a and d', 'all four'], ans: 0, why: 'Pairs that stayed the same give no information about change.'},
        {q: 'χ² with continuity correction', a: R.x2, dp: 2, tol: Math.max(0.03, R.x2 * 0.02), show: fr(`(|${b} − ${c}| − 1)²`, `${b} + ${c}`)},
        crit('Critical χ² (df = 1, α = 0.05)', c0, 'chi'), decide(R.x2, c0, 'χ²')], end: `χ²(1) = ${fmt(R.x2, 2)}, p = ${fmt(R.p, 3)}. ${c > b ? 'More people moved from fail to pass than the other way.' : 'More people moved from pass to fail.'}`};
    }
  });

  // ---------- t-tests ----------
  const G2 = [['birth weight (×100 g)', 'mothers who had iron supplements', 'mothers who did not', 29, 4], ['systolic BP (mmHg)', 'salt-reduction group', 'usual-diet group', 130, 12], ['haemoglobin (g/dL ×10)', 'girls in school A', 'girls in school B', 115, 10], ['fasting glucose (mg/dL)', 'yoga group', 'control group', 110, 14]];
  const sumStats = (a, lab) => `${lab[0].toUpperCase() + lab.slice(1)}: <b>${list(a)}</b>`;
  Bio.lesson({
    id: 'tind', title: 'Independent two-sample t-test (pooled variance)', seed: 12,
    lead: 'Compare the means of two separate groups.',
    when: [['When', 'Numeric outcome, two independent groups (different people in each).'], ['Check first', 'Roughly normal in each group (or large samples), and similar SDs (the larger SD less than about twice the smaller). If SDs differ, use Welch\'s test. If skewed with small n, use Mann-Whitney.'], ['Why pool?', 'If both groups share one true SD, combining them gives a better estimate of it.']],
    formula: `s<sub>p</sub>² = ${fr('(n₁ − 1)s₁² + (n₂ − 1)s₂²', 'n₁ + n₂ − 2')} &nbsp;·&nbsp; SE = ${sq('s<sub>p</sub>² (1/n₁ + 1/n₂)')} &nbsp;·&nbsp; t = ${fr('x̄₁ − x̄₂', 'SE')} &nbsp;·&nbsp; df = n₁ + n₂ − 2`,
    gen(lv, r) {
      let c, a, b, R, tc;
      for (let k = 0; k < 80; k++) { c = pick(r, G2); const n1 = lv === 'e' ? 5 : lv === 'm' ? 7 : int(r, 8, 10), n2 = lv === 'e' ? 5 : lv === 'm' ? 6 : int(r, 7, 10); a = ints(r, n1, c[3] + int(r, -1, 1) * c[4] * 0.6, c[4] * 0.7); b = ints(r, n2, c[3], c[4] * 0.7); R = S.pooledT(a, b); tc = S.tInv(0.975, R.df); if (clear(R.t, tc) && Math.max(R.v1, R.v2) < 4 * Math.min(R.v1, R.v2)) break; }
      return {intro: `Mean ${c[0]}. ${sumStats(a, c[1])}. ${sumStats(b, c[2])}.`, steps: [
        {q: 'x̄₁', a: R.m1, dp: 2, show: fr(S.sum(a), R.n1)}, {q: 'x̄₂', a: R.m2, dp: 2, show: fr(S.sum(b), R.n2)},
        {q: 's₁² (variance of group 1)', a: R.v1, dp: 2, show: fr(fmt(S.ss(a), 2), R.n1 - 1)}, {q: 's₂²', a: R.v2, dp: 2, show: fr(fmt(S.ss(b), 2), R.n2 - 1)},
        {q: 'Pooled variance s<sub>p</sub>²', a: R.sp2, dp: 2, show: fr(`${R.n1 - 1} × ${fmt(R.v1, 2)} + ${R.n2 - 1} × ${fmt(R.v2, 2)}`, `${R.n1} + ${R.n2} − 2`)},
        {q: 'SE of the difference', a: R.se, dp: 3, show: sq(`${fmt(R.sp2, 2)} × (${fr(1, R.n1)} + ${fr(1, R.n2)})`)},
        {q: 't', a: R.t, dp: 2, tol: Math.max(0.04, Math.abs(R.t) * 0.02), show: fr(`${fmt(R.m1, 2)} − ${fmt(R.m2, 2)}`, fmt(R.se, 3))},
        {q: 'df', a: R.df, dp: 0, show: `${R.n1} + ${R.n2} − 2`}, crit(`Critical t (df = ${R.df}, two-sided 0.05)`, tc, 't'), decide(R.t, tc, 't')],
        end: `t(${R.df}) = ${fmt(R.t, 2)}, p = ${fmt(R.p, 3)}. Mean difference ${fmt(R.m1 - R.m2, 2)}, 95% CI ${fmt(R.m1 - R.m2 - tc * R.se, 2)} to ${fmt(R.m1 - R.m2 + tc * R.se, 2)}.`};
    }
  });
  Bio.lesson({
    id: 'welch', title: 'Welch\'s t-test (unequal variances)', seed: 13,
    lead: 'When the two groups have clearly different spreads, do not pool them.',
    when: [['When', 'Two independent groups, numeric outcome, SDs clearly different (or unequal sizes with different SDs).'], ['Idea', 'Each group keeps its own variance; the degrees of freedom are reduced with the Welch–Satterthwaite formula.'], ['Tip', 'Many statisticians use Welch by default: it loses almost nothing when variances are equal.']],
    formula: `SE = ${sq('s₁²/n₁ + s₂²/n₂')} &nbsp;·&nbsp; t = ${fr('x̄₁ − x̄₂', 'SE')} &nbsp;·&nbsp; df = ${fr('(s₁²/n₁ + s₂²/n₂)²', '(s₁²/n₁)²/(n₁−1) + (s₂²/n₂)²/(n₂−1)')}`,
    gen(lv, r) {
      let c, a, b, R, tc;
      for (let k = 0; k < 80; k++) { c = pick(r, G2); const n1 = lv === 'e' ? 6 : int(r, 6, 10), n2 = lv === 'e' ? 6 : int(r, 6, 10); a = ints(r, n1, c[3] + pick(r, [-1, 1]) * c[4] * 0.8, c[4] * 0.4); b = ints(r, n2, c[3], c[4] * 1.4); R = S.welchT(a, b); tc = S.tInv(0.975, Math.floor(R.df)); if (clear(R.t, tc) && R.v1 > 0) break; }
      return {intro: `Mean ${c[0]}. ${sumStats(a, c[1])}. ${sumStats(b, c[2])}.`, steps: [
        {q: 'x̄₁', a: R.m1, dp: 2, show: fr(S.sum(a), R.n1)}, {q: 'x̄₂', a: R.m2, dp: 2, show: fr(S.sum(b), R.n2)},
        {q: 's₁²/n₁', a: R.q1, dp: 3, show: fr(fmt(R.v1, 2), R.n1)}, {q: 's₂²/n₂', a: R.q2, dp: 3, show: fr(fmt(R.v2, 2), R.n2)},
        {q: 'SE', a: R.se, dp: 3, show: sq(`${fmt(R.q1, 3)} + ${fmt(R.q2, 3)}`)}, {q: 't', a: R.t, dp: 2, tol: Math.max(0.04, Math.abs(R.t) * 0.02), show: fr(`${fmt(R.m1, 2)} − ${fmt(R.m2, 2)}`, fmt(R.se, 3))},
        {q: 'Welch df', a: R.df, dp: 1, tol: Math.max(0.3, R.df * 0.03), show: fr(`(${fmt(R.q1, 3)} + ${fmt(R.q2, 3)})²`, `${fmt(R.q1, 3)}²/${R.n1 - 1} + ${fmt(R.q2, 3)}²/${R.n2 - 1}`)},
        crit(`Critical t (round df down to ${Math.floor(R.df)})`, tc, 't'), decide(R.t, tc, 't')], end: `Welch t(${fmt(R.df, 1)}) = ${fmt(R.t, 2)}, p = ${fmt(R.p, 3)}.`};
    }
  });
  Bio.lesson({
    id: 'paired', title: 'Paired t-test', seed: 14,
    lead: 'The same people measured twice, or matched pairs. Work with the differences.',
    when: [['When', 'Before/after on the same people, two eyes of one person, matched pairs.'], ['Why not the independent test?', 'Pairing removes the person-to-person variation, so the test is much more sensitive. Using an independent test on paired data is a classic mistake.'], ['Check first', 'The differences are roughly normal. If not (small n), use the Wilcoxon signed-rank test.']],
    formula: `d = before − after &nbsp;·&nbsp; t = ${fr('d̄', 's<sub>d</sub> / ' + sq('n'))} &nbsp;·&nbsp; df = n − 1`,
    gen(lv, r) {
      let a, b, R, tc; const n = lv === 'e' ? 5 : lv === 'm' ? 7 : 10;
      for (let k = 0; k < 80; k++) { a = ints(r, n, 140, 12); const eff = pick(r, [0, 3, 5, 8]); b = a.map(x => x - eff + int(r, -6, 6)); R = S.pairedT(a, b); tc = S.tInv(0.975, n - 1); if (R.s > 0 && clear(R.t, tc)) break; }
      return {intro: `Systolic BP (mmHg) before and after 8 weeks of a walking programme:${table(['Person', ...a.map((_, i) => i + 1)], [['Before', ...a], ['After', ...b]])}`, steps: [
        {q: 'Differences d = before − after (add them): Σd', a: S.sum(R.d), dp: 0, show: R.d.join(' + ')}, {q: 'Mean difference d̄', a: R.m, dp: 2, show: fr(S.sum(R.d), n)},
        {q: 'SD of the differences s<sub>d</sub>', a: R.s, dp: 2, show: sq(fr(fmt(S.ss(R.d), 2), n - 1))}, {q: 'SE = s<sub>d</sub>/√n', a: R.se, dp: 3, show: fr(fmt(R.s, 2), sq(n))},
        {q: 't', a: R.t, dp: 2, tol: Math.max(0.04, Math.abs(R.t) * 0.02), show: fr(fmt(R.m, 2), fmt(R.se, 3))}, {q: 'df', a: n - 1, dp: 0, show: `${n} − 1`},
        crit(`Critical t (df = ${n - 1}, two-sided 0.05)`, tc, 't'), decide(R.t, tc, 't')], end: `Paired t(${n - 1}) = ${fmt(R.t, 2)}, p = ${fmt(R.p, 3)}. Mean fall ${fmt(R.m, 1)} mmHg.`};
    }
  });

  // ---------- one-way ANOVA ----------
  Bio.lesson({
    id: 'anova', title: 'One-way ANOVA', seed: 21,
    lead: 'Compare the means of three or more groups in one test.',
    when: [['When', 'Numeric outcome, three or more independent groups (for example three diets).'], ['Why not several t-tests?', 'Each test has a 5% false-alarm risk; with 3 groups and 3 tests the overall risk rises to about 14%. ANOVA keeps it at 5%.'], ['Check first', 'Roughly normal in each group, similar SDs. If not, use Kruskal-Wallis. A significant F says "some means differ"; post-hoc tests (Tukey, Bonferroni) say which.']],
    formula: `SSB = Σ nᵢ(x̄ᵢ − x̄)² &nbsp;·&nbsp; SSW = Σ Σ (x − x̄ᵢ)² &nbsp;·&nbsp; MSB = ${fr('SSB', 'k − 1')} &nbsp;·&nbsp; MSW = ${fr('SSW', 'N − k')} &nbsp;·&nbsp; F = ${fr('MSB', 'MSW')}`,
    gen(lv, r) {
      let g, R, fc; const n = lv === 'e' ? 4 : lv === 'm' ? 5 : 6;
      for (let k = 0; k < 80; k++) { const base = int(r, 20, 40), d = pick(r, [0, 2, 4, 6]); g = [ints(r, n, base, 3, 1), ints(r, n, base + d, 3, 1), ints(r, lv === 'h' ? n - 1 : n, base + d / 2, 3, 1)]; R = S.anova1(g); fc = S.fInv(0.95, R.dfb, R.dfw); if (R.msw > 0 && clear(R.F, fc)) break; }
      const m = g.map(S.mean), names = ['Diet A', 'Diet B', 'Diet C'];
      return {intro: `Weight loss (kg ×10) on three diets:${table(['Group', 'Values'], g.map((x, i) => [names[i], list(x)]))}`, steps: [
        ...g.map((x, i) => ({q: `Mean of ${names[i]}`, a: m[i], dp: 2, show: fr(S.sum(x), x.length)})),
        {q: 'Grand mean x̄ (all values together)', a: R.G, dp: 2, show: fr(S.sum(g.flat()), R.N)},
        {q: 'SSB (between groups)', a: R.ssb, dp: 2, tol: Math.max(0.1, R.ssb * 0.02), show: g.map((x, i) => `${x.length}(${fmt(m[i], 2)} − ${fmt(R.G, 2)})²`).join(' + '), hint: 'For each group: its size × (group mean − grand mean)², then add.'},
        {q: 'SSW (within groups)', a: R.ssw, dp: 2, tol: Math.max(0.1, R.ssw * 0.02), show: g.map((x, i) => fmt(S.ss(x), 2)).join(' + ') + ' (each group\'s Σ(x − group mean)²)', hint: 'Within each group, square each value\'s distance from its own group mean; add over all groups.'},
        {q: 'df between = k − 1', a: R.dfb, dp: 0, show: '3 − 1'}, {q: 'df within = N − k', a: R.dfw, dp: 0, show: `${R.N} − 3`},
        {q: 'MSB', a: R.msb, dp: 2, tol: Math.max(0.05, R.msb * 0.02), show: fr(fmt(R.ssb, 2), R.dfb)}, {q: 'MSW', a: R.msw, dp: 2, tol: Math.max(0.05, R.msw * 0.02), show: fr(fmt(R.ssw, 2), R.dfw)},
        {q: 'F', a: R.F, dp: 2, tol: Math.max(0.05, R.F * 0.03), show: fr(fmt(R.msb, 2), fmt(R.msw, 2))},
        crit(`Critical F (${R.dfb}, ${R.dfw}) at α = 0.05`, fc, 'F'), decide(R.F, fc, 'F')],
        end: `ANOVA table:${table(['Source', 'SS', 'df', 'MS', 'F'], [['Between', fmt(R.ssb, 2), R.dfb, fmt(R.msb, 2), fmt(R.F, 2)], ['Within', fmt(R.ssw, 2), R.dfw, fmt(R.msw, 2), ''], ['Total', fmt(R.sst, 2), R.N - 1, '', '']])}Check: SSB + SSW = SST. p = ${fmt(R.p, 3)}.`};
    }
  });
})();
