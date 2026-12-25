/* NGO tasks in the admin app (admin.html). The owner gives a task (People > Tasks); the volunteer sees it under
   Me > My tasks, starts it, and reports it done with a short note and a link to the result; the owner approves it or
   sends it back. Nothing is kept here or in Firebase: tasks live only in the Tasks tab of the Epinava Site Sheet,
   through the Site script, which checks each person's Google sign-in. An approved task makes that day an active day. */
window.AdminTasks = (function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const OPEN = ['To do', 'Started', 'Sent back'];
  let o = null, list = [], owner = false, loaded = false, err = '', said = '', busy = false, at = 0, tab = 'check';
  const today = () => new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);
  const inDays = n => new Date(Date.now() + 330 * 60e3 + n * 864e5).toISOString().slice(0, 10);
  const nice = d => { if (!d) return ''; const t = Date.parse(d.length === 10 ? d + 'T12:00:00+05:30' : d); return isNaN(t) ? d : new Date(t).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'}); };
  const late = x => OPEN.includes(x.status) && x.due < today();
  const link = u => /^https:\/\//.test(u || '') ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow">${esc(u.replace(/^https:\/\/(www\.)?/, '').slice(0, 60))}</a>` : '';
  async function call(op, extra) {
    if (!o.api()) throw new Error('Tasks need the Epinava Site script (data/sheet.json).');
    const t = await o.token(), body = JSON.stringify(Object.assign({a: 'tasks', op, t}, extra || {}));
    let r; try { r = await fetch(o.api(), {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body}).then(x => x.json()); }
    catch (e) { throw new Error('We could not reach the Google script. Please check your connection and try again.'); }
    if (!r.ok) throw new Error(r.error || 'Something went wrong.');
    list = r.tasks || []; owner = !!r.owner; loaded = true; at = Date.now(); o.changed();
    return r;
  }
  async function load(force) {
    if (busy || (!force && loaded && Date.now() - at < 120e3)) return;
    busy = true; try { await call('list'); err = ''; } catch (e) { err = e.message; } busy = false; draw();
  }
  function start(opts) { o = opts; load(); }
  const mineOpen = () => list.filter(x => x.to === o.uid() && OPEN.includes(x.status)).length;
  const toCheck = () => list.filter(x => x.status === 'Reported').length;
  // approved tasks count like a card that clears the day (z), on the day they were reported
  const asWork = () => Object.fromEntries(list.filter(x => x.status === 'Approved' && x.to).map(x => ['task-' + x.id, {by: x.to, at: x.reported || x.checked, z: 1}]));
  const box = () => document.getElementById('tasks');

  function card(x, view) {
    const st = late(x) ? 'Overdue' : x.status, cls = {Overdue: 'late', Reported: 'check', Approved: 'ok', 'Sent back': 'back', Cancelled: 'off'}[st] || '';
    const head = `<div class="tq-h"><b>${esc(x.title)}</b><span class="tq-st ${cls}">${esc(st)}</span></div>
      <p class="adm-small">${view === 'owner' ? `For <b>${esc(x.name || 'a volunteer')}</b> · ` : ''}Due ${esc(nice(x.due))}${x.at ? ' · given ' + esc(nice(x.at)) : ''}${x.result ? ' · ' + esc(x.result.toLowerCase()) : ''}</p>
      ${x.details ? `<p class="tq-d">${esc(x.details)}</p>` : ''}${x.link ? `<p class="adm-small">Link: ${link(x.link)}</p>` : ''}
      ${x.report ? `<div class="tq-r"><small>Report${x.reported ? ', ' + esc(nice(x.reported)) : ''}</small><p>${esc(x.report)}</p>${x.rlink ? `<p>Result: ${link(x.rlink)}</p>` : ''}</div>` : ''}
      ${x.comment ? `<div class="tq-r c"><small>Note from the team</small><p>${esc(x.comment)}</p></div>` : ''}`;
    let act = '';
    if (view === 'mine' && OPEN.includes(x.status)) act = `${x.status !== 'Started' ? `<button type="button" class="adm-btn light" data-tq="start" data-id="${esc(x.id)}">I'm on it</button>` : ''}
      <details class="tq-f"><summary class="adm-btn">Done: report it</summary><form data-tq="report" data-id="${esc(x.id)}"><label>What did you do?<textarea name="note" rows="3" maxlength="2000" required></textarea></label>
      <label>Link to the result (optional: YouTube, Drive, the page you changed)<input name="link" type="url" inputmode="url" placeholder="https://"></label><button type="submit" class="adm-btn">Send report</button></form></details>`;
    if (view === 'owner' && x.status === 'Reported') act = `<button type="button" class="adm-btn" data-tq="approve" data-id="${esc(x.id)}">Approve</button>
      <details class="tq-f"><summary class="adm-btn light">Send back</summary><form data-tq="back" data-id="${esc(x.id)}"><label>What still needs doing?<textarea name="comment" rows="2" maxlength="1000" required></textarea></label>
      <label>New due date<input name="due" type="date" value="${esc(inDays(3))}" min="${esc(today())}"></label><button type="submit" class="adm-btn">Send back</button></form></details>`;
    if (view === 'owner' && OPEN.includes(x.status)) act = `<details class="tq-f"><summary class="adm-btn light">Change due date</summary><form data-tq="edit" data-id="${esc(x.id)}"><label>Due<input name="due" type="date" value="${esc(x.due)}" required></label><button type="submit" class="adm-btn">Save</button></form></details>
      <button type="button" class="adm-btn ghost" data-tq="cancel" data-id="${esc(x.id)}">Cancel task</button>`;
    return `<div class="tq ${cls}">${head}${act ? `<div class="tq-a">${act}</div>` : ''}</div>`;
  }
  const group = (h, xs, view, none) => `<h3>${esc(h)}${xs.length ? ` <small>(${xs.length})</small>` : ''}</h3>${xs.length ? xs.map(x => card(x, view)).join('') : `<p class="adm-small">${esc(none)}</p>`}`;
  const byDue = (a, b) => (a.due || '').localeCompare(b.due || '');

  function ownerView() {
    const vols = o.people().filter(p => p.role === 'volunteer' && !p.resigned);
    const tabs = [['check', 'To check', list.filter(x => x.status === 'Reported')], ['open', 'Open', list.filter(x => OPEN.includes(x.status))], ['done', 'Done', list.filter(x => ['Approved', 'Cancelled'].includes(x.status))]];
    const cur = tabs.find(t => t[0] === tab) || tabs[0];
    if (loaded && !owner) return `<h2>Tasks for volunteers</h2><p class="adm-msg err">The Epinava Site Sheet does not know you as the owner yet. Open the Sheet, Settings tab, and type your Google account next to <b>Owner emails</b>. Then press <button type="button" class="adm-btn light" data-tq="reload">Try again</button></p>`;
    return `<h2>Tasks for volunteers</h2>
      <p class="adm-small">Give any NGO job to one volunteer: a video, a poster, a page to update. They report it done with a link; you approve it or send it back. Everything is kept in the <b>Tasks</b> tab of the Epinava Site Sheet, and an approved task counts as an active day for their badges.</p>
      <details class="tq-new" ${list.length ? '' : 'open'}><summary class="adm-btn">+ Give a task</summary>
      <form data-tq="add" class="adm-form"><label>Task<input name="title" maxlength="140" required placeholder="For example: record the new app usage guide video"></label>
      <label>Details (what done looks like)<textarea name="details" rows="3" maxlength="2000"></textarea></label>
      <label>Link (optional)<input name="link" type="url" inputmode="url" placeholder="https://"></label>
      <label>Volunteer<select name="to" required><option value="">Choose…</option>${vols.map(p => `<option value="${esc(p.uid)}">${esc(p.publicName || p.name || p.email)}${(p.teams || []).length ? ' · ' + esc((p.teams || []).map(o.teamName).join(', ')) : ''}</option>`).join('')}</select></label>
      <label>Due<input name="due" type="date" required value="${esc(inDays(7))}" min="${esc(today())}"></label>
      <button type="submit" class="adm-btn">Give task</button> <span class="adm-small">They get an email.</span></form></details>
      <div class="tq-tabs">${tabs.map(([k, n, xs]) => `<button type="button" class="${k === cur[0] ? 'on' : ''}" data-tqtab="${k}">${esc(n)} <b>${xs.length || ''}</b></button>`).join('')}</div>
      ${cur[2].length ? cur[2].sort(cur[0] === 'done' ? (a, b) => (b.checked || '').localeCompare(a.checked || '') : byDue).map(x => card(x, 'owner')).join('') : `<p class="adm-small">${{check: 'Nothing waiting for your check.', open: 'No open tasks.', done: 'No finished tasks yet.'}[cur[0]]}</p>`}`;
  }
  function mineView() {
    const mine = list.filter(x => x.to === o.uid());
    return `<h2>My tasks</h2>
      <p class="adm-small">Jobs the Epinava team gave you. Press <b>Done</b> when finished and add a short report with a link to the result. Each approved task counts as an active day.</p>
      ${group('To do', mine.filter(x => OPEN.includes(x.status)).sort(byDue), 'mine', 'Nothing to do right now. Thank you!')}
      ${group('Waiting for the team to check', mine.filter(x => x.status === 'Reported'), 'mine', 'None.')}
      ${group('Done', mine.filter(x => x.status === 'Approved').sort((a, b) => (b.checked || '').localeCompare(a.checked || '')), 'mine', 'No approved tasks yet.')}`;
  }
  function draw() {
    const b = box(); if (!b || b.hidden || !o) return;
    const view = o.isOwner() ? ownerView : mineView;
    b.innerHTML = (err ? `<p class="adm-msg err" role="alert">${esc(err)} <button type="button" class="adm-btn light" data-tq="reload">Try again</button></p>` : '')
      + (said ? `<p class="tq-said" role="status">${esc(said)}</p>` : '') + (!loaded && !err ? '<p class="adm-small">Loading tasks…</p>' : view());
  }
  function show() { draw(); load(); }
  async function run(op, id, data, ok) {
    said = ''; err = '';
    try { await call(op, Object.assign({id}, data)); said = ok; } catch (e) { err = e.message; }
    draw();
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('#tasks [data-tqtab]'); if (t) { tab = t.dataset.tqtab; said = ''; return draw(); }
    const b = e.target.closest('#tasks button[data-tq]'); if (!b) return;
    const op = b.dataset.tq, id = b.dataset.id;
    if (op === 'reload') return load(true);
    if (op === 'cancel' && !confirm('Cancel this task? The volunteer will no longer see it.')) return;
    b.disabled = true; b.textContent = 'One moment…';
    run(op, id, {}, {start: 'Marked as started.', approve: 'Approved. They get an email, and it counts as an active day.', cancel: 'Task cancelled.'}[op]);
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('#tasks form[data-tq]'); if (!f) return; e.preventDefault();
    const op = f.dataset.tq, v = n => f.elements[n] ? f.elements[n].value.trim() : '', btn = f.querySelector('[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'One moment…'; }
    if (op === 'add') {
      const p = o.people().find(q => q.uid === v('to')) || {};
      return run('add', '', {title: v('title'), details: v('details'), link: v('link'), due: v('due'), to: {uid: p.uid, name: p.publicName || p.name || '', email: p.email || ''}}, 'Task given to ' + (p.publicName || p.name || 'the volunteer') + '.').then(() => { if (!err) { tab = 'open'; draw(); } });
    }
    if (op === 'report') return run('report', f.dataset.id, {note: v('note'), link: v('link')}, 'Report sent. The team will check it soon. Thank you!');
    if (op === 'back') return run('back', f.dataset.id, {comment: v('comment'), due: v('due')}, 'Sent back. They get an email.');
    if (op === 'edit') return run('edit', f.dataset.id, {due: v('due')}, 'Due date changed.');
  });
  return {start, show, load, asWork, waiting: () => (!o || !loaded ? 0 : o.isOwner() ? toCheck() : mineOpen()), ready: () => loaded};
})();
