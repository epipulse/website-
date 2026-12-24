/* Research consortia: project calls, swiping, sign-in by emailed code, preferences, create, join and team pages.
   Nothing is saved in this website or its repository. The Google Apps Script at the address in consortium-api.js writes to a private Google Sheet.
   While that address is empty, or CONSORTIUM_OPEN there is false, the page says that sign-ups are not open yet.
   With an address and CONSORTIUM_OPEN false, the organiser, signed in on the Admin page, can already use everything here. */
(() => {
const API = typeof window === 'undefined' ? '' : window.CONSORTIUM_API || '';
// The names, designs, places and steps are the same as in the Google script (consortium.gs). A test compares them.
const FIELD = ['Mentor', 'Data collection', 'Analysis', 'Writing', 'Study site partner', 'Topic adviser'], STUDY = ['Protocol', 'Ethics approved', 'Data collection', 'Analysis'];
const CON = {
  srma: {name: 'Systematic reviews (SRMA)', designs: ['Effects of an intervention', 'Prevalence or incidence', 'Risk factors', 'Diagnostic accuracy', 'Qualitative evidence', 'Scoping review', 'Narrative review', 'Other'], roles: ['Mentor', 'Reviewer', 'Search', 'Analysis', 'Topic adviser'], steps: ['Protocol', 'Registered', 'Search', 'Screening', 'Data and risk of bias', 'Analysis']},
  survey: {name: 'Surveys', designs: ['Cross-sectional survey', 'Repeated surveys', 'Testing a questionnaire or tool', 'Other'], roles: FIELD, steps: STUDY},
  cohort: {name: 'Cohort and case-control studies', designs: ['Prospective cohort', 'Retrospective cohort', 'Case-control', 'Other'], roles: FIELD, steps: STUDY},
  trial: {name: 'Trials', designs: ['Individually randomised', 'Cluster randomised', 'Not randomised', 'Pilot or feasibility', 'Other'], roles: FIELD, steps: ['Protocol', 'Ethics approved', 'Registered', 'Recruitment', 'Analysis']},
  data: {name: 'Existing data', designs: ['National survey data', 'Routine health data', 'Registry or cohort data', 'Modelling', 'Other'], roles: ['Mentor', 'Data preparation', 'Analysis', 'Writing', 'Topic adviser'], steps: ['Protocol', 'Data access agreed', 'Ethics approved', 'Analysis']},
  qual: {name: 'Qualitative research', designs: ['Interviews', 'Focus groups', 'Observation', 'Mixed methods', 'Other'], roles: ['Mentor', 'Interviews', 'Analysis', 'Writing', 'Study site partner', 'Topic adviser'], steps: STUDY},
  implement: {name: 'Implementation research', designs: ['Programme evaluation', 'Quality improvement', 'Operational research', 'Economic evaluation', 'Other'], roles: FIELD, steps: STUDY},
  digital: {name: 'Digital health platforms', designs: ['App or website', 'Telehealth', 'Decision support', 'Dashboard', 'Messaging or chatbot', 'Other'], roles: ['Mentor', 'Health lead', 'Developer', 'Designer', 'Data protection', 'Evaluation', 'Topic adviser'], steps: ['Need and users', 'Prototype with made-up data', 'Protocol', 'Ethics approved', 'Trying it with users', 'Analysis']},
  ai: {name: 'AI in health', designs: ['Prediction model', 'Image analysis', 'Language model', 'Testing an existing AI tool', 'Other'], roles: ['Mentor', 'Health lead', 'Data preparation', 'Model building', 'Evaluation', 'Data protection', 'Topic adviser'], steps: ['Protocol', 'Data access agreed', 'Ethics approved', 'Building', 'Testing on new data']}
};
const LISTS = {
  career: ['Undergraduate student', 'Postgraduate student or resident', 'PhD scholar', 'Finished my latest degree in the last 7 years', 'Finished it more than 7 years ago'],
  topics: ['Non-communicable diseases', 'Infectious diseases', 'Maternal, child and adolescent health', 'Nutrition', 'Environmental and occupational health', 'Mental health', 'Health systems and policy', 'Other'],
  done: ['Nothing yet', 'A course or tutorial', 'Screening or data extraction', 'Database searches', 'Statistics or meta-analysis', 'Field data collection', 'Interviews or focus groups', 'Software development', 'Machine learning', 'Author of a published paper', 'Author of two or more published studies', 'Author of two or more published systematic reviews'],
  hours: ['Fewer than 3', '3 to 5', 'More than 5'], ethics: ['Not applied yet', 'Applied', 'Approved or exempt', 'Not sure what is needed'], funds: ['No funding needed', 'Looking for funding', 'Funded']
};
const DUTY = {Mentor: 'Checks the question, the plan and the draft, and meets the team about once a month.', 'Topic adviser': 'Answers questions about the health problem and the setting.', Reviewer: 'Screens studies and collects data, separately from the other reviewer.', Search: 'Builds and runs the searches, and keeps the record of them.', Analysis: 'Plans the analysis, runs it and explains the results.', 'Data collection': 'Collects data in the field and checks it the same day.', Writing: 'Writes the first draft and brings the comments together.', 'Study site partner': 'Arranges permission and visits at the place of study.', 'Data preparation': 'Gets, cleans and documents the data.', Interviews: 'Runs the interviews or groups, and writes up notes.', 'Health lead': 'Makes sure the content is right and safe for patients.', Developer: 'Builds the tool and fixes problems.', Designer: 'Designs the screens and tries them with users.', 'Data protection': 'Checks consent, storage and who can see the data.', Evaluation: 'Plans how to test whether it works, and measures it.', 'Model building': 'Builds the model and a simple one to compare it with.'};
const BADGES = ['Published paper', 'Preprint', 'Conference presentation', 'Data or code shared', 'Award or other'];
const REVIEW = {'Scoping review': ['Protocol', 'Registered', 'Search', 'Screening', 'Charting the data'], 'Narrative review': ['Outline', 'Search', 'Reading and notes']};   // other steps than a systematic review
if (typeof module !== 'undefined') { module.exports = {CON, LISTS, BADGES, DUTY, REVIEW}; return; }

const GROUPS = [['Reviews of evidence', ['srma']], ['Observational studies', ['survey', 'cohort', 'data']], ['Trials', ['trial']], ['Qualitative and implementation', ['qual', 'implement']], ['Digital and AI', ['digital', 'ai']]];
// what each consortium does, what it needs before it starts, and how the project form words its questions
const eq = (n, u) => [n, 'https://equator-network.org/reporting-guidelines/' + u], ETH = 'Approval from an ethics committee, or its letter saying that the study is exempt, before you collect anything.';
const D = {
  srma: {say: 'Find, judge and combine all the studies on one question. Scoping and narrative reviews are here too.', need: ['A search showing that no good, recent review answers the question.', 'For a systematic review, a protocol registered on PROSPERO or another public registry before the search.', 'For a scoping review, a protocol registered somewhere else, such as the Open Science Framework, because PROSPERO doesn\'t take them.', 'For a narrative review, an outline and a plan for how you will search. It needs no registration.'], guide: [eq('PRISMA', 'prisma')],
    q: {p: 'People', i: 'Intervention or exposure', o: 'Main outcome', known: ['Reviews that already exist', 'Say where you looked and what you found.'], searched: 'I have searched PROSPERO, the Cochrane Library and PubMed for reviews on this question.'}},
  survey: {say: 'Ask a group of people the same questions, once or several times.', need: [ETH, 'A named place where the survey can happen, with permission.', 'A sample size worked out before you start.'], guide: [eq('STROBE', 'strobe')]},
  cohort: {say: 'Follow people over time, or look back to compare those with and without a condition.', need: [ETH, 'A clinic, hospital or community that agrees to take part.', 'A plan for people who can\'t be followed up.'], guide: [eq('STROBE', 'strobe')]},
  trial: {say: 'Give people or places a treatment, programme or tool and measure what changes.', need: [ETH, 'Registration in a public trials registry, before the first person takes part.', 'An institution that takes responsibility for the trial and for people\'s safety.'], guide: [eq('SPIRIT', 'spirit'), eq('CONSORT', 'consort')]},
  data: {say: 'Answer a new question with data that someone has already collected.', need: ['Permission from whoever holds the data, and their terms of use.', 'An ethics committee\'s approval or exemption. Ask even when the data have no names.', 'An analysis plan written before you look at the results.'], guide: [eq('STROBE', 'strobe')]},
  qual: {say: 'Understand people\'s experiences and reasons through talking and observing.', need: [ETH, 'Someone trained in interviews, who speaks the participants\' language.', 'A safe way to store recordings.'], guide: [eq('COREQ', 'coreq/'), eq('SRQR', 'srqr')]},
  implement: {say: 'Study how a programme or service works in real life, and how to improve it.', need: [ETH, 'The programme or facility agrees to take part.'], guide: [eq('SQUIRE', 'squire'), eq('CHEERS', 'cheers/')]},
  digital: {say: 'Build an app, website or other tool for health, then test whether it helps.', need: ['Talks with the people who will use it, before anything is built.', 'A prototype with made-up data only.', 'Ethics approval before real patients or their data are involved. If people are given the tool to see its effect on health, it is a trial and must be registered first.', 'A written agreement on who owns the code, who may use it, who pays for hosting and who keeps it running.'], guide: [['the guideline for your design', 'https://equator-network.org/']],
    q: {p: 'Who will use it?', i: 'What will it do?', c: 'What do they use now?', o: 'How will you know that it helps?', place: 'Where will it be tried?', owner: ['Who will own the code, and who may use it?', 'For example: owned by the team, with an open licence.'], known: ['Tools that already do this', 'Say where you looked and what is missing in them.'], searched: 'I have looked for tools that already do this.'}},
  ai: {say: 'Build or test AI tools for health, and check that they are accurate and fair.', need: ['Permission to use the data for AI, from whoever holds them.', 'Ethics approval or exemption before anyone opens patients\' data.', 'Different data for testing than for building.', 'A check of how well it works for different groups of people.', 'No patient data in public AI tools.'], guide: [eq('TRIPOD+AI', 'tripod/'), eq('CLAIM', 'claim/')],
    q: {p: 'Who is it for, and whose data?', i: 'What will the AI do?', c: 'What is it compared with?', o: 'How will it be judged?', place: 'Which data, and who holds them?', owner: ['Who will own the model, and who may use it?', ''], known: ['Earlier work and tools', 'Say where you looked and what is missing.'], searched: 'I have looked for earlier studies and tools that do this.'}}
};
// what happens in each step
const STEP = {'Forming the team': 'The lead answers the requests. A project needs a mentor and at least one more member.', 'Team agreement': 'Everyone agrees tasks, expected authors, files, and what happens if someone leaves.', Protocol: 'Write the question, the methods and the analysis before you see any results.', 'Ethics approved': 'The committee\'s number goes on the project. Nothing is collected before that.',
  Registered: 'The study goes into a public registry before the first person takes part.', 'Data collection': 'Train everyone the same way, and check the first forms together.', Recruitment: 'People join after they have understood and agreed. Someone checks their safety throughout.', 'Data access agreed': 'The holder of the data gives permission in writing, with the terms.', Analysis: 'Follow the plan. A second person repeats the main result.',
  'Need and users': 'Talk with the people who will use it. Write down the problem, what they do now and which tools exist. Fill in the platform brief.', 'Prototype with made-up data': 'Build the smallest version that shows the idea. No real patients\' details.', 'Trying it with users': 'A small group uses it. Watch what goes wrong, fix it, and measure what the protocol said you would.',
  Building: 'Build a simple method too, so you can compare. Keep the testing data locked away.', 'Testing on new data': 'Test once on data the model has never seen, and for women, men, age groups and places separately.', Writing: 'Use the reporting guideline. Every author revises and approves the text.', Submitted: 'The team chose the journal and agreed on costs earlier.', Published: 'Share the result with the people it is about.'};
const T = {digital: ['digital platform brief', 'digital-platform-brief.docx'], ai: ['AI data and model plan', 'ai-data-and-model-plan.docx']};
const Q0 = {p: 'Who will take part?', i: 'What is being studied or tested?', c: 'Compared with what?', o: 'Main outcome', place: 'Where, or which data?', known: ['What is already known', 'Say where you looked and what you found.'], searched: 'I have searched for earlier studies and reviews on this question.'};
const q = c => Object.assign({}, Q0, D[c].q), stages = (c, d) => ['Forming the team', 'Team agreement'].concat(c === 'srma' && REVIEW[d] || CON[c].steps, ['Writing', 'Submitted', 'Published']);

// a link to a folded part opens it
const unfold = () => { const t = location.hash.length > 1 && document.getElementById(location.hash.slice(1)), d = t && t.closest('details'); if (d) { d.open = true; t.scrollIntoView(); } };
addEventListener('hashchange', unfold); addEventListener('click', e => { if (e.target.closest && e.target.closest('a[href*="#"]')) setTimeout(unfold); }); addEventListener('load', unfold);
const root = document.getElementById('rc'); if (!root) return;
const TEST = window.CONSORTIUM_TEST, SOON = window.CONSORTIUM_OPEN === false, fixed = root.dataset.con || '';
let ON = !!(API || TEST) && !SOON;   // can people sign in and use the projects here?
const el = (t, a, ...k) => { const e = document.createElement(t); for (const n in a || {}) { const v = a[n]; if (n.startsWith('on')) e[n] = v; else if (v === true) e.setAttribute(n, ''); else if (v !== false && v != null) e.setAttribute(n, v); } e.append(...k.flat(9).filter(x => x != null && x !== false && x !== '')); return e; };
const mem = {get(k) { try { return JSON.parse(localStorage.getItem('epinava-rc-' + k)); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('epinava-rc-' + k) : localStorage.setItem('epinava-rc-' + k, JSON.stringify(v)); } catch (e) {} }};
let token = mem.get('token'), me = null, all = [], later = [], con = fixed, view = 'swipe', topic = '', loaded = false, failed = false, again = false, orcidId = '';
let sw = mem.get('swipes') || {};       // swipes made before signing in stay on this phone

async function call(a, o) {
  let r;
  try {
    const body = JSON.stringify(Object.assign({a, t: token}, o));
    r = TEST ? await TEST(body) : await fetch(API, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body}).then(x => x.json());
  } catch (e) { throw new Error('We could not reach the server. Please check your connection and try again.'); }
  if (!r.ok) { if (r.signIn && token) out(); throw new Error(r.error); }
  return r.data;
}
function out() { token = null; me = null; mem.set('token', null); if (SOON) ON = false; draw(); }
function setMe(m) { me = m; const mine = Object.entries(sw).filter(([i, v]) => !(i in m.swipes)); draw(); if (mine.length) call('swipe', {list: mine}).then(x => { sw = {}; mem.set('swipes', null); me = x; draw(); }).catch(() => {}); }
const choice = i => me && i in me.swipes ? me.swipes[i] === 'Interested' ? 1 : 0 : sw[i];
function swipe(p, v) {
  if (me) { me.swipes[p.id] = v ? 'Interested' : 'Skipped'; call('swipe', {list: [[p.id, v]]}).catch(() => { sw[p.id] = v; mem.set('swipes', sw); }); }
  else { sw[p.id] = v; mem.set('swipes', sw); }
  draw();
}
const fmt = d => { const x = new Date(d + 'T12:00:00'); return isNaN(x) ? d : x.toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}); };
const free = p => Object.entries(p.places).filter(([, n]) => n > 0);
const labels = p => el('div', {class: 'rc-l'}, p.state && el('span', {class: p.state === 'Open' ? 'on' : 'off'}, p.state), (p.badges || []).map(b => el('span', {class: 'won'}, b.kind)), [REVIEW[p.design] && p.con === 'srma' ? p.design : CON[p.con].name, p.topic, p.state === 'Finished' ? '' : p.stage].filter(Boolean).map(x => el('span', {}, x)));
const wants = p => { const f = free(p); return f.length ? 'Looking for: ' + f.map(([r, n]) => r.toLowerCase() + (n > 1 ? ' (' + n + ')' : '')).join(', ') : 'All places are filled'; };
const teamLine = p => p.team.length ? 'Team: ' + p.team.map(t => t.name).join(', ') + (p.others ? ' and ' + p.others + (p.others === 1 ? ' other' : ' others') : '') + '.' : 'A team of ' + p.others + '.';
const shown = () => all.filter(p => (!con || p.con === con) && (!topic || p.topic === topic));

