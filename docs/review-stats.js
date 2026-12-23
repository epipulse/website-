/* Figures for the admin's Analytics tab, worked out in the browser from the review decisions, the look-ups
   and the daily files. Nothing is sent anywhere. */
(function () {
  const ms = a => a && a.toMillis ? a.toMillis() : typeof a === 'string' ? Date.parse(a) || 0 : 0, kept = d => ['approved', 'pinned'].includes(d.s);
  const count = (list, f) => { const o = {}; list.forEach(x => [].concat(f(x)).filter(Boolean).forEach(k => { o[k] = (o[k] || 0) + 1; })); return Object.entries(o).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };
  const share = (n, all) => all ? Math.round(100 * n / all) : 0;
  function reviews(decisions, days, now) {
    const from = (now || Date.now()) - days * 864e5, D = Object.values(decisions).filter(d => d && ms(d.at) >= from);
    const part = k => { const x = D.filter(d => d.k === k), n = x.filter(kept).length; return {n: x.length, kept: n, share: share(n, x.length)}; };
    return {total: D.length, news: part('news'), calls: part('opportunity')};
  }
  // one line per person; work: decisions and finished look-ups together
  function person(uid, decisions, looks, days, now) {
    now = now || Date.now(); const from = now - days * 864e5, D = Object.values(decisions).filter(d => d && d.by === uid), L = Object.values(looks).filter(l => l.by === uid);
    const d = D.filter(x => ms(x.at) >= from), l = L.filter(x => ms(x.at) >= from), last = Math.max(0, ...D.concat(L).map(x => ms(x.at)));
    return {cards: d.length, kept: share(d.filter(kept).length, d.length), unsure: d.filter(x => x.s === 'unsure').length, looks: l.length, found: l.filter(x => x.look === 'added').length, late: l.filter(x => x.late).length, last};
  }
  /* cards readers can see now: kept calls and events that are not over, with the reviewer's dates */
  function live(opps, decisions, today) {
    const on = opps.map(x => { const d = decisions[x.id]; return d && kept(d) ? Object.assign({}, x, {deadline: d.r ? '' : d.d || x.deadline, es: d.es || x.es, ee: d.ee || x.ee, ab: d.ab || x.ab, areas: d.ar || x.areas, audience: d.au || x.audience}) : null; }).filter(Boolean)
      .filter(x => { const l = [x.deadline, x.es, x.ee, x.ab].filter(Boolean).sort().pop(); return !l || l >= today; });
    const left = x => x.deadline && x.deadline >= today ? Math.round((Date.parse(x.deadline) - Date.parse(today)) / 864e5) : null;
    return {n: on.length, week: on.filter(x => left(x) !== null && left(x) <= 7), who: count(on, x => x.audience), areas: count(on, x => x.areas), nodate: on.filter(x => !x.deadline && !x.es && !x.rolling && !(decisions[x.id] || {}).r).length};
  }
  window.ReviewStats = {reviews, person, live, count};
})();
