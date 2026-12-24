/* The Website area of the admin app (admin.html): see every page, hide or show one, change its title, text and place
   in the menu, add a page, undo. Only the owner sees it.
   Nothing here changes the website by itself. A change is saved in Firebase (site/pages, which the Firestore rules let
   only the owner write; until the robot has confirmed that in site/check, page changes are off), and the robot scripts/site_pages.py checks it, changes the page's file and rebuilds it.
   What the robot did comes back in data/site_changes.json; the pages and their words are in data/pages.json and
   data/page-text/. All text is escaped before it is shown (esc), and links are checked. */
window.AdminPages = (function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const $ = id => document.getElementById(id), box = () => $('site'), clone = x => JSON.parse(JSON.stringify(x));
  const short = (t, n = 70) => { t = String(t || '').replace(/\]\([^)]*\)|[[*#]/g, '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trim() + '…' : t; };
  const when = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleString('en-IN', {day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'}); };
  let api = null, info = null, log = {}, wait = {}, check = undefined, view = 'pages', page = null, words = null, menu = null, base = null, open = '', q = '', find = 'all', say = '';

  // ---------- data ----------
  const get = f => fetch(f, {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  async function load() {
    const [i, l] = await Promise.all([get('data/pages.json'), get('data/site_changes.json').catch(() => ({}))]);
    info = i; log = l.changes || {};
  }
  function start(a) {
    api = a;
    load().then(() => { tidyUp(); api.counts(); show(); }).catch(() => {});
    api.watch(c => { wait = c; tidyUp(); api.counts(); show(true); }, () => { wait = {}; check = null; show(true); });
    api.check(c => { check = c; api.counts(); show(true); });
  }
  const on = () => !!check && check.ok === true;         // only the robot turns page changes on
  const todo = () => Object.entries(wait).filter(([k, c]) => c && !log[k]).sort((a, b) => String(a[1].at).localeCompare(String(b[1].at)));
  const waiting = () => info ? todo().length : 0;
  // changes the robot has finished with are taken off the list after a day
  let tidied = false;
  function tidyUp() {
    if (tidied || !info || !Object.keys(wait).length) return; tidied = true;
    const old = Object.keys(wait).filter(k => log[k] && Date.now() - Date.parse(log[k].at) > 864e5);
    if (old.length) api.drop(old).catch(() => {});
  }
  async function save(c, replace) {
    if (!on()) return locked();
    const id = replace || Date.now().toString(36) + Math.random().toString(36).slice(2, 7), x = Object.assign({at: new Date().toISOString()}, c), before = wait[id];
    wait = Object.assign({}, wait, {[id]: x});
    try { await api.save(id, x); say = 'Saved ✓'; api.counts(); return true; }
    catch (e) { if (before) wait[id] = before; else delete wait[id]; say = ''; api.msg('Could not save: ' + esc(e.code || e.message), true); api.counts(); return false; }
  }
  const page_ = f => info.pages.find(p => p.f === f);
  const of = f => todo().filter(([, c]) => c.p === f), first = (f, t) => of(f).find(([, c]) => t.includes(c.t));
  const isHidden = p => { const c = of(p.f).filter(([, x]) => ['hide', 'show'].includes(x.t)).pop(); return c ? c[1].t === 'hide' : p.hid; };
  const pend = t => todo().find(([, c]) => c.t === t);
  const menuNow = () => { const m = pend('menu'); return m ? m[1].menu : info.menu; };
  const inMenu = f => { for (const g of menuNow()) { if (g.f === f) return {text: g.text}; const x = (g.items || []).find(i => i.f === f); if (x) return {group: g.text, text: x.text}; } const r = info.right.find(x => x.f === f); return r ? {group: 'the button on the right', text: r.text} : null; };

  // ---------- the owner's marks, shown as they will look ----------
  const okUrl = u => /^https?:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:\d+)?([/?#][^\s<>"'`{}\\[\]()*$^|]*)?$/.test(u) || /^mailto:[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(u) || /^tel:\+?[\d-]{5,16}$/.test(u) || /^#[\w-]+$/.test(u) || /^(\.\.\/|\.\/|\/)?([\w-]+\/)?[\w-]+\.(qmd|html)(#[\w-]+)?$/.test(u);
  function marks(t) {
    let bad = '';
    const h = esc(t).replace(/\[\[([\w.]+)\]\]/g, (m, k) => esc(info.vars[k] || m)).replace(/\[([^[\]\n]+)\]\(([^()\s]+)\)/g, (m, w, u) => { const raw = u.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'); if (!okUrl(raw)) { bad = raw; return m; } return `<u title="${u}">${w}</u>`; })
      .replace(/\*\*(?=\S)(.+?)\*\*/g, '<b>$1</b>').replace(/\*(?=[^\s*])([^*]+?)\*/g, '<i>$1</i>');
    marks.bad = marks.bad || bad; return h;
  }
  function render(t) {
    marks.bad = '';
    return String(t || '').split(/\n\s*\n/).map(part => {
      let out = '', kind = '';
      const close = () => { out += {b: '</ul>', n: '</ol>', p: '</p>'}[kind] || ''; kind = ''; };
      part.split('\n').map(x => x.trim()).filter(Boolean).forEach(x => {
        let m = /^(#{2,4})\s+(.+)/.exec(x); if (m) { close(); out += `<p><b style="font-size:1.12em">${marks(m[2])}</b></p>`; return; }
        m = /^[-•*]\s+(.+)/.exec(x); const n = /^(\d{1,3})[.)]\s+(.+)/.exec(x), k = m ? 'b' : n ? 'n' : 'p';
        if (k !== kind) { close(); kind = k; out += k === 'b' ? '<ul>' : k === 'n' ? `<ol start="${+n[1]}">` : '<p>'; } else if (k === 'p') out += '<br>';
        out += k === 'p' ? marks(x) : `<li>${marks((m || [, , n[2]])[m ? 1 : 2])}</li>`;
      });
      close(); return out;
    }).join('');
  }

  // ---------- screens ----------
  const flow = () => `${api.gh}/actions/workflows/site-pages.yml`;
  function bar() {
    const n = waiting();
    return (on() || check === undefined ? '' : rules()) + (n ? `<div class="sp-wait" role="status"><p><b>${n} change${n === 1 ? '' : 's'} waiting.</b> The robot makes ${n === 1 ? 'it' : 'them'} when it next runs, which can take some hours. To publish now, open GitHub, press <b>Run workflow</b>, then the green <b>Run workflow</b>. It takes a few minutes; then come back here.</p>
      <a class="adm-btn" href="${esc(flow())}" target="_blank" rel="noopener">Publish now ↗</a>${view === 'changes' ? '' : ' <button type="button" class="adm-btn ghost" data-go="changes">See the changes</button>'}</div>` : '');
  }
  const RULE = () => `match /site/{doc} {\n  allow read, write: if request.auth != null\n    && request.auth.token.email == '${api.email}'\n    && request.auth.token.email_verified == true;\n}`;
  const rules = () => `<div class="sp-rule"><p><b>Page changes are off until the robot has checked that only you can make them.</b>${check && check.say ? ' ' + esc(check.say) : ''}</p>
    <ol><li><a href="https://console.firebase.google.com/project/${esc(api.project)}/firestore/rules" target="_blank" rel="noopener">Open the database rules ↗</a></li><li>Look for a line that opens everything, such as <code>match /{document=**}</code> or <code>if true</code>, or one with a date in it. If you see one, don't change it. Copy the rules to Claude and stop here.</li><li>Otherwise, find the line <code>match /databases/{database}/documents {</code> and paste this right under it. Change nothing else.</li></ol>
    <pre id="sp-rule">${esc(RULE())}</pre><button type="button" class="adm-btn" data-a="copyrule">Copy these lines</button> <span id="sp-copied" class="adm-small"></span>
    <ol start="4"><li>Press <b>Publish</b> there.</li><li>Let the robot check: open GitHub, press <b>Run workflow</b>, then the green <b>Run workflow</b>. Come back here after a few minutes.</li></ol><a class="adm-btn" href="${esc(flow())}" target="_blank" rel="noopener">Check the rules ↗</a></div>`;
  function locked() { api.msg('Page changes are off. The steps to turn them on are under Website, Pages.', true); return false; }

  function badges(p) {
    const w = of(p.f).length;
    return (isHidden(p) ? '<span class="st hid">Hidden</span>' : '') + (w ? `<span class="st wait">${w} waiting</span>` : '');
  }
  function place(p) { const m = inMenu(p.f); return p.keep === 'this admin page' ? 'Never in the menu' : isHidden(p) ? 'Not on the website' : p.f === 'index.qmd' ? 'Opens from the logo' : m ? `In the menu${m.group ? ' under ' + m.group : ''}` : 'Not in the menu'; }
  function drawPages() {
    const KINDS = [['page', 'Pages'], ['guide', 'Case-taking guides'], ['tool', 'News, calendar, calculators and booking']];
    const news = todo().filter(([, c]) => c.t === 'new'), hit = p => (!q || (p.t + ' ' + p.d + ' ' + p.u).toLowerCase().includes(q)) && (find === 'all' || find === 'hid' && isHidden(p) || find === 'out' && !inMenu(p.f) && !isHidden(p) && !p.keep);
    box().innerHTML = `<div class="top"><h2>Pages</h2><button type="button" class="adm-btn" data-a="new">＋ New page</button></div>${bar()}
      <div class="kw left"><input id="sp-q" type="search" value="${esc(q)}" placeholder="Find a page" aria-label="Find a page"><select id="sp-f" aria-label="Which pages">${[['all', 'All pages'], ['hid', 'Hidden'], ['out', 'Not in the menu']].map(([k, n]) => `<option value="${k}" ${k === find ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      ${news.map(([k, c]) => `<button type="button" class="sp-row" data-new="${esc(k)}"><span class="m"><strong>${esc(c.title)}</strong> <span class="st wait">New, waiting</span><small>${c.group ? 'In the menu under ' + esc(c.group) : 'Not in the menu'}</small></span></button>`).join('')}
      ${KINDS.map(([k, n]) => { const l = info.pages.filter(p => p.kind === k && hit(p)).sort((a, b) => (b.f === 'index.qmd') - (a.f === 'index.qmd') || a.t.localeCompare(b.t)); return l.length ? `<h3>${n}</h3>` + l.map(p => `<button type="button" class="sp-row" data-page="${esc(p.f)}"><span class="m"><strong>${esc(p.f === 'index.qmd' ? 'Home page' : p.t)}</strong> ${badges(p)}<small>${esc(place(p))}</small></span></button>`).join('') : ''; }).join('') || '<p>No page matches.</p>'}
      <p class="adm-small">The journal (JEAPH) has its own system, so its pages aren't in this list.</p>`;
  }

  const same = (c, b, i) => c.t === 'text' && c.was === b.t && Math.abs((c.i || 0) - i) < 6;
  function drawPage() {
    const p = page_(page); if (!p) { page = null; return drawPages(); }
    const hid = isHidden(p), w = first(p.f, ['title']), t = w ? w[1].title : p.t, d = w ? w[1].desc : p.d, hs = first(p.f, ['hide', 'show']), git = `${api.gh}/edit/main/${p.f}`;
    const from = [...p.by, ...(p.foot ? ['the bottom of every page'] : [])], adds = of(p.f).filter(([, c]) => c.t === 'add');
    box().innerHTML = `<button type="button" class="sp-back" data-a="back">‹ All pages</button><h2>${esc(p.f === 'index.qmd' ? 'Home page' : t)} ${badges(p)}</h2>${bar()}
      <p class="adm-small">${esc(place(p))}. Address: epinava.org/${esc(p.u)}</p>
      <div class="sp-acts">${p.hid ? '' : `<a class="adm-btn ghost" href="${esc(p.u)}" target="_blank" rel="noopener">Open the page ↗</a>`}
        ${hs ? `<button type="button" class="adm-btn ghost" data-cancel="${esc(hs[0])}">Cancel ${hs[1].t === 'hide' ? 'hiding' : 'showing'} it</button>` : p.keep ? '' : hid ? '<button type="button" class="adm-btn" data-a="show">Show this page</button>' : '<button type="button" class="adm-btn warn" data-a="ask">Hide this page</button>'}
        ${p.keep || hid ? '' : '<button type="button" class="adm-btn ghost" data-go="menu">Change its place in the menu</button>'}</div>
      ${p.keep ? `<p class="adm-small">This is ${esc(p.keep)}, so it can't be hidden.</p>` : ''}
      <div id="sp-ask" class="sp-wait" hidden><p><b>Hide “${esc(p.t)}”?</b> It goes out of the menu and the search. Anyone who opens its address sees “This page isn't available right now”.${from.length ? ` ${from.length === 1 ? 'One other place links' : from.length + ' other places link'} to it: ${esc(from.slice(0, 5).join(', '))}${from.length > 5 ? ' and more' : ''}.` : ''} You can show it again at any time.</p><button type="button" class="adm-btn warn" data-a="hide">Yes, hide it</button> <button type="button" class="adm-btn ghost" data-a="unask">Keep it</button></div>
      ${p.edit ? `<h3>Title and description</h3><form id="sp-title" class="adm-form"><label>Title at the top of the page <input id="sp-t" maxlength="120" required value="${esc(t)}"></label><label>Description, for Google and shared links <textarea id="sp-d" maxlength="300" rows="3">${esc(d)}</textarea></label><div><button type="submit" class="adm-btn">Save</button> <span class="adm-small" id="sp-ok">${w ? 'Saved, waiting for the robot' : ''}</span></div></form>
      <h3>Text on the page</h3><p class="adm-small">Tap a part to change it. ${p.kind === 'tool' ? 'The live parts of this page, such as cards and calculators, are not shown here.' : ''}</p><div id="sp-words">${words ? '' : 'Loading…'}</div>` : '<p class="adm-small">The words of this page can only be changed on GitHub.</p>'}
      <p><a href="${esc(git)}" target="_blank" rel="noopener">Edit the whole page on GitHub ↗</a> <span class="adm-small">for tables, pictures and design</span></p>`;
    if (p.edit && words) $('sp-words').innerHTML = words.map((b, i) => {
      const c = of(p.f).find(([, x]) => same(x, b, i)), after = adds.filter(([, x]) => x.was === b.t && Math.abs((x.i || 0) - i) < 6), v = c ? c[1].to : b.t;
      return (b.k === '-' ? `<div class="sp-b fixed">${esc(b.lab)}${b.say ? ': ' + esc(b.say) : ''}</div>`
        : `<button type="button" class="sp-b ${b.k === 'h' || b.k === 'x' && b.lab === 'Heading' ? 'h' : ''} ${c ? 'wait' : ''}" data-b="${i}">${c ? `<small>${v ? 'Changed, waiting' : 'To be removed, waiting'}</small>` : ''}${v ? marks(v) : `<s>${esc(b.t)}</s>`}</button>`)
        + after.map(([k, x]) => `<button type="button" class="sp-b wait" data-add="${esc(k)}"><small>Added, waiting</small>${marks(x.to)}</button>`).join('');
    }).join('') + adds.filter(([, x]) => x.was == null).map(([k, x]) => `<button type="button" class="sp-b wait" data-add="${esc(k)}"><small>Added, waiting</small>${marks(x.to)}</button>`).join('') + '<p><button type="button" class="adm-btn ghost" data-a="addend">＋ Add text at the end</button></p>';
  }
  async function openPage(f) {
    page = f; words = null; const p = page_(f); drawPage(); window.scrollTo(0, 0);
    if (!p || !p.edit) return;
    try { const w = await get(`data/page-text/${f.replace(/\.qmd$/, '').replace('/', '__')}.json`); if (page === f) { words = w.blocks; drawPage(); } }
    catch (_) { if (page === f && $('sp-words')) $('sp-words').textContent = 'The text could not be loaded just now.'; }
  }

  // ---------- the text box ----------
  let ed = null;
  const DRAFT = 'epinava-page-drafts';
  const drafts = () => { try { return JSON.parse(localStorage.getItem(DRAFT) || '{}'); } catch (_) { return {}; } };
  const keep = (k, v) => { const d = drafts(); if (v == null) delete d[k]; else d[k] = v; try { localStorage.setItem(DRAFT, JSON.stringify(d)); } catch (_) { /* private window */ } };
  function dialog() {
    let d = $('sp-ed'); if (d) return d;
    d = document.createElement('dialog'); d.id = 'sp-ed'; d.className = 'ed sp-ed'; d.setAttribute('aria-labelledby', 'sp-ed-t');
    d.innerHTML = `<div class="ed-top"><button type="button" class="adm-btn ghost" data-e="close">Cancel</button><button type="button" class="adm-btn" data-e="save">Save</button></div><h2 id="sp-ed-t"></h2>
      <div class="tools"><button type="button" data-e="bold"><b>Bold</b></button><button type="button" data-e="link">Link</button><button type="button" data-e="list">List</button><button type="button" data-e="below">Add text below</button><button type="button" data-e="gone">Remove</button></div>
      <textarea id="sp-ed-x" aria-labelledby="sp-ed-t" lang="en-IN" autocapitalize="sentences" spellcheck="true"></textarea><p class="ed-say" id="sp-ed-say" aria-live="polite"></p><div class="sp-see"><small>How it will look</small><div id="sp-ed-see"></div></div>`;
    (document.querySelector('.adm') || document.body).appendChild(d);
    $('sp-ed-x').addEventListener('input', () => { keep(ed.key, $('sp-ed-x').value); look(); });
    d.addEventListener('click', e => { const b = e.target.closest('[data-e]'); if (b) tool(b.dataset.e); });
    d.addEventListener('close', () => { ed = null; });
    const fit = () => { const v = window.visualViewport; if (v && d.open) { d.style.height = Math.round(v.height) + 'px'; d.style.top = Math.round(v.offsetTop) + 'px'; } };
    if (window.visualViewport) ['resize', 'scroll'].forEach(n => visualViewport.addEventListener(n, fit)); d.fit = fit;
    return d;
  }
  function edit(o) {
    const d = dialog(); ed = o; const old = drafts()[o.key];
    $('sp-ed-t').textContent = o.title; $('sp-ed-x').value = old != null ? old : o.text;
    d.querySelector('.tools').hidden = !!o.plain; d.querySelector('[data-e=below]').hidden = !o.below; d.querySelector('[data-e=gone]').hidden = !o.gone; d.querySelector('.sp-see').hidden = !!o.plain;
    $('sp-ed-say').textContent = old != null && old !== o.text ? 'This is your unsaved text from last time.' : ''; look(); d.showModal(); d.fit(); $('sp-ed-x').focus();
  }
  function look() {
    if (ed.plain) return; $('sp-ed-see').innerHTML = render($('sp-ed-x').value);
    if (marks.bad) $('sp-ed-say').textContent = 'This link won\'t work: ' + marks.bad.slice(0, 60) + '. Use a full address starting with https://'; else if (/won't work/.test($('sp-ed-say').textContent)) $('sp-ed-say').textContent = '';
  }
  function put(t, a, b) { const x = $('sp-ed-x'); x.setRangeText(t, x.selectionStart, x.selectionEnd, 'end'); const n = x.selectionEnd - t.length; x.focus(); x.setSelectionRange(n + a, n + b); x.dispatchEvent(new Event('input')); }
  async function tool(k) {
    const x = $('sp-ed-x'), sel = x.value.slice(x.selectionStart, x.selectionEnd);
    if (k === 'close') { keep(ed.key, null); return $('sp-ed').close(); }
    if (k === 'bold') return put(`**${sel || 'bold words'}**`, 2, 2 + (sel || 'bold words').length);
    if (k === 'link') { const w = sel || 'words to tap'; return put(`[${w}](https://)`, w.length + 11, w.length + 11); }
    if (k === 'list') return sel ? put(sel.split('\n').map(l => l.trim() ? '- ' + l.replace(/^[-•]\s+/, '') : l).join('\n'), 0, 0) : put((x.selectionStart && x.value[x.selectionStart - 1] !== '\n' ? '\n' : '') + '- ', 3, 3);
    const o = ed, text = x.value.trim();
    if (k === 'below') { $('sp-ed').close(); return o.below(); }
    if (k === 'save' && marks.bad && !o.plain) { look(); return; }
    if (k === 'save' && !text) { $('sp-ed-say').textContent = o.gone ? 'To take this part away, press Remove.' : 'There is no text yet.'; return; }
    if (k === 'save' && text === o.text.trim()) { keep(o.key, null); return $('sp-ed').close(); }
    if (await (k === 'gone' ? o.gone() : o.save(text))) { keep(o.key, null); $('sp-ed').close(); show(); } else $('sp-ed-say').textContent = 'It could not be saved. Your text is kept on this phone.';
  }
  function editBlock(i) {
    const b = words[i], f = page, c = of(f).find(([, x]) => same(x, b, i)), id = c && c[0], one = ['h', 'x', 'i'].includes(b.k);
    const put_ = to => to === b.t && id ? api.drop([id]).then(() => { delete wait[id]; api.counts(); return true; }, () => false) : save({t: 'text', p: f, i, was: b.t, to}, id);
    edit({key: f + '#' + short(b.t, 50) + i, title: `${b.lab} on “${page_(f).t}”`, text: c ? c[1].to || b.t : b.t, plain: b.k === 'x', save: t => put_(one ? t.replace(/\s*\n\s*/g, ' ') : t), gone: b.k === 'x' ? null : () => put_(''),
      below: ['x', 'i'].includes(b.k) ? null : () => addText(i)});
  }
  function addText(i, id) {
    const f = page, c = id && wait[id], b = i == null ? null : words[i];
    edit({key: f + '+' + (id || (i == null ? 'end' : i)), title: `New text on “${page_(f).t}”`, text: c ? c.to : '', save: to => save(c ? Object.assign({}, c, {to}) : {t: 'add', p: f, i: i == null ? 0 : i, was: b ? b.t : null, to}, id),
      gone: c ? () => api.drop([id]).then(() => { delete wait[id]; api.counts(); return true; }, () => false) : null});
  }

  // ---------- a new page ----------
  const slug = t => t.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50).replace(/_+$/, '');
  function drawNew(id) {
    const c = id && wait[id] || drafts().newpage || {};
    page = null; view = 'new'; box().innerHTML = `<button type="button" class="sp-back" data-a="back">‹ All pages</button><h2>${id ? 'New page, waiting' : 'New page'}</h2>${bar()}
      <form id="sp-new" class="adm-form" data-id="${esc(id || '')}"><label>Title <input id="n-t" maxlength="120" required value="${esc(c.title)}" placeholder="e.g. Field stories"></label><p class="adm-small" id="n-u"></p>
      <label>Description, for Google and shared links <textarea id="n-d" maxlength="300" rows="2" style="min-height:4rem">${esc(c.desc)}</textarea></label>
      <label>Place in the menu <select id="n-g"><option value="">Not in the menu</option>${menuNow().filter(g => g.items).map(g => `<option ${g.text === c.group ? 'selected' : ''}>${esc(g.text)}</option>`).join('')}</select></label>
      <label>Text <textarea id="n-x" rows="12" maxlength="20000" placeholder="Leave an empty line between paragraphs.">${esc(c.to)}</textarea></label>
      <p class="adm-small">Start a line with <b>##</b> for a heading or <b>-</b> for a list. <b>**words**</b> makes them bold, and <b>[words](https://…)</b> makes a link.</p>
      <div><b>How it will look</b><div id="n-see"></div></div>
      <div class="sp-acts"><button type="submit" class="adm-btn">Save the page</button>${id ? `<button type="button" class="adm-btn warn" data-cancel="${esc(id)}">Don't add it</button>` : ''}<span class="adm-small" id="n-ok" aria-live="polite"></span></div></form>`;
    const f = $('sp-new'), v = () => ({title: $('n-t').value.trim(), desc: $('n-d').value.trim(), group: $('n-g').value, to: $('n-x').value.trim()});
    const upd = () => { const x = v(), s = slug(x.title), taken = info.pages.some(p => p.f === s + '.qmd') || todo().some(([k, y]) => k !== id && y.t === 'new' && slug(y.title) === s); $('n-u').textContent = s ? taken ? 'There is already a page with this title. Choose another.' : `Address: epinava.org/${s}.html` : ''; $('n-see').innerHTML = render(x.to); return !taken && s.length > 2; };
    f.addEventListener('input', () => { if (!id) keep('newpage', v()); upd(); }); upd();
    f.addEventListener('submit', async e => {
      e.preventDefault(); const x = v(), good = upd();
      if (!good || !x.to || marks.bad) { $('n-ok').textContent = !good ? 'Choose another title, in English letters.' : marks.bad ? 'One link doesn\'t work: ' + marks.bad.slice(0, 60) : 'The page has no text yet.'; return; }
      if (await save(Object.assign({t: 'new'}, x), id)) { keep('newpage', null); view = 'pages'; show(); window.scrollTo(0, 0); }
    });
  }

  // ---------- the menu ----------
  function drawMenu() {
    if (!menu) { menu = clone(menuNow()); base = pend('menu') ? pend('menu')[1].base : clone(info.menu); }
    const used = new Set(menu.flatMap(g => g.items ? g.items.map(x => x.f) : [g.f]).concat(info.right.map(x => x.f)));
    const free = info.pages.filter(p => !used.has(p.f) && !isHidden(p) && !['index.qmd', 'admin.qmd'].includes(p.f)), changed = JSON.stringify(menu) !== JSON.stringify(menuNow());
    const btn = (a, k, t, off) => `<button type="button" class="sp-k" data-m="${a}" data-k="${k}" aria-label="${t}" title="${t}" ${off ? 'disabled' : ''}>${{up: '↑', down: '↓', edit: '✎'}[a]}</button>`;
    const form = (k, x, g) => `<div class="sp-e"><label>${x.items ? 'Name of this menu' : 'Name in the menu'} <input data-name="${k}" maxlength="60" value="${esc(x.text)}"></label>${x.items ? '' : `<label>Where <select data-to="${k}">${menu.map((y, i) => y.items ? `<option value="${i}" ${i === g ? 'selected' : ''}>${esc(y.text)}</option>` : '').join('')}<option value="top" ${g == null ? 'selected' : ''}>By itself, on the top row</option></select></label>`}
      <div><button type="button" class="adm-btn" data-m="done" data-k="${k}">Done</button> ${x.items && x.items.length ? '' : `<button type="button" class="adm-btn warn" data-m="out" data-k="${k}">${x.items ? 'Remove this empty menu' : 'Take out of the menu'}</button>`}</div></div>`;
    const item = (x, k, i, n, g) => x.line ? `<div class="sp-i line"><span>Dividing line</span>${btn('up', k, 'Move up', !i)}${btn('down', k, 'Move down', i === n - 1)}<button type="button" class="sp-k" data-m="out" data-k="${k}" aria-label="Remove the line">✕</button></div>`
      : `<div class="sp-i"><span>${esc(x.text)}</span>${btn('up', k, 'Move up', !i)}${btn('down', k, 'Move down', i === n - 1)}${btn('edit', k, 'Change ' + esc(x.text))}</div>${open === k ? form(k, x, g) : ''}`;
    box().innerHTML = `<div class="top"><h2>Menu</h2></div>${bar()}<p class="adm-small">The menu at the top of every page. Move things with the arrows, and tap ✎ to rename one or put it in another menu. Taking a page out of the menu doesn't hide it.</p>
      ${menu.map((g, i) => `<div class="sp-g"><div class="sp-gh"><span>${esc(g.text)}${g.items ? '' : ' <small class="adm-small">(opens a page)</small>'}</span>${btn('up', i, 'Move up', !i)}${btn('down', i, 'Move down', i === menu.length - 1)}${btn('edit', i, 'Change ' + esc(g.text))}</div>${open === String(i) ? form(String(i), g, null) : ''}
        ${(g.items || []).map((x, j) => item(x, `${i}.${j}`, j, g.items.length, i)).join('')}
        ${g.items && free.length ? `<select class="sp-add" data-into="${i}" aria-label="Add a page to ${esc(g.text)}"><option value="">＋ Add a page here</option>${free.map(p => `<option value="${esc(p.f)}">${esc(p.t)}</option>`).join('')}</select>` : ''}</div>`).join('')}
      <p><button type="button" class="adm-btn ghost" data-m="group" data-k="">＋ New menu</button></p>
      <p class="adm-small">The orange button on the right: ${info.right.map(x => esc(x.text)).join(', ') || 'none'}. It is taken away when its page is hidden.</p>
      ${changed ? '<div class="sp-save"><button type="button" class="adm-btn" data-m="save" data-k="">Save the menu</button><button type="button" class="adm-btn ghost" data-m="reset" data-k="">Undo my edits</button></div>' : ''}`;
  }
  async function menuDo(a, k) {
    const [i, j] = String(k).split('.').map(Number), list = j == null || isNaN(j) ? menu : menu[i].items, at = list === menu ? i : j, move = d => { const [x] = list.splice(at, 1); list.splice(at + d, 0, x); open = ''; };
    if (a === 'up') move(-1); else if (a === 'down') move(1); else if (a === 'edit') open = open === k ? '' : k; else if (a === 'done') open = '';
    else if (a === 'out') { list.splice(at, 1); open = ''; } else if (a === 'group') { menu.push({text: 'New menu', items: []}); open = String(menu.length - 1); }
    else if (a === 'reset') { menu = null; open = ''; }
    else if (a === 'save') {
      const m = menu.filter(g => !g.items || g.items.length), w = pend('menu');
      if (m.some(g => !g.text.trim() || (g.items || []).some(x => !x.line && !x.text.trim()))) return api.msg('Every line of the menu needs a name.', true);
      if (await save({t: 'menu', menu: m, base}, w && w[0])) { menu = null; open = ''; } else return;
    }
    drawMenu();
  }

  // ---------- changes ----------
  function what(c) {
    const p = c.p && page_(c.p), n = p ? p.t : c.p || '';
    switch (c.t) {
      case 'text': return c.to ? `${n}: “${short(c.was, 40)}” to read “${short(c.to, 60)}”` : `${n}: remove “${short(c.was)}”`;
      case 'add': return `${n}: add “${short(c.to)}”`;
      case 'title': return `${n}: title or description`;
      case 'hide': return `${n}: hide`;
      case 'show': return `${n}: show again`;
      case 'menu': return 'Menu changed';
      case 'new': return `New page: ${c.title}`;
      case 'undo': return 'Undo: ' + ((log[c.of] || {}).say || 'an earlier change');
      default: return 'A change';
    }
  }
  function drawChanges() {
    const l = Object.entries(log).reverse().sort((a, b) => b[1].at.localeCompare(a[1].at)), un = new Set(todo().filter(([, c]) => c.t === 'undo').map(([, c]) => c.of));
    const w = todo();
    box().innerHTML = `<div class="top"><h2>Changes</h2></div>${bar()}
      ${w.length ? '<h3>Waiting</h3>' + w.map(([k, c]) => `<div class="hrow"><div class="main">${esc(what(c))}<br><small>saved ${esc(when(c.at))}</small></div><button type="button" data-cancel="${esc(k)}">Cancel</button></div>`).join('') : ''}
      <h3>Done</h3>${l.map(([k, x]) => `<div class="hrow"><div class="main">${x.s === 'no' ? '<span class="st bad">Not made</span> ' : x.undone ? '<span class="st hid">Undone</span> ' : ''}${esc(x.say)}<br><small>${esc(when(x.at))}</small>${x.undo && x.undo.old ? `<details><summary class="adm-small">Old text</summary><div class="sp-old">${esc(x.undo.old)}</div></details>` : ''}</div>
        ${x.s === 'done' && x.undo && !x.undone ? un.has(k) ? '<small>Undo is waiting</small>' : `<button type="button" data-undo="${esc(k)}">Undo</button>` : ''}</div>`).join('') || '<p class="adm-small">Nothing yet. What the robot changes is listed here, with an Undo.</p>'}
      <p class="adm-small">The last 60 changes can be undone here. Everything older is in the <a href="${esc(api.gh)}/commits/main" target="_blank" rel="noopener">history on GitHub ↗</a>.</p>`;
  }

  // ---------- drawing and taps ----------
  function show(soft) {
    if (!api || !box() || box().hidden) return;
    if (typeof soft === 'string') { if (soft !== view || soft !== 'pages') { page = null; menu = null; open = ''; } view = soft; soft = false; }
    if (soft && (box().contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || view === 'new' || menu && $('sp-ed'))) return;      // someone is typing
    if (!info) { box().innerHTML = '<p>Loading the pages…</p>'; return load().then(() => show(), () => { box().innerHTML = '<p>The list of pages could not be loaded just now. Reload to try again.</p>'; }); }
    view === 'menu' ? drawMenu() : view === 'changes' ? drawChanges() : page ? drawPage() : view === 'new' ? drawNew() : drawPages();
  }
  const reload = () => load().then(() => { menu = null; api.counts(); page && view === 'pages' ? openPage(page) : show(); });
  // back from GitHub after "Publish now": see what the robot has done
  document.addEventListener('visibilitychange', () => { if (!document.hidden && api && waiting() && !box().hidden && view !== 'new' && !(menu && open) && !ed) load().then(() => { api.counts(); show(true); }).catch(() => {}); });
  document.addEventListener('DOMContentLoaded', bind); if (document.readyState !== 'loading') bind();
  function bind() {
    if (bind.on || !box()) return; bind.on = true;
    box().addEventListener('input', e => {
      if (e.target.id === 'sp-q') { q = e.target.value.trim().toLowerCase(); const at = e.target.selectionStart; drawPages(); $('sp-q').focus(); $('sp-q').setSelectionRange(at, at); }
      if (e.target.dataset.name != null) { const [i, j] = e.target.dataset.name.split('.'); (j == null ? menu[i] : menu[i].items[j]).text = e.target.value; }
    });
    box().addEventListener('change', e => {
      const t = e.target;
      if (!on() && t.dataset.into != null) { t.value = ''; return locked(); }
      if (t.id === 'sp-f') { find = t.value; drawPages(); }
      if (t.dataset.into != null && t.value) { const p = page_(t.value); menu[t.dataset.into].items.push({f: p.f, text: p.t}); drawMenu(); }
      if (t.dataset.to != null) { const [i, j] = t.dataset.to.split('.').map(Number), top = isNaN(j) || j == null, [x] = top ? menu.splice(i, 1) : menu[i].items.splice(j, 1); if (t.value === 'top') menu.push(x); else { const n = +t.value; menu[top && n > i ? n - 1 : n].items.push(x); } open = ''; drawMenu(); }
    });
    box().addEventListener('submit', async e => {
      if (e.target.id !== 'sp-title') return; e.preventDefault();
      const p = page_(page), w = first(page, ['title']), title = $('sp-t').value.trim(), desc = $('sp-d').value.trim();
      if (title === p.t && desc === p.d) { if (w) { await api.drop([w[0]]); delete wait[w[0]]; api.counts(); drawPage(); } else $('sp-ok').textContent = 'Nothing was different.'; return; }
      if (await save({t: 'title', p: page, title, desc}, w && w[0])) drawPage();
    });
    box().addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.page) return openPage(d.page);
      if (d.go) return api.go(d.go);
      if (!on() && (d.b != null || d.add || d.m || d.cancel || d.undo || ['new', 'ask', 'show', 'addend'].includes(d.a))) return locked();
      if (d.m) return menuDo(d.m, d.k);
      if (d.cancel) { b.disabled = true; try { await api.drop([d.cancel]); delete wait[d.cancel]; } catch (x) { b.disabled = false; return api.msg('Could not cancel: ' + esc(x.code || x.message), true); } menu = null; if (view === 'new') view = 'pages'; api.counts(); return show(); }
      if (d.undo) { b.disabled = true; if (await save({t: 'undo', of: d.undo})) drawChanges(); else b.disabled = false; return; }
      if (d.new) return drawNew(d.new);
      if (d.b != null) return editBlock(+d.b);
      if (d.add) return addText(null, d.add);
      if (d.a === 'back') { page = null; view = 'pages'; drawPages(); window.scrollTo(0, 0); }
      if (d.a === 'new') { drawNew(); window.scrollTo(0, 0); }
      if (d.a === 'ask') { $('sp-ask').hidden = false; b.hidden = true; }
      if (d.a === 'unask') drawPage();
      if (d.a === 'hide' || d.a === 'show') { b.disabled = true; if (await save({t: d.a, p: page})) drawPage(); else b.disabled = false; }
      if (d.a === 'addend') addText(null);
      if (d.a === 'copyrule') { try { await navigator.clipboard.writeText(RULE()); $('sp-copied').textContent = 'Copied ✓'; } catch (_) { $('sp-copied').textContent = 'Press and hold the lines to copy them.'; } }
    });
  }
  const editFromMap = f => { view = 'pages'; page = null; return openPage(f); };      // from the Map
  return {start, show, waiting, reload, render, edit: editFromMap};
})();