// ---------- page ----------
function draw() {
  const had = document.activeElement && document.activeElement.id;
  root.replaceChildren(...[
    ON && SOON && el('div', {class: 'soon'}, el('p', {}, el('b', {}, 'Only you can use this page now. '), 'Sign-ups are still closed for everyone else.')),
    !ON && el('div', {class: 'soon'}, el('p', {}, el('b', {}, 'Sign-ups are not open yet. '), 'When they open, you will create and join projects here.')),
    ON && el('div', {class: 'row'}, el('button', {id: 'rc-new', class: 'main', onclick: () => start(() => create(con))}, 'Create a project'),
      el('button', {id: 'rc-me', onclick: () => me ? mine() : signIn(mine)}, me ? 'My page' + (todo() ? ' (' + todo() + ' new)' : '') : 'Sign in'), el('button', {id: 'rc-mentor', class: 'plain', onclick: () => start(offer)}, me && me.mentor ? 'My mentoring' : 'Offer to mentor')),
    con && !fixed && el('div', {}, el('p', {}, el('a', {href: '#consortia'}, 'All types')), el('h2', {}, CON[con].name), el('p', {}, D[con].say)),
    ON && calls(), con ? !fixed && about(con) : hub()].filter(Boolean));
  if (had && document.getElementById(had)) document.getElementById(had).focus({preventScroll: true});
}
const todo = () => (me.waiting || []).length + (me.check || []).length + (me.offers || 0) + me.projects.filter(p => p.toLead || p.mine && p.mine.status === 'Invited').length + me.projects.reduce((n, p) => n + (p.asks || []).length, 0);
function hub() {
  return el('div', {}, el('h2', {id: 'consortia'}, 'Types of research'), el('div', {class: 'groups'}, GROUPS.map(([g, l]) => el('div', {}, el('h3', {}, g), l.map(c => {
    const n = all.filter(p => p.con === c && p.open).length;
    return el('a', {class: 'con', href: c === 'srma' ? 'srma_consortium.html' : '#' + c}, el('b', {}, el('span', {}, CON[c].name), ON && el('em', {}, later.includes(c) ? 'Opening later' : n ? n + ' open' : '')), el('span', {}, D[c].say));
  })))));
}
const fold = (t, line, ...k) => el('details', {class: 'rc-f'}, el('summary', {}, el('b', {}, t), ' ', el('span', {}, line)), el('div', {}, k));
function about(c) {
  return el('div', {}, fold('What you need before you start', 'Check these first.', el('ul', {}, D[c].need.map(x => el('li', {}, x)))),
    fold('The steps', stages(c).length + ' steps, from the team to the paper.', el('ol', {class: 'how'}, stages(c).map(x => el('li', {}, el('b', {}, x + '. '), STEP[x])))),
    fold('Roles and writing up', 'Who you can add, and which guideline to follow.', el('p', {}, 'Places a team can offer: ' + CON[c].roles.join(', ').toLowerCase() + '.'), el('p', {}, 'Write it up with ', D[c].guide.flatMap(([n, u], i) => [i ? ' or ' : '', el('a', {href: u, target: '_blank', rel: 'noopener'}, n)]), '.'), T[c] && el('p', {}, 'Start with the ', el('a', {href: 'research-templates/' + T[c][1]}, T[c][0]), ' (Word file).')));
}
function calls() {
  const box = el('div', {}, el('h2', {id: 'calls'}, 'Projects looking for people'));
  if (con && later.includes(con)) { box.append(el('p', {}, 'This consortium opens later.')); return box; }
  if (!loaded) { box.append(el('p', {role: 'status'}, failed ? 'We could not load the projects. ' : 'Loading projects…', failed && el('button', {class: 'plain', onclick: load}, 'Try again'))); return box; }
  const list = shown().sort((a, b) => b.open - a.open);
  box.append(el('div', {class: 'row tools'}, el('div', {class: 'seg', role: 'group', 'aria-label': 'View'}, [['swipe', 'Swipe'], ['list', 'List'], ['saved', 'Saved']].map(([v, t]) => el('button', {id: 'rc-v-' + v, 'aria-pressed': String(view === v), onclick: () => { view = v; draw(); }}, t))),
    !fixed && el('select', {id: 'rc-type', 'aria-label': 'Type of research', onchange: e => { const c = e.target.value; location.href = c === 'srma' ? 'srma_consortium.html' : '#' + (c || 'consortia'); }}, el('option', {value: ''}, 'All types'), Object.keys(CON).map(c => el('option', {value: c, selected: c === con}, CON[c].name))),
    el('select', {id: 'rc-topic', 'aria-label': 'Topic', onchange: e => { topic = e.target.value; draw(); }}, el('option', {value: ''}, 'All topics'), LISTS.topics.map(t => el('option', {value: t, selected: t === topic}, t)))));
  if (view === 'swipe') {
    const left = list.filter(p => p.open && (again ? choice(p.id) !== 1 : choice(p.id) == null) && !(me && me.projects.some(x => x.id === p.id)));
    if (left.length) box.append(...deck(left, {yes: 'Interested', no: 'Skip', hint: 'Swipe right to save, left to skip.', act: (p, v) => { swipe(p, v); if (again && !v) { again = false; draw(); } }, open: p => details(p)}));
    else box.append(el('p', {}, list.length ? 'You have seen all the projects here.' : 'No projects here yet. Yours could be the first.'), el('div', {class: 'row'}, list.some(p => p.open && choice(p.id) === 0) && el('button', {onclick: () => { again = true; draw(); }}, 'Show skipped again'), list.some(p => choice(p.id) === 1) && el('button', {class: 'main', onclick: () => { view = 'saved'; draw(); }}, 'See the ones I saved')));
  } else {
    const l = view === 'saved' ? list.filter(p => choice(p.id) === 1) : list;
    if (!l.length) box.append(el('p', {}, view === 'saved' ? 'You have not saved any projects yet. Swipe right on one to save it.' : 'No projects here yet. Yours could be the first.'));
    l.forEach(p => box.append(el('div', {class: 'item'}, labels(p), el('h3', {}, p.title), el('p', {}, p.question), el('p', {}, p.open ? wants(p) + '. Apply by ' + fmt(p.by) + '.' : teamLine(p)),
      el('div', {class: 'row'}, el('button', {class: view === 'saved' ? 'main' : '', onclick: () => details(p)}, view === 'saved' && p.open ? 'Read and ask to join' : 'Read more'), view === 'saved' && el('button', {class: 'plain', onclick: () => swipe(p, 0)}, 'Remove')))));
  }
  return box;
}

