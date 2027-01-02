/* Biostatistics step by step: the maths. Plain functions, no libraries, so every number on the lesson pages can be
   worked by hand and checked here. Distributions use the standard continued-fraction methods (Numerical Recipes style);
   tested against SciPy before release (see scripts in the lesson notes). Works in the browser (window.BS) and in Node. */
(function (root) {
  'use strict';
  const sum = a => a.reduce((s, x) => s + x, 0);
  const mean = a => sum(a) / a.length;
  const sorted = a => a.slice().sort((x, y) => x - y);
  function median(a) { const s = sorted(a), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
  function modes(a) { const c = new Map(); a.forEach(x => c.set(x, (c.get(x) || 0) + 1)); const top = Math.max(...c.values()); return top < 2 ? [] : [...c].filter(([, n]) => n === top).map(([x]) => x).sort((x, y) => x - y); }
  const ss = a => { const m = mean(a); return sum(a.map(x => (x - m) ** 2)); };
  const variance = a => ss(a) / (a.length - 1);
  const sd = a => Math.sqrt(variance(a));
  // quartile by the (n + 1)p position, as most Indian and UK textbooks teach it
  function quantile(a, p) { const s = sorted(a), pos = (s.length + 1) * p; if (pos <= 1) return s[0]; if (pos >= s.length) return s[s.length - 1]; const i = Math.floor(pos), f = pos - i; return s[i - 1] + f * (s[i] - s[i - 1]); }

  // ---- special functions ----
  function lgamma(x) {
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015;
    for (let j = 0; j < 6; j++) s += c[j] / ++y;
    return -t + Math.log(2.5066282746310005 * s / x);
  }
  function betacf(a, b, x) {
    const FP = 1e-30; let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FP) d = FP; d = 1 / d; let h = d;
    for (let m = 1; m <= 300; m++) {
      const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FP) d = FP; c = 1 + aa / c; if (Math.abs(c) < FP) c = FP; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FP) d = FP; c = 1 + aa / c; if (Math.abs(c) < FP) c = FP; d = 1 / d;
      const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-14) break;
    }
    return h;
  }
  function ibeta(x, a, b) {          // regularised incomplete beta I_x(a, b)
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function gammp(a, x) {             // regularised lower incomplete gamma P(a, x)
    if (x <= 0) return 0;
    if (x < a + 1) { let ap = a, del = 1 / a, s = del; for (let n = 0; n < 500; n++) { ap++; del *= x / ap; s += del; if (Math.abs(del) < Math.abs(s) * 3e-14) break; } return s * Math.exp(-x + a * Math.log(x) - lgamma(a)); }
    const FP = 1e-30; let b = x + 1 - a, c = 1 / FP, d = 1 / b, h = d;
    for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < FP) d = FP; c = b + an / c; if (Math.abs(c) < FP) c = FP; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-14) break; }
    return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
  }
  function erf(x) { const t = Math.sign(x) * gammp(0.5, x * x); return t; }
  const normCdf = z => 0.5 * (1 + erf(z / Math.SQRT2));
  function normInv(p) {             // Acklam's method, refined once
    if (p <= 0) return -Infinity; if (p >= 1) return Infinity;
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    let q, r, x;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else { q = p - 0.5; r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    const e = normCdf(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
    return x - u / (1 + x * u / 2);
  }
  function tCdf(t, df) { const x = df / (df + t * t), p = 0.5 * ibeta(x, df / 2, 0.5); return t >= 0 ? 1 - p : p; }
  const chi2Cdf = (x, df) => x <= 0 ? 0 : gammp(df / 2, x / 2);
  const fCdf = (x, d1, d2) => x <= 0 ? 0 : ibeta(d1 * x / (d1 * x + d2), d1 / 2, d2 / 2);
  function invert(cdf, p, lo, hi) { for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (cdf(m) < p) lo = m; else hi = m; } return (lo + hi) / 2; }
  const tInv = (p, df) => invert(t => tCdf(t, df), p, -1e3, 1e3);
  const chi2Inv = (p, df) => invert(x => chi2Cdf(x, df), p, 0, 1e4);
  const fInv = (p, d1, d2) => invert(x => fCdf(x, d1, d2), p, 0, 1e5);
  // two-sided p-values
  const pZ = z => 2 * (1 - normCdf(Math.abs(z)));
  const pT = (t, df) => 2 * (1 - tCdf(Math.abs(t), df));

  // ---- ranks (ties get the average rank) ----
  function ranks(a) {
    const idx = a.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), r = new Array(a.length);
    for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; const avg = (i + j + 2) / 2; for (let k = i; k <= j; k++) r[idx[k][1]] = avg; i = j + 1; }
    return r;
  }

  // ---- matrices (arrays of rows) ----
  const T = M => M[0].map((_, j) => M.map(r => r[j]));
  const mul = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, x, k) => s + x * B[k][j], 0)));
  function det(M) { const n = M.length; if (n === 1) return M[0][0]; if (n === 2) return M[0][0] * M[1][1] - M[0][1] * M[1][0]; return M[0].reduce((s, x, j) => s + (j % 2 ? -1 : 1) * x * det(minor(M, 0, j)), 0); }
  const minor = (M, i, j) => M.filter((_, r) => r !== i).map(r => r.filter((_, c) => c !== j));
  const cofactors = M => M.map((r, i) => r.map((_, j) => ((i + j) % 2 ? -1 : 1) * det(minor(M, i, j))));
  function inverse(M) { const d = det(M); if (M.length === 2) return [[M[1][1] / d, -M[0][1] / d], [-M[1][0] / d, M[0][0] / d]]; return T(cofactors(M)).map(r => r.map(x => x / d)); }

  // ---- tests ----
  function oneT(a, mu0) { const n = a.length, m = mean(a), s = sd(a), se = s / Math.sqrt(n), t = (m - mu0) / se; return {n, m, s, se, t, df: n - 1, p: pT(t, n - 1)}; }
  function pooledT(a, b) { const n1 = a.length, n2 = b.length, m1 = mean(a), m2 = mean(b), v1 = variance(a), v2 = variance(b), sp2 = ((n1 - 1) * v1 + (n2 - 1) * v2) / (n1 + n2 - 2), se = Math.sqrt(sp2 * (1 / n1 + 1 / n2)), t = (m1 - m2) / se, df = n1 + n2 - 2; return {n1, n2, m1, m2, v1, v2, sp2, se, t, df, p: pT(t, df)}; }
  function welchT(a, b) { const n1 = a.length, n2 = b.length, m1 = mean(a), m2 = mean(b), v1 = variance(a), v2 = variance(b), q1 = v1 / n1, q2 = v2 / n2, se = Math.sqrt(q1 + q2), t = (m1 - m2) / se, df = (q1 + q2) ** 2 / (q1 * q1 / (n1 - 1) + q2 * q2 / (n2 - 1)); return {n1, n2, m1, m2, v1, v2, q1, q2, se, t, df, p: pT(t, df)}; }
  function pairedT(a, b) { const d = a.map((x, i) => x - b[i]); return Object.assign({d}, oneT(d, 0)); }
  function anova1(groups) {
    const all = groups.flat(), N = all.length, k = groups.length, G = mean(all);
    const ssb = sum(groups.map(g => g.length * (mean(g) - G) ** 2)), ssw = sum(groups.map(ss)), dfb = k - 1, dfw = N - k, msb = ssb / dfb, msw = ssw / dfw, F = msb / msw;
    return {N, k, G, ssb, ssw, sst: ss(all), dfb, dfw, msb, msw, F, p: 1 - fCdf(F, dfb, dfw)};
  }
  function chiSq(tab, yates) {
    const R = tab.map(sum), C = tab[0].map((_, j) => sum(tab.map(r => r[j]))), N = sum(R), E = tab.map((r, i) => r.map((_, j) => R[i] * C[j] / N));
    const parts = tab.map((r, i) => r.map((o, j) => ((yates ? Math.max(0, Math.abs(o - E[i][j]) - 0.5) : Math.abs(o - E[i][j])) ** 2) / E[i][j]));
    const x2 = sum(parts.flat()), df = (tab.length - 1) * (tab[0].length - 1);
    return {R, C, N, E, parts, x2, df, p: 1 - chi2Cdf(x2, df)};
  }
  const lfact = n => lgamma(n + 1);
  function fisher2x2(a, b, c, d) {    // two-sided: sum of tables no more likely than the one seen
    const r1 = a + b, r2 = c + d, c1 = a + c, n = r1 + r2, pr = x => Math.exp(lfact(r1) + lfact(r2) + lfact(c1) + lfact(n - c1) - lfact(n) - lfact(x) - lfact(r1 - x) - lfact(c1 - x) - lfact(r2 - c1 + x));
    const p0 = pr(a), lo = Math.max(0, c1 - r2), hi = Math.min(r1, c1); let p = 0; const all = [];
    for (let x = lo; x <= hi; x++) { const q = pr(x); all.push([x, q]); if (q <= p0 * (1 + 1e-7)) p += q; }
    return {p0, p: Math.min(1, p), all};
  }
  function mcnemar(b, c, cc) { const x2 = ((cc ? Math.max(0, Math.abs(b - c) - 1) : Math.abs(b - c)) ** 2) / (b + c); return {x2, p: 1 - chi2Cdf(x2, 1)}; }
  function propCI(x, n, z = 1.96) { const p = x / n, se = Math.sqrt(p * (1 - p) / n); return {p, se, lo: p - z * se, hi: p + z * se}; }
  function twoProp(x1, n1, x2, n2) { const p1 = x1 / n1, p2 = x2 / n2, pp = (x1 + x2) / (n1 + n2), se = Math.sqrt(pp * (1 - pp) * (1 / n1 + 1 / n2)), z = (p1 - p2) / se; return {p1, p2, pp, se, z, p: pZ(z)}; }
  function mannWhitney(a, b) {
    const r = ranks(a.concat(b)), n1 = a.length, n2 = b.length, R1 = sum(r.slice(0, n1)), R2 = sum(r.slice(n1)), U1 = R1 - n1 * (n1 + 1) / 2, U2 = n1 * n2 - U1, U = Math.min(U1, U2);
    const mu = n1 * n2 / 2, sigma = Math.sqrt(n1 * n2 * (n1 + n2 + 1) / 12), z = (U - mu) / sigma;
    return {r, n1, n2, R1, R2, U1, U2, U, mu, sigma, z, p: pZ(z)};
  }
  function wilcoxon(a, b) {
    const d = a.map((x, i) => x - b[i]).filter(x => x !== 0), r = ranks(d.map(Math.abs)), Wp = sum(r.filter((_, i) => d[i] > 0)), Wm = sum(r.filter((_, i) => d[i] < 0)), n = d.length, W = Math.min(Wp, Wm);
    const mu = n * (n + 1) / 4, sigma = Math.sqrt(n * (n + 1) * (2 * n + 1) / 24), z = (W - mu) / sigma;
    return {d, r, n, Wp, Wm, W, mu, sigma, z, p: pZ(z)};
  }
  function kruskal(groups) {
    const all = groups.flat(), r = ranks(all), N = all.length; let at = 0; const R = groups.map(g => { const s = sum(r.slice(at, at + g.length)); at += g.length; return s; });
    const H = 12 / (N * (N + 1)) * sum(R.map((x, i) => x * x / groups[i].length)) - 3 * (N + 1), df = groups.length - 1;
    return {r, N, R, H, df, p: 1 - chi2Cdf(H, df)};
  }
  function pearson(x, y) {
    const n = x.length, Sx = sum(x), Sy = sum(y), Sxx = sum(x.map(v => v * v)), Syy = sum(y.map(v => v * v)), Sxy = sum(x.map((v, i) => v * y[i]));
    const sxy = Sxy - Sx * Sy / n, sxx = Sxx - Sx * Sx / n, syy = Syy - Sy * Sy / n, r = sxy / Math.sqrt(sxx * syy), t = r * Math.sqrt((n - 2) / (1 - r * r));
    return {n, Sx, Sy, Sxx, Syy, Sxy, sxy, sxx, syy, r, t, df: n - 2, p: pT(t, n - 2)};
  }
  function spearman(x, y) { const rx = ranks(x), ry = ranks(y), n = x.length, d2 = sum(rx.map((v, i) => (v - ry[i]) ** 2)), rs = 1 - 6 * d2 / (n * (n * n - 1)); return {rx, ry, d2, rs, n, pearsonOfRanks: pearson(rx, ry).r}; }
  function linreg(x, y) {
    const P = pearson(x, y), n = x.length, b1 = P.sxy / P.sxx, b0 = P.Sy / n - b1 * P.Sx / n, fit = x.map(v => b0 + b1 * v), res = y.map((v, i) => v - fit[i]);
    const sse = sum(res.map(e => e * e)), mse = sse / (n - 2), se1 = Math.sqrt(mse / P.sxx), se0 = Math.sqrt(mse * (1 / n + (P.Sx / n) ** 2 / P.sxx)), r2 = 1 - sse / P.syy, t = b1 / se1;
    return Object.assign({}, P, {b0, b1, fit, res, sse, mse, se1, se0, r2, t1: t, df: n - 2, p1: pT(t, n - 2)});
  }
  function matreg(X, y) {            // X with a first column of 1s; y a column
    const Xt = T(X), XtX = mul(Xt, X), Xty = mul(Xt, y.map(v => [v])), inv = inverse(XtX), b = mul(inv, Xty).map(r => r[0]);
    const fit = X.map(r => r.reduce((s, v, j) => s + v * b[j], 0)), res = y.map((v, i) => v - fit[i]), n = X.length, p = X[0].length;
    const sse = sum(res.map(e => e * e)), mse = sse / (n - p), se = inv.map((r, i) => Math.sqrt(mse * r[i])), r2 = 1 - sse / ss(y);
    return {Xt, XtX, Xty, det: det(XtX), inv, b, fit, res, sse, mse, se, t: b.map((v, i) => v / se[i]), df: n - p, r2};
  }
  // logistic regression: one Newton-Raphson step from b, and the fit to convergence
  function logitStep(X, y, b) {
    const p = X.map(r => 1 / (1 + Math.exp(-r.reduce((s, v, j) => s + v * b[j], 0)))), W = p.map(q => q * (1 - q));
    const g = X[0].map((_, j) => sum(X.map((r, i) => r[j] * (y[i] - p[i])))), H = X[0].map((_, j) => X[0].map((__, k) => sum(X.map((r, i) => r[j] * r[k] * W[i])))), inv = inverse(H);
    const step = inv.map(r => r.reduce((s, v, k) => s + v * g[k], 0));
    return {p, W, g, H, inv, next: b.map((v, j) => v + step[j])};
  }
  function logit(X, y) { let b = X[0].map(() => 0), s; for (let i = 0; i < 50; i++) { s = logitStep(X, y, b); const done = s.next.every((v, j) => Math.abs(v - b[j]) < 1e-10); b = s.next; if (done) break; } const last = logitStep(X, y, b); return {b, se: last.inv.map((r, i) => Math.sqrt(r[i]))}; }

  root.BS = {sum, mean, median, modes, ss, variance, sd, quantile, sorted, lgamma, ibeta, gammp, erf, normCdf, normInv, tCdf, tInv, chi2Cdf, chi2Inv, fCdf, fInv, pZ, pT, ranks,
    T, mul, det, minor, cofactors, inverse, oneT, pooledT, welchT, pairedT, anova1, chiSq, fisher2x2, mcnemar, propCI, twoProp, mannWhitney, wilcoxon, kruskal, pearson, spearman, linreg, matreg, logitStep, logit};
})(typeof window !== 'undefined' ? window : globalThis);
