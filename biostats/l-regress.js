/* Lessons 11–13: simple linear regression by sums and by matrices, multiple regression with a 3×3 matrix, and logistic regression. */
(function () {
  'use strict';
  const {fmt, fr, sq, mat, table, list, int, pick, ints, crit, decide, clear} = Bio;
  const S = BS;
  const XY = [['Age (years)', 'Systolic BP (mmHg)', 'age', 'BP'], ['Maternal weight (kg)', 'Birth weight (×100 g)', 'weight', 'birth weight'], ['Daily salt (g)', 'Systolic BP (mmHg)', 'salt', 'BP'], ['Years of schooling', 'Health literacy score', 'schooling', 'score']];
  function data(r, n, spread) {
    for (let k = 0; k < 100; k++) {
      const x = Array.from({length: n}, () => int(r, 1, 12)), b1 = pick(r, [1, 2, 3, -1, -2]), b0 = int(r, 5, 30), y = x.map(v => b0 + b1 * v + int(r, -spread, spread));
      if (new Set(x).size >= Math.min(n, 3) && S.pearson(x, y).sxx > 0 && y.every(v => v > 0)) return {x, y};
    }
  }
  const sums = (x, y) => ({Sx: S.sum(x), Sy: S.sum(y), Sxx: S.sum(x.map(v => v * v)), Sxy: S.sum(x.map((v, i) => v * y[i]))});

  // ---------- simple regression by sums ----------
  Bio.lesson({
    id: 'linreg', title: 'Simple linear regression: the least-squares line', seed: 51,
    lead: 'Correlation says how closely two variables go together; regression gives the line to predict one from the other.',
    when: [['When', 'Predict a numeric outcome y from one numeric variable x, or estimate how much y changes per unit of x.'], ['Meaning of b₁', 'The slope: average change in y for a 1-unit increase in x. b₀ is the value of y when x = 0.'], ['Check first', 'Straight-line pattern, residuals roughly normal with even spread, independent observations. Do not predict far outside the x range you have.']],
    formula: `b₁ = ${fr('S<sub>xy</sub>', 'S<sub>xx</sub>')} = ${fr('Σxy − ΣxΣy/n', 'Σx² − (Σx)²/n')} &nbsp;·&nbsp; b₀ = ȳ − b₁x̄ &nbsp;·&nbsp; ŷ = b₀ + b₁x &nbsp;·&nbsp; SE(b₁) = ${sq(fr('SSE/(n − 2)', 'S<sub>xx</sub>'))} &nbsp;·&nbsp; R² = 1 − ${fr('SSE', 'S<sub>yy</sub>')}`,
    extra: el => window.BioScatter && window.BioScatter(el),
    gen(lv, r) {
      const c = pick(r, XY), n = lv === 'e' ? 5 : lv === 'm' ? 6 : 7;
      let d, R, tc; for (let k = 0; k < 60; k++) { d = data(r, n, lv === 'e' ? 2 : 4); R = S.linreg(d.x, d.y); tc = S.tInv(0.975, n - 2); if (lv !== 'h' || (R.sse > 0 && clear(R.t1, tc))) break; }
      const {x, y} = d, Q = sums(x, y), x0 = int(r, Math.min(...x), Math.max(...x));
      const steps = [{q: 'Σx', a: Q.Sx, dp: 0, show: x.join(' + ')}, {q: 'Σy', a: Q.Sy, dp: 0, show: y.join(' + ')}, {q: 'Σx²', a: Q.Sxx, dp: 0, show: x.map(v => v + '²').join(' + ')}, {q: 'Σxy', a: Q.Sxy, dp: 0, show: x.map((v, i) => `${v}×${y[i]}`).join(' + ')},
        {q: 'S<sub>xy</sub>', a: R.sxy, dp: 2, show: `${Q.Sxy} − ${fr(`${Q.Sx} × ${Q.Sy}`, n)}`}, {q: 'S<sub>xx</sub>', a: R.sxx, dp: 2, show: `${Q.Sxx} − ${fr(`${Q.Sx}²`, n)}`},
        {q: 'Slope b₁', a: R.b1, dp: 3, tol: Math.max(0.005, Math.abs(R.b1) * 0.01), show: fr(fmt(R.sxy, 2), fmt(R.sxx, 2))},
        {q: 'Intercept b₀ = ȳ − b₁x̄', a: R.b0, dp: 2, tol: Math.max(0.05, Math.abs(R.b0) * 0.01), show: `${fmt(Q.Sy / n, 3)} − ${fmt(R.b1, 3)} × ${fmt(Q.Sx / n, 3)}`},
        {q: `Predicted ${c[3]} when ${c[2]} = ${x0}`, a: R.b0 + R.b1 * x0, dp: 2, tol: Math.max(0.1, Math.abs(R.b0 + R.b1 * x0) * 0.01), show: `${fmt(R.b0, 2)} + ${fmt(R.b1, 3)} × ${x0}`}];
      if (lv !== 'e') steps.push({q: `Residual for the first person (x = ${x[0]}, y = ${y[0]}): y − ŷ`, a: R.res[0], dp: 2, tol: 0.1, show: `${y[0]} − (${fmt(R.b0, 2)} + ${fmt(R.b1, 3)} × ${x[0]})`});
      if (lv === 'h') steps.push({q: 'SSE = Σ(y − ŷ)²', a: R.sse, dp: 2, tol: Math.max(0.2, R.sse * 0.03), show: table(['x', 'y', 'ŷ', 'y − ŷ', '(y − ŷ)²'], x.map((v, i) => [v, y[i], fmt(R.fit[i], 2), fmt(R.res[i], 2), fmt(R.res[i] ** 2, 2)])), hint: 'Work out ŷ for every person, subtract from y, square, add.'},
        {q: 'SE(b₁)', a: R.se1, dp: 3, tol: Math.max(0.005, R.se1 * 0.03), show: sq(fr(`${fmt(R.sse, 2)} / ${n - 2}`, fmt(R.sxx, 2)))},
        {q: 't = b₁ / SE(b₁)', a: R.t1, dp: 2, tol: Math.max(0.1, Math.abs(R.t1) * 0.03), show: fr(fmt(R.b1, 3), fmt(R.se1, 3))}, crit(`Critical t (df = ${n - 2})`, tc, 't'), decide(R.t1, tc, 't'),
        {q: 'R²', a: R.r2, dp: 3, tol: 0.01, show: `1 − ${fr(fmt(R.sse, 2), fmt(R.syy, 2))}`});
      return {intro: `${table(['', ...x.map((_, i) => i + 1)], [[c[0] + ' (x)', ...x], [c[1] + ' (y)', ...y]])}Fit the line ŷ = b₀ + b₁x.`, steps, end: `ŷ = ${fmt(R.b0, 2)} + ${fmt(R.b1, 3)}x. Each extra unit of ${c[2]} goes with a change of ${fmt(R.b1, 2)} in ${c[3]} on average.${lv === 'h' ? ` R² = ${fmt(R.r2, 2)}: the line explains ${fmt(100 * R.r2, 0)}% of the variation in y.` : ''}`};
    }
  });

  // ---------- the same line with matrices ----------
  Bio.lesson({
    id: 'linmat', title: 'Regression with matrices: b = (XᵀX)⁻¹Xᵀy', seed: 52,
    note: 'Extension: Indrayan and Kirkwood give the sums formulas and leave matrix calculations to software. The matrix method here goes beyond both books; it is how every statistics package actually fits regression.',
    lead: 'The same least-squares line, written the way computers (and multiple regression) do it. Once you can do it for two coefficients, three is the same recipe.',
    when: [['Why matrices', 'With several predictors the sums formulas become unmanageable. One matrix formula works for any number of predictors.'], ['X and y', 'X has a column of 1s (for b₀) and a column for each predictor. y is the column of outcomes.'], ['Recipe', '1. XᵀX  2. its inverse  3. Xᵀy  4. multiply: b = (XᵀX)⁻¹ Xᵀy.']],
    formula: `XᵀX = ${mat([['n', 'Σx'], ['Σx', 'Σx²']])} &nbsp; Xᵀy = ${mat([['Σy'], ['Σxy']])} &nbsp; ${mat([['a', 'b'], ['c', 'd']])}⁻¹ = ${fr(1, 'ad − bc')} ${mat([['d', '−b'], ['−c', 'a']])}`,
    gen(lv, r) {
      const n = lv === 'e' ? 3 : lv === 'm' ? 4 : 5, {x, y} = data(r, n, lv === 'e' ? 1 : 3), X = x.map(v => [1, v]), M = S.matreg(X, y), Q = sums(x, y), D = M.det;
      const adj = [[Q.Sxx, -Q.Sx], [-Q.Sx, n]], ay = [Q.Sxx * Q.Sy - Q.Sx * Q.Sxy, -Q.Sx * Q.Sy + n * Q.Sxy];
      return {intro: `x = <b>${list(x)}</b>, y = <b>${list(y)}</b>. <br>X = ${mat(X)} &nbsp; y = ${mat(y.map(v => [v]))} &nbsp; Xᵀ = ${mat(S.T(X))}`, steps: [
        {q: 'XᵀX, top-left entry (row of 1s × column of 1s)', a: n, dp: 0, show: '1 + 1 + … = n'}, {q: 'XᵀX, off-diagonal entry', a: Q.Sx, dp: 0, show: `Σx = ${x.join(' + ')}`}, {q: 'XᵀX, bottom-right entry', a: Q.Sxx, dp: 0, show: `Σx² = ${x.map(v => v + '²').join(' + ')}`},
        {q: 'Determinant of XᵀX = ad − bc', a: D, dp: 0, show: `XᵀX = ${mat(M.XtX)} → ${n} × ${Q.Sxx} − ${Q.Sx} × ${Q.Sx}`, hint: 'Top-left × bottom-right minus top-right × bottom-left.'},
        {q: 'Xᵀy, top entry', a: Q.Sy, dp: 0, show: `Σy = ${y.join(' + ')}`}, {q: 'Xᵀy, bottom entry', a: Q.Sxy, dp: 0, show: `Σxy = ${x.map((v, i) => `${v}×${y[i]}`).join(' + ')}`},
        {q: 'adj(XᵀX) × Xᵀy, top entry', a: ay[0], dp: 0, show: `adj = ${mat(adj)} (swap the diagonal, change the sign of the others) → ${Q.Sxx} × ${Q.Sy} + (${-Q.Sx}) × ${Q.Sxy}`, hint: 'Multiply the first row of the adjugate by the Xᵀy column.'},
        {q: 'adj(XᵀX) × Xᵀy, bottom entry', a: ay[1], dp: 0, show: `(${-Q.Sx}) × ${Q.Sy} + ${n} × ${Q.Sxy}`},
        {q: 'b₀ (divide by the determinant)', a: M.b[0], dp: 3, tol: Math.max(0.01, Math.abs(M.b[0]) * 0.01), show: fr(ay[0], D)}, {q: 'b₁', a: M.b[1], dp: 3, tol: Math.max(0.005, Math.abs(M.b[1]) * 0.01), show: fr(ay[1], D)}],
        end: `b = ${mat([[M.b[0]], [M.b[1]]], 3)} → ŷ = ${fmt(M.b[0], 3)} + ${fmt(M.b[1], 3)}x. The inverse itself is ${fr(1, D)} ${mat(adj)} = ${mat(M.inv, 4)}. Check: same answer as the sums method b₁ = S<sub>xy</sub>/S<sub>xx</sub>. The diagonal of (XᵀX)⁻¹ × MSE gives the squared standard errors of b₀ and b₁.`};
    }
  });

  // ---------- multiple regression, 3×3 ----------
  Bio.lesson({
    id: 'multreg', title: 'Multiple regression by hand (two predictors, 3×3 matrix)', seed: 53,
    note: 'Extension beyond Indrayan and Kirkwood, who leave multiple regression arithmetic to software. Notation follows Indrayan: y = β₀ + β₁x₁ + β₂x₂ + ε, estimated by b₀, b₁, b₂; error df = n − K − 1.',
    lead: 'Predict y from two variables at once, for example BP from age and smoking. Each coefficient is the effect of that variable with the other held constant.',
    when: [['When', 'A numeric outcome with several possible explanatory variables, or to adjust for a confounder.'], ['Meaning of b₁', 'Average change in y per unit of x₁, with x₂ held fixed ("adjusted for x₂").'], ['Check first', 'Enough people (at least 10–15 per predictor in real studies), straight-line relations, predictors not too strongly related to each other (multicollinearity).']],
    formula: `XᵀX = ${mat([['n', 'Σx₁', 'Σx₂'], ['Σx₁', 'Σx₁²', 'Σx₁x₂'], ['Σx₂', 'Σx₁x₂', 'Σx₂²']])} &nbsp; Xᵀy = ${mat([['Σy'], ['Σx₁y'], ['Σx₂y']])} &nbsp; b = ${fr(1, 'det')} adj(XᵀX) Xᵀy`,
    gen(lv, r) {
      const n = lv === 'e' ? 4 : lv === 'm' ? 5 : 6; let x1, x2, y, M;
      for (let k = 0; k < 200; k++) { x1 = Array.from({length: n}, () => int(r, 1, 6)); x2 = Array.from({length: n}, () => int(r, 0, 1)); const b0 = int(r, 2, 10), b1 = int(r, 1, 3), b2 = int(r, 1, 5); y = x1.map((v, i) => b0 + b1 * v + b2 * x2[i] + int(r, -1, 1)); M = S.matreg(x1.map((v, i) => [1, v, x2[i]]), y); if (Math.abs(M.det) >= 4 && isFinite(M.b[0]) && M.b.every(isFinite)) break; }
      const A = M.XtX, C = S.cofactors(A), adj = S.T(C), ay = S.mul(adj, M.Xty).map(rr => rr[0]), Sx1x2 = S.sum(x1.map((v, i) => v * x2[i]));
      return {intro: `Systolic BP rise (mmHg) y, age group x₁, smoker x₂ (1 = yes):${table(['', ...y.map((_, i) => i + 1)], [['x₁', ...x1], ['x₂', ...x2], ['y', ...y]])}`, steps: [
        {q: 'Σx₁', a: S.sum(x1), dp: 0, show: x1.join(' + ')}, {q: 'Σx₂', a: S.sum(x2), dp: 0, show: x2.join(' + ')}, {q: 'Σx₁²', a: A[1][1], dp: 0, show: x1.map(v => v + '²').join(' + ')},
        {q: 'Σx₁x₂', a: Sx1x2, dp: 0, show: x1.map((v, i) => `${v}×${x2[i]}`).join(' + ')}, {q: 'Σx₂²', a: A[2][2], dp: 0, show: x2.map(v => v + '²').join(' + ') + ' (for a 0/1 variable this is just Σx₂)'},
        {q: 'Determinant of XᵀX (expand along the first row)', a: M.det, dp: 0, show: `XᵀX = ${mat(A)}<br>det = ${A[0][0]}(${A[1][1]}×${A[2][2]} − ${A[1][2]}×${A[2][1]}) − ${A[0][1]}(${A[1][0]}×${A[2][2]} − ${A[1][2]}×${A[2][0]}) + ${A[0][2]}(${A[1][0]}×${A[2][1]} − ${A[1][1]}×${A[2][0]})`, hint: 'a(ei − fh) − b(di − fg) + c(dh − eg).'},
        {q: 'Cofactor C₁₁ (cross out row 1 and column 1, take the 2×2 determinant)', a: C[0][0], dp: 0, show: `${A[1][1]}×${A[2][2]} − ${A[1][2]}×${A[2][1]}`}, {q: 'Cofactor C₁₂ (remember the sign: − for odd positions)', a: C[0][1], dp: 0, show: `−(${A[1][0]}×${A[2][2]} − ${A[1][2]}×${A[2][0]})`},
        {q: 'Cofactor C₂₂', a: C[1][1], dp: 0, show: `${A[0][0]}×${A[2][2]} − ${A[0][2]}×${A[2][0]}`},
        {q: 'Xᵀy: Σy, Σx₁y, Σx₂y. Type Σx₁y', a: M.Xty[1][0], dp: 0, show: `Xᵀy = ${mat(M.Xty)}`},
        {q: 'adj(XᵀX) × Xᵀy, first entry', a: ay[0], dp: 0, show: `adj(XᵀX) = transpose of the cofactor matrix = ${mat(adj)}<br>first row × Xᵀy = ${adj[0].map((v, j) => `${v}×${M.Xty[j][0]}`).join(' + ')}`},
        {q: 'adj × Xᵀy, second entry', a: ay[1], dp: 0, show: adj[1].map((v, j) => `${v}×${M.Xty[j][0]}`).join(' + ')}, {q: 'adj × Xᵀy, third entry', a: ay[2], dp: 0, show: adj[2].map((v, j) => `${v}×${M.Xty[j][0]}`).join(' + ')},
        {q: 'b₀', a: M.b[0], dp: 3, tol: Math.max(0.01, Math.abs(M.b[0]) * 0.01), show: fr(ay[0], M.det)}, {q: 'b₁ (age group)', a: M.b[1], dp: 3, tol: Math.max(0.01, Math.abs(M.b[1]) * 0.01), show: fr(ay[1], M.det)}, {q: 'b₂ (smoking)', a: M.b[2], dp: 3, tol: Math.max(0.01, Math.abs(M.b[2]) * 0.01), show: fr(ay[2], M.det)},
        {q: 'What does b₂ mean?', choice: [`Smokers' BP rise is ${fmt(M.b[2], 2)} mmHg ${M.b[2] >= 0 ? 'higher' : 'lower'} than non-smokers' of the same age group, on average`, `Smoking explains ${fmt(M.b[2], 2)}% of BP`, 'The correlation between smoking and BP'], ans: 0, why: 'A coefficient is the change in y for one unit of that variable, holding the others fixed. For a 0/1 variable, one unit = yes vs no.'}],
        end: `ŷ = ${fmt(M.b[0], 2)} + ${fmt(M.b[1], 2)}x₁ + ${fmt(M.b[2], 2)}x₂${M.df > 0 ? `; R² = ${fmt(M.r2, 3)}` : ''}. Standard errors come from √(MSE × diagonal of (XᵀX)⁻¹), then t = b / SE with n − 3 df.`};
    }
  });

  // ---------- logistic regression ----------
  Bio.lesson({
    id: 'logistic', title: 'Logistic regression: odds, log-odds and the odds ratio', seed: 61,
    note: 'Table layout follows Gordis (exposure in rows). The SE of ln(OR) is Woolf\'s formula (Kirkwood p. 163; Indrayan p. 360). Kirkwood writes the same CI as OR ÷ EF to OR × EF, where the error factor EF = e^(1.96 × SE).',
    lead: 'For a yes/no outcome. The model is a straight line on the log-odds scale; e to the power of a coefficient is an odds ratio.',
    when: [['When', 'Outcome is yes/no (disease, death, cure); predictors can be numeric or categorical; you want adjusted odds ratios.'], ['Model', 'log(p / (1 − p)) = b₀ + b₁x. The log-odds rise by b₁ for each unit of x, so the odds multiply by e^b₁.'], ['Key fact', 'With one 0/1 predictor, e^b₁ equals the odds ratio from the 2×2 table, so you can get the coefficients by hand.']],
    formula: `Odds = ${fr('p', '1 − p')} &nbsp;·&nbsp; OR = ${fr('a/b', 'c/d')} = ${fr('ad', 'bc')} &nbsp;·&nbsp; b₁ = ln(OR), b₀ = ln(${fr('c', 'd')}) &nbsp;·&nbsp; SE(b₁) = ${sq('1/a + 1/b + 1/c + 1/d')} &nbsp;·&nbsp; 95% CI of OR = e<sup>b₁ ± 1.96 SE</sup> &nbsp;·&nbsp; p = ${fr(1, '1 + e<sup>−(b₀ + b₁x)</sup>')}`,
    gen(lv, r) {
      let a, b, c, d; for (let k = 0; k < 60; k++) { a = int(r, 8, 40); b = int(r, 20, 80); c = int(r, 5, 30); d = int(r, 30, 100); if (Math.abs(Math.log(a * d / (b * c))) > 0.2) break; }
      const OR = a * d / (b * c), b1 = Math.log(OR), b0 = Math.log(c / d), se = Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d);
      const steps = [{q: 'Odds of disease among the exposed (a/b)', a: a / b, dp: 3, tol: 0.005, show: fr(a, b)}, {q: 'Odds among the unexposed (c/d)', a: c / d, dp: 3, tol: 0.005, show: fr(c, d)},
        {q: 'Odds ratio', a: OR, dp: 2, tol: Math.max(0.02, OR * 0.01), show: fr(`${a} × ${d}`, `${b} × ${c}`)}, {q: 'b₁ = ln(OR)', a: b1, dp: 3, tol: 0.01, show: `ln(${fmt(OR, 2)})`}, {q: 'b₀ = ln(odds among unexposed)', a: b0, dp: 3, tol: 0.01, show: `ln(${fmt(c / d, 3)})`}];
      if (lv !== 'e') steps.push({q: 'SE of b₁', a: se, dp: 3, tol: 0.005, show: sq(`${fr(1, a)} + ${fr(1, b)} + ${fr(1, c)} + ${fr(1, d)}`)}, {q: 'Lower 95% limit of the OR', a: Math.exp(b1 - 1.96 * se), dp: 2, tol: Math.max(0.03, Math.exp(b1 - 1.96 * se) * 0.02), show: `e<sup>${fmt(b1, 3)} − 1.96 × ${fmt(se, 3)}</sup>`}, {q: 'Upper 95% limit', a: Math.exp(b1 + 1.96 * se), dp: 2, tol: Math.max(0.03, Math.exp(b1 + 1.96 * se) * 0.02), show: `e<sup>${fmt(b1, 3)} + 1.96 × ${fmt(se, 3)}</sup>`},
        {q: 'Is the association significant at 5%?', choice: ['Yes: the CI does not include 1', 'No: the CI includes 1'], ans: (Math.exp(b1 - 1.96 * se) > 1 || Math.exp(b1 + 1.96 * se) < 1) ? 0 : 1, why: 'OR = 1 means no association; if 1 lies inside the CI, the data are compatible with no association.'});
      if (lv === 'h') steps.push({q: 'Predicted probability of disease for an exposed person, from the model', a: 1 / (1 + Math.exp(-(b0 + b1))), dp: 3, tol: 0.005, show: `${fr(1, `1 + e<sup>−(${fmt(b0, 3)} + ${fmt(b1, 3)})</sup>`)} (check: equals a/(a + b) = ${fmt(a / (a + b), 3)})`});
      return {intro: `Case series of smokers and lung disease:${table(['', 'Disease', 'No disease'], [['<b>Exposed (smoker)</b>', `a = ${a}`, `b = ${b}`], ['<b>Unexposed</b>', `c = ${c}`, `d = ${d}`]])}`, steps, end: `log-odds of disease = ${fmt(b0, 3)} + ${fmt(b1, 3)} × smoker. OR = e^${fmt(b1, 3)} = ${fmt(OR, 2)}. With more predictors, the computer finds the b's that make the observed data most likely (maximum likelihood), step by step, as in the next lesson.`};
    }
  });

  // ---------- one Newton-Raphson step ----------
  Bio.lesson({
    id: 'newton', title: 'How the computer fits logistic regression: one Newton-Raphson step', seed: 62,
    lead: 'There is no closed formula when x is numeric. The computer starts with a guess and improves it. Here is the first step by hand, with the same matrix tools as linear regression.',
    when: [['Start', 'b₀ = b₁ = 0, so everyone\'s predicted p = 0.5 and the weight w = p(1 − p) = 0.25.'], ['Step', 'Gradient g = Xᵀ(y − p). Information matrix H = XᵀWX. New b = old b + H⁻¹g.'], ['Repeat', 'Recompute p with the new b and repeat until b stops changing (usually 4–6 steps).']],
    formula: `g = ${mat([['Σ(y − p)'], ['Σx(y − p)']])} &nbsp; H = ${mat([['Σw', 'Σwx'], ['Σwx', 'Σwx²']])} &nbsp; b<sub>new</sub> = b + H⁻¹g`,
    gen(lv, r) {
      const n = lv === 'e' ? 4 : lv === 'm' ? 5 : 6; let x, y;
      for (let k = 0; k < 100; k++) { x = Array.from({length: n}, () => int(r, 0, 4)); y = x.map(v => (r() < 0.2 + v * 0.15 ? 1 : 0)); const one = y.filter(v => v).length; const s1 = S.sum(x), s2 = S.sum(x.map(v => v * v)); if (one > 0 && one < n && n * s2 - s1 * s1 > 0 && Math.abs(S.logit(x.map(v => [1, v]), y).b[1]) < 4) break; }     // no perfect separation
      const X = x.map(v => [1, v]), st = S.logitStep(X, y, [0, 0]), H = st.H, g = st.g, det = H[0][0] * H[1][1] - H[0][1] * H[1][0], fin = S.logit(X, y);
      return {intro: `Dose level x and response y (1 = responded): x = <b>${list(x)}</b>, y = <b>${list(y)}</b>. Start from b₀ = b₁ = 0.`, steps: [
        {q: 'Predicted p for everyone at the start', a: 0.5, dp: 2, show: `${fr(1, '1 + e<sup>0</sup>')}`}, {q: 'g₀ = Σ(y − 0.5)', a: g[0], dp: 2, show: y.map(v => `(${v} − 0.5)`).join(' + ')}, {q: 'g₁ = Σx(y − 0.5)', a: g[1], dp: 2, show: x.map((v, i) => `${v}(${y[i]} − 0.5)`).join(' + ')},
        {q: 'H top-left = Σw = 0.25 × n', a: H[0][0], dp: 2, show: `0.25 × ${n}`}, {q: 'H off-diagonal = 0.25 × Σx', a: H[0][1], dp: 2, show: `0.25 × ${S.sum(x)}`}, {q: 'H bottom-right = 0.25 × Σx²', a: H[1][1], dp: 2, show: `0.25 × ${S.sum(x.map(v => v * v))}`},
        {q: 'det(H)', a: det, dp: 4, tol: Math.max(0.005, Math.abs(det) * 0.01), show: `${fmt(H[0][0], 2)} × ${fmt(H[1][1], 2)} − ${fmt(H[0][1], 2)}²`},
        {q: 'New b₀ = (H₂₂g₀ − H₁₂g₁) / det', a: st.next[0], dp: 3, tol: Math.max(0.01, Math.abs(st.next[0]) * 0.02), show: fr(`${fmt(H[1][1], 2)} × ${fmt(g[0], 2)} − ${fmt(H[0][1], 2)} × ${fmt(g[1], 2)}`, fmt(det, 4))},
        {q: 'New b₁ = (−H₂₁g₀ + H₁₁g₁) / det', a: st.next[1], dp: 3, tol: Math.max(0.01, Math.abs(st.next[1]) * 0.02), show: fr(`−${fmt(H[0][1], 2)} × ${fmt(g[0], 2)} + ${fmt(H[0][0], 2)} × ${fmt(g[1], 2)}`, fmt(det, 4))}],
        end: `After one step b = (${fmt(st.next[0], 3)}, ${fmt(st.next[1], 3)}). Repeating until nothing changes gives b₀ = ${fmt(fin.b[0], 3)}, b₁ = ${fmt(fin.b[1], 3)}, so each extra dose level multiplies the odds of response by e^${fmt(fin.b[1], 3)} = ${fmt(Math.exp(fin.b[1]), 2)}. The standard errors are the square roots of the diagonal of H⁻¹ at the end.`};
    }
  });
})();