// ---------- swiping ----------
function deck(list, o) {
  const wrap = el('div', {class: 'deck', role: 'group', 'aria-label': 'Project cards'}), two = list.slice(0, 2).reverse();
  two.forEach(p => wrap.append(el('div', {class: 'card'}, el('div', {class: 'body'}, labels(p), el('h3', {}, p.title), el('p', {}, p.question), el('p', {}, p.why)), el('div', {class: 'foot'}, el('b', {}, wants(p)), el('br'), p.hours + ' hours a week. Apply by ' + fmt(p.by) + '.'))));
  const top = wrap.lastChild, p = list[0], yes = el('div', {class: 'mark yes'}, o.yes), no = el('div', {class: 'mark no'}, o.no);
  top.append(yes, no);
  let x0 = null, y0 = 0, dx = 0, moved = false, busy = false;
  const go = v => { if (busy) return; busy = true; top.classList.add('go'); top.style.transform = 'translateX(' + (v ? 130 : -130) + '%) rotate(' + (v ? 14 : -14) + 'deg)'; (v ? yes : no).style.opacity = 1; setTimeout(() => o.act(p, v), 210); };
  top.onpointerdown = e => { if (busy || e.button) return; x0 = e.clientX; y0 = e.clientY; dx = 0; moved = false; top.classList.remove('go'); try { top.setPointerCapture(e.pointerId); } catch (x) {} };
  top.onpointermove = e => { if (x0 == null) return; dx = e.clientX - x0; if (Math.abs(dx) > 8 || Math.abs(e.clientY - y0) > 8) moved = true; top.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 22 + 'deg)'; yes.style.opacity = Math.max(0, Math.min(1, dx / 90)); no.style.opacity = Math.max(0, Math.min(1, -dx / 90)); };
  const back = () => { x0 = null; top.classList.add('go'); top.style.transform = ''; yes.style.opacity = no.style.opacity = 0; };
  top.onpointerup = () => { if (x0 == null) return; const d = dx; x0 = null; if (Math.abs(d) > 85) go(d > 0 ? 1 : 0); else { back(); if (!moved) o.open(p); } };
  top.onpointercancel = back;
  return [wrap, el('div', {class: 'two'}, el('button', {id: 'rc-no', onclick: () => go(0)}, o.no), el('button', {id: 'rc-yes', class: 'main', onclick: () => go(1)}, o.yes)), el('p', {class: 'hint'}, o.hint, ' ', el('button', {class: 'plain', onclick: () => o.open(p)}, 'Read this one'))];
}

