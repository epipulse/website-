/* Look-ups: official pages that a person checks by hand, at a chosen interval: sites a robot cannot read,
   funding that opens once a year (e.g. thesis support) and yearly conferences.
   Starting list: data/lookups.json. What the admin adds or changes, who checks it and when it was last
   checked are kept in Firebase (public/added, field looks). Used by admin.html; admin_notify.py counts the due ones. */
(function () {
  const EVERY = {week: 'Every week', month: 'Every month', quarter: 'Every 3 months', half: 'Every 6 months', year: 'Every year', '2years': 'Every 2 years', '3years': 'Every 3 years'};
  const MONTHS = {month: 1, quarter: 3, half: 6, year: 12, '2years': 24, '3years': 36}, KEEP = 20;
  const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const iso = d => d.toISOString().slice(0, 10), plus = (day, n) => iso(new Date(Date.parse(day) + n * 864e5));
  function addMonths(day, n) { const [y, m, d] = day.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1)), last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return iso(new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, last)))); }
  const long = x => /year/.test(x.every || '');
  // the next look after one that is finished; a yearly one goes to the 1st of its usual month, at least 3 months on
  function following(x, today) {
    if (x.every === 'week') return plus(today, 7);
    if (!long(x) || !x.month) return addMonths(today, MONTHS[x.every] || 3);
    let d = `${today.slice(0, 4)}-${String(x.month).padStart(2, '0')}-01`; while (d < plus(today, 90)) d = addMonths(d, 12);
    return addMonths(d, (MONTHS[x.every] || 12) - 12);
  }
  /* r: 'added' (something new was put on the website) or 'none'. A yearly one with nothing yet is looked at again in 3 weeks. */
  function finish(x, r, uid, now, name) {
    const t = new Date(now || Date.now()), today = iso(new Date(t.getTime() + 330 * 60e3));
    return {next: r === 'none' && x.kind === 'data' ? plus(today, 3) : r === 'none' && long(x) ? plus(today, 21) : following(x, today), last: today, log: (x.log || []).concat({by: uid, bn: name || '', at: t.toISOString(), r, late: !!(x.next && x.next < plus(today, -7))}).slice(-KEEP)};
  }
  const merge = (base, mine) => { const o = Object.fromEntries((Array.isArray(base) ? base : []).map(x => [x.id, x])); Object.entries(mine || {}).forEach(([id, x]) => { if (x && typeof x === 'object') o[id] = Object.assign({}, o[id], x, {id}); }); return Object.values(o).filter(x => x.name && !x.gone).sort((a, b) => String(a.next || '').localeCompare(String(b.next || '')) || a.name.localeCompare(b.name)); };
  /* When the AI could read the page after it became due, no person has to open it: what it found comes as cards.
     Dates already seen on the page (known) still need a person to add them. res: this look-up in data/look_results.json */
  const covered = (x, res) => !!(res && res.s === 'ok' && res.at && !(x.known && !x.last) && String(res.at).slice(0, 10) >= (x.next || ''));
  const nextLook = (x, res) => covered(x, res) ? following(x, String(res.at).slice(0, 10)) : x.next || '';
  const due = (x, today, res) => nextLook(x, res) <= today;
  // "April to June", "May, June and October to December"
  function expected(x) {
    const m = (Array.isArray(x.months) ? x.months : []).map(Number).filter(n => n >= 1 && n <= 12).sort((a, b) => a - b), runs = [];
    m.forEach(n => { const r = runs[runs.length - 1]; if (r && r[1] === n - 1) r[1] = n; else runs.push([n, n]); });
    return runs.map(([a, b]) => a === b ? NAMES[a - 1] : `${NAMES[a - 1]} to ${NAMES[b - 1]}`).join(', ').replace(/, ([^,]*)$/, ' and $1');
  }
  // months until the next expected one, to list the nearest first (99: not known)
  const ahead = (x, today) => { const now = +today.slice(5, 7), m = (Array.isArray(x.months) ? x.months : []).map(n => (Number(n) - now + 12) % 12); return m.length ? Math.min(...m) : 99; };
  /* Up to `most` look-ups for today, with the reason: calls expected this month or next, coming conferences,
     dates already seen that nobody has added, then what is due, longest unread first. One looked at recently is left out,
     and what was finished today counts, so the day's list ends. */
  function suggest(list, today, results, most) {
    const D = d => Math.round((Date.parse(today) - Date.parse(String(d).slice(0, 10))) / 864e5), res = x => (results || {})[x.id];
    const seen = x => { const r = res(x), a = [x.last, r && r.s === 'ok' ? String(r.at).slice(0, 10) : ''].filter(Boolean).sort().pop(); return a ? D(a) : 999; };
    const month = n => NAMES[(+today.slice(5, 7) - 1 + n) % 12];
    const rated = list.map(x => {
      const s = seen(x), n = ahead(x, today), k = x.known || {}, event = x.kind === 'events', snoozed = x.last && x.next > today; let p = 0, why = '';
      const soon = k.ab && k.ab >= today ? -D(k.ab) : null;
      if (!x.last && soon !== null && soon <= 30) { p = 120 - soon; why = `abstracts due in ${soon} day${soon === 1 ? '' : 's'}`; if (!soon) why = 'abstracts due today'; }
      else if (!x.last && k.es && k.es >= today) { p = 85; why = 'its dates are out: check and add them'; }
      else if (s === 0) p = 0;
      else if (!event && n === 0 && s >= 14) { p = 80; why = `its call is expected this month (${month(0)})`; }
      else if (!event && n === 1 && s >= 25) { p = 70; why = `its call is expected in ${month(1)}`; }
      else if (event && n <= 6 && s >= 45) { p = 65 - n; why = n ? `the event is expected in ${month(n)}` : `the event is expected this month (${month(0)})`; }
      if (x.kind === 'data') { p = due(x, today, res(x)) ? 130 : 0; why = 'a new month\'s number should be out'; }
      if (!p && !snoozed && due(x, today, res(x))) { p = 40 + Math.min(20, s / 50); why = s === 999 ? 'nobody has looked yet' : `last looked ${s} days ago`; }
      return {x, p, why};
    }).filter(r => r.p > 0).sort((a, b) => b.p - a.p || a.x.name.localeCompare(b.x.name));
    const finished = list.filter(x => seen(x) === 0 && !(x.known && !x.last)).length;
    return rated.slice(0, Math.max(0, (most || 5) - finished));
  }
  // finished looks as {id: {by, at}}, so that they count for active days like a reviewed card
  const asWork = list => Object.fromEntries(list.flatMap(x => (x.log || []).map((l, i) => [`look-${x.id}-${i}`, {by: l.by, at: l.at, look: l.r, late: l.late}])));
  // The number for a month comes out at the end of the next month, so the look is on the 1st after that ('2026-11' -> '2027-01-01')
  const afterMonth = id => addMonths(id + '-01', 2);
  window.Lookups = {afterMonth, EVERY, NAMES, following, finish, merge, due, nextLook, expected, ahead, suggest, asWork, long};
})();
