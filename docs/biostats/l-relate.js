/* Lessons 9–10: rank (non-parametric) tests and correlation. */
(function () {
  'use strict';
  const {fmt, fr, sq, table, list, int, pick, ints, crit, decide, clear} = Bio;
  const S = BS;
  const rk = v => Number.isInteger(v) ? String(v) : fmt(v, 1);
  const NOTE = 'How the textbooks write it: Indrayan and Kirkwood use the rank sum of the smaller group (W or T) with exact tables for small samples (Indrayan Table 15.8 for n up to 9) and a normal approximation for larger ones; U = W − n₁(n₁ + 1)/2 gives the same z. For the signed-rank test, Indrayan uses the sum of positive ranks, Kirkwood the smaller of the two sums; the size of z is the same. Hand method without the tie correction. Software adds a small correction when values are tied, so its p-value may differ slightly. For very small samples, exact tables of critical values are preferred to the normal approximation.';

  Bio.lesson({
    id: 'mw', title: 'Mann-Whitney U test', seed: 31, note: NOTE,
    lead: 'The rank-based version of the independent t-test, for skewed data or small samples.',
    when: [['When', 'Two independent groups; numeric or ordinal outcome that is skewed (hospital stay, pain scores) or with small n.'], ['Idea', 'Rank all values together. If one group tends to have higher values, its ranks will be higher.'], ['Trade-off', 'Makes no normality assumption; slightly less powerful than the t-test when data really are normal.']],
    formula: `U₁ = R₁ − ${fr('n₁(n₁ + 1)', 2)} &nbsp;·&nbsp; U₂ = n₁n₂ − U₁ &nbsp;·&nbsp; U = smaller of U₁, U₂ &nbsp;·&nbsp; z = ${fr('U − n₁n₂/2', sq('n₁n₂(n₁ + n₂ + 1)/12'))}`,
    gen(lv, r) {
      let a, b, R; const n1 = lv === 'e' ? 5 : lv === 'm' ? 6 : 8, n2 = lv === 'e' ? 5 : lv === 'm' ? 7 : 9;     // ward A is the smaller group, so R₁ is the textbooks' rank sum W
      for (let k = 0; k < 80; k++) { const d = pick(r, [0, 2, 4]); a = ints(r, n1, 6 + d, 3, 1); b = ints(r, n2, 6, 3, 1); R = S.mannWhitney(a, b); if (clear(R.z, 1.96)) break; }
      const all = a.map(v => [v, 'A']).concat(b.map(v => [v, 'B']));
      return {intro: `Days in hospital. Ward A: <b>${list(a)}</b>. Ward B: <b>${list(b)}</b>.`, steps: [
        {q: 'Rank all values together (ties get the average rank). Sum of ranks for ward A: R₁', a: R.R1, dp: 1, tol: 0.01, show: table(['Value', 'Ward', 'Rank'], all.map((x, i) => [x[0], x[1], rk(R.r[i])]).sort((p, q) => p[0] - q[0])), hint: 'Sort all values, number them 1, 2, 3…, give tied values the average of their positions, then add ward A\'s ranks.'},
        {q: 'Rank-sum statistic W = R₁ (smaller group). Its mean under H₀ = n₁(n₁ + n₂ + 1)/2', a: n1 * (n1 + n2 + 1) / 2, dp: 1, tol: 0.01, show: fr(`${n1}(${n1} + ${n2} + 1)`, 2), why: 'W far from this mean suggests the groups differ. For small samples compare W with the exact table; here we go on to U and z.'},
        {q: 'U₁', a: R.U1, dp: 1, tol: 0.01, show: `${rk(R.R1)} − ${fr(`${n1} × ${n1 + 1}`, 2)}`}, {q: 'U₂ = n₁n₂ − U₁', a: R.U2, dp: 1, tol: 0.01, show: `${n1 * n2} − ${rk(R.U1)}`},
        {q: 'U (the smaller)', a: R.U, dp: 1, tol: 0.01, show: `min(${rk(R.U1)}, ${rk(R.U2)})`},
        {q: 'Mean of U under H₀ = n₁n₂/2', a: R.mu, dp: 1, show: fr(n1 * n2, 2)}, {q: 'SD of U', a: R.sigma, dp: 3, show: sq(fr(`${n1} × ${n2} × ${n1 + n2 + 1}`, 12))},
        {q: 'z', a: R.z, dp: 2, tol: Math.max(0.03, Math.abs(R.z) * 0.02), show: fr(`${rk(R.U)} − ${rk(R.mu)}`, fmt(R.sigma, 3))}, decide(R.z, 1.96, 'z')],
        end: `U = ${rk(R.U)}, z = ${fmt(R.z, 2)}, p ≈ ${fmt(R.p, 3)}. Report medians of each group with the result.`};
    }
  });

  Bio.lesson({
    id: 'wilcoxon', title: 'Wilcoxon signed-rank test', seed: 32, note: NOTE,
    lead: 'The rank-based version of the paired t-test.',
    when: [['When', 'Paired data (before/after, matched pairs) where the differences are skewed or n is small.'], ['Idea', 'Rank the sizes of the differences, then give each rank the sign of its difference. If there is no change, positive and negative ranks should balance.'], ['Rule', 'Drop zero differences and reduce n.']],
    formula: `W = smaller of W₊ and W₋ &nbsp;·&nbsp; mean = ${fr('n(n + 1)', 4)} &nbsp;·&nbsp; SD = ${sq(fr('n(n + 1)(2n + 1)', 24))} &nbsp;·&nbsp; z = ${fr('W − mean', 'SD')}`,
    gen(lv, r) {
      let a, b, R; const n = lv === 'e' ? 6 : lv === 'm' ? 8 : 11;
      for (let k = 0; k < 80; k++) { a = ints(r, n, 7, 2, 1); const e = pick(r, [0, 1, 2]); b = a.map(x => Math.max(0, x - e + int(r, -2, 2))); R = S.wilcoxon(a, b); if (R.n >= 5 && clear(R.z, 1.96)) break; }
      const d = a.map((x, i) => x - b[i]);
      return {intro: `Pain score (0–10) before and after physiotherapy:${table(['Patient', ...a.map((_, i) => i + 1)], [['Before', ...a], ['After', ...b]])}`, steps: [
        {q: 'Number of non-zero differences n', a: R.n, dp: 0, show: `Differences: ${d.join(', ')}`},
        {q: 'Rank |d| (ignore zeros, average ties). Sum of ranks of positive differences W₊', a: R.Wp, dp: 1, tol: 0.01, show: table(['d', '|d|', 'Rank', 'Sign'], R.d.map((v, i) => [v, Math.abs(v), rk(R.r[i]), v > 0 ? '+' : '−'])), hint: 'Rank the absolute differences from smallest to largest, then add the ranks belonging to positive differences.'},
        {q: 'W₋', a: R.Wm, dp: 1, tol: 0.01, show: `Check: W₊ + W₋ = n(n + 1)/2 = ${R.n * (R.n + 1) / 2}`},
        {q: 'W (the smaller)', a: R.W, dp: 1, tol: 0.01, show: `min(${rk(R.Wp)}, ${rk(R.Wm)})`}, {q: 'Mean of W under H₀', a: R.mu, dp: 2, show: fr(`${R.n} × ${R.n + 1}`, 4)},
        {q: 'SD of W', a: R.sigma, dp: 3, show: sq(fr(`${R.n} × ${R.n + 1} × ${2 * R.n + 1}`, 24))}, {q: 'z', a: R.z, dp: 2, tol: Math.max(0.03, Math.abs(R.z) * 0.02), show: fr(`${rk(R.W)} − ${fmt(R.mu, 2)}`, fmt(R.sigma, 3))}, decide(R.z, 1.96, 'z')],
        end: `W = ${rk(R.W)}, z = ${fmt(R.z, 2)}, p ≈ ${fmt(R.p, 3)}.`};
    }
  });

  Bio.lesson({
    id: 'kruskal', title: 'Kruskal-Wallis test', seed: 33, note: NOTE,
    lead: 'The rank-based version of one-way ANOVA, for three or more groups.',
    when: [['When', 'Three or more independent groups, skewed or ordinal outcome.'], ['Idea', 'Rank everything together; compare the average rank of each group.'], ['Compare with', 'H follows roughly a chi-square distribution with k − 1 df.']],
    formula: `H = ${fr(12, 'N(N + 1)')} Σ ${fr('Rᵢ²', 'nᵢ')} − 3(N + 1) &nbsp;·&nbsp; df = k − 1`,
    gen(lv, r) {
      let g, R, c0; const n = lv === 'e' ? 4 : lv === 'm' ? 5 : 6;
      for (let k = 0; k < 80; k++) { const d = pick(r, [0, 3, 5]); g = [ints(r, n, 10, 3, 0), ints(r, n, 10 + d, 3, 0), ints(r, lv === 'h' ? n - 1 : n, 10 + d / 2, 3, 0)]; R = S.kruskal(g); c0 = S.chi2Inv(0.95, 2); if (clear(R.H, c0)) break; }
      let at = 0; const rows = []; g.forEach((x, gi) => x.forEach(v => { rows.push([v, 'ABC'[gi], rk(R.r[at++])]); }));
      return {intro: `Anxiety score in three clinics. A: <b>${list(g[0])}</b>. B: <b>${list(g[1])}</b>. C: <b>${list(g[2])}</b>.`, steps: [
        ...g.map((x, i) => ({q: `Sum of ranks for clinic ${'ABC'[i]} (rank all ${R.N} values together)`, a: R.R[i], dp: 1, tol: 0.01, show: i === 0 ? table(['Value', 'Clinic', 'Rank'], rows.slice().sort((p, q) => p[0] - q[0])) : 'From the same ranking.'})),
        {q: 'Σ Rᵢ²/nᵢ', a: S.sum(R.R.map((x, i) => x * x / g[i].length)), dp: 2, tol: 1, show: R.R.map((x, i) => `${rk(x)}²/${g[i].length}`).join(' + ')},
        {q: 'H', a: R.H, dp: 2, tol: Math.max(0.05, R.H * 0.02), show: `${fr(12, `${R.N} × ${R.N + 1}`)} × ${fmt(S.sum(R.R.map((x, i) => x * x / g[i].length)), 2)} − 3 × ${R.N + 1}`},
        crit('Critical χ² (df = 2, α = 0.05)', c0, 'chi'), decide(R.H, c0, 'H')], end: `H = ${fmt(R.H, 2)}, df = 2, p ≈ ${fmt(R.p, 3)}.`};
    }
  });

  // ---------- correlation ----------
  const XY = [['Age (years)', 'Systolic BP (mmHg)', 40, 10, 100, 0.9], ['BMI (kg/m²)', 'Fasting glucose (mg/dL)', 25, 4, 60, 2.2], ['Hours of exercise a week', 'Resting pulse', 4, 2, 80, -2.5], ['Maternal Hb (g/dL)', 'Birth weight (×100 g)', 11, 1.5, 15, 1.2]];
  function xy(r, lv) { const c = pick(r, XY), n = lv === 'e' ? 5 : lv === 'm' ? 7 : 9; const x = ints(r, n, c[2], c[3], 0), noise = c[3] * Math.abs(c[5]) * (lv === 'e' ? 0.5 : 1); const y = x.map(v => Math.round(c[4] + c[5] * v + (pick(r, [-1, 1]) * r() * noise * 1.5))); return {c, x, y, n}; }
  Bio.lesson({
    id: 'pearson', title: 'Pearson correlation coefficient r', seed: 41,
    lead: 'How closely do two numeric variables move together in a straight line?',
    when: [['When', 'Two numeric variables measured on the same people; the relation looks like a straight line on a scatter plot.'], ['Read r', '−1 perfect negative, 0 none, +1 perfect positive. |r| < 0.3 weak, 0.3–0.7 moderate, > 0.7 strong (a rough guide).'], ['Careful', 'Correlation is not causation. Outliers and curves mislead r. r² is the share of variation explained.']],
    formula: `S<sub>xy</sub> = Σxy − ${fr('ΣxΣy', 'n')} &nbsp;·&nbsp; S<sub>xx</sub> = Σx² − ${fr('(Σx)²', 'n')} &nbsp;·&nbsp; r = ${fr('S<sub>xy</sub>', sq('S<sub>xx</sub> S<sub>yy</sub>'))} &nbsp;·&nbsp; t = r ${sq(fr('n − 2', '1 − r²'))}, df = n − 2`,
    extra: scatterWidget,
    gen(lv, r) {
      let d, R, tc; for (let k = 0; k < 60; k++) { d = xy(r, lv); R = S.pearson(d.x, d.y); tc = S.tInv(0.975, d.n - 2); if (R.sxx > 0 && R.syy > 0 && clear(R.t, tc) && Math.abs(R.r) < 0.995) break; }
      const {x, y, n, c} = d;
      const steps = [{q: 'Σx', a: R.Sx, dp: 0, show: x.join(' + ')}, {q: 'Σy', a: R.Sy, dp: 0, show: y.join(' + ')}, {q: 'Σx²', a: R.Sxx, dp: 0, show: x.map(v => v + '²').join(' + ')}, {q: 'Σy²', a: R.Syy, dp: 0, show: y.map(v => v + '²').join(' + ')}, {q: 'Σxy', a: R.Sxy, dp: 0, show: x.map((v, i) => `${v}×${y[i]}`).join(' + ')},
        {q: 'S<sub>xy</sub>', a: R.sxy, dp: 2, show: `${R.Sxy} − ${fr(`${R.Sx} × ${R.Sy}`, n)}`}, {q: 'S<sub>xx</sub>', a: R.sxx, dp: 2, show: `${R.Sxx} − ${fr(`${R.Sx}²`, n)}`}, {q: 'S<sub>yy</sub>', a: R.syy, dp: 2, show: `${R.Syy} − ${fr(`${R.Sy}²`, n)}`},
        {q: 'r', a: R.r, dp: 3, tol: 0.006, show: fr(fmt(R.sxy, 2), sq(`${fmt(R.sxx, 2)} × ${fmt(R.syy, 2)}`))}];
      if (lv !== 'e') steps.push({q: 't to test H₀: no correlation (ρ = 0)', a: R.t, dp: 2, tol: Math.max(0.05, Math.abs(R.t) * 0.03), show: `${fmt(R.r, 3)} × ${sq(fr(n - 2, `1 − ${fmt(R.r, 3)}²`))}`}, crit(`Critical t (df = ${n - 2})`, tc, 't'), decide(R.t, tc, 't'));
      return {intro: `${table(['', ...x.map((_, i) => i + 1)], [[c[0], ...x], [c[1], ...y]])}`, steps, end: `r = ${fmt(R.r, 3)}, r² = ${fmt(R.r * R.r, 3)}: ${fmt(100 * R.r * R.r, 0)}% of the variation in one is explained by the straight-line relation with the other.`};
    }
  });
  Bio.lesson({
    id: 'spearman', title: 'Spearman rank correlation', seed: 42,
    lead: 'Correlation for ranked, skewed or curved (but always increasing or decreasing) relations.',
    when: [['When', 'Ordinal data (grades, scores) or numeric data with outliers or a curve.'], ['Idea', 'Rank each variable separately and see how well the ranks agree.'], ['Formula note', 'The short formula below is exact when there are no ties; with ties, use Pearson\'s r on the ranks.']],
    formula: `r<sub>s</sub> = 1 − ${fr('6 Σd²', 'n(n² − 1)')}, where d = rank of x − rank of y`,
    gen(lv, r) {
      let x, y; const n = lv === 'e' ? 5 : lv === 'm' ? 7 : 9;
      for (let k = 0; k < 60; k++) { const p = Array.from({length: n}, (_, i) => i + 1); x = p.map(v => v * 3 + int(r, 0, 2)); y = x.map(v => v + int(r, -8, 8)); if (new Set(x).size === n && new Set(y).size === n) break; }
      const R = S.spearman(x, y);
      return {intro: `Two examiners' marks for ${n} students:${table(['Student', ...x.map((_, i) => i + 1)], [['Examiner 1', ...x], ['Examiner 2', ...y]])}`, steps: [
        {q: 'Rank each examiner\'s marks (1 = lowest). Σd²', a: R.d2, dp: 0, show: table(['Rank 1', 'Rank 2', 'd', 'd²'], R.rx.map((v, i) => [v, R.ry[i], v - R.ry[i], (v - R.ry[i]) ** 2])), hint: 'Rank within each row separately, subtract the ranks for each student, square and add.'},
        {q: 'r<sub>s</sub>', a: R.rs, dp: 3, tol: 0.006, show: `1 − ${fr(`6 × ${R.d2}`, `${n}(${n}² − 1)`)}`}], end: `r<sub>s</sub> = ${fmt(R.rs, 3)}: ${Math.abs(R.rs) > 0.7 ? 'strong' : Math.abs(R.rs) > 0.3 ? 'moderate' : 'weak'} agreement.`};
    }
  });

  function scatterWidget(el) {
    let pts = [[2, 3], [3, 5], [5, 4], [6, 7], [8, 8], [9, 10]];
    el.innerHTML = `<div class="bio-fig"><div class="cap"><b>Try it:</b> tap to add a point, tap a point to remove it. Add an outlier and watch r and the line jump.</div><svg viewBox="0 0 300 220" role="img" aria-label="Scatter plot"></svg><div class="cap bio-sc"></div></div>`;
    const svg = el.querySelector('svg'), out = el.querySelector('.bio-sc'), X = v => 25 + v * 26, Y = v => 200 - v * 18;
    function draw() {
      let h = '<line x1="25" y1="200" x2="290" y2="200" stroke="#94a3b8"/><line x1="25" y1="200" x2="25" y2="10" stroke="#94a3b8"/>';
      if (pts.length > 2) { const L = BS.linreg(pts.map(p => p[0]), pts.map(p => p[1])); if (isFinite(L.b1)) { h += `<line x1="${X(0)}" y1="${Y(L.b0)}" x2="${X(10)}" y2="${Y(L.b0 + 10 * L.b1)}" stroke="#f59e0b" stroke-width="2"/>`; pts.forEach((p, i) => { h += `<line x1="${X(p[0])}" y1="${Y(p[1])}" x2="${X(p[0])}" y2="${Y(L.fit[i])}" stroke="#f59e0b" stroke-dasharray="2 2"/>`; }); out.innerHTML = `r = <b>${fmt(L.r, 3)}</b> · line: ŷ = ${fmt(L.b0, 2)} + ${fmt(L.b1, 2)}x · dashed lines are residuals; the line makes the sum of their squares as small as possible.`; } }
      else out.textContent = 'Add at least 3 points.';
      pts.forEach((p, i) => { h += `<circle data-i="${i}" cx="${X(p[0])}" cy="${Y(p[1])}" r="5" fill="var(--bc)" style="cursor:pointer"/>`; });
      svg.innerHTML = h;
    }
    svg.addEventListener('click', e => { if (e.target.dataset.i != null) pts.splice(+e.target.dataset.i, 1); else { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse()), x = (q.x - 25) / 26, y = (200 - q.y) / 18; if (x >= 0 && x <= 10 && y >= 0 && y <= 10.5) pts.push([+x.toFixed(1), +y.toFixed(1)]); } draw(); });
    draw();
  }
  window.BioScatter = scatterWidget;
})();