// ---------- dialogs ----------
let dlg = null;
function box(title, ...kids) {
  if (dlg) dlg.remove();
  const id = 'rc-dt';
  dlg = el('dialog', {class: 'rc-d', 'aria-labelledby': id}, el('div', {class: 'bar'}, el('h2', {id}, title), el('button', {type: 'button', onclick: shut}, 'Close')), el('div', {class: 'in'}, kids));
  document.body.append(dlg); dlg.showModal(); dlg.scrollTop = 0; dlg.addEventListener('close', () => { const d = dlg; dlg = null; if (d) d.remove(); });
  return dlg;
}
function shut() { if (dlg) dlg.close(); }
// a button that shows it is working, and puts any problem next to itself
function doing(btn, err, f) { return async e => { if (e) e.preventDefault(); if (btn.disabled) return; const t = btn.textContent; btn.disabled = true; btn.textContent = 'One moment…'; err.textContent = ''; try { await f(); } catch (x) { err.textContent = x.message; } btn.disabled = false; btn.textContent = t; }; }
const errBox = () => el('p', {class: 'err', role: 'alert'});
const F = {
  text: (id, label, help, max, v, opt) => [el('label', {class: 'f', for: id}, label, opt ? ' (optional)' : '', help && el('span', {class: 'help'}, help)), el(max > 200 ? 'textarea' : 'input', {id, maxlength: max, rows: max > 200 ? 4 : null, ...(max > 200 ? {} : {value: v || ''})}, max > 200 ? v || '' : '')],
  pick: (id, label, list, v, help) => [el('label', {class: 'f', for: id}, label, help && el('span', {class: 'help'}, help)), el('select', {id}, el('option', {value: ''}, 'Choose…'), list.map(x => el('option', {value: x, selected: x === v}, x)))],
  many: (id, label, list, v, help) => el('fieldset', {id}, el('legend', {}, label, help && el('span', {class: 'help'}, help)), list.map(x => el('label', {class: 'tick'}, el('input', {type: 'checkbox', value: x, checked: (v || '').split('; ').includes(x)}), x))),
  tick: (id, label, v) => el('label', {class: 'tick'}, el('input', {type: 'checkbox', id, checked: !!v}), el('span', {}, label))
};
const val = id => { const e = document.getElementById(id); return !e ? '' : e.type === 'checkbox' ? e.checked : e.tagName === 'FIELDSET' ? [...e.querySelectorAll('input:checked')].map(i => i.value) : e.value; };

function signIn(then) {
  const err = errBox(), send = el('button', {class: 'main'}, 'Email me a code'), form = el('form', {novalidate: true}, el('p', {}, 'We send a 6-digit code to your email. There is no password.'), el('label', {class: 'f', for: 'rc-email'}, 'Your email'), el('input', {id: 'rc-email', type: 'email', autocomplete: 'email', inputmode: 'email'}), err, el('div', {class: 'row'}, send));
  form.onsubmit = doing(send, err, async () => {
    const email = val('rc-email').trim(); await call('code', {email});
    const err2 = errBox(), go = el('button', {class: 'main'}, 'Sign in'), f2 = el('form', {novalidate: true}, el('p', {}, 'We sent a code to ', el('b', {}, email), '. It works for 10 minutes. If it doesn\'t come, look in your spam folder.'), el('label', {class: 'f', for: 'rc-code'}, 'The code'), el('input', {id: 'rc-code', class: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 9}), err2, el('div', {class: 'row'}, go, el('button', {type: 'button', class: 'plain', onclick: () => signIn(then)}, 'Use another email or send again')));
    f2.onsubmit = doing(go, err2, async () => { const r = await call('verify', {email, code: val('rc-code')}); token = r.token; mem.set('token', token); shut(); setMe(r.me); me.profile ? then && then() : prefs(then); });
    box('Enter your code', f2); document.getElementById('rc-code').focus();
    if (window.CONSORTIUM_CODE) f2.prepend(el('p', {class: 'good'}, 'Preview only: no email is sent. Your code is ' + window.CONSORTIUM_CODE() + '.'));
  });
  box('Sign in', form); document.getElementById('rc-email').focus();
}
const start = f => !me ? signIn(f) : !me.profile ? prefs(f) : f();

function prefs(then) {
  const p = me.profile || {}, err = errBox(), b = el('button', {class: 'main'}, 'Save');
  const form = el('form', {novalidate: true}, F.text('f-name', 'Your name', '', 80, p.Name), F.text('f-country', 'Country you live in', '', 60, p.Country), F.text('f-inst', 'Where do you work or study?', 'The full name of the institution. Write "None" if you are between places.', 120, p.Institution), p['ORCID connected'] !== 'Yes' && F.text('f-orcid', 'ORCID iD', '16 digits, like 0000-0002-1825-0097.', 40, p['ORCID iD'], true), F.pick('f-career', 'Career stage', LISTS.career, p['Career stage']),
    F.many('f-cons', 'Which consortia interest you?', Object.values(CON).map(c => c.name), p.Consortia || (con ? CON[con].name : '')), F.many('f-topics', 'Topics', LISTS.topics, p.Topics),
    F.many('f-roles', 'What would you like to do?', ['Project lead', ...new Set(Object.values(CON).flatMap(c => c.roles))], p.Roles), F.many('f-done', 'What have you done so far?', LISTS.done, p.Experience, '"Nothing yet" is a fine answer.'), F.pick('f-hours', 'Hours you can give each week', LISTS.hours, p['Hours a week']),
    el('h3', {}, 'Your details'), el('p', {}, 'We save your answers in a private Google Sheet, and use them only to form research teams. The organisers can read them. A project lead sees your name, institution, ORCID iD, career stage, country, experience and hours when you ask to join, and your email only if they accept you. You can delete everything on My page.'),
    F.tick('f-adult', 'I am 18 or older.', me.profile), F.tick('f-ok', 'Epinava may use these answers to form research teams.', me.profile), err, el('div', {class: 'row'}, b));
  form.onsubmit = doing(b, err, async () => { const m = await call('profile', {f: {name: val('f-name'), country: val('f-country'), inst: val('f-inst'), orcid: val('f-orcid'), career: val('f-career'), cons: val('f-cons'), topics: val('f-topics'), roles: val('f-roles'), done: val('f-done'), hours: val('f-hours'), adult: val('f-adult'), ok: val('f-ok')}}); shut(); setMe(m); then && then(); });
  box('Your preferences', form);
}

