/* Epidemiology calculation lessons (Gordis and Park): rates, mortality, standardisation, screening tests, kappa, survival,
   cohort, case-control, trials, herd immunity and confounding. Same engine as the biostatistics course. */
(function () {
  'use strict';
  const {fmt, fr, sq, table, int, pick} = Bio;
  const per = (x, k) => x * k;
  const t2 = (rows, cols, t) => table(['', ...cols], t.map((r, i) => [`<b>${rows[i]}</b>`, ...r]));
  const NOTE_G = 'Layout follows Gordis: exposure in rows (exposed on top), disease or outcome in columns (disease on the left).';

  // ---------- rates ----------
  Bio.lesson({
    id: 'rates', title: 'Incidence, prevalence and attack rates', seed: 71,
    lead: 'Incidence counts new cases and tells you about risk. Prevalence counts all current cases and tells you about burden.',
    when: [['Incidence', 'New cases in a period ÷ people at risk at the start (cumulative incidence, a risk), or ÷ person-time at risk (incidence rate).'], ['Prevalence', 'All existing cases at a point (or in a period) ÷ total population. Used to plan services.'], ['Attack rate', 'Cumulative incidence in an outbreak: ill ÷ exposed. The secondary attack rate counts cases among susceptible contacts of the first case.']],
    formula: `Cumulative incidence = ${fr('new cases in the period', 'population at risk at the start')} &nbsp;·&nbsp; Incidence rate = ${fr('new cases', 'person-time at risk')} &nbsp;·&nbsp; Prevalence = ${fr('existing cases', 'total population')} &nbsp;·&nbsp; SAR = ${fr('secondary cases', 'susceptible contacts')} &nbsp;·&nbsp; P ≈ I × D (stable, rare disease)`,
    gen(lv, r) {
      if (lv === 'e') {
        const ne = int(r, 40, 120), ie = Math.round(ne * int(r, 30, 70) / 100), nu = int(r, 30, 100), iu = Math.round(nu * int(r, 5, 25) / 100);
        return {intro: `After a wedding lunch, guests were asked whether they ate the chicken biryani:${t2(['Ate biryani', 'Did not eat'], ['Ill', 'Total'], [[ie, ne], [iu, nu]])}`, steps: [
          {q: 'Attack rate among those who ate it (%)', a: 100 * ie / ne, dp: 1, tol: 0.2, show: `${fr(ie, ne)} × 100`}, {q: 'Attack rate among those who did not (%)', a: 100 * iu / nu, dp: 1, tol: 0.2, show: `${fr(iu, nu)} × 100`},
          {q: 'Ratio of the attack rates', a: (ie / ne) / (iu / nu), dp: 2, tol: 0.05, show: fr(fmt(100 * ie / ne, 1), fmt(100 * iu / nu, 1))},
          {q: 'Is the biryani a likely source?', choice: ['Yes: much higher attack rate in those who ate it', 'No'], ans: (ie / ne) / (iu / nu) > 1.5 ? 0 : 1, why: 'In a food-borne outbreak, the food with the biggest difference (ratio) in attack rates between eaters and non-eaters is the prime suspect.'}],
          end: 'An attack rate is really a cumulative incidence over the short period of an outbreak.'};
      }
      if (lv === 'm') {
        const pop = int(r, 5, 20) * 1000, old = int(r, 20, 90), nw = int(r, 10, 60), hh = int(r, 20, 40), sus = hh * int(r, 2, 4), sec = Math.round(sus * int(r, 10, 40) / 100);
        return {intro: `A village of ${pop} people had ${old} people with tuberculosis on 1 January. During the year ${nw} new cases were diagnosed. In ${hh} households with a first case, there were ${sus} susceptible contacts, and ${sec} of them fell ill within one incubation period.`, steps: [
          {q: 'Prevalence on 1 January (per 1000)', a: 1000 * old / pop, dp: 2, tol: 0.05, show: `${fr(old, pop)} × 1000`},
          {q: 'Cumulative incidence over the year (per 1000 at risk)', a: 1000 * nw / (pop - old), dp: 2, tol: 0.05, show: `${fr(nw, `${pop} − ${old}`)} × 1000 (existing cases are not at risk of becoming new cases)`, hint: 'Remove people who already had the disease from the denominator.'},
          {q: 'Period prevalence for the year (per 1000)', a: 1000 * (old + nw) / pop, dp: 2, tol: 0.05, show: `${fr(`${old} + ${nw}`, pop)} × 1000`},
          {q: 'Secondary attack rate (%)', a: 100 * sec / sus, dp: 1, tol: 0.2, show: `${fr(sec, sus)} × 100`, why: 'Primary cases are excluded from both numerator and denominator.'}], end: 'Prevalence depends on both how often the disease starts (incidence) and how long it lasts.'};
      }
      const n = int(r, 200, 800), py = Math.round(n * (int(r, 25, 45) / 10)), c = int(r, 10, 40), D = int(r, 2, 8);
      return {intro: `${n} adults were followed for diabetes. Because people joined and left at different times, together they gave ${py} person-years of follow-up, and ${c} new cases occurred. Suppose diabetes in this population lasts on average ${D * 3} years.`, steps: [
        {q: 'Incidence rate per 1000 person-years', a: 1000 * c / py, dp: 2, tol: 0.05, show: `${fr(c, py)} × 1000`},
        {q: 'Approximate prevalence (%) using P ≈ I × D', a: 100 * (c / py) * D * 3, dp: 1, tol: 0.2, show: `${fmt(c / py, 5)} per year × ${D * 3} years × 100`, why: 'Valid when the situation is stable and the disease is not too common (below about 10%). Otherwise P/(1 − P) = I × D.'}],
      end: 'Person-time lets everyone contribute only the time they were actually at risk and under observation.'};
    }
  });

  // ---------- mortality ----------
  Bio.lesson({
    id: 'mortality', title: 'Mortality rates and ratios', seed: 72,
    lead: 'The basic indicators in every annual health report. Watch the denominators: per population, per live births, or per cases.',
    when: [['Rates per population', 'Crude death rate (per 1000 mid-year population), specific rates (by age, sex, cause).'], ['Per live births', 'Infant mortality rate (per 1000 live births), maternal mortality ratio (per 100,000 live births).'], ['Per cases or deaths', 'Case fatality rate (% of cases who die: how lethal). Proportional mortality (% of all deaths due to one cause: not a risk).']],
    formula: `CDR = ${fr('deaths in the year', 'mid-year population')} × 1000 &nbsp;·&nbsp; IMR = ${fr('infant deaths', 'live births')} × 1000 &nbsp;·&nbsp; MMR = ${fr('maternal deaths', 'live births')} × 100,000 &nbsp;·&nbsp; CFR = ${fr('deaths from the disease', 'cases of the disease')} × 100 &nbsp;·&nbsp; PMR = ${fr('deaths from the cause', 'all deaths')} × 100`,
    gen(lv, r) {
      const pop = int(r, 50, 400) * 1000, deaths = Math.round(pop * int(r, 60, 90) / 10000), lb = Math.round(pop * int(r, 170, 220) / 10000), inf = Math.round(lb * int(r, 20, 40) / 1000), mat = Math.max(1, Math.round(lb * int(r, 80, 160) / 100000)), cases = int(r, 40, 300), cd = Math.round(cases * int(r, 2, 20) / 100), cv = Math.round(deaths * int(r, 20, 30) / 100);
      const steps = [{q: 'Crude death rate (per 1000)', a: per(deaths / pop, 1000), dp: 2, tol: 0.05, show: `${fr(deaths, pop)} × 1000`}, {q: 'Infant mortality rate (per 1000 live births)', a: per(inf / lb, 1000), dp: 1, tol: 0.2, show: `${fr(inf, lb)} × 1000`}];
      if (lv !== 'e') steps.push({q: 'Maternal mortality ratio (per 100,000 live births)', a: per(mat / lb, 1e5), dp: 0, tol: 1.5, show: `${fr(mat, lb)} × 100,000`, why: 'Called a ratio because maternal deaths are not a subset of live births.'}, {q: 'Case fatality rate of the cholera outbreak (%)', a: 100 * cd / cases, dp: 1, tol: 0.2, show: `${fr(cd, cases)} × 100`});
      if (lv === 'h') steps.push({q: 'Proportional mortality from cardiovascular disease (%)', a: 100 * cv / deaths, dp: 1, tol: 0.2, show: `${fr(cv, deaths)} × 100`}, {q: 'A district reports a rising proportional mortality from cancer. Best reading?', choice: ['Cancer deaths may be rising, or deaths from other causes falling: PMR alone cannot tell', 'The risk of dying of cancer has certainly gone up'], ans: 0, why: 'Proportional mortality is a share of deaths, not a rate in the population.'});
      return {intro: `A district with a mid-year population of ${pop.toLocaleString('en-IN')} recorded ${deaths} deaths and ${lb} live births in the year. ${inf} infants died before their first birthday${lv !== 'e' ? `, and ${mat} women died of pregnancy-related causes. In a cholera outbreak there were ${cases} cases and ${cd} deaths` : ''}${lv === 'h' ? `. ${cv} of all deaths were due to cardiovascular disease` : ''}.`, steps, end: 'Always state the denominator and the multiplier (per 1000, per 100,000) when you report a rate.'};
    }
  });

  // ---------- standardisation ----------
  const AG = ['0–29', '30–59', '60+'];
  function popTab(r, old) { return AG.map((_, i) => int(r, 2, 8) * 1000 * (old ? [1, 2, 3][i] : [3, 2, 1][i])); }
  Bio.lesson({
    id: 'stddirect', title: 'Direct age standardisation', seed: 73,
    lead: 'An older population has more deaths simply because it is older. Standardisation removes the effect of age so two populations can be compared fairly.',
    when: [['When', 'Comparing death (or disease) rates of two populations with different age structures, and you know the age-specific rates of both.'], ['Idea', 'Apply each population\'s age-specific rates to the same standard population; compare the deaths that would be expected.'], ['Result', 'An age-adjusted rate: an imaginary figure, meaningful only for comparison.']],
    formula: `Expected deaths = Σ (age-specific rate × standard population in that age group) &nbsp;·&nbsp; Age-adjusted rate = ${fr('total expected deaths', 'total standard population')}`,
    gen(lv, r) {
      const pa = popTab(r, false), pb = popTab(r, true), base = [int(r, 1, 3), int(r, 5, 9), int(r, 30, 50)], f = int(r, 90, 130) / 100;
      const ra = base.map(b => b / 1000), rb = base.map(b => b * f / 1000), da = pa.map((p, i) => Math.round(p * ra[i])), db = pb.map((p, i) => Math.round(p * rb[i]));
      const std = AG.map((_, i) => pa[i] + pb[i]), Ra = da.map((d, i) => d / pa[i]), Rb = db.map((d, i) => d / pb[i]);
      const ea = Ra.map((x, i) => x * std[i]), eb = Rb.map((x, i) => x * std[i]), T = std.reduce((s, x) => s + x, 0);
      const adjA = 1000 * ea.reduce((s, x) => s + x, 0) / T, adjB = 1000 * eb.reduce((s, x) => s + x, 0) / T, crA = 1000 * da.reduce((s, x) => s + x) / pa.reduce((s, x) => s + x), crB = 1000 * db.reduce((s, x) => s + x) / pb.reduce((s, x) => s + x);
      return {intro: `Deaths in two towns by age (the standard population is the two towns combined):${table(['Age', 'Town A pop.', 'A deaths', 'Town B pop.', 'B deaths', 'Standard pop.'], AG.map((g, i) => [g, pa[i], da[i], pb[i], db[i], std[i]]))}`, steps: [
        {q: 'Crude death rate of town A (per 1000)', a: crA, dp: 2, tol: 0.05, show: `${fr(da.reduce((s, x) => s + x), pa.reduce((s, x) => s + x))} × 1000`}, {q: 'Crude death rate of town B (per 1000)', a: crB, dp: 2, tol: 0.05, show: `${fr(db.reduce((s, x) => s + x), pb.reduce((s, x) => s + x))} × 1000`},
        {q: 'Town A: expected deaths in the 60+ standard group', a: ea[2], dp: 1, tol: Math.max(0.3, ea[2] * 0.01), show: `${fr(da[2], pa[2])} × ${std[2]}`, hint: 'Age-specific rate of town A in that group × the standard population of that group.'},
        {q: 'Town A: total expected deaths (all ages)', a: ea.reduce((s, x) => s + x), dp: 1, tol: Math.max(0.5, ea.reduce((s, x) => s + x) * 0.01), show: ea.map((x, i) => `${fr(da[i], pa[i])}×${std[i]}`).join(' + ')},
        {q: 'Age-adjusted rate of town A (per 1000)', a: adjA, dp: 2, tol: 0.05, show: `${fr(fmt(ea.reduce((s, x) => s + x), 1), T)} × 1000`},
        {q: 'Age-adjusted rate of town B (per 1000)', a: adjB, dp: 2, tol: 0.05, show: `${fr(fmt(eb.reduce((s, x) => s + x), 1), T)} × 1000 (expected: ${eb.map(x => fmt(x, 1)).join(' + ')})`},
        {q: 'After adjusting for age, which town has the higher death rate?', choice: ['Town A', 'Town B'], ans: adjA > adjB ? 0 : 1, why: `Crude rates: A ${fmt(crA, 2)}, B ${fmt(crB, 2)}. Town B is older, which inflates its crude rate. Adjusted: A ${fmt(adjA, 2)}, B ${fmt(adjB, 2)}.`}],
        end: 'Use direct standardisation when you have reliable age-specific rates for each population.'};
    }
  });
  Bio.lesson({
    id: 'stdindirect', title: 'Indirect standardisation and the SMR', seed: 74,
    lead: 'When a group is small (a factory, a district) its age-specific rates are unstable. Use standard rates instead and compare observed with expected deaths.',
    when: [['When', 'Age-specific rates of the study group are unknown or unreliable, but its age structure and total deaths are known.'], ['Idea', 'Apply standard (national) age-specific rates to the study population to get expected deaths.'], ['Read SMR', '100 = as expected; above 100 = more deaths than expected (the healthy worker effect often pushes SMRs below 100).']],
    formula: `Expected = Σ (standard rate × study population in that age group) &nbsp;·&nbsp; SMR = ${fr('observed deaths', 'expected deaths')} × 100`,
    gen(lv, r) {
      const ps = AG.map((_, i) => int(r, 4, 20) * 100 * [3, 2, 1][i]), sr = [int(r, 1, 3), int(r, 5, 10), int(r, 30, 55)].map(x => x / 1000), E = ps.map((p, i) => p * sr[i]), Et = E.reduce((s, x) => s + x), O = Math.max(1, Math.round(Et * int(r, 60, 160) / 100));
      return {intro: `Workers in a stone-crushing unit. Standard (state) death rates per 1000 and the workers' numbers by age:${table(['Age', 'Standard rate per 1000', 'Workers'], AG.map((g, i) => [g, fmt(sr[i] * 1000, 0), ps[i]]))}In the year, <b>${O}</b> workers died.`, steps: [
        ...AG.map((g, i) => ({q: `Expected deaths, age ${g}`, a: E[i], dp: 2, tol: Math.max(0.05, E[i] * 0.01), show: `${fmt(sr[i] * 1000, 0)}/1000 × ${ps[i]}`})),
        {q: 'Total expected deaths', a: Et, dp: 2, tol: Math.max(0.1, Et * 0.01), show: E.map(x => fmt(x, 2)).join(' + ')},
        {q: 'SMR', a: 100 * O / Et, dp: 0, tol: Math.max(1.5, 100 * O / Et * 0.015), show: `${fr(O, fmt(Et, 2))} × 100`},
        {q: 'Meaning', choice: [O > Et ? 'More deaths than expected for their ages' : 'Fewer deaths than expected for their ages', O > Et ? 'Fewer deaths than expected' : 'More deaths than expected'], ans: 0, why: 'SMR compares the group with what the standard population\'s rates would predict for people of the same ages.'}],
        end: 'SMRs of different groups should not be compared with each other directly, because each uses its own age structure as the weights.'};
    }
  });

  // ---------- screening ----------
  Bio.lesson({
    id: 'screen', title: 'Screening and diagnostic tests: sensitivity, specificity, predictive values', seed: 75,
    lead: 'How good is a test? Sensitivity and specificity describe the test; predictive values describe what a result means for a patient, and they depend on how common the disease is.',
    when: [['Sensitivity', 'Of people with the disease, the share the test picks up (true positives). High sensitivity = few missed cases; good for ruling out.'], ['Specificity', 'Of people without the disease, the share the test correctly calls negative. High specificity = few false alarms; good for ruling in.'], ['Predictive values', 'PPV: chance a positive result is a true case. It falls as the disease becomes rarer, even with the same test.']],
    formula: `${table(['', 'Disease +', 'Disease −'], [['<b>Test +</b>', 'a (TP)', 'b (FP)'], ['<b>Test −</b>', 'c (FN)', 'd (TN)']])} Sensitivity = ${fr('a', 'a + c')} · Specificity = ${fr('d', 'b + d')} · PPV = ${fr('a', 'a + b')} · NPV = ${fr('d', 'c + d')} · LR+ = ${fr('sensitivity', '1 − specificity')} · LR− = ${fr('1 − sensitivity', 'specificity')}`,
    gen(lv, r) {
      const dis = int(r, 50, 300), non = int(r, 300, 2000), se = int(r, 70, 97) / 100, sp = int(r, 75, 98) / 100, a = Math.round(dis * se), c = dis - a, d = Math.round(non * sp), b = non - d;
      const steps = [{q: 'Sensitivity (%)', a: 100 * a / (a + c), dp: 1, tol: 0.2, show: `${fr(a, `${a} + ${c}`)} × 100`}, {q: 'Specificity (%)', a: 100 * d / (b + d), dp: 1, tol: 0.2, show: `${fr(d, `${b} + ${d}`)} × 100`},
        {q: 'Positive predictive value (%)', a: 100 * a / (a + b), dp: 1, tol: 0.2, show: `${fr(a, `${a} + ${b}`)} × 100`}, {q: 'Negative predictive value (%)', a: 100 * d / (c + d), dp: 1, tol: 0.2, show: `${fr(d, `${c} + ${d}`)} × 100`}];
      if (lv !== 'e') steps.push({q: 'Prevalence in this group (%)', a: 100 * dis / (dis + non), dp: 1, tol: 0.2, show: `${fr(a + c, a + b + c + d)} × 100`}, {q: 'LR+ (likelihood ratio of a positive test)', a: (a / (a + c)) / (b / (b + d)), dp: 2, tol: Math.max(0.05, (a / (a + c)) / (b / (b + d)) * 0.02), show: fr(fmt(a / (a + c), 3), `1 − ${fmt(d / (b + d), 3)}`)});
      if (lv === 'h') { const pv = 0.01, ppv = se * pv / (se * pv + (1 - sp) * (1 - pv)); steps.push({q: 'Same test used in the general population where prevalence is 1%: PPV (%)?', a: 100 * (a / (a + c)) * pv / ((a / (a + c)) * pv + (b / (b + d)) * (1 - pv)), dp: 1, tol: 0.3, show: `${fr('sens × prev', 'sens × prev + (1 − spec)(1 − prev)')} = ${fr(`${fmt(a / (a + c), 3)} × 0.01`, `${fmt(a / (a + c), 3)} × 0.01 + ${fmt(b / (b + d), 3)} × 0.99`)} × 100`, why: 'With a rare disease, most positives are false positives, even with a good test. This is why screening programmes target high-risk groups.'}); }
      return {intro: `A rapid test was compared with the gold standard in ${a + b + c + d} people:${table(['', 'Disease +', 'Disease −'], [['<b>Test +</b>', a, b], ['<b>Test −</b>', c, d]])}`, steps, end: 'Sensitivity and specificity belong to the test. Predictive values belong to the test in a particular population.'};
    }
  });
  Bio.lesson({
    id: 'kappa', title: 'Reliability: agreement and Cohen\'s kappa', seed: 76,
    lead: 'Two doctors reading the same X-rays will sometimes agree just by chance. Kappa measures agreement beyond chance.',
    when: [['When', 'Two observers (or one observer twice) classify the same subjects: repeatability of a test.'], ['Idea', 'Kappa = (observed agreement − chance agreement) ÷ (1 − chance agreement).'], ['Read kappa', 'Roughly: < 0.4 poor, 0.4–0.75 fair to good, > 0.75 excellent (Fleiss). Reliability is not validity: two readers can agree and both be wrong.']],
    formula: `Observed agreement P<sub>o</sub> = ${fr('a + d', 'N')} &nbsp;·&nbsp; Chance agreement P<sub>e</sub> = ${fr('(row₁ × col₁) + (row₂ × col₂)', 'N²')} &nbsp;·&nbsp; κ = ${fr('P<sub>o</sub> − P<sub>e</sub>', '1 − P<sub>e</sub>')}`,
    gen(lv, r) {
      const N = lv === 'e' ? 100 : int(r, 60, 240); let a, b, c, d; for (let k = 0; k < 50; k++) { a = int(r, 10, N / 2); b = int(r, 2, N / 6); c = int(r, 2, N / 6); d = N - a - b - c; if (d > 5) break; }
      const po = (a + d) / N, r1 = a + b, r2 = c + d, c1 = a + c, c2 = b + d, pe = (r1 * c1 + r2 * c2) / (N * N), k = (po - pe) / (1 - pe);
      return {intro: `Two radiologists read ${N} chest X-rays for TB:${table(['', 'Reader 2: TB', 'Reader 2: normal'], [['<b>Reader 1: TB</b>', a, b], ['<b>Reader 1: normal</b>', c, d]])}`, steps: [
        {q: 'Observed agreement P<sub>o</sub>', a: po, dp: 3, tol: 0.004, show: fr(`${a} + ${d}`, N)}, {q: 'Agreement expected by chance P<sub>e</sub>', a: pe, dp: 3, tol: 0.005, show: fr(`${r1} × ${c1} + ${r2} × ${c2}`, `${N}²`)},
        {q: 'Kappa', a: k, dp: 2, tol: 0.02, show: fr(`${fmt(po, 3)} − ${fmt(pe, 3)}`, `1 − ${fmt(pe, 3)}`)}], end: `κ = ${fmt(k, 2)}: ${k > 0.75 ? 'excellent' : k >= 0.4 ? 'fair to good' : 'poor'} agreement beyond chance.`};
    }
  });

  // ---------- survival ----------
  Bio.lesson({
    id: 'survival', title: 'Prognosis: life-table and Kaplan-Meier survival', seed: 77,
    lead: 'Patients enter a study at different times and some are lost to follow-up. Life tables use every person for as long as they are observed.',
    when: [['Life table', 'Fixed intervals (years). People withdrawn in an interval count as at risk for half of it.'], ['Kaplan-Meier', 'Survival is recalculated at each death; people censored before a death drop out of the risk set.'], ['Result', 'Cumulative survival = the product of the chances of surviving each interval (or each death time).']],
    formula: `Effective at risk = alive at start − ½ withdrawn &nbsp;·&nbsp; q = ${fr('deaths', 'effective at risk')} &nbsp;·&nbsp; p = 1 − q &nbsp;·&nbsp; cumulative survival = p₁ × p₂ × … &nbsp;·&nbsp; KM: S(t) = Π (1 − dᵢ / nᵢ)`,
    gen(lv, r) {
      if (lv === 'h') {
        const n = 8; let times = []; for (let i = 0; i < n; i++) times.push([int(r, 1, 30), r() < 0.35 ? 0 : 1]); times.sort((p, q) => p[0] - q[0] || q[1] - p[1]);
        const uniq = []; times.forEach((t, i) => { if (i && t[0] === times[i - 1][0] && t[1] === times[i - 1][1]) t[0] += 1; uniq.push(t); }); uniq.sort((p, q) => p[0] - q[0] || q[1] - p[1]);
        let atRisk = n, S = 1; const steps = [], rows = [];
        uniq.forEach(([t, d]) => { if (d) { S *= (1 - 1 / atRisk); rows.push([t, atRisk, fmt(S, 3)]); if (steps.length < 4) steps.push({q: `Survival just after the death at month ${t} (${atRisk} at risk)`, a: S, dp: 3, tol: 0.006, show: `previous S × (1 − 1/${atRisk})`}); } atRisk--; });
        if (!steps.length) steps.push({q: 'Survival at the end (no deaths)', a: 1, dp: 2});
        return {intro: `Months of follow-up of ${n} patients after surgery (<b>+</b> = still alive when last seen, censored): ${uniq.map(([t, d]) => t + (d ? '' : '+')).join(', ')}`, steps, end: `Kaplan-Meier table:${table(['Death at month', 'At risk', 'S(t)'], rows)}Censored people count in the risk set until their time, then leave without changing S.`};
      }
      const k = 3; let alive = int(r, 150, 400); const rows = [], steps = []; let S = 1;
      for (let i = 0; i < k; i++) { const dd = Math.round(alive * int(r, 8, 25) / 100), w = lv === 'm' ? int(r, 5, 30) : 0, eff = alive - w / 2, q = dd / eff, p = 1 - q; S *= p;
        rows.push([`Year ${i + 1}`, alive, dd, w]);
        steps.push(...(lv === 'm' ? [{q: `Year ${i + 1}: effective number at risk`, a: eff, dp: 1, tol: 0.1, show: `${alive} − ${w}/2`}] : []), {q: `Year ${i + 1}: probability of surviving the year`, a: p, dp: 3, tol: 0.004, show: `1 − ${fr(dd, fmt(eff, 1))}`}, {q: `Cumulative survival to the end of year ${i + 1}`, a: S, dp: 3, tol: 0.006, show: i ? 'previous cumulative survival × this year\'s p' : 'same as year 1\'s p'});
        alive = alive - dd - w; }
      return {intro: `Patients with oral cancer after treatment:${table(['Interval', 'Alive at start', 'Died', 'Withdrawn (lost or study ended)'], rows)}`, steps, end: `3-year survival ≈ ${fmt(100 * S, 1)}%. Assumes people withdrawn have the same prognosis as those who stay.`};
    }
  });

  // ---------- cohort ----------
  Bio.lesson({
    id: 'cohort', title: 'Cohort study: relative risk and attributable risk', seed: 78, note: NOTE_G,
    lead: 'Follow exposed and unexposed people and compare how many develop the disease.',
    when: [['Relative risk', 'Incidence in exposed ÷ incidence in unexposed: strength of association, used for causal reasoning.'], ['Attributable risk', 'Incidence in exposed − unexposed: the excess risk due to the exposure among the exposed. AR% = the share of their disease due to the exposure.'], ['Population attributable risk', 'How much disease in the whole population would go if the exposure were removed: used for public health planning.']],
    formula: `RR = ${fr('a/(a+b)', 'c/(c+d)')} &nbsp;·&nbsp; AR = I<sub>e</sub> − I<sub>u</sub> &nbsp;·&nbsp; AR% = ${fr('I<sub>e</sub> − I<sub>u</sub>', 'I<sub>e</sub>')} × 100 &nbsp;·&nbsp; PAR = I<sub>total</sub> − I<sub>u</sub> &nbsp;·&nbsp; PAR% = ${fr('I<sub>total</sub> − I<sub>u</sub>', 'I<sub>total</sub>')} × 100`,
    gen(lv, r) {
      const ne = int(r, 10, 60) * 100, nu = int(r, 20, 90) * 100, a = Math.round(ne * int(r, 20, 80) / 1000), c = Math.round(nu * int(r, 5, 25) / 1000), b = ne - a, d = nu - c, Ie = a / ne, Iu = c / nu, It = (a + c) / (ne + nu);
      const steps = [{q: 'Incidence in exposed (per 1000)', a: 1000 * Ie, dp: 2, tol: 0.05, show: `${fr(a, ne)} × 1000`}, {q: 'Incidence in unexposed (per 1000)', a: 1000 * Iu, dp: 2, tol: 0.05, show: `${fr(c, nu)} × 1000`}, {q: 'Relative risk', a: Ie / Iu, dp: 2, tol: Math.max(0.03, Ie / Iu * 0.01), show: fr(fmt(1000 * Ie, 2), fmt(1000 * Iu, 2))}];
      if (lv !== 'e') steps.push({q: 'Attributable risk (per 1000)', a: 1000 * (Ie - Iu), dp: 2, tol: 0.05, show: `${fmt(1000 * Ie, 2)} − ${fmt(1000 * Iu, 2)}`}, {q: 'AR% (attributable risk percent in the exposed)', a: 100 * (Ie - Iu) / Ie, dp: 1, tol: 0.3, show: `${fr(fmt(1000 * (Ie - Iu), 2), fmt(1000 * Ie, 2))} × 100`});
      if (lv === 'h') steps.push({q: 'Incidence in the total population (per 1000)', a: 1000 * It, dp: 2, tol: 0.05, show: `${fr(`${a} + ${c}`, `${ne} + ${nu}`)} × 1000`}, {q: 'PAR% (share of all cases due to the exposure)', a: 100 * (It - Iu) / It, dp: 1, tol: 0.3, show: `${fr(`${fmt(1000 * It, 2)} − ${fmt(1000 * Iu, 2)}`, fmt(1000 * It, 2))} × 100`});
      return {intro: `A 10-year cohort study of tobacco chewing and oral cancer:${table(['', 'Oral cancer', 'No cancer', 'Total'], [['<b>Chewers</b>', a, b, ne], ['<b>Non-chewers</b>', c, d, nu]])}`, steps, end: `RR ${fmt(Ie / Iu, 2)}: chewers had ${fmt(Ie / Iu, 1)} times the risk. ${Ie / Iu > 1 ? 'The attributable risk says how much of their risk could be prevented by stopping the exposure.' : ''}`};
    }
  });

  // ---------- case-control ----------
  Bio.lesson({
    id: 'casecontrol', title: 'Case-control study: the odds ratio', seed: 79, note: NOTE_G + ' Matched pairs: b = pairs where only the case was exposed, c = pairs where only the control was exposed.',
    lead: 'Start with cases and controls and look back at exposure. Incidence cannot be calculated, but the odds ratio estimates the relative risk when the disease is rare.',
    when: [['When', 'Rare diseases, long latency, many possible exposures, quick and cheap studies.'], ['Odds ratio', 'Odds of exposure among cases ÷ odds of exposure among controls = ad/bc.'], ['Matched design', 'Each case has a matched control; only pairs that differ in exposure count: OR = b/c.']],
    formula: `OR = ${fr('a/c', 'b/d')} = ${fr('ad', 'bc')} &nbsp;·&nbsp; matched OR = ${fr('b', 'c')} &nbsp;·&nbsp; 95% CI = e<sup>ln OR ± 1.96 √(1/a + 1/b + 1/c + 1/d)</sup>`,
    gen(lv, r) {
      if (lv === 'm') { const b = int(r, 10, 40), c = int(r, 4, 25), both = int(r, 10, 40), none = int(r, 30, 80);
        return {intro: `Matched case-control study of hip fracture and sedative use (${b + c + both + none} pairs):${table(['', 'Control exposed', 'Control not exposed'], [['<b>Case exposed</b>', both, `b = ${b}`], ['<b>Case not exposed</b>', `c = ${c}`, none]])}`, steps: [
          {q: 'Which pairs give information?', choice: ['Only the discordant pairs (b and c)', 'All pairs'], ans: 0, why: 'Pairs where both or neither were exposed tell us nothing about the difference between cases and controls.'}, {q: 'Matched odds ratio', a: b / c, dp: 2, tol: 0.03, show: fr(b, c)}], end: 'Matching controls for confounders (age, sex) must be analysed as matched pairs.'}; }
      const cases = int(r, 60, 250), ctrl = cases * pick(r, [1, 2]), a = Math.round(cases * int(r, 30, 70) / 100), b = Math.round(ctrl * int(r, 15, 45) / 100), c = cases - a, d = ctrl - b, OR = a * d / (b * c), se = Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d);
      const steps = [{q: 'Odds of exposure among cases', a: a / c, dp: 3, tol: 0.005, show: fr(a, c)}, {q: 'Odds of exposure among controls', a: b / d, dp: 3, tol: 0.005, show: fr(b, d)}, {q: 'Odds ratio', a: OR, dp: 2, tol: Math.max(0.03, OR * 0.01), show: fr(`${a} × ${d}`, `${b} × ${c}`)}];
      if (lv === 'h') steps.push({q: 'SE of ln(OR)', a: se, dp: 3, tol: 0.005, show: sq(`1/${a} + 1/${b} + 1/${c} + 1/${d}`)}, {q: 'Lower 95% limit', a: Math.exp(Math.log(OR) - 1.96 * se), dp: 2, tol: 0.04, show: `e<sup>ln ${fmt(OR, 2)} − 1.96 × ${fmt(se, 3)}</sup>`}, {q: 'Upper 95% limit', a: Math.exp(Math.log(OR) + 1.96 * se), dp: 2, tol: 0.05, show: `e<sup>ln ${fmt(OR, 2)} + 1.96 × ${fmt(se, 3)}</sup>`});
      return {intro: `Case-control study of lung cancer and indoor cooking smoke (chulha use):${table(['', 'Cases', 'Controls'], [['<b>Exposed</b>', `a = ${a}`, `b = ${b}`], ['<b>Not exposed</b>', `c = ${c}`, `d = ${d}`]])}`, steps, end: `OR ${fmt(OR, 2)}. Because lung cancer is rare, this approximates the relative risk.`};
    }
  });

  // ---------- trials ----------
  Bio.lesson({
    id: 'rct', title: 'Randomised trials: ARR, RRR, NNT and vaccine efficacy', seed: 80,
    lead: 'How much does a treatment or vaccine help? The same result can be expressed in ways that sound very different.',
    when: [['ARR', 'Absolute risk reduction = control event rate − treated event rate. The real difference in risk.'], ['RRR', 'Relative risk reduction = ARR ÷ control event rate. Sounds impressive even when the ARR is tiny.'], ['NNT', 'Number needed to treat = 1 ÷ ARR: how many people must be treated to prevent one bad outcome. Vaccine efficacy is the RRR of a vaccine trial.']],
    formula: `ARR = CER − EER &nbsp;·&nbsp; RRR = ${fr('ARR', 'CER')} &nbsp;·&nbsp; NNT = ${fr(1, 'ARR')} &nbsp;·&nbsp; Vaccine efficacy = ${fr('ARU − ARV', 'ARU')} × 100`,
    gen(lv, r) {
      if (lv === 'h') { const nu = int(r, 10, 30) * 100, nv = nu, cu = Math.round(nu * int(r, 30, 80) / 1000), cv = Math.round(nv * int(r, 3, 20) / 1000), aru = cu / nu, arv = cv / nv;
        return {intro: `Vaccine trial against rotavirus diarrhoea: ${cu} cases among ${nu} children given placebo, ${cv} cases among ${nv} vaccinated children.`, steps: [{q: 'Attack rate in unvaccinated ARU (per 1000)', a: 1000 * aru, dp: 1, tol: 0.2, show: `${fr(cu, nu)} × 1000`}, {q: 'Attack rate in vaccinated ARV (per 1000)', a: 1000 * arv, dp: 1, tol: 0.2, show: `${fr(cv, nv)} × 1000`}, {q: 'Vaccine efficacy (%)', a: 100 * (aru - arv) / aru, dp: 1, tol: 0.5, show: `${fr(`${fmt(1000 * aru, 1)} − ${fmt(1000 * arv, 1)}`, fmt(1000 * aru, 1))} × 100`}, {q: 'Number needed to vaccinate to prevent one case', a: 1 / (aru - arv), dp: 0, tol: Math.max(1, 0.02 / (aru - arv)), show: `${fr(1, fmt(aru - arv, 4))}`}], end: 'Efficacy is measured in a trial; effectiveness is what the vaccine achieves in routine use.'}; }
      const n = int(r, 5, 20) * 100, cer = int(r, 8, 30) / 100, eer = cer * int(r, 40, 85) / 100, ce = Math.round(n * cer), ee = Math.round(n * eer), C = ce / n, E = ee / n;
      const steps = [{q: 'Control event rate CER (%)', a: 100 * C, dp: 1, tol: 0.2, show: `${fr(ce, n)} × 100`}, {q: 'Experimental event rate EER (%)', a: 100 * E, dp: 1, tol: 0.2, show: `${fr(ee, n)} × 100`}, {q: 'ARR (percentage points)', a: 100 * (C - E), dp: 1, tol: 0.2, show: `${fmt(100 * C, 1)} − ${fmt(100 * E, 1)}`}, {q: 'RRR (%)', a: 100 * (C - E) / C, dp: 1, tol: 0.5, show: `${fr(fmt(100 * (C - E), 1), fmt(100 * C, 1))} × 100`}];
      if (lv === 'm') steps.push({q: 'NNT (round up)', a: Math.ceil(1 / (C - E)), dp: 0, tol: 1, show: `${fr(1, fmt(C - E, 4))} = ${fmt(1 / (C - E), 1)} → round up`});
      return {intro: `A trial of a statin: ${n} people in each arm. Heart attacks in 5 years: placebo ${ce}, statin ${ee}.`, steps, end: 'Always ask for the absolute risk reduction or NNT, not only the relative reduction.'};
    }
  });

  // ---------- herd immunity ----------
  Bio.lesson({
    id: 'herd', title: 'R₀, herd immunity and vaccine coverage', seed: 81,
    lead: 'How many people must be immune to stop an infection spreading?',
    when: [['R₀', 'Average number of new infections caused by one case in a fully susceptible population.'], ['Herd immunity threshold', 'If more than 1 − 1/R₀ of people are immune, each case infects fewer than one other on average and the outbreak dies out.'], ['Coverage', 'Vaccines are not 100% effective, so the coverage needed = threshold ÷ vaccine effectiveness.']],
    formula: `HIT = 1 − ${fr(1, 'R₀')} &nbsp;·&nbsp; R = R₀ × (1 − proportion immune) &nbsp;·&nbsp; coverage needed = ${fr('HIT', 'vaccine effectiveness')}`,
    extra: herdWidget,
    gen(lv, r) {
      const d = pick(r, [['measles', int(r, 12, 18)], ['pertussis', int(r, 12, 17)], ['rubella', int(r, 6, 7)], ['polio', int(r, 5, 7)], ['diphtheria', int(r, 6, 7)], ['mumps', int(r, 4, 7)], ['COVID-19 (early variant)', 3]]), R0 = d[1], h = 1 - 1 / R0, ve = int(r, 85, 97) / 100, imm = int(r, 50, 92) / 100;
      const steps = [{q: `Herd immunity threshold for ${d[0]} with R₀ = ${R0} (%)`, a: 100 * h, dp: 1, tol: 0.3, show: `(1 − ${fr(1, R0)}) × 100`}];
      if (lv !== 'e') steps.push({q: `Vaccine effectiveness is ${fmt(ve * 100, 0)}%. Coverage needed (%)`, a: 100 * h / ve, dp: 1, tol: 0.5, show: `${fr(fmt(h, 3), fmt(ve, 2))} × 100`, why: h / ve > 1 ? 'Above 100%: one dose cannot get there, which is why a second dose or a better vaccine is needed.' : ''});
      if (lv === 'h') steps.push({q: `If ${fmt(imm * 100, 0)}% of people are immune, what is the effective R?`, a: R0 * (1 - imm), dp: 2, tol: 0.05, show: `${R0} × (1 − ${fmt(imm, 2)})`}, {q: 'Will an outbreak grow?', choice: ['Yes (R > 1)', 'No (R < 1)'], ans: R0 * (1 - imm) > 1 ? 0 : 1, why: 'Each case must infect more than one other person for an outbreak to grow.'});
      return {intro: `${d[0][0].toUpperCase() + d[0].slice(1)}: basic reproduction number R₀ ≈ ${R0}.`, steps, end: 'The higher R₀, the higher the coverage needed: measles needs about 95%.'};
    }
  });

  // ---------- confounding ----------
  Bio.lesson({
    id: 'mh', title: 'Confounding and the Mantel-Haenszel adjusted odds ratio', seed: 82, note: NOTE_G,
    lead: 'A third factor linked to both exposure and disease can create or hide an association. Stratify by it and combine the strata.',
    when: [['Confounder', 'Associated with the exposure, a risk factor for the disease, and not on the causal path between them (e.g. smoking when studying alcohol and lung cancer).'], ['Check', 'Compare the crude OR with the stratum-specific ORs. If the strata agree with each other but differ from the crude OR (by more than about 10%), the factor confounds.'], ['Interaction', 'If the stratum ORs differ a lot from each other, report them separately (effect modification) instead of combining.']],
    formula: `OR<sub>MH</sub> = ${fr('Σ (aᵢdᵢ / nᵢ)', 'Σ (bᵢcᵢ / nᵢ)')} over the strata`,
    gen(lv, r) {
      const mk = (pe, n1, n0, orr) => { const b = Math.round(n0 * pe), odd = orr * pe / (1 - pe), pc = odd / (1 + odd), a = Math.round(n1 * pc); return [a, b, n1 - a, n0 - b]; };
      const trueOR = pick(r, [1, 1, 1.5, 2]), S = [mk(int(r, 50, 75) / 100, int(r, 60, 150), int(r, 30, 80), trueOR), mk(int(r, 8, 25) / 100, int(r, 20, 60), int(r, 80, 180), trueOR)];
      const or = s => s[0] * s[3] / (s[1] * s[2]), crude = [S[0][0] + S[1][0], S[0][1] + S[1][1], S[0][2] + S[1][2], S[0][3] + S[1][3]], n = s => s[0] + s[1] + s[2] + s[3];
      const num = S.reduce((t, s) => t + s[0] * s[3] / n(s), 0), den = S.reduce((t, s) => t + s[1] * s[2] / n(s), 0), mh = num / den;
      const tb = s => table(['', 'Cases', 'Controls'], [['<b>Alcohol</b>', s[0], s[1]], ['<b>No alcohol</b>', s[2], s[3]]]);
      return {intro: `Case-control study of alcohol and lung cancer, split by smoking:<div style="display:flex;gap:1rem;flex-wrap:wrap"><div><b>Smokers</b>${tb(S[0])}</div><div><b>Non-smokers</b>${tb(S[1])}</div></div>`, steps: [
        {q: 'Crude OR (add the two tables together)', a: or(crude), dp: 2, tol: Math.max(0.03, or(crude) * 0.02), show: `Combined: a = ${crude[0]}, b = ${crude[1]}, c = ${crude[2]}, d = ${crude[3]} → ${fr(`${crude[0]} × ${crude[3]}`, `${crude[1]} × ${crude[2]}`)}`},
        {q: 'OR among smokers', a: or(S[0]), dp: 2, tol: Math.max(0.03, or(S[0]) * 0.02), show: fr(`${S[0][0]} × ${S[0][3]}`, `${S[0][1]} × ${S[0][2]}`)}, {q: 'OR among non-smokers', a: or(S[1]), dp: 2, tol: Math.max(0.03, or(S[1]) * 0.02), show: fr(`${S[1][0]} × ${S[1][3]}`, `${S[1][1]} × ${S[1][2]}`)},
        {q: 'Mantel-Haenszel OR', a: mh, dp: 2, tol: Math.max(0.03, mh * 0.02), show: fr(S.map(s => `${s[0]}×${s[3]}/${n(s)}`).join(' + '), S.map(s => `${s[1]}×${s[2]}/${n(s)}`).join(' + '))},
        {q: 'Is smoking a confounder here?', choice: ['Yes: the adjusted OR differs clearly from the crude OR', 'No: crude and adjusted ORs are similar'], ans: Math.abs(or(crude) - mh) / mh > 0.1 ? 0 : 1, why: `Crude ${fmt(or(crude), 2)} vs adjusted ${fmt(mh, 2)}. Drinkers smoke more, and smoking causes lung cancer.`}],
        end: 'Confounding can also be controlled in the design (randomisation, restriction, matching) or the analysis (stratification, regression).'};
    }
  });

  function herdWidget(el) {
    el.innerHTML = `<div class="bio-fig"><div class="cap"><b>Try it:</b> change R₀ and the share of people immune. Each dot is a person: red infected, green immune, grey susceptible.</div><svg viewBox="0 0 300 150" role="img" aria-label="Herd immunity"></svg><label class="cap">R₀: <b class="v1"></b><input type="range" min="1.2" max="18" step="0.1" value="6"></label><label class="cap">Immune: <b class="v2"></b><input type="range" min="0" max="99" step="1" value="60"></label><div class="cap bio-hd"></div></div>`;
    const svg = el.querySelector('svg'), [a, b] = el.querySelectorAll('input'), out = el.querySelector('.bio-hd');
    const draw = () => {
      const R0 = +a.value, im = +b.value / 100, R = R0 * (1 - im), hit = 1 - 1 / R0; el.querySelector('.v1').textContent = fmt(R0, 1); el.querySelector('.v2').textContent = Math.round(im * 100) + '%';
      let h = '', seed = 3; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280; const gens = R > 1 ? 4 : 2; let inf = 1;
      for (let i = 0; i < 200; i++) { const x = 8 + (i % 20) * 14.5, y = 8 + Math.floor(i / 20) * 14, z = rnd(); const imm = z < im; h += `<circle cx="${x}" cy="${y}" r="5" fill="${imm ? '#16a34a' : '#cbd5e1'}"/>`; }
      for (let g = 0; g < gens; g++) inf = Math.min(80, inf + Math.round(inf * R * 0.6));
      seed = 11; for (let i = 0; i < (R > 1 ? inf : 1 + Math.round(R * 2)); i++) { const k = Math.floor(rnd() * 200); h += `<circle cx="${8 + (k % 20) * 14.5}" cy="${8 + Math.floor(k / 20) * 14}" r="5" fill="#dc2626"/>`; }
      svg.innerHTML = h; out.innerHTML = `Effective R = ${fmt(R0, 1)} × (1 − ${fmt(im, 2)}) = <b>${fmt(R, 2)}</b>. Herd immunity threshold = ${fmt(100 * hit, 0)}%. ${R > 1 ? 'R above 1: the outbreak grows.' : 'R below 1: chains of infection die out.'}`;
    };
    a.oninput = b.oninput = draw; draw();
  }
})();
