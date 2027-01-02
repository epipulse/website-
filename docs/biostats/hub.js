/* Course home (which test when + map with progress), the statistical tables and the final test. */
(function () {
  'use strict';
  const {fmt, esc} = Bio;
  const PAGES = [
    ['biostats-describe.html', 'Describing data', 'Mean, median, mode, SD, IQR', ['centre', 'spread'], '#0d9488'],
    ['biostats-normal.html', 'Normal curve and CIs', 'z-scores, SE, confidence interval of a mean', ['zscore', 'cimean'], '#2563eb'],
    ['biostats-testing.html', 'How a test works', 'H₀, p-values, errors, power, one-sample t', ['logic', 'onet'], '#4f46e5'],
    ['biostats-proportions.html', 'Proportions', 'CI of a proportion, two-proportion z-test', ['propci', 'twoprop'], '#e11d48'],
    ['biostats-chisquare.html', 'Chi-square family', '2×2, r×c, Fisher\'s exact, McNemar', ['chi2', 'chirc', 'fisher', 'mcnemar'], '#ea580c'],
    ['biostats-ttests.html', 't-tests', 'Independent, Welch, paired', ['tind', 'welch', 'paired'], '#16a34a'],
    ['biostats-anova.html', 'ANOVA', 'Three or more means', ['anova'], '#db2777'],
    ['biostats-rank.html', 'Rank tests', 'Mann-Whitney, Wilcoxon, Kruskal-Wallis', ['mw', 'wilcoxon', 'kruskal'], '#b45309'],
    ['biostats-correlation.html', 'Correlation', 'Pearson r, Spearman rₛ', ['pearson', 'spearman'], '#0891b2'],
    ['biostats-regression.html', 'Linear regression', 'Least squares by sums and by matrices', ['linreg', 'linmat'], '#7c3aed'],
    ['biostats-multiple.html', 'Multiple regression', '3×3 matrix by hand', ['multreg'], '#a21caf'],
    ['biostats-logistic.html', 'Logistic regression', 'Odds ratio, log-odds, Newton-Raphson', ['logistic', 'newton'], '#1d4ed8'],
    ['biostats-test.html', 'Final test', 'Pick the test, then solve it', ['exam'], '#dc2626'],
    ['biostats-tables.html', 'Statistical tables', 'z, t, chi-square, F', [], '#475569']
  ];
  function map(el) {
    const pr = Bio.progress();
    el.innerHTML = PAGES.map(([href, t, d, ids, c], i) => { const done = ids.filter(id => pr[id]).length; return `<a href="${href}" style="--c:${c}"><span class="n">${i < 12 ? 'LESSON ' + (i + 1) : i === 12 ? 'TEST YOURSELF' : 'REFERENCE'}</span><b>${t}</b><span class="d">${d}</span>${ids.length ? `<span class="pr" title="${done} of ${ids.length} topics practised"><i style="width:${100 * done / ids.length}%"></i></span>` : ''}</a>`; }).join('');
  }
  // ---------- which test when ----------
  const A = (title, why, href, more) => ({title, why, href, more});
  const TREE = {
    q: 'What do you want to do?', o: [
      ['Describe one variable', {q: 'What kind of variable?', o: [
        ['Numeric, roughly symmetric', A('Mean and SD, with a 95% CI of the mean', 'The mean uses every value; SD shows spread; the CI shows precision.', 'biostats-normal.html#cimean')],
        ['Numeric, skewed or with outliers', A('Median and IQR', 'The median is not pulled by extreme values.', 'biostats-describe.html#spread')],
        ['Yes/no or categories', A('Proportion (%) with a 95% CI', 'A percentage with its precision.', 'biostats-proportions.html#propci')]]}],
      ['Compare groups', {q: 'What is the outcome?', o: [
        ['Numeric (BP, weight, score)', {q: 'How many groups?', o: [
          ['One group vs a known value', {q: 'Is the outcome roughly normal (or n ≥ 30)?', o: [['Yes', A('One-sample t-test', 'Compares a sample mean with a fixed value using t with n − 1 df.', 'biostats-testing.html#onet')], ['No, skewed with small n', A('Wilcoxon signed-rank test (against the value)', 'Ranks the differences from the value; no normality needed.', 'biostats-rank.html#wilcoxon')]]}],
          ['Two groups', {q: 'Same people twice (or matched pairs), or different people?', o: [
            ['Paired / matched', {q: 'Are the differences roughly normal?', o: [['Yes', A('Paired t-test', 'Works on the differences; removes person-to-person variation.', 'biostats-ttests.html#paired')], ['No', A('Wilcoxon signed-rank test', 'Rank version of the paired t-test.', 'biostats-rank.html#wilcoxon')]]}],
            ['Different people', {q: 'Roughly normal in each group?', o: [['Yes, similar SDs', A('Independent t-test (pooled)', 'Pools the two variances into one estimate.', 'biostats-ttests.html#tind')], ['Yes, but SDs clearly differ', A('Welch\'s t-test', 'Keeps separate variances and adjusts the df.', 'biostats-ttests.html#welch')], ['No, skewed with small n', A('Mann-Whitney U test', 'Compares ranks, not means.', 'biostats-rank.html#mw')]]}]]}],
          ['Three or more groups', {q: 'Roughly normal in each group with similar SDs?', o: [['Yes', A('One-way ANOVA', 'One F-test keeps the false-alarm risk at 5%; follow with post-hoc tests.', 'biostats-anova.html#anova')], ['No', A('Kruskal-Wallis test', 'Rank version of ANOVA.', 'biostats-rank.html#kruskal')]], more: 'Same people measured 3+ times: repeated-measures ANOVA or the Friedman test (not covered here).'}]]}],
        ['Yes/no or categories', {q: 'Paired (same people twice / matched) or independent?', o: [
          ['Independent groups', {q: 'Are all expected counts at least 5?', o: [['Yes', A('Chi-square test (or two-proportion z-test for 2×2)', 'Compares observed with expected counts; z² = χ² for a 2×2 table.', 'biostats-chisquare.html#chi2')], ['No (small numbers)', A('Fisher\'s exact test', 'Exact probabilities; no large-sample approximation.', 'biostats-chisquare.html#fisher')]]}],
          ['Paired / matched', A('McNemar\'s test', 'Uses only the pairs that changed (b and c).', 'biostats-chisquare.html#mcnemar')]]}]]}],
      ['Relationship between two variables', {q: 'What kind of variables?', o: [
        ['Both numeric, straight-line, no big outliers', A('Pearson correlation r', 'Strength of a straight-line relation.', 'biostats-correlation.html#pearson')],
        ['Ordinal, skewed or curved', A('Spearman rank correlation rₛ', 'Correlation of the ranks.', 'biostats-correlation.html#spearman')],
        ['Both categorical', A('Chi-square test of association', 'Observed vs expected counts in the table.', 'biostats-chisquare.html#chirc')]]}],
      ['Predict an outcome or adjust for confounders', {q: 'What is the outcome?', o: [
        ['Numeric, one predictor', A('Simple linear regression', 'Least-squares line ŷ = b₀ + b₁x.', 'biostats-regression.html#linreg')],
        ['Numeric, several predictors', A('Multiple linear regression', 'b = (XᵀX)⁻¹Xᵀy; each b is adjusted for the others.', 'biostats-multiple.html#multreg')],
        ['Yes/no', A('Logistic regression', 'Coefficients are log odds ratios; e^b gives adjusted ORs.', 'biostats-logistic.html#logistic')]]}]]
  };
  function chooser(el) {
    const path = [];
    const draw = () => {
      let node = TREE; path.forEach(i => { node = node.o[i][1]; });
      const trail = path.length ? `<div class="trail">${(() => { let n = TREE; return path.map(i => { const t = n.o[i][0]; n = n.o[i][1]; return esc(t); }).join(' → '); })()}</div>` : '';
      if (node.title) el.innerHTML = `${trail}<div class="ans"><h3>${node.title}</h3><p><b>Why:</b> ${node.why}</p><p><a href="${node.href}">Learn it step by step →</a></p></div><p><button type="button" class="ghost" data-back>← Back</button> <button type="button" class="ghost" data-reset>Start again</button></p>`;
      else el.innerHTML = `${trail}<div class="qq">${node.q}</div><div class="opts">${node.o.map(([t], i) => `<button type="button" data-o="${i}">${t}</button>`).join('')}</div>${node.more ? `<p class="cap">${node.more}</p>` : ''}${path.length ? `<p><button type="button" class="ghost" data-back>← Back</button></p>` : ''}`;
    };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.o) path.push(+b.dataset.o); else if (b.dataset.back != null) path.pop(); else if (b.dataset.reset != null) path.length = 0; draw(); });
    draw();
  }
  // ---------- tables ----------
  function tables(el) {
    const S = BS, zr = []; for (let z = 0; z < 3.5; z += 0.1) zr.push([`<b>${fmt(z, 1)}</b>`, ...Array.from({length: 10}, (_, j) => fmt(S.normCdf(+(z + j / 100).toFixed(2)), 4))]);
    const dfs = [...Array.from({length: 30}, (_, i) => i + 1), 40, 50, 60, 80, 100, 120, Infinity];
    const tA = [0.2, 0.1, 0.05, 0.02, 0.01, 0.001], tr = dfs.map(df => [`<b>${df === Infinity ? '∞' : df}</b>`, ...tA.map(a => fmt(df === Infinity ? S.normInv(1 - a / 2) : S.tInv(1 - a / 2, df), 3))]);
    const cA = [0.1, 0.05, 0.025, 0.01, 0.001], cr = Array.from({length: 30}, (_, i) => [`<b>${i + 1}</b>`, ...cA.map(a => fmt(S.chi2Inv(1 - a, i + 1), 3))]);
    const d1 = [1, 2, 3, 4, 5, 6, 8, 10, 12, 20], d2 = [...Array.from({length: 30}, (_, i) => i + 1), 40, 60, 120], fr = d2.map(b => [`<b>${b}</b>`, ...d1.map(a => fmt(S.fInv(0.95, a, b), 2))]);
    const T = (id, title, how, head, rows) => `<section class="bio-l" id="${id}"><h2>${title}</h2><p class="bio-lead">${how}</p>${Bio.table(head, rows, 'bio-big')}</section>`;
    el.innerHTML = T('z', 'z table: area below z', 'Row = z to one decimal, column = the second decimal. The value is the area to the LEFT of z (the proportion below). For a negative z, area below −z = 1 − area below z. Two-sided 5%: z = 1.96.', ['z', ...Array.from({length: 10}, (_, j) => '.0' + j)], zr)
      + T('t', 't table: critical values', 'Row = degrees of freedom, column = two-sided α (use the 0.05 column for a usual test or a 95% CI). If your df is not listed, use the next smaller df.', ['df', ...tA.map(a => 'α = ' + a)], tr)
      + T('chi', 'Chi-square table: critical values', 'Row = df, column = α (upper tail). Reject H₀ if your χ² is bigger than the value.', ['df', ...cA.map(a => 'α = ' + a)], cr)
      + T('F', 'F table: critical values at α = 0.05', 'Column = df of the numerator (between groups, k − 1); row = df of the denominator (within groups, N − k).', ['df₂ \\ df₁', ...d1], fr);
    el.addEventListener('mouseover', e => { const td = e.target.closest('td'); el.querySelectorAll('.hl').forEach(x => x.classList.remove('hl')); if (!td) return; const tr = td.parentNode, i = [...tr.children].indexOf(td); tr.querySelectorAll('td').forEach(x => x.classList.add('hl')); tr.closest('table').querySelectorAll(`tr > :nth-child(${i + 1})`).forEach(x => x.classList.add('hl')); });
  }
  // ---------- final test ----------
  const NAMES = {onet: 'One-sample t-test', tind: 'Independent t-test (pooled)', welch: 'Welch\'s t-test', paired: 'Paired t-test', anova: 'One-way ANOVA', chi2: 'Chi-square test (2×2)', chirc: 'Chi-square test (r × c)', fisher: 'Fisher\'s exact test', mcnemar: 'McNemar\'s test', twoprop: 'Two-proportion z-test', mw: 'Mann-Whitney U test', wilcoxon: 'Wilcoxon signed-rank test', kruskal: 'Kruskal-Wallis test', pearson: 'Pearson correlation', spearman: 'Spearman rank correlation', linreg: 'Simple linear regression', logistic: 'Logistic regression (odds ratio)', propci: 'CI of a proportion', cimean: 'CI of a mean'};
  const WHY = {onet: 'one group, numeric, compared with a known value', tind: 'two independent groups, numeric, similar spread', welch: 'two independent groups with clearly different spreads', paired: 'the same people measured twice (numeric)', anova: 'three or more groups, numeric', chi2: 'two yes/no variables, independent people, enough expected counts', chirc: 'two categorical variables with more than two categories', fisher: 'a 2×2 table with small expected counts', mcnemar: 'paired yes/no data', twoprop: 'two proportions from independent groups', mw: 'two independent groups, skewed or small samples', wilcoxon: 'paired data with skewed differences', kruskal: 'three or more groups, skewed data', pearson: 'two numeric variables, straight-line relation', spearman: 'ranked (ordinal) data', linreg: 'predicting a numeric outcome from one numeric variable', logistic: 'a yes/no outcome and an exposure: odds ratio', propci: 'estimating a percentage with its precision', cimean: 'estimating a mean with its precision'};
  Bio.lesson({
    id: 'exam', title: 'Mixed problems: choose the test, then solve it', seed: 99,
    lead: 'Real-style problems in random order. First decide which method fits and why, then do the calculation step by step. Hard level mixes in the longer methods.',
    when: [['Step 1', 'Read the question: what is the outcome (numeric or yes/no)? How many groups? Paired or independent?'], ['Step 2', 'Check the conditions: normal? similar SDs? expected counts ≥ 5?'], ['Step 3', 'Calculate, compare with the table, and write the conclusion in one plain sentence.']],
    gen(lv, r) {
      const pool = lv === 'e' ? ['onet', 'paired', 'chi2', 'propci', 'cimean', 'twoprop', 'pearson'] : lv === 'm' ? ['tind', 'paired', 'chi2', 'fisher', 'mcnemar', 'mw', 'wilcoxon', 'pearson', 'spearman', 'linreg', 'twoprop'] : Object.keys(NAMES);
      const id = Bio.pick(r, pool), P = Bio.lessons[id].gen(lv === 'h' ? 'm' : 'e', r);
      const others = Object.keys(NAMES).filter(k => k !== id && NAMES[k] !== NAMES[id]); const opts = [id]; while (opts.length < 4) { const k = Bio.pick(r, others); if (!opts.includes(k)) opts.push(k); }
      for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
      return {intro: P.intro, steps: [{q: 'Which method fits this problem?', choice: opts.map(k => NAMES[k]), ans: opts.indexOf(id), why: `Because it is ${WHY[id]}.`, hint: 'Numeric or yes/no outcome? How many groups? Paired or independent? Small counts or skewed data?'}].concat(P.steps), end: P.end};
    }
  });
  function mount() {
    document.querySelectorAll('[data-bio-map]').forEach(map); document.querySelectorAll('[data-bio-choose]').forEach(chooser); document.querySelectorAll('[data-bio-tables]').forEach(tables);
  }
  document.addEventListener('DOMContentLoaded', mount);
  window.BioHub = {PAGES};
})();