function create(c0, p) {   // p: a project that the lead changes
  const lead = !p && !me.owner && me.projects.find(x => x.lead && ['Waiting', 'Open', 'Closed', 'Paused'].includes(x.status));
  if (lead) return box('Create a project', el('p', {}, 'You already lead "' + lead.title + '". During the pilot, each person can lead one project.'), el('button', {class: 'main', onclick: mine}, 'Go to My page'));
  if (!p && me.profile.Affiliation === 'Not confirmed') return affil(() => create(c0), 'Project leads first confirm where they work or study. It takes a minute.');
  const type = el('select', {id: 'c-con'}, el('option', {value: ''}, 'Choose…'), GROUPS.map(([g, l]) => el('optgroup', {label: g}, l.map(c => el('option', {value: c, selected: c === (p ? p.con : c0), disabled: later.includes(c)}, CON[c].name + (later.includes(c) ? ' (opening later)' : '')))))), rest = el('div', {}), v = p || {};
  const fill = () => {
    const c = p ? p.con : type.value; if (!c) return rest.replaceChildren();
    const w = q(c), keep = {}; ['c-title', 'c-question', 'c-why', 'c-topic', 'c-by', 'c-hours'].forEach(i => keep[i] = val(i));
    const err = errBox(), b = el('button', {class: 'main'}, p ? 'Save' : 'Send for checking'), rv = c === 'srma', made = c === 'digital' || c === 'ai', first = !p || p.stage === stages(c)[0];
    const lim = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10), seats = p ? p.seats : {Mentor: 1};
    const seat = (r, i) => { const n = el('input', {id: 'c-n' + i, type: 'number', min: 0, max: 4, inputmode: 'numeric', value: seats[r] || 0}), d = el('input', {id: 'c-d' + i, maxlength: 200, 'aria-label': r + ': what they will do', value: p && p.duties[r] || DUTY[r]}); d.hidden = !(+n.value > 0); n.oninput = () => { d.hidden = !(+n.value > 0); }; return el('div', {class: 'seat'}, el('label', {for: 'c-n' + i}, r), n, d); };
    const more = [!rv && F.pick('c-design', 'Design', CON[c].designs, v.design), F.text('c-p', w.p, '', 200, v.p), F.text('c-i', w.i, '', 200, v.i), F.text('c-c', w.c, '', 200, v.c), F.text('c-o', w.o, '', 200, v.o), !rv && F.text('c-place', w.place, '', 200, v.place), made && F.text('c-owner', w.owner[0], w.owner[1], 300, v.owner), !rv && [F.pick('c-ethics', 'Ethics approval so far', LISTS.ethics, v.ethics), F.pick('c-funds', 'Funding', LISTS.funds, v.funds, 'Epinava has no fund for projects yet.')]];
    const form = el('form', {novalidate: true}, rv && F.pick('c-design', 'Kind of review', CON[c].designs, v.design, 'Pick "Scoping review" to map what has been studied, or "Narrative review" to explain a topic. The others are systematic reviews.'), F.text('c-title', 'Title', '', 160, keep['c-title'] || v.title), F.text('c-question', made ? 'What do you want to make better?' : 'Your idea or question', 'One or two sentences.', 400, keep['c-question'] || v.question), F.text('c-why', 'Why it matters', '', 600, keep['c-why'] || v.why), F.text('c-known', w.known[0], w.known[1], 1000, v.known), F.pick('c-topic', 'Topic', LISTS.topics, keep['c-topic'] || v.topic),
      el('fieldset', {}, el('legend', {}, 'Help you need', el('span', {class: 'help'}, 'How many people for each role, not counting you, and what each will do. Work starts only once there is a mentor.')), CON[c].roles.map(seat), me.owner && first && F.tick('c-seek', 'Someone else will lead this. I only post the topic, and people can ask to be its project lead.', p && p.seats['Project lead'])),
      F.pick('c-hours', 'Hours a week for each person', LISTS.hours, keep['c-hours'] || v.hours), el('label', {class: 'f', for: 'c-by'}, 'Apply by'), el('input', {id: 'c-by', type: 'date', min: lim(p ? -400 : 1), max: lim(119), value: keep['c-by'] || v.by || lim(28)}),
      el('details', {class: 'rc-f', open: !!p}, el('summary', {}, el('b', {}, 'More about the study'), ' ', el('span', {}, 'You can add this later, before the protocol.')), el('div', {}, more)),
      el('details', {class: 'rc-f'}, el('summary', {}, el('b', {}, 'What you need before the work starts'), ' ', el('span', {}, 'For this type of research.')), el('ul', {}, D[c].need.map(x => el('li', {}, x)))),
      el('div', {style: 'margin-top:1rem'}, !p && F.tick('c-searched', w.searched), F.tick('c-show', 'Show my name on the public page. If you leave this empty, only your team sees it.', p && p.showMe)),
      el('p', {}, p ? first ? 'If you change the title or the question, we check the project again before others see it.' : 'The title and question can\'t change now, because the team has agreed on them.' : 'Everyone will see this once we open it, except what is already known, ethics and funding. Please don\'t write patients\' details, phone numbers or emails.'), err, el('div', {class: 'row'}, b));
    form.onsubmit = doing(b, err, async () => {
      const places = {}, duties = {}; CON[c].roles.forEach((r, i) => { places[r] = val('c-n' + i); duties[r] = val('c-d' + i); });
      const f = {con: c, places, duties, seek: val('c-seek'), searched: val('c-searched'), show: val('c-show')}; ['design', 'topic', 'title', 'question', 'p', 'i', 'c', 'o', 'place', 'why', 'known', 'owner', 'ethics', 'funds', 'hours', 'by'].forEach(k => f[k] = val('c-' + k));
      setMe(await call('create', {f, id: p ? p.id : undefined})); if (p) { load(); return mine(); }
      box('Sent for checking', el('p', {}, 'We check that the question is still open and that a small team can do it safely. You will get an email when your project opens. Then you can share its link in your groups.'), el('button', {class: 'main', onclick: mine}, 'Go to My page'));
    });
    rest.replaceChildren(form);
  };
  type.onchange = fill;
  box(p ? 'Change the project' : 'Create a project', !p && [el('p', {}, 'Start with your idea and the help you need. The rest can wait.'), el('label', {class: 'f', for: 'c-con'}, 'Type of research'), type], rest); fill();
}

