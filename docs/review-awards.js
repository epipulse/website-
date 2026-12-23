/* Volunteers' active days, streaks and badges, counted from their review decisions (India time).
   One card counts once. A day is active with at least `min` cards, or when the person cleared every card
   that was waiting for them. Older days are kept in the person's own record (field days), because review
   decisions are deleted after 120 days. Settings live in public/added, field awards. */
(function () {
  const DEFAULTS = {min: 3, days: [30, 90, 180], streaks: [7, 30, 100]}, NAMES = ['Bronze', 'Silver', 'Gold'], KEEP = 110;
  const settings = s => { const o = Object.assign({}, DEFAULTS, s || {}), nums = (v, d) => Array.isArray(v) && v.length === 3 && v.every(n => n > 0) ? v.map(Number).sort((a, b) => a - b) : d;
    return {min: Math.max(1, +o.min || 3), days: nums(o.days, DEFAULTS.days), streaks: nums(o.streaks, DEFAULTS.streaks)}; };
  const dayOf = ms => new Date(ms + 330 * 60e3).toISOString().slice(0, 10);
  const ms = a => a && a.toMillis ? a.toMillis() : a && a.seconds ? a.seconds * 1000 : typeof a === 'string' ? Date.parse(a) : 0;
  const next = d => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10);
  /* {date: cards} for one person; a cleared day is stored as n + 0.5 */
  function tally(uid, decisions, stored, now) {
    const from = dayOf((now || Date.now()) - KEEP * 864e5), out = {};
    Object.entries(stored || {}).forEach(([d, n]) => { if (d < from && n > 0) out[d] = n; });
    Object.values(decisions || {}).forEach(x => { if (!x || x.by !== uid) return; const t = ms(x.at) || (now || Date.now()), d = dayOf(t); if (d < from) return; out[d] = Math.floor(out[d] || 0) + 1 + ((out[d] || 0) % 1 || x.z ? 0.5 : 0); });
    return out;
  }
  function stats(days, s, now) {
    s = settings(s); const active = Object.keys(days).filter(d => Math.floor(days[d]) >= s.min || days[d] % 1).sort();
    let longest = 0, run = 0, last = '';
    active.forEach(d => { run = last && next(last) === d ? run + 1 : 1; longest = Math.max(longest, run); last = d; });
    const today = dayOf(now || Date.now()), alive = last && (last === today || next(last) === today);     // today is not over yet
    return {active: active.length, streak: alive ? run : 0, longest, cards: Object.values(days).reduce((t, n) => t + Math.floor(n), 0)};
  }
  function badges(st, s) {
    s = settings(s);
    const all = s.days.map((n, i) => ({id: 'd' + n, name: `${NAMES[i]} contributor`, need: n, have: st.active, text: `${n} active days`, tone: ['#a5672b', '#7d8a93', '#c79a1b'][i]}))
      .concat(s.streaks.map(n => ({id: 's' + n, name: `${n}-day streak`, need: n, have: st.longest, text: `${n} days in a row`, tone: '#0f766e'})));
    return all.map(b => Object.assign(b, {got: b.have >= b.need}));
  }
  const csv = rows => '\uFEFF' + [['name', 'email', 'active_days', 'current_streak', 'longest_streak', 'cards_reviewed']].concat(rows)
    .map(r => r.map(c => { c = String(c == null ? '' : c); if (/^[=+\-@\t]/.test(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',')).join('\r\n');
  // the badge as a picture; made only when the volunteer presses Share
  function picture(b, name, date) {
    const c = document.createElement('canvas'); c.width = c.height = 1080; const g = c.getContext('2d'); if (!g) return null;
    g.fillStyle = '#f4faf7'; g.fillRect(0, 0, 1080, 1080); g.strokeStyle = b.tone; g.lineWidth = 24; g.strokeRect(40, 40, 1000, 1000);
    g.fillStyle = b.tone; g.beginPath(); g.arc(540, 400, 190, 0, 7); g.fill(); g.textAlign = 'center';
    g.fillStyle = '#fff'; g.font = '700 150px sans-serif'; g.fillText(String(b.need), 540, 430); g.font = '600 46px sans-serif'; g.fillText('days', 540, 490);
    const fit = (t, y, size, weight, color) => { g.fillStyle = color; do { g.font = `${weight} ${size}px sans-serif`; size -= 2; } while (g.measureText(t).width > 920 && size > 20); g.fillText(t, 540, y); };
    fit('Epinava', 150, 64, 700, '#0f3d3a'); fit(b.name, 690, 72, 700, '#0f3d3a'); fit(name, 790, 60, 600, '#21332f'); fit(b.text + ' reviewing public health updates', 860, 36, 400, '#4a5a55'); fit(date + ' · epinava.org', 960, 34, 400, '#4a5a55');
    return c;
  }
  async function share(b, name) {
    const date = new Date().toLocaleDateString('en-IN', {day: 'numeric', month: 'long', year: 'numeric'}), c = picture(b, name, date); if (!c) return 'no picture';
    const blob = await new Promise(r => c.toBlob(r, 'image/png')), file = new File([blob], `epinava-${b.id}.png`, {type: 'image/png'});
    if (navigator.canShare && navigator.canShare({files: [file]})) { try { await navigator.share({files: [file], text: `${b.name} at Epinava`}); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'closed'; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return 'saved';
  }
  window.Awards = {DEFAULTS, NAMES, settings, tally, stats, badges, csv, share, picture};
})();
