/* Growth, blood pressure and anthropometric failure calculations. No page code here,
   so the same file runs in the browser and in the tests. Tables are in growth-ref.js. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./growth-ref.js'));
  else root.GrowthCalc = make(root.GrowthRef);
})(typeof self !== 'undefined' ? self : this, function (ref) {
  'use strict';
  const DAYS_PER_MONTH = 30.4375; // WHO's conversion
  const has = (x) => typeof x === 'number' && isFinite(x);
  const round = (x, n) => Number(x.toFixed(n));

  // ---- normal distribution ----
  // Error function complement: series near zero, continued fraction in the tails.
  function pnorm(z) {
    if (!has(z)) return null;
    const x = Math.abs(z);
    let tail;
    if (x > 38) tail = 0;
    else if (x < 3) {
      let sum = x, term = x;
      for (let i = 1; i < 200 && Math.abs(term) > 1e-17; i++) { term *= x * x / (2 * i + 1); sum += term; }
      tail = 0.5 - sum * Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
    } else {
      let f = 0;
      for (let i = 200; i > 0; i--) f = i / (x + f);
      tail = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) / (x + f);
    }
    return z > 0 ? 1 - tail : tail;
  }
  function qnorm(p) {
    let lo = -40, hi = 40;
    for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (pnorm(mid) < p) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  // ---- LMS ----
  const zPlain = (y, r) => r.L === 0 ? Math.log(y / r.M) / r.S : (Math.pow(y / r.M, r.L) - 1) / (r.L * r.S);
  const valueAt = (z, r) => r.L === 0 ? r.M * Math.exp(r.S * z) : r.M * Math.pow(1 + r.L * r.S * z, 1 / r.L);
  // WHO's rule for weight-based indicators: beyond 3 SD, count in steps of the 2 to 3 SD distance.
  function zAdjusted(y, r) {
    const z = zPlain(y, r);
    if (z > 3) { const s3 = valueAt(3, r); return 3 + (y - s3) / (s3 - valueAt(2, r)); }
    if (z < -3) { const s3 = valueAt(-3, r); return -3 + (y - s3) / (valueAt(-2, r) - s3); }
    return z;
  }
  const adjustedValueAt = (z, r) => {
    if (z > 3) return valueAt(3, r) + (z - 3) * (valueAt(3, r) - valueAt(2, r));
    if (z < -3) return valueAt(-3, r) + (z + 3) * (valueAt(-2, r) - valueAt(-3, r));
    return valueAt(z, r);
  };

  // ---- WHO tables ----
  const who = {};
  for (const key in ref.who) {
    who[key] = {};
    for (const sex of ['m', 'f']) {
      const t = ref.who[key][sex];
      const run = (d, k) => { let s = 0; return d.map((x) => (s += x) / k); };
      const L = t.L.length === 1 ? null : run(t.L, 1e4);
      who[key][sex] = { start: t.start, n: t.n, L, L0: t.L[0] / 1e4, M: run(t.M, 1e4), S: run(t.S, 1e5) };
    }
  }
  function rowAt(t, i) {
    return i < 0 || i >= t.n ? null : { L: t.L ? t.L[i] : t.L0, M: t.M[i], S: t.S[i] };
  }
  function between(t, i, part) {
    const a = rowAt(t, i);
    if (!a || part <= 0) return a;
    const b = rowAt(t, i + 1);
    return b && { L: a.L + part * (b.L - a.L), M: a.M + part * (b.M - a.M), S: a.S + part * (b.S - a.S) };
  }

  const FLAG = { haz: [-6, 6], waz: [-6, 5], whz: [-5, 5], baz: [-5, 5], hcz: [-5, 5] };
  function pack(key, z) {
    if (!has(z)) return null;
    const v = round(z, 2);
    return { z: v, pct: pnorm(z) * 100, flag: v < FLAG[key][0] || v > FLAG[key][1] };
  }

  /* child: { sex:'m'|'f', months, days (optional, exact), weight kg, height cm,
              measured:'l' lying | 's' standing | null, hc cm, oedema:boolean } */
  function whoScores(c) {
    const out = { haz: null, waz: null, whz: null, baz: null, hcz: null, height: null, bmi: null, set: null };
    if (!has(c.months) || c.months < 0 || (c.sex !== 'm' && c.sex !== 'f')) return out;
    const wt = has(c.weight) && c.weight > 0 ? c.weight : null;
    const ht0 = has(c.height) && c.height > 0 ? c.height : null;
    const s = c.sex;
    if (c.months < 60) {
      out.set = 'WHO 2006';
      const day = Math.floor((has(c.days) ? c.days : c.months * DAYS_PER_MONTH) + 0.5);
      let ht = ht0;
      // Lying length is about 0.7 cm more than standing height. WHO ignores "standing" before 9 months.
      if (ht && c.measured === 's' && c.months >= 9 && day < 731) ht += 0.7;
      if (ht && c.measured === 'l' && day >= 731) ht -= 0.7;
      out.height = ht;
      if (ht) out.haz = pack('haz', zPlain(ht, rowAt(who.len[s], day)));
      if (has(c.hc) && c.hc > 0) out.hcz = pack('hcz', zPlain(c.hc, rowAt(who.hc[s], day)));
      if (wt && ht) out.bmi = wt / Math.pow(ht / 100, 2);
      if (wt && !c.oedema) {
        out.waz = pack('waz', zAdjusted(wt, rowAt(who.wei[s], day)));
        if (ht) {
          out.baz = pack('baz', zAdjusted(out.bmi, rowAt(who.bmi[s], day)));
          const t = day < 731 ? who.wfl[s] : who.wfh[s];
          const r = whRow(t, ht);
          if (r) out.whz = pack('whz', zAdjusted(wt, r));
        }
      }
    } else if (c.months < 229) {
      out.set = 'WHO 2007';
      out.height = ht0;
      if (wt && ht0) out.bmi = wt / Math.pow(ht0 / 100, 2);
      const i = Math.trunc(c.months), part = c.months - i;
      const at = (t) => between(t, i - t.start, part);
      if (ht0) { const r = at(who.hfa7[s]); if (r) out.haz = pack('haz', zPlain(ht0, r)); }
      if (wt && !c.oedema) {
        if (c.months < 121) { const r = at(who.wfa7[s]); if (r) out.waz = pack('waz', zAdjusted(wt, r)); }
        if (ht0) { const r = at(who.bfa7[s]); if (r) out.baz = pack('baz', zAdjusted(out.bmi, r)); }
      }
    }
    return out;
  }
  function whRow(t, ht) {
    const lo = Math.trunc(ht * 10);
    return between(t, lo - Math.round(t.start * 10), (ht - lo / 10) / 0.1);
  }

  // ---- IAP 2015, 5 to 18 years ----
  // Straight lines between the published ages, and between the published curves on the z scale.
  // The paper prints no L, M, S, so nothing is estimated outside the outer curves.
  function iapCurves(measure, sex, years) {
    if (!has(years) || years < 5 || years > 18) return null;
    const t = ref.iap[measure][sex], pos = (years - 5) * 2, i = Math.min(Math.floor(pos), 25), f = pos - i;
    return { p: t.p, v: t.v[i].map((a, k) => a + f * (t.v[i + 1][k] - a)) };
  }
  const zOf = {};
  [3, 5, 10, 25, 50, 71, 75, 90, 95, 97].forEach((p) => { zOf[p] = qnorm(p / 100); });
  function iapScore(measure, sex, years, value) {
    const c = has(value) && value > 0 ? iapCurves(measure, sex, years) : null;
    if (!c) return null;
    const last = c.p.length - 1;
    if (value < c.v[0]) return { side: 'below', limit: c.p[0], pct: null, z: null };
    if (value > c.v[last]) return { side: 'above', limit: c.p[last], pct: null, z: null };
    let k = 0;
    while (k < last - 1 && value > c.v[k + 1]) k++;
    const a = zOf[c.p[k]], b = zOf[c.p[k + 1]];
    const z = a + (value - c.v[k]) / (c.v[k + 1] - c.v[k]) * (b - a);
    return { side: 'in', limit: null, pct: pnorm(z) * 100, z };
  }
  function iapBmiClass(sex, years, bmi) {
    const c = has(bmi) && bmi > 0 ? iapCurves('bmi', sex, years) : null;
    if (!c) return null;
    return bmi < c.v[0] ? 'thin' : bmi >= c.v[6] ? 'obese' : bmi >= c.v[5] ? 'overweight' : 'normal';
  }

  // ---- Waist (CNNS 2016-18, completed years 5 to 19) ----
  function waistScore(sex, years, wc) {
    const y = Math.floor(years + 1e-9);
    if (!has(wc) || wc <= 0 || !has(years) || y < 5 || y > 19) return null;
    const r = ref.waist[sex][y - 5], z = zPlain(wc, { L: r[0], M: r[1], S: r[2] });
    const pct = pnorm(z) * 100;
    return { z: round(z, 2), pct, high: pct >= 90 };
  }

  // ---- Blood pressure (US Fourth Report 2004; AAP 2017 fixed limits from 13 years) ----
  const HT_BANDS = [5, 10, 25, 50, 75, 90, 95];
  function cdcHeightPct(sex, months, height) {
    if (!has(height) || height <= 0 || months < 24 || months > 240) return null;
    const t = ref.cdcHeight[sex], m = Math.max(months, 24.5), i = Math.min(Math.floor(m - 24.5), t.length - 2);
    const f = m - t[i][0], a = t[i], b = t[i + 1];
    const r = { L: a[1] + f * (b[1] - a[1]), M: a[2] + f * (b[2] - a[2]), S: a[3] + f * (b[3] - a[3]) };
    return pnorm(zPlain(height, r)) * 100;
  }
  const BP_CLASS = ['Normal', 'Prehypertension', 'Stage 1 range', 'Stage 2 range'];
  function bpScore(sex, months, height, sbp, dbp) {
    const year = Math.floor(months / 12 + 1e-9);
    if (!has(months) || year < 2 || year > 17 || !(has(sbp) && sbp > 0) || !(has(dbp) && dbp > 0)) return null;
    const htPct = cdcHeightPct(sex, months, height);
    if (htPct === null) return null;
    let col = 0;
    HT_BANDS.forEach((b, i) => { if (Math.abs(b - htPct) < Math.abs(HT_BANDS[col] - htPct)) col = i; });
    const rows = ref.bp[sex][year];
    const lim = (shift) => ({ p50: rows[50][shift + col], p90: rows[90][shift + col], p95: rows[95][shift + col], p99: rows[99][shift + col] });
    const level = (v, t, fixed) => v > t.p99 + 5 ? 3 : v >= t.p95 ? 2 : v >= t.p90 || v >= fixed ? 1 : 0;
    const S = lim(0), D = lim(7);
    const sLevel = level(sbp, S, 120), dLevel = level(dbp, D, 80), top = Math.max(sLevel, dLevel);
    const out = { year, htPct, htBand: HT_BANDS[col], sbpLimits: S, dbpLimits: D, sbpClass: BP_CLASS[sLevel], dbpClass: BP_CLASS[dLevel], cls: BP_CLASS[top], level: top, aap: null };
    if (year >= 13) {
      out.aap = sbp >= 140 || dbp >= 90 ? 'Stage 2 range' : sbp >= 130 || dbp >= 80 ? 'Stage 1 range' : sbp >= 120 ? 'Elevated' : 'Normal';
    }
    return out;
  }

  // ---- Composite index of anthropometric failure, with overweight ----
  const GROUPS = [
    { key: 'none', name: 'No failure', kuiti: 'A', bejarano: 'A' },
    { key: 'W', name: 'Wasting only', kuiti: 'B', bejarano: 'B', under: true },
    { key: 'WU', name: 'Wasting and underweight', kuiti: 'C', bejarano: 'C', under: true },
    { key: 'WSU', name: 'Wasting, stunting and underweight', kuiti: 'D', bejarano: 'D', under: true },
    { key: 'SU', name: 'Stunting and underweight', kuiti: 'E', bejarano: 'E', under: true },
    { key: 'S', name: 'Stunting only', kuiti: 'F', bejarano: 'F', under: true },
    { key: 'U', name: 'Underweight only', kuiti: 'Y', bejarano: 'Y', under: true },
    { key: 'SO', name: 'Stunting and overweight', kuiti: 'G', bejarano: 'H', over: true, both: true },
    { key: 'O', name: 'Overweight only', kuiti: 'H', bejarano: 'G', over: true },
    { key: 'WS', name: 'Wasting and stunting, not underweight', kuiti: null, bejarano: null, under: true },
    { key: 'UO', name: 'Underweight and overweight', kuiti: null, bejarano: null, over: true, both: true },
    { key: 'SUO', name: 'Stunting, underweight and overweight', kuiti: null, bejarano: null, over: true, both: true }
  ];
  const byKey = {};
  GROUPS.forEach((g) => { byKey[g.key] = g; });
  // w: WHO scores; needs height-for-age, weight-for-age and weight-for-height (or BMI-for-age from 5 years).
  function failure(w, months, overCut5) {
    if (!has(months) || months >= 121) return { group: null, why: 'Weight-for-age ends at 10 years' };
    const thin = months < 60 ? w.whz : w.baz;
    if (!w.haz || !w.waz || !thin) return { group: null, why: 'Needs age, sex, weight and height' };
    if (w.haz.flag || w.waz.flag || thin.flag) return { group: null, why: 'A z-score is outside WHO\'s plausible range' };
    const over = months < 60 ? 2 : (overCut5 || 1);
    const key = (thin.z < -2 ? 'W' : '') + (w.haz.z < -2 ? 'S' : '') + (w.waz.z < -2 ? 'U' : '') + (thin.z > over ? 'O' : '');
    return { group: byKey[key || 'none'], why: null };
  }

  function wilson(k, n) {
    if (!n) return null;
    const z = 1.959964, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
    return [Math.max(0, (c - h) / d) * 100, Math.min(1, (c + h) / d) * 100];
  }

  const WORDS = {
    haz: (z) => z < -3 ? 'Severely stunted' : z < -2 ? 'Stunted' : 'Not stunted',
    waz: (z) => z < -3 ? 'Severely underweight' : z < -2 ? 'Underweight' : 'Not underweight',
    whz: (z) => z < -3 ? 'Severely wasted' : z < -2 ? 'Wasted' : z > 3 ? 'Obese' : z > 2 ? 'Overweight' : 'Normal range',
    baz: (z, months) => {
      if (z < -3) return months < 60 ? 'Severely wasted' : 'Severe thinness';
      if (z < -2) return months < 60 ? 'Wasted' : 'Thinness';
      const o = months < 60 ? 2 : 1;
      return z > o + 1 ? 'Obese' : z > o ? 'Overweight' : 'Normal range';
    },
    hcz: (z) => z < -2 ? 'Below -2 SD' : z > 2 ? 'Above +2 SD' : 'Within 2 SD'
  };

  // Curves for the charts. indicator: haz, waz, baz, hcz (x in months) or whz (x in cm)
  function whoCurve(indicator, sex, x, z) {
    let r, adj = indicator !== 'haz' && indicator !== 'hcz';
    if (indicator === 'whz') r = null;
    else if (x < 60) r = rowAt(who[{ haz: 'len', waz: 'wei', baz: 'bmi', hcz: 'hc' }[indicator]][sex], Math.round(x * DAYS_PER_MONTH));
    else {
      const t = { haz: who.hfa7, waz: who.wfa7, baz: who.bfa7 }[indicator];
      if (!t) return null;
      const i = Math.trunc(x);
      r = between(t[sex], i - t[sex].start, x - i);
    }
    return r && (adj ? adjustedValueAt : valueAt)(z, r);
  }
  function whoCurveByHeight(sex, cm, z, lying) {
    const r = whRow((lying ? who.wfl : who.wfh)[sex], cm);
    return r && adjustedValueAt(z, r);
  }

  return { pnorm, qnorm, whoScores, iapScore, iapCurves, iapBmiClass, waistScore, cdcHeightPct, bpScore, failure, GROUPS, wilson, WORDS, whoCurve, whoCurveByHeight, DAYS_PER_MONTH };
});