const row = (k, v) => v ? [el('dt', {}, k), el('dd', {}, v)] : null;
const facts = p => { const w = q(p.con); return el('dl', {}, row(p.con === 'digital' ? 'Aim' : 'Question', p.question), row('Why it matters', p.why), free(p).length > 0 && row('Help needed', el('ul', {}, free(p).map(([r, n]) => el('li', {}, el('b', {}, r + (n > 1 ? ' (' + n + ')' : '')), p.duties && p.duties[r] ? ': ' + p.duties[r] : '')))), row('Hours a week', p.hours), p.open && row('Apply by', fmt(p.by)), row(w.p, p.p), row(w.i, p.i), row(w.c, p.c), row(w.o, p.o), row(w.place, p.place), row(w.known[0], p.known), row('Ownership', p.owner), row('Ethics so far', p.ethics), row('Funding', p.funds), row(p.con === 'srma' ? 'Kind of review' : 'Design', p.design), row('Registration', p.reg)); };
const link = p => 'https://epinava.org/research_consortium.html#' + p.id;
const month = m => new Date(m + '-15').toLocaleDateString('en-GB', {month: 'short', year: 'numeric'});
const wins = p => (p.badges || []).length > 0 && el('ul', {class: 'wins'}, p.badges.map(b => el('li', {}, el('b', {}, b.kind), ' ', month(b.when), el('br'), b.what, b.link && [' ', el('a', {href: b.link, target: '_blank', rel: 'noopener'}, b.doi ? 'doi.org/' + b.doi : 'Link')], b.status === 'Waiting' ? ' (we are checking it)' : b.status === 'Not shown' ? ' (not confirmed)' : '')));
const people = p => (p.team.length > 0 || !p.open) && [el('h3', {}, 'Team'), p.team.length > 0 && el('ul', {}, p.team.map(t => el('li', {}, el('b', {}, t.name), ', ' + t.role.toLowerCase()))), p.others > 0 && el('p', {}, p.team.length ? 'and ' + p.others + (p.others === 1 ? ' more person.' : ' more people.') : p.others + (p.others === 1 ? ' person' : ' people') + ', who have not put their names here.')];
// the phone's own share sheet, or a copy
function shareBtn(p, cls) {
  const b = el('button', {type: 'button', class: cls || ''}, 'Share'), say = el('span', {role: 'status'});
  b.onclick = async () => { const text = shareText(p); if (navigator.share) { try { await navigator.share({text}); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(text); say.textContent = ' Copied. Paste it in your groups.'; } catch (e) { say.textContent = ' ' + link(p); } };
  return el('span', {}, b, say);
}
function details(p) {
  const mineP = me && me.projects.find(x => x.id === p.id);
  box(p.title, labels(p), wins(p) && [el('h3', {}, 'What came out of it'), wins(p)], facts(p), people(p), mineP ? el('div', {class: 'row go'}, el('button', {class: 'main', onclick: mine}, mineP.lead ? 'You lead this project' : 'See it on My page'), shareBtn(p)) :
    el('div', {class: 'row go'}, p.open && free(p).length > 0 && el('button', {class: 'main', onclick: () => start(() => join(p))}, 'Ask to join'), choice(p.id) !== 1 && p.open && el('button', {onclick: () => { shut(); swipe(p, 1); }}, 'Save'), shareBtn(p)));
}
function join(p) {
  if (me.projects.some(x => x.id === p.id && ['Asked', 'Accepted', 'Invited'].includes(x.mine && x.mine.status) || x.id === p.id && x.lead)) return mine();
  const duty = el('p', {class: 'help', role: 'status'}); setTimeout(() => { const e = document.getElementById('j-role'), f = () => { duty.textContent = p.duties[e.value] || ''; }; if (e) { e.onchange = f; f(); } });
  const err = errBox(), b = el('button', {class: 'main'}, 'Send my request');
  const form = el('form', {novalidate: true}, el('p', {}, el('b', {}, p.title)), F.pick('j-role', 'Which place would you like?', free(p).map(x => x[0]), free(p).length === 1 ? free(p)[0][0] : ''), duty, F.text('j-note', 'Why would you like to join?', 'A few words about your interest and what you can do.', 500),
    F.text('j-int', 'Interests to declare', 'Money, jobs, patents, or close links to the topic. Write "None" if there are none.', 201, ''), el('p', {style: 'margin-top:1rem'}, 'The project lead will see your name, institution, ORCID iD, career stage, country, experience, hours and this note. They see your email only if they accept you.'), F.tick('j-show', 'If I join, show my name and role on the project\'s public page. You can change this later.'), err, el('div', {class: 'row'}, b));
  form.onsubmit = doing(b, err, async () => { const m = await call('join', {project: p.id, f: {role: val('j-role'), note: val('j-note'), interests: val('j-int'), show: val('j-show')}}); setMe(m); box('Request sent', el('p', {}, 'The project lead gets a list of everyone who asked, once a day. You will get an email with their answer.'), el('button', {class: 'main', onclick: shut}, 'Back to projects')); });
  box('Ask to join', form);
}

// ---------- affiliation ----------
const badge = (aff, how) => aff === 'Confirmed' ? 'Confirmed (' + how.charAt(0).toLowerCase() + how.slice(1) + ')' : aff === 'Waiting for a check' ? 'We are checking it' : 'Not confirmed';
const orcidLink = (i, on) => i && el('span', {}, el('a', {href: 'https://orcid.org/' + i, target: '_blank', rel: 'noopener'}, i), on ? ' (connected by its owner)' : ' (typed in, not connected)');
function affil(then, why) {
  const p = me.profile, e1 = errBox(), b1 = el('button', {class: 'main'}, 'Send me a code'), f1 = el('form', {novalidate: true}, F.text('a-mail', 'Your college or work email', 'We send a code to it. Gmail, Yahoo and other personal addresses don\'t count.', 120), e1, el('div', {class: 'row'}, b1));
  const next = () => me.profile.Affiliation === 'Waiting for a check' ? box('We will check it', el('p', {}, 'The organiser looks at it and you get an email. You can carry on meanwhile.'), el('button', {class: 'main', onclick: () => then ? then() : mine()}, 'Carry on')) : then ? then() : mine();
  f1.onsubmit = doing(b1, e1, async () => {
    const email = val('a-mail').trim(); await call('workcode', {email});
    const e2 = errBox(), b2 = el('button', {class: 'main'}, 'Confirm'), f2 = el('form', {novalidate: true}, window.CONSORTIUM_CODE && el('p', {class: 'good'}, 'Preview only: no email is sent. Your code is ' + window.CONSORTIUM_CODE() + '.'), el('p', {}, 'We sent a code to ', el('b', {}, email), '.'), el('label', {class: 'f', for: 'a-code'}, 'The code'), el('input', {id: 'a-code', class: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 9}), e2, el('div', {class: 'row'}, b2, el('button', {type: 'button', class: 'plain', onclick: () => affil(then, why)}, 'Use another address')));
    f2.onsubmit = doing(b2, e2, async () => { setMe(await call('workcheck', {email, code: val('a-code')})); next(); });
    box('Enter the code', f2); document.getElementById('a-code').focus();
  });
  const e3 = errBox(), b3 = el('button', {}, 'Send the link'), f3 = el('form', {novalidate: true}, F.text('a-url', 'Link to the page', 'For example a staff list, a department page or a published paper. We look at it ourselves.', 300), e3, el('div', {class: 'row'}, b3));
  f3.onsubmit = doing(b3, e3, async () => { setMe(await call('workpage', {url: val('a-url').trim()})); next(); });
  box('Confirm where you work or study', why && el('p', {}, why), el('p', {}, el('b', {}, p.Institution)), el('h3', {}, 'With your institution\'s email'), f1, el('h3', {}, 'Or with a page that names you'), f3,
    orcidId && p['ORCID connected'] !== 'Yes' && [el('h3', {}, 'Or with ORCID'), el('p', {}, 'Signing in at ORCID shows that the iD is yours. It confirms where you work only if your institution added that to your record itself.'), el('button', {onclick: goOrcid}, 'Connect my ORCID iD')]);
}
// ORCID sends the person back to this page with a one-time code. Only the browser that asked can use it.
function goOrcid() {
  const n = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
  mem.set('orcid', n);
  location.href = 'https://orcid.org/oauth/authorize?client_id=' + encodeURIComponent(orcidId) + '&response_type=code&scope=/authenticate&redirect_uri=' + encodeURIComponent('https://epinava.org/research_consortium.html') + '&state=' + n;
}
async function fromOrcid() {
  const u = new URLSearchParams(location.search), code = u.get('code'), n = u.get('state'), mine0 = mem.get('orcid');
  if (!n || !(code || u.get('error'))) return;
  history.replaceState(null, '', location.pathname + location.hash); mem.set('orcid', null);
  if (n !== mine0) return;
  if (!code) return box('ORCID is not connected', el('p', {}, 'You did not give permission at ORCID. Nothing has changed.'), el('button', {class: 'main', onclick: mine}, 'Go to My page'));
  box('Connecting your ORCID iD', el('p', {role: 'status'}, 'One moment…'));
  try { setMe(await call('orcid', {code})); mine(); } catch (x) { box('ORCID is not connected', el('p', {}, x.message), el('button', {class: 'main', onclick: mine}, 'Go to My page')); }
}

// ---------- mentors ----------
const MSAY = {Offered: 'We are looking at your offer. You will get an email.', Approved: 'You are an approved mentor.', 'Not now': 'We could not take up your offer this time.', Paused: 'Your offer is paused. Nobody will ask you for new teams.'};
function offer() {
  if (me.profile.Affiliation === 'Not confirmed') return affil(offer, 'Mentors first confirm where they work. It takes a minute.');
  const o = me.mentor || {types: con ? [con] : [], topics: me.profile.Topics, teams: '1'}, err = errBox(), b = el('button', {class: 'main'}, me.mentor ? 'Save my offer' : 'Send my offer');
  const form = el('form', {novalidate: true}, me.mentor && el('p', {}, el('b', {}, MSAY[o.status]), o.approved.length > 0 && ' Approved for: ' + o.approved.map(k => CON[k].name).join(', ') + '.'),
    !me.mentor && el('p', {}, 'A mentor checks the question, the plan and the draft, and meets the team about once a month. It is unpaid. We look at each offer, and you say yes or no to every team.'),
    el('fieldset', {id: 'm-types'}, el('legend', {}, 'Which types of research can you guide?'), Object.keys(CON).map(k => el('label', {class: 'tick'}, el('input', {type: 'checkbox', value: k, checked: o.types.includes(k)}), CON[k].name))),
    F.many('m-topics', 'Topics', LISTS.topics, o.topics), F.pick('m-teams', 'How many teams at a time?', ['1', '2', '3'], o.teams), F.text('m-about', 'Your experience', 'Studies you have published or guided, in a few words.', 500, o.about), F.text('m-link', 'Link to your publications', 'For example ORCID, Google Scholar or your staff page.', 300, o.link, true),
    el('div', {style: 'margin-top:1rem'}, el('p', {}, 'Nothing about you is public. For each team you say yes to, you choose whether your name shows.')), err,
    el('div', {class: 'row'}, b, me.mentor && me.mentor.status !== 'Paused' && act('Stop offering', 'plain', async () => { setMe(await call('offer', {stop: true})); offer(); })));
  form.onsubmit = doing(b, err, async () => { setMe(await call('offer', {f: {types: val('m-types'), topics: val('m-topics'), teams: val('m-teams'), about: val('m-about'), link: val('m-link').trim()}}));
    box('Thank you', el('p', {}, MSAY[me.mentor.status]), el('button', {class: 'main', onclick: shut}, 'Back to projects')); });
  box(me.mentor ? 'My mentoring' : 'Offer to mentor', form);
}
function invited(p, re) {
  const L = p.toLead || (p.mine.status === 'Invited' && p.mine.role === 'Project lead' && p.mine.id);
  if (L) return el('div', {class: 'box'}, el('h3', {}, p.title), el('p', {}, 'The organiser asks you to lead this project. The lead runs it, chooses the team and is usually first author.'), labels(p), facts(p), F.text('i-' + L, 'Your interests to declare', 'Money, jobs, patents, or close links to the topic. Write "None" if there are none.', 201, ''), F.tick('n-' + L, 'Show my name on the project\'s public page.'), el('p', {}, 'If you say yes, the team sees your name, institution and email.'),
    el('div', {class: 'row'}, act('Yes, I will lead it', 'main', () => re('answer', {request: L, yes: true, interests: val('i-' + L), show: val('n-' + L)})), act('No, thank you', '', () => re('answer', {request: L, yes: false}))));
  return el('div', {class: 'box'}, el('h3', {}, p.title), el('p', {}, 'The organiser asks you to mentor this team.'), labels(p), facts(p), F.text('i-' + p.mine.id, 'Your interests to declare', 'Money, jobs, patents, or close links to the topic. Write "None" if there are none.', 201, ''), F.tick('n-' + p.mine.id, 'Show my name on the project\'s public page.'), el('p', {}, 'If you say yes, the team sees your name, institution and email.'),
    el('div', {class: 'row'}, act('Yes, I will mentor it', 'main', () => re('answer', {request: p.mine.id, yes: true, interests: val('i-' + p.mine.id), show: val('n-' + p.mine.id)})), act('Not this one', '', () => re('answer', {request: p.mine.id, yes: false}))));
}

// ---------- My page ----------
function act(label, cls, f) { const e = errBox(), b = el('button', {class: cls}, label); b.onclick = doing(b, e, f); return el('div', {}, b, e); }
function mine() {
  if (!me) return signIn(mine); if (!me.profile && !me.owner) return prefs(mine);
  const re = async (a, o) => { setMe(await call(a, o)); await load(); mine(); };
  const lead = me.projects.filter(p => p.lead), asked = me.projects.filter(p => !p.lead && p.mine.status !== 'Invited'), ask1 = p => !p.lead && (p.toLead || p.mine.status === 'Invited'), toLead = p => p.toLead || p.mine.role === 'Project lead', inv = me.projects.filter(p => ask1(p) && !toLead(p)), run = me.projects.filter(p => ask1(p) && toLead(p));
  box('My page', el('p', {}, 'Signed in as ' + me.email),
    run.length > 0 && [el('h2', {}, run.length === 1 ? 'Can you lead this project?' : 'Can you lead one of these projects?'), run.map(p => invited(p, re))],
    inv.length > 0 && [el('h2', {}, 'Can you mentor these teams?'), inv.map(p => invited(p, re))],
    me.owner && el('p', {}, el('a', {href: 'admin.html#mentors'}, 'Mentors on the Admin page'), me.offers > 0 && ': ' + me.offers + (me.offers === 1 ? ' new offer' : ' new offers')),
    me.owner && me.check.length > 0 && [el('h2', {}, 'Affiliations to check'), me.check.map(a => el('div', {class: 'box'}, el('p', {}, el('b', {}, a.name)), el('dl', {}, row('Says they are at', a.inst), row('Email there, confirmed by code', a.work), row('Their page', a.page && el('a', {href: a.page, target: '_blank', rel: 'noopener noreferrer nofollow'}, a.page)), row('ORCID iD', orcidLink(a.orcid, a.linked))),
      el('p', {}, 'Open links only if they look right. Search for the institution yourself if you are not sure.'), el('div', {class: 'row'}, act('Confirm', 'main', () => re('affiliation', {email: a.email, yes: true})), act('Can\'t confirm', '', () => re('affiliation', {email: a.email, yes: false})))))],
    me.owner && [el('h2', {}, 'New projects to check'), me.waiting.length ? el('div', {class: 'rc', style: 'margin:0'}, deck(me.waiting, {yes: 'Open it', no: 'Not now', hint: 'Swipe right to open the project to everyone, left to turn it down. The lead gets an email either way.', act: (p, v) => re('review', {project: p.id, yes: !!v}).catch(x => box('That did not work', el('p', {}, x.message))), open: p => box(p.title, labels(p), facts(p), el('dl', {}, row('Lead', p.leadName), row('Career stage', p.leadCareer), row('Institution', p.leadInst && p.leadInst + '. ' + (p.leadAff === 'Confirmed' ? 'Confirmed.' : 'Not confirmed yet.'))), el('button', {class: 'main', onclick: mine}, 'Back'))})) : el('p', {}, 'Nothing is waiting.')],
    lead.length > 0 && [el('h2', {}, 'Projects you lead'), lead.map(p => leadBox(p, re))],
    asked.length > 0 && [el('h2', {}, 'Projects you asked to join'), asked.map(p => el('div', {class: 'box'}, el('h3', {}, p.title), el('p', {}, p.mine.status === 'Left' && p.mine.role === 'Project lead' ? 'You led this project before. Another person leads it now.' : {Asked: 'Waiting for an answer, as ', Accepted: 'You are on the team, as ', Declined: 'Not this time, as ', Left: 'You left this team, as ', 'Now leads': 'You led this project after joining as '}[p.mine.status] + p.mine.role.toLowerCase() + '.'),
      p.crew && [team(p), nameBtn(p, re), wins({badges: p.allBadges}), el('p', {}, el('b', {}, 'Now: '), p.stage, p.reg && ' (' + p.reg + ')')], p.mine.status === 'Accepted' && !p.mine.agreed && [el('p', {}, 'Read the ', el('a', {href: 'research_consortium.html#the-team-agreement', target: '_blank'}, 'team agreement'), ' and fill it in with your team first.'), act('I have read the agreement and I agree', 'main', () => re('agree', {request: p.mine.id}))],
      ['Asked', 'Accepted'].includes(p.mine.status) && act(p.mine.status === 'Asked' ? 'Withdraw my request' : 'Leave this team', 'plain', () => re('leave', {request: p.mine.id}))))],
    !me.projects.length && me.profile && el('p', {}, 'You are not in any project yet. Swipe through the projects, or create one.'),
    me.profile && [el('h2', {}, 'Your affiliation'), el('p', {}, el('b', {}, me.profile.Institution), el('br'), badge(me.profile.Affiliation, me.profile['Confirmed by']), me.profile['ORCID iD'] && [el('br'), 'ORCID: ', orcidLink(me.profile['ORCID iD'], me.profile['ORCID connected'] === 'Yes')]),
      el('div', {class: 'row'}, me.profile.Affiliation !== 'Confirmed' ? el('button', {onclick: () => affil()}, me.profile.Affiliation === 'Not confirmed' ? 'Confirm it' : 'Confirm it another way') : orcidId && me.profile['ORCID connected'] !== 'Yes' && el('button', {onclick: goOrcid}, 'Connect my ORCID iD'))],
    me.profile && [el('h2', {}, 'Mentoring'), el('p', {}, me.mentor ? MSAY[me.mentor.status] : 'Have you published studies or reviews? You can guide a team.'), el('div', {class: 'row'}, el('button', {onclick: offer}, me.mentor ? 'Change my offer' : 'Offer to mentor'))],
    el('h2', {}, 'Your details'), el('div', {class: 'row'}, el('button', {onclick: () => prefs(mine)}, me.profile ? 'Change my preferences' : 'Add my preferences'), el('button', {onclick: () => { shut(); out(); }}, 'Sign out')),
    el('button', {class: 'plain', onclick: () => box('Delete my details', el('p', {}, 'This removes your preferences, requests, swipes and any offer to mentor from our Sheet for good. We can\'t bring them back.'), act('Delete everything about me', 'main', async () => { await call('forget'); sw = {}; mem.set('swipes', null); shut(); out(); load(); }), el('button', {onclick: mine}, 'Keep them'))}, 'Delete my details'));
}
// a paper, a talk or another result
function achieve(p) {
  const err = errBox(), b = el('button', {class: 'main'}, 'Send for checking'), form = el('form', {novalidate: true}, F.pick('b-kind', 'What is it?', BADGES), F.text('b-what', 'Title', 'The paper\'s title, or the talk and the name of the meeting.', 200), F.text('b-id', 'DOI or link', 'A paper or preprint needs its DOI, like 10.1000/xyz123. For a talk, paste a link to the programme or book of abstracts.', 300), el('label', {class: 'f', for: 'b-when'}, 'Month and year'), el('input', {id: 'b-when', type: 'month', placeholder: '2027-05', max: new Date().toISOString().slice(0, 7)}), el('p', {style: 'margin-top:1rem'}, 'We look the DOI up and check it before the badge shows.'), err, el('div', {class: 'row'}, b));
  form.onsubmit = doing(b, err, async () => { setMe(await call('achieve', {project: p.id, f: {kind: val('b-kind'), what: val('b-what'), id: val('b-id').trim(), when: val('b-when')}})); mine(); });
  box('Add an achievement', form);
}
const nameBtn = (p, re) => act(p.showMe ? 'Hide my name on the public page' : 'Show my name on the public page', 'plain', () => re('show', {project: p.id, yes: !p.showMe}));
const team = p => el('ul', {}, p.crew.map(t => el('li', {}, t.name + ', ' + t.role.toLowerCase() + (t.inst ? ' (' + t.inst + ')' : '') + ': ', el('a', {href: 'mailto:' + encodeURIComponent(t.email).replace('%40', '@')}, t.email), t.role !== 'Project lead' && (t.agreed ? '. Agreement confirmed.' : '. Agreement not confirmed yet.'))));
function leadBox(p, re) {
  const S = stages(p.con, p.design), step = el('select', {id: 's-' + p.id, 'aria-label': 'Step'}, S.map(x => el('option', {value: x, selected: x === p.stage}, x))), has = x => S.includes(x), run = p.status === 'Open' || p.status === 'Closed';
  const reg = has('Registered') && F.text('r-' + p.id, p.con === 'srma' ? p.design === 'Scoping review' ? 'Registration link, for example on the Open Science Framework' : 'PROSPERO or other registration number' : 'Trial registration number', '', 80, p.reg), eth = has('Ethics approved') && F.text('e-' + p.id, 'Ethics approval number, or who said it is exempt', '', 160, p.ethicsRef);
  return el('div', {class: 'box'}, el('h3', {}, p.title), el('p', {}, {Waiting: 'We are checking this project. You will get an email.', 'Not accepted': 'We could not open this project.', Finished: 'This project is finished.', Paused: 'This project is paused.', Closed: 'Closed to new people.'}[p.status] || wants(p) + '. ' + p.liked + (p.liked === 1 ? ' person has' : ' people have') + ' saved it.'),
    p.asks.length > 0 && [el('h3', {}, 'People who asked to join'), p.asks.map(a => el('div', {class: 'box'}, el('p', {}, el('b', {}, a.name), ', as ' + a.role.toLowerCase()), el('p', {}, a.note), el('dl', {}, row('Institution', a.inst && a.inst + '. ' + badge(a.aff, a.how || '')), row('ORCID iD', orcidLink(a.orcid, a.linked)), row('Career stage', a.career), row('Country', a.country), row('Has done', a.done), row('Hours a week', a.hours), row('Interests declared', a.interests)), el('div', {class: 'row'}, act('Accept', 'main', () => re('decide', {request: a.id, yes: true})), act('Not this time', '', () => re('decide', {request: a.id, yes: false})))))],
    p.crew.length > 1 && [el('h3', {}, 'Your team'), team(p)],
    run && [el('h3', {}, 'Where the project is now'), step, reg, eth, act('Save the step', 'main', () => re('stage', {project: p.id, stage: step.value, reg: reg ? val('r-' + p.id) : undefined, ethics: eth ? val('e-' + p.id) : undefined}))],
    (run || p.status === 'Finished') && p.stage !== S[0] && [el('h3', {}, 'Achievements'), wins({badges: p.allBadges}) || el('p', {}, 'Papers, talks and other results show as badges on your project.'), el('button', {onclick: () => achieve(p)}, 'Add an achievement')],
    el('div', {class: 'row'}, run && shareBtn(p), ['Waiting', 'Open', 'Closed'].includes(p.status) && el('button', {onclick: () => create('', p)}, 'Change the project'), run && act(p.status === 'Open' ? 'Close to new people' : 'Open to new people', '', () => re('gate', {project: p.id, open: p.status !== 'Open'}))),
    nameBtn(p, re), p.con === 'srma' && !REVIEW[p.design] && el('div', {class: 'row'}, copyBtn('Copy a PROSPERO worksheet', prospero(p))));
}
function copyBtn(t, s) {
  const b = el('button', {type: 'button'}, t), area = el('textarea', {readonly: true, rows: 8, hidden: true, 'aria-label': t}, s);
  b.onclick = async () => { try { await navigator.clipboard.writeText(s); b.textContent = 'Copied'; setTimeout(() => b.textContent = t, 2000); } catch (e) { area.hidden = false; area.select(); } };
  return el('div', {style: 'width:100%'}, b, area);
}
const shareText = p => [(p.open === false ? 'Our project: ' : 'Looking for collaborators: ') + p.title, '', p.question, '', ...(free(p).length ? ['We need:', ...free(p).map(([r, n]) => '- ' + r + (n > 1 ? ' (' + n + ')' : '') + (p.duties[r] ? ': ' + p.duties[r] : ''))] : []), '', p.hours + ' hours a week. Apply by ' + fmt(p.by) + '.', 'Type: ' + (REVIEW[p.design] && p.con === 'srma' ? p.design : CON[p.con].name) + '.', '', 'Read more and ask to join: ' + link(p)].join('\n');
const prospero = p => ['PROSPERO WORKSHEET', 'Fill the gaps with your team, then copy each part into the form on PROSPERO. Its headings may be worded differently.', '', 'Review title: ' + p.title, 'Review question: ' + p.question, 'Kind of review: ' + p.design, 'Population: ' + p.p, 'Intervention or exposure: ' + p.i, 'Comparator: ' + (p.c || 'None'), 'Main outcome: ' + p.o, 'Other outcomes: ', 'Why it is needed, and similar reviews: ' + p.why + (p.known ? ' ' + p.known : ''), '',
  'Which studies we include and leave out: ', 'Databases and registers to search, with dates and languages: ', 'Who screens, and how we settle disagreements: ', 'What data we collect, and who collects it: ', 'Risk of bias tool: ', 'How we combine results, or describe them if we can\'t: ', 'Subgroups planned in advance: ', '',
  'Start date: ', 'Expected end date: ', 'Funding: ', 'Interests of each member: ', 'Guarantor (usually the senior member): ', '', 'Team:', ...(p.crew || []).map(t => '- ' + t.name + ' (' + t.role + '), ' + t.email), '', 'Remember: PROSPERO shows every member\'s name and email in public, and each member must approve the record. Register before data collection starts.'].join('\n');

// ---------- start ----------
async function load() { if (!ON) return; failed = false; try { const r = await call('list'); all = r.projects; later = r.later; orcidId = r.orcid; loaded = true; } catch (e) { failed = !loaded; } draw(); toProject(); }
let asked = '';
function toProject() { const h = location.hash.slice(1); if (!/^P\d+$/.test(h) || h === asked || !loaded) return; asked = h; const p = all.find(x => x.id === h); p ? details(p) : box('We can\'t find this project', el('p', {}, 'It may not be open yet, or it has been taken down.'), el('button', {class: 'main', onclick: shut}, 'See the other projects')); }
function route() { asked = ''; toProject(); const h = location.hash.slice(1); if (/^P\d+$/.test(h)) return; if (fixed) return; if (CON[h] && h !== 'srma') { con = h; again = false; draw(); root.scrollIntoView(); } else if (con) { con = ''; draw(); if (h) { const t = document.getElementById(h); if (t) t.scrollIntoView(); } } }
addEventListener('hashchange', route);
if (window.CONSORTIUM_PREVIEW) window.CONSORTIUM_PREVIEW({as: async t => { shut(); token = t; me = null; sw = {}; mem.set('token', t); mem.set('swipes', null); if (t) try { setMe(await call('me')); } catch (e) {} await load(); if (t) mine(); }});
if (!fixed && CON[location.hash.slice(1)]) con = location.hash.slice(1);
draw(); load();
if (SOON && token && (API || TEST)) call('me').then(m => { if (!m.owner) return; ON = true; setMe(m); return load().then(fromOrcid); }).catch(() => {});
else if (ON && token) call('me').then(setMe).catch(() => {}).then(fromOrcid);
})();
