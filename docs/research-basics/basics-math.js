/* Research basics: the arithmetic only, so that it can be tested on its own.
   Sources: 2x2 table and intervals: CDC Principles of Epidemiology, Lesson 3 Section 5; Morris and Gardner,
   BMJ 1988;296:1313-6. Sample size: Charan and Biswas 2013, with the design effect and non-response
   from UN Series F No. 98. Predictive values: Altman and Bland, BMJ 1994;309:102. */
(function (root) {
  const Z = 1.96;

  // people needed to estimate a prevalence. p and d are percentages, lost is % who will not take part
  function sampleSize(p, d, deff, lost) {
    p /= 100; d /= 100; lost /= 100;
    if (!(p > 0 && p < 1 && d > 0 && d < 1 && deff >= 1 && lost >= 0 && lost < 1)) return null;
    const base = Z * Z * p * (1 - p) / (d * d);
    const up = x => Math.ceil(x - 1e-9);
    return { base: up(base), cluster: up(base * deff), total: up(base * deff / (1 - lost)) };
  }

  // a: exposed and ill, n1: all exposed, c: not exposed and ill, n0: all not exposed
  function twoByTwo(a, n1, c, n0) {
    const b = n1 - a, d = n0 - c;
    if (![a, n1, c, n0].every(Number.isInteger) || a < 0 || c < 0 || b < 0 || d < 0 || !n1 || !n0) return null;
    const r1 = a / n1, r0 = c / n0;
    const ci = (est, se) => [est * Math.exp(-Z * se), est * Math.exp(Z * se)];
    const out = { a, b, c, d, r1, r0, diff: r1 - r0, rr: null, or: null, small: Math.min(a, b, c, d) < 5 };
    if (a && c) { out.rr = r1 / r0; out.rrCI = ci(out.rr, Math.sqrt(1 / a - 1 / n1 + 1 / c - 1 / n0)); }
    if (a && b && c && d) { out.or = a * d / (b * c); out.orCI = ci(out.or, Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d)); }
    return out;
  }

  // sens, spec, prev as proportions
  function predictive(sens, spec, prev) {
    const tp = sens * prev, fp = (1 - spec) * (1 - prev), tn = spec * (1 - prev), fn = (1 - sens) * prev;
    return { ppv: tp + fp ? tp / (tp + fp) : null, npv: tn + fn ? tn / (tn + fn) : null };
  }

  // the same test in n people, as whole people
  function screen(sens, spec, prev, n) {
    const ill = Math.round(prev * n), tp = Math.round(sens * ill), tn = Math.round(spec * (n - ill));
    return { tp, fn: ill - tp, tn, fp: n - ill - tn };
  }

  // 95% interval for a proportion (Wilson's method, which stays right for small samples)
  function interval(x, n) {
    const p = x / n, k = Z * Z / n, mid = (p + k / 2) / (1 + k);
    const half = Z / (1 + k) * Math.sqrt(p * (1 - p) / n + k / (4 * n));
    return [Math.max(0, mid - half), Math.min(1, mid + half)];
  }

  function binomial(n, p, rnd) { let x = 0; for (let i = 0; i < n; i++) if (rnd() < p) x++; return x; }

  // 96 houses in 8 hamlets of 12, numbered along the road. Hamlets 6 and 7 are in the forest.
  const HOUSES = 96, PICK = 24, HAMLET = 12, FOREST = 72;
  function shuffle(list, rnd) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const range = (from, to) => Array.from({ length: to - from }, (_, i) => from + i);
  function draw(kind, rnd) {
    if (kind === 'simple') return shuffle(range(0, HOUSES), rnd).slice(0, PICK).sort((x, y) => x - y);
    if (kind === 'systematic') { const step = HOUSES / PICK, start = Math.floor(rnd() * step); return range(0, PICK).map(i => start + i * step); }
    if (kind === 'stratified') return shuffle(range(0, FOREST), rnd).slice(0, 18).concat(shuffle(range(FOREST, HOUSES), rnd).slice(0, 6)).sort((x, y) => x - y);
    if (kind === 'cluster') return shuffle(range(0, 8), rnd).slice(0, 2).sort().flatMap(h => range(h * HAMLET, (h + 1) * HAMLET));
    return [];
  }

  root.BasicsMath = { sampleSize, twoByTwo, predictive, screen, interval, binomial, draw, HOUSES, PICK, HAMLET, FOREST };
  if (typeof module !== 'undefined') module.exports = root.BasicsMath;
})(typeof window !== 'undefined' ? window : globalThis);
