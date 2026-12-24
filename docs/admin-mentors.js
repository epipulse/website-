/* The Teams tab of the admin app (admin.html, People): who has offered to mentor in the research consortia, which
   mentor and which lead each project has, and the badges that projects ask for. Nothing is kept here or in Firebase: every name comes from the private Google Sheet,
   through the script at the address in consortium-api.js. That script gives it only to the account that runs the Sheet,
   which signs in with a code sent to its email. Hiding this tab from others is only tidiness, not the lock. */
window.AdminMentors = (function () {
  const TYPES = {srma: 'Systematic reviews (SRMA)', survey: 'Surveys', cohort: 'Cohort and case-control studies', trial: 'Trials', data: 'Existing data', qual: 'Qualitative research', implement: 'Implementation research', digital: 'Digital health platforms', ai: 'AI in health'};
  const el = (t, a, ...k) => { const e = document.createElement(t); for (const n in a || {}) { const v = a[n]; if (n.startsWith('on')) e[n] = v; else if (v === true) e.setAttribute(n, ''); else if (v !== false && v != null) e.setAttribute(n, v); } e.append(...k.flat(9).filter(x => x != null && x !== false && x !== '')); return e; };
  const KEY = 'epinava-rc-token', box = () => document.getElementById('mentors'), web = u => /^https:\/\//.test(u || '') && el('a', {href: u, target: '_blank', rel: 'noopener noreferrer nofollow'}, u);
  let token = null, data = null, at = 0, counts = () => {}, open = new Set(), picks = {}, said = '';
  const api = () => window.CONSORTIUM_TEST || window.CONSORTIUM_API;
  const keep = t => { token = t; try { t ? localStorage.setItem(KEY, JSON.stringify(t)) : localStorage.removeItem(KEY); } catch (e) {} };
  async function call(a, o) {
    let r; const body = JSON.stringify(Object.assign({a, t: token}, o));
    try { r = window.CONSORTIUM_TEST ? await window.CONSORTIUM_TEST(body) : await fetch(window.CONSORTIUM_API, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body}).then(x => x.json()); }
    catch (e) { throw new Error('We could not reach the Google script. Please check your connection and try again.'); }
    if (!r.ok) { if (r.signIn) { keep(null); data = null; } const e = new Error(r.error); e.signIn = r.signIn; throw e; }
    return r.data;
  }
  const btn = (t, cls, f) => { const err = el('span', {class: 'mt-err', role: 'alert'}), b = el('button', {type: 'button', class: 'adm-btn ' + (cls || '')}, t); b.onclick = async () => { b.disabled = true; b.textContent = 'One moment…'; err.textContent = ''; err.className = 'mt-err'; try { const ok = await f(); if (ok) { err.className = 'mt-ok'; err.textContent = ok; } } catch (x) { err.textContent = x.message; if (x.signIn) return draw(); } b.disabled = false; b.textContent = t; }; return el('span', {class: 'mt-b'}, b, err); };
  const re = async (a, o, ok) => { data = await call(a, o); at = Date.now(); said = ok; counts(); draw(); };
  const waiting = () => data ? data.mentors.filter(m => m.status === 'Offered').length + data.badges.length + data.projects.filter(p => !p.mentor && p.status !== 'Waiting').length : 0;

  function signIn(note) {
    const mail = el('input', {id: 'mt-mail', type: 'email', autocomplete: 'email', inputmode: 'email'}), code = el('input', {id: 'mt-code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 9}), two = el('div', {hidden: true}, el('label', {}, 'The 6-digit code', code));
    two.append(btn('Sign in', '', async () => { keep((await call('verify', {email: mail.value.trim(), code: code.value})).token); await load(true); }));
    return el('div', {class: 'mt-in'}, note && el('p', {class: 'mt-err', role: 'alert'}, note), el('p', {}, 'These names are in your private Google Sheet. To open them, use the email address of the Google account that runs the Sheet. We send it a code. You stay signed in for 14 days.'),
      el('label', {}, 'Email', mail), btn('Email me a code', 'light', async () => { await call('code', {email: mail.value.trim()}); two.hidden = false; if (window.CONSORTIUM_CODE) two.prepend(el('p', {}, 'Preview only: your code is ' + window.CONSORTIUM_CODE() + '.')); code.focus(); return 'Code sent. It works for 10 minutes.'; }), two);
  }
  const fact = (k, v) => v ? [el('dt', {}, k), el('dd', {}, v)] : null;
  function person(m) {
    const ok = m.aff === 'Confirmed', id = 'm' + m.email, ticks = m.types.map(k => el('label', {}, el('input', {type: 'checkbox', value: k, checked: m.status === 'Offered' || m.approved.includes(k)}), ' ' + TYPES[k])), chosen = () => ticks.map(l => l.querySelector('input')).filter(i => i.checked).map(i => i.value);
    const d = el('details', {class: 'tm' + (m.status === 'Offered' ? ' pending' : ''), open: open.has(id)}, el('summary', {}, el('b', {}, m.name), el('small', {}, [m.inst, m.status === 'Offered' ? 'new offer' : m.status === 'Approved' ? 'helps ' + m.now + ' of ' + m.teams + (m.teams === 1 ? ' team' : ' teams') : m.status.toLowerCase()].filter(Boolean).join(', '))),
      el('div', {class: 'mt-in'}, el('dl', {}, fact('Where they work', m.inst + '. ' + (ok ? 'Confirmed: ' + m.how + '.' : m.aff === 'Waiting for a check' ? 'Please check it.' : 'Not confirmed by them yet.')), !ok && [fact('Email there', m.work), fact('Their page', web(m.page))],
        fact('ORCID iD', m.orcid && el('span', {}, el('a', {href: 'https://orcid.org/' + m.orcid, target: '_blank', rel: 'noopener'}, m.orcid), m.linked ? ' (connected by its owner)' : ' (typed in, not connected)')), fact('Career stage', m.career), fact('Country', m.country), fact('Has done', m.done), fact('Experience', m.about), fact('Publications', web(m.link)), fact('Topics', m.topics), fact('Teams at a time', String(m.teams))),
        m.aff === 'Waiting for a check' && el('div', {class: 'mt-row'}, btn('Yes, they work there', 'light', () => fix(m, true)), btn('Can\'t confirm', 'light', () => fix(m, false))),
        el('fieldset', {}, el('legend', {}, 'Approve for'), ticks),
        el('div', {class: 'mt-row'}, btn(m.status === 'Approved' ? 'Save types' : 'Approve', '', () => re('setmentor', {email: m.email, status: 'Approved', types: chosen()}, m.name + ' is approved.')),
          m.status === 'Offered' ? btn('Not now', 'light', () => re('setmentor', {email: m.email, status: 'Not now'}, 'Answered. They get an email.')) : m.status === 'Approved' && btn('Pause', 'light', () => re('setmentor', {email: m.email, status: 'Paused'}, m.name + ' is paused.')))));
    d.ontoggle = () => { d.open ? open.add(id) : open.delete(id); };
    return d;
  }
  async function fix(m, yes) { await call('affiliation', {email: m.email, yes}); await re('mentors', {}, yes ? 'Affiliation confirmed.' : 'Not confirmed. They get an email.'); }
  const fits = p => data.mentors.filter(m => !['Not now', 'Paused'].includes(m.status) && m.approved.includes(p.con) && m.now < m.teams && m.aff === 'Confirmed').sort((a, b) => b.topics.includes(p.topic) - a.topics.includes(p.topic));
  // the lead, at any step: ask someone else, who then says yes or no, or take it over yourself
  const could = p => (data.people || []).filter(x => x.email !== p.leadEmail && x.ok && !x.mentors.includes(p.id) && (x.you || !x.on.some(i => i !== p.id))).sort((a, b) => b.on.includes(p.id) - a.on.includes(p.id) || b.wants - a.wants || b.you - a.you);
  function leader(p) {
    if (!p.leadEmail) return null;   // an older script
    const me = (data.people.find(x => x.email === p.leadEmail) || {}).you, row = (...k) => el('div', {class: 'mt-row'}, el('span', {}, 'Lead: ', el('b', {}, p.lead + (me ? ' (you)' : ''))), ...k);
    if (p.next) return [row(), el('div', {class: 'mt-row'}, el('span', {}, 'Asked to lead, no answer yet: ', el('b', {}, p.next.name)), btn('Take back', 'light', () => re('unsetlead', {request: p.next.request}, 'Taken back. The lead stays the same.')))];
    if (!open.has('l' + p.id)) return row(btn('Change lead', 'light', () => { open.add('l' + p.id); draw(); }));
    const c = could(p), s = el('select', {'aria-label': 'New lead for ' + p.title}, el('option', {value: ''}, 'Choose the new lead'), c.map(x => el('option', {value: x.email}, x.name + (x.you ? ' (you)' : x.inst ? ', ' + x.inst : '') + (x.on.includes(p.id) ? ', in this team' : x.wants && !x.you ? ', would like to lead' : '')))), shut = btn('Cancel', 'light', () => { open.delete('l' + p.id); draw(); });
    if (!c.length) return [row(shut), el('p', {class: 'mt-no'}, 'Nobody else can lead it yet. A lead needs a confirmed affiliation and no other team.')];
    return [row(), el('div', {class: 'mt-row'}, s, btn('Change', '', async () => { const x = c.find(y => y.email === s.value); if (!x) throw new Error('Choose a person first.'); open.delete('l' + p.id); try { await re('setlead', {project: p.id, email: x.email}, x.you ? 'You now lead it. The earlier lead and the team get an email.' : 'Asked. ' + x.name + ' gets an email, and leads it after saying yes.'); } catch (e) { open.add('l' + p.id); throw e; } }), shut), el('p', {class: 'mt-no'}, 'If you choose yourself, it changes at once. Anyone else is asked first.')];
  }
  function project(p) {
    const f = p.mentor ? [] : fits(p), s = f.length > 0 && el('select', {'aria-label': 'Mentor for ' + p.title, onchange: e => { picks[p.id] = e.target.value; }}, el('option', {value: ''}, 'Choose a mentor'), f.map(m => el('option', {value: m.email, selected: picks[p.id] === m.email}, m.name + (m.topics.includes(p.topic) ? ', knows this topic' : ''))));
    return el('div', {class: 'tm mt-p'}, el('b', {}, p.title), el('small', {}, TYPES[p.con] + '. ' + p.stage + '.' + (p.status === 'Waiting' ? ' Not open yet: you have not checked it.' : '')), leader(p),
      p.mentor ? el('div', {class: 'mt-row'}, el('span', {}, p.mentor.said ? 'Mentor: ' : 'Asked, no answer yet: ', el('b', {}, p.mentor.name)), btn(p.mentor.said ? 'Change' : 'Take back', 'light', () => re('unassign', {request: p.mentor.request}, 'Done. Now choose another mentor.')))
        : s ? el('div', {class: 'mt-row'}, s, btn('Set mentor', '', async () => { if (!s.value) throw new Error('Choose a mentor first.'); await re('assign', {project: p.id, email: s.value}, 'Asked. The mentor gets an email, and joins the team when they say yes.'); })) : el('span', {class: 'mt-no'}, 'No approved mentor is free for this type yet.'));
  }
  function badge(x) {
    return el('div', {class: 'tm mt-p'}, el('b', {}, x.kind), el('small', {}, x.project + ', ' + new Date(x.when + '-15').toLocaleDateString('en-GB', {month: 'short', year: 'numeric'})), el('dl', {}, fact('What they wrote', x.what), fact(x.doi ? 'DOI' : 'Link', web(x.link)), x.doi && fact('What the DOI opens', x.found || 'We could not read it. Please open the link.'), fact('Team', x.team.join(', ')), x.found && fact('Names that match', x.known.length ? x.known.join(', ') : 'None. Please check the authors.')),
      el('div', {class: 'mt-row'}, btn('Show the badge', '', () => re('setbadge', {badge: x.id, yes: true}, 'The badge now shows on the project.')), btn('Not now', 'light', () => re('setbadge', {badge: x.id, yes: false}, 'Not shown. The lead gets an email.'))));
  }
  function draw() {
    const b = box(); if (!b) return;
    if (!api()) return b.replaceChildren(el('h2', {}, 'Teams'), el('p', {}, 'This opens once the private Google Sheet is set up. Offers to mentor and badges will show here.'));
    if (!data) return b.replaceChildren(el('h2', {}, 'Teams'), token ? el('p', {role: 'status'}, 'Loading…') : signIn(said));
    const o = data.mentors.filter(m => m.status === 'Offered'), rest = data.mentors.filter(m => m.status !== 'Offered'), need = data.projects.filter(p => !p.mentor), has = data.projects.filter(p => p.mentor);
    b.replaceChildren(el('h2', {}, 'Teams'), el('p', {class: 'mt-said', role: 'status'}, said), el('p', {}, el('a', {href: 'research_consortium.html'}, 'Open the consortium page'), window.CONSORTIUM_OPEN === false ? '. Sign-ups are closed, so only you can use it.' : ' to post or check projects.'), ...(data.badges.length ? [el('h3', {}, 'Badges to check (' + data.badges.length + ')'), ...data.badges.map(badge)] : []), el('h3', {}, 'New offers to mentor (' + o.length + ')'), ...(o.length ? o.map(person) : [el('p', {class: 'mt-no'}, 'None waiting.')]),
      el('h3', {}, 'Projects without a mentor (' + need.length + ')'), ...(need.length ? need.map(project) : [el('p', {class: 'mt-no'}, 'Every project has one.')]),
      ...(has.length ? [el('h3', {}, 'Projects with a mentor (' + has.length + ')'), ...has.map(project)] : []), ...(rest.length ? [el('h3', {}, 'Your mentors (' + rest.length + ')'), ...rest.map(person)] : []),
      el('p', {}, el('button', {type: 'button', class: 'adm-btn light', onclick: () => { keep(null); data = null; said = ''; counts(); draw(); }}, 'Close the Sheet on this phone')));
    said = '';
  }
  async function load(show) { at = Date.now(); try { data = await call('mentors'); said = ''; } catch (e) { data = null; if (!e.signIn) { said = e.message; if (/organiser/.test(e.message)) token = null; } } counts(); if (show || box().children.length) draw(); }
  return {start(a) { counts = a.counts; try { token = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} if (api() && token) load(); }, show() {   // the admin page calls this often: leave the tab alone while it is in use
    const b = box(), busy = b.contains(document.activeElement); if (!b.children.length) draw(); if (api() && token && !busy && Date.now() - at > 12e4) load(true); }, waiting};
})();
