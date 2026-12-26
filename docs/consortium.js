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
CON.edit = {name: 'Editors and reviewers', designs: ['Reviewers needed', 'Editors needed'], roles: ['Article reviewer', 'Statistics reviewer', 'Associate editor', 'Section editor', 'Chief editor'], steps: []};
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

const GROUPS = [['Reviews of evidence', ['srma']], ['Observational studies', ['survey', 'cohort', 'data']], ['Trials', ['trial']], ['Qualitative and implementation', ['qual', 'implement']], ['Digital and AI', ['digital', 'ai']], ['Publishing', ['edit']]], PAGE = {srma: 'srma_consortium.html', edit: 'editors_reviewers.html'};   // these two have a page of their own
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
D.edit = {say: 'Journals find reviewers and editors, and people offer to help.', need: [], guide: []};
// what happens in each step
const STEP = {'Forming the team': 'The lead answers the requests. A project needs a mentor and at least one more member.', 'Team agreement': 'Everyone agrees tasks, expected authors, files, and what happens if someone leaves.', Protocol: 'Write the question, the methods and the analysis before you see any results.', 'Ethics approved': 'The committee\'s number goes on the project. Nothing is collected before that.',
  Registered: 'The study goes into a public registry before the first person takes part.', 'Data collection': 'Train everyone the same way, and check the first forms together.', Recruitment: 'People join after they have understood and agreed. Someone checks their safety throughout.', 'Data access agreed': 'The holder of the data gives permission in writing, with the terms.', Analysis: 'Follow the plan. A second person repeats the main result.',
  'Need and users': 'Talk with the people who will use it. Write down the problem, what they do now and which tools exist. Fill in the platform brief.', 'Prototype with made-up data': 'Build the smallest version that shows the idea. No real patients\' details.', 'Trying it with users': 'A small group uses it. Watch what goes wrong, fix it, and measure what the protocol said you would.',
  Building: 'Build a simple method too, so you can compare. Keep the testing data locked away.', 'Testing on new data': 'Test once on data the model has never seen, and for women, men, age groups and places separately.', Writing: 'Use the reporting guideline. Every author revises and approves the text.', Submitted: 'The team chose the journal and agreed on costs earlier.', Published: 'Share the result with the people it is about.'};
const T = {digital: ['digital platform brief', 'digital-platform-brief.docx'], ai: ['AI data and model plan', 'ai-data-and-model-plan.docx']};
const Q0 = {p: 'Who will take part?', i: 'What is being studied or tested?', c: 'Compared with what?', o: 'Main outcome', place: 'Where, or which data?', known: ['What is already known', 'Say where you looked and what you found.'], searched: 'I have searched for earlier studies and reviews on this question.'};
const q = c => Object.assign({}, Q0, D[c].q), stages = (c, d) => c === 'edit' ? ['Looking for people', 'Finished'] : ['Forming the team', 'Team agreement'].concat(c === 'srma' && REVIEW[d] || CON[c].steps, ['Writing', 'Submitted', 'Published']);

// a link to a folded part opens it
const unfold = () => { const t = location.hash.length > 1 && document.getElementById(location.hash.slice(1)), d = t && t.closest('details'); if (d) { d.open = true; t.scrollIntoView(); } };
addEventListener('hashchange', unfold); addEventListener('click', e => { if (e.target.closest && e.target.closest('a[href*="#"]')) setTimeout(unfold); }); addEventListener('load', unfold);
const root = document.getElementById('rc'); if (!root) return;
const TEST = window.CONSORTIUM_TEST, SOON = window.CONSORTIUM_OPEN === false, fixed = root.dataset.con || '';
let ON = !!(API || TEST) && !SOON;   // can people sign in and use the projects here?
const el = (t, a, ...k) => { const e = document.createElement(t); for (const n in a || {}) { const v = a[n]; if (n.startsWith('on')) e[n] = v; else if (v === true) e.setAttribute(n, ''); else if (v !== false && v != null) e.setAttribute(n, v); } e.append(...k.flat(9).filter(x => x != null && x !== false && x !== '')); return e; };
const mem = {get(k) { try { return JSON.parse(localStorage.getItem('epinava-rc-' + k)); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('epinava-rc-' + k) : localStorage.setItem('epinava-rc-' + k, JSON.stringify(v)); } catch (e) {} }};
let token = mem.get('token'), me = null, all = [], later = [], con = fixed, view = (() => { try { return sessionStorage.getItem('epinava-rc-view') || 'swipe'; } catch (e) { return 'swipe'; } })(), topic = '', loaded = false, failed = false, again = false, orcidId = '', orcidJoin = false, loadP = null;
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
const shown = () => all.filter(p => (con ? p.con === con : p.con !== 'edit') && (!topic || p.topic === topic));

// ---------- page ----------
let resumed = false;
// coming back to the page (same tab): once the projects are drawn, scroll the list to the project opened last
function resume() {
  if (resumed || !loaded || location.hash.length > 1) return; resumed = true;
  let id = null; try { id = sessionStorage.getItem('epinava-rc-last'); } catch (e) {}
  const it = id && root.querySelector('.item[data-id="' + CSS.escape(id) + '"]'); if (!it) return;
  it.scrollIntoView({block: 'center'}); it.classList.add('rc-here'); setTimeout(() => it.classList.remove('rc-here'), 2600);
}
function draw() {
  const had = document.activeElement && document.activeElement.id, y = scrollY;
  setTimeout(() => { if (!resumed) resume(); else if (Math.abs(scrollY - y) > 40) scrollTo(0, y); }, 0);   // a redraw keeps your place
  root.replaceChildren(...[
    ON && SOON && el('div', {class: 'soon'}, el('p', {}, el('b', {}, 'Only you can use this page now. '), 'Sign-ups are still closed for everyone else.')),
    !ON && el('div', {class: 'soon'}, el('p', {}, el('b', {}, 'Sign-ups are not open yet. '), con === 'edit' ? 'When they open, you will post and answer calls here.' : 'When they open, you will create and join projects here.')),
    ON && el('div', {class: 'row'}, el('button', {id: 'rc-new', class: 'main', onclick: () => start(() => con === 'edit' ? post() : create(con))}, con === 'edit' ? 'Post a call' : 'Create a project'),
      el('button', {id: 'rc-me', onclick: () => me ? mine() : signIn(mine)}, me ? 'My page' + (todo() ? ' (' + todo() + ' new)' : '') : 'Sign in'), el('button', {id: 'rc-mentor', class: 'plain', onclick: () => start(offer)}, me && me.mentor ? 'My offer' : con === 'edit' ? 'Offer to review or edit' : 'Offer to mentor')),
    con && !fixed && el('div', {}, el('p', {}, el('a', {href: '#consortia'}, 'All types')), el('h2', {}, CON[con].name), el('p', {}, D[con].say)),
    ON && calls(), con ? !fixed && about(con) : hub()].filter(Boolean));
  if (had && document.getElementById(had)) document.getElementById(had).focus({preventScroll: true});
}
const todo = () => (me.waiting || []).length + (me.check || []).length + (me.offers || 0) + me.projects.filter(p => p.toLead || p.mine && p.mine.status === 'Invited' || p.record && p.record.list && p.record.list.ask && (p.status === 'Open' || p.status === 'Closed')).length + (me.reportsWaiting || 0) + me.projects.reduce((n, p) => n + (p.asks || []).length, 0);
function hub() {
  return el('div', {}, el('h2', {id: 'consortia'}, 'Types of research'), el('div', {class: 'groups'}, GROUPS.map(([g, l]) => el('div', {}, el('h3', {}, g), l.map(c => {
    const n = all.filter(p => p.con === c && p.open).length;
    return el('a', {class: 'con', href: PAGE[c] || '#' + c}, el('b', {}, el('span', {}, CON[c].name), ON && el('em', {}, later.includes(c) ? 'Opening later' : n ? n + ' open' : '')), el('span', {}, D[c].say));
  })))));
}
const fold = (t, line, ...k) => el('details', {class: 'rc-f'}, el('summary', {}, el('b', {}, t), ' ', el('span', {}, line)), el('div', {}, k));
function about(c) {
  return el('div', {}, fold('What you need before you start', 'Check these first.', el('ul', {}, D[c].need.map(x => el('li', {}, x)))),
    fold('The steps', stages(c).length + ' steps, from the team to the paper.', el('ol', {class: 'how'}, stages(c).map(x => el('li', {}, el('b', {}, x + '. '), STEP[x])))),
    fold('Roles and writing up', 'Who you can add, and which guideline to follow.', el('p', {}, 'Places a team can offer: ' + CON[c].roles.join(', ').toLowerCase() + '.'), el('p', {}, 'Write it up with ', D[c].guide.flatMap(([n, u], i) => [i ? ' or ' : '', el('a', {href: u, target: '_blank', rel: 'noopener'}, n)]), '.'), T[c] && el('p', {}, 'Start with the ', el('a', {href: 'research-templates/' + T[c][1]}, T[c][0]), ' (Word file).')));
}
const NONE = () => con === 'edit' ? 'No calls here yet. Yours could be the first.' : 'No projects here yet. Yours could be the first.';
const when = p => (p.hours ? p.hours + ' hours a week. ' : '') + (p.con === 'edit' ? 'Answer by ' : 'Apply by ') + fmt(p.by) + '.';
function calls() {
  const box = el('div', {}, el('h2', {id: 'calls'}, con === 'edit' ? 'Calls from journals' : 'Projects looking for people'));
  if (con && later.includes(con)) { box.append(el('p', {}, 'This consortium opens later.')); return box; }
  if (!loaded) { box.append(el('p', {role: 'status'}, failed ? 'We could not load the projects. ' : 'Loading projects…', failed && el('button', {class: 'plain', onclick: load}, 'Try again'))); return box; }
  const list = shown().sort((a, b) => b.open - a.open);
  box.append(el('div', {class: 'row tools'}, el('div', {class: 'seg', role: 'group', 'aria-label': 'View'}, [['swipe', 'Swipe'], ['list', 'List'], ['saved', 'Saved']].map(([v, t]) => el('button', {id: 'rc-v-' + v, 'aria-pressed': String(view === v), onclick: () => { view = v; try { sessionStorage.setItem('epinava-rc-view', v); } catch (e) {} draw(); }}, t))),
    !fixed && el('select', {id: 'rc-type', 'aria-label': 'Type of research', onchange: e => { const c = e.target.value; location.href = PAGE[c] || '#' + (c || 'consortia'); }}, el('option', {value: ''}, 'All types'), Object.keys(CON).map(c => el('option', {value: c, selected: c === con}, CON[c].name))),
    el('select', {id: 'rc-topic', 'aria-label': 'Topic', onchange: e => { topic = e.target.value; draw(); }}, el('option', {value: ''}, 'All topics'), LISTS.topics.map(t => el('option', {value: t, selected: t === topic}, t)))));
  if (view === 'swipe') {
    const left = list.filter(p => p.open && (again ? choice(p.id) !== 1 : choice(p.id) == null) && !(me && me.projects.some(x => x.id === p.id)));
    if (left.length) box.append(...deck(left, {yes: 'Interested', no: 'Skip', hint: 'Swipe right to save, left to skip.', act: (p, v) => { swipe(p, v); if (again && !v) { again = false; draw(); } }, open: p => details(p)}));
    else box.append(el('p', {}, list.length ? con === 'edit' ? 'You have seen all the calls here.' : 'You have seen all the projects here.' : NONE()), el('div', {class: 'row'}, list.some(p => p.open && choice(p.id) === 0) && el('button', {onclick: () => { again = true; draw(); }}, 'Show skipped again'), list.some(p => choice(p.id) === 1) && el('button', {class: 'main', onclick: () => { view = 'saved'; draw(); }}, 'See the ones I saved')));
  } else {
    const l = view === 'saved' ? list.filter(p => choice(p.id) === 1) : list;
    if (!l.length) box.append(el('p', {}, view === 'saved' ? 'You have not saved anything yet. Swipe right on one to save it.' : NONE()));
    l.forEach(p => box.append(el('div', {class: 'item', 'data-id': p.id}, labels(p), el('h3', {}, p.title), el('p', {}, p.question), el('p', {}, p.open ? wants(p) + '. ' + when(p) : teamLine(p)),
      el('div', {class: 'row'}, el('button', {class: view === 'saved' ? 'main' : '', onclick: () => details(p)}, view === 'saved' && p.open ? 'Read and ask to join' : 'Read more'), view === 'saved' && el('button', {class: 'plain', onclick: () => swipe(p, 0)}, 'Remove')))));
  }
  return box;
}

// ---------- swiping ----------
function deck(list, o) {
  const wrap = el('div', {class: 'deck', role: 'group', 'aria-label': 'Project cards'}), two = list.slice(0, 2).reverse();
  two.forEach(p => wrap.append(el('div', {class: 'card'}, el('div', {class: 'body'}, labels(p), el('h3', {}, p.title), el('p', {}, p.question), el('p', {}, p.con === 'edit' ? p.place : p.why)), el('div', {class: 'foot'}, el('b', {}, wants(p)), el('br'), when(p)))));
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

// Sign in with Google through Firebase: free and unlimited, no email from us. Firebase is loaded only when the button is pressed.
async function googleToken() {
  const v = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const [{initializeApp, getApps}, A] = await Promise.all([import(v + 'firebase-app.js'), import(v + 'firebase-auth.js')]);
  const cfg = await fetch('/firebase-config.json', {cache: 'no-cache'}).then(r => r.json());
  const app = getApps()[0] || initializeApp(cfg), auth = A.getAuth(app), gp = new A.GoogleAuthProvider();
  gp.setCustomParameters({prompt: 'select_account'});
  try { return await (await A.signInWithPopup(auth, gp)).user.getIdToken(); }
  catch (x) { throw new Error(/popup-closed|cancelled-popup/.test(x.code || '') ? 'Google sign-in was closed. Please try again.' : /popup-blocked/.test(x.code || '') ? 'Your browser blocked the Google window. Please allow pop-ups for this site, or use ORCID or email.' : 'Google sign-in did not work. Please use ORCID or email.'); }
}
// One short screen for each: Sign in, and Sign up (the same buttons; a new account then asks three questions once).
function signIn(then, ticket, up) {
  // the ORCID button needs the page's settings: wait for them once (coming from "Sign in" elsewhere opens this at once)
  if (!ticket && !orcidId && loadP && !signIn.waited) { signIn.waited = true; box(up ? 'Sign up' : 'Sign in', el('p', {role: 'status'}, 'One moment…')); return loadP.then(() => signIn(then, ticket, up)); }
  const done = r => { token = r.token; mem.set('token', token); shut(); setMe(r.me); return me.profile ? then && then() : prefs(then); };
  if (ticket) return emailStep(then, ticket, done);
  const err = errBox(), g = el('button', {type: 'button', class: 'main sso'}, el('span', {class: 'sso-i', 'aria-hidden': 'true'}, 'G'), 'Continue with Google');
  g.onclick = doing(g, err, async () => done(await call('fbin', {idToken: await googleToken()})));
  box(up ? 'Sign up' : 'Sign in',
    el('p', {class: 'help'}, up ? 'Free. One account for Epinava and the JEAPH journal.' : 'Welcome back.'),
    el('div', {class: 'sso-col'}, g, orcidId && el('button', {type: 'button', class: 'sso', onclick: () => goOrcid(then)}, el('span', {class: 'sso-i o', 'aria-hidden': 'true'}, 'iD'), 'Continue with ORCID'),
      el('button', {type: 'button', class: 'sso l', onclick: () => emailStep(then, null, done, up)}, el('span', {class: 'sso-i', 'aria-hidden': 'true'}, '✉'), 'Use my email instead')),
    err,
    el('p', {class: 'help sso-sw'}, up ? 'Already have an account? ' : 'New here? ', el('a', {href: '#', onclick: e => { e.preventDefault(); signIn(then, null, !up); }}, up ? 'Sign in' : 'Sign up')));
}
// email: a 6-digit code (only for people without Google or ORCID). After ORCID, someone new types the email once with no code.
function emailStep(then, ticket, done, up) {
  const err = errBox(), send = el('button', {class: 'main'}, ticket && orcidJoin && !signIn.code ? 'Finish signing up' : 'Email me a code');
  const form = el('form', {novalidate: true}, ticket ? el('p', {class: 'good'}, 'ORCID confirmed your iD. ORCID doesn\'t share your email, so please type it once. Next time, ORCID alone signs you in.') : el('p', {class: 'help'}, 'We email you a 6-digit code. No password.'),
    el('label', {class: 'f', for: 'rc-email'}, 'Your email'), el('input', {id: 'rc-email', type: 'email', autocomplete: 'email', inputmode: 'email'}), err, el('div', {class: 'row'}, send),
    !ticket && el('p', {class: 'help sso-sw'}, el('a', {href: '#', onclick: e => { e.preventDefault(); signIn(then, null, up); }}, '← Back')));
  form.onsubmit = doing(send, err, async () => {
    const email = val('rc-email').trim();
    if (ticket && orcidJoin && !signIn.code) {   // ORCID already proved who this is: no code for a new account
      const r = await call('orcidjoin', {email, ticket});
      if (r.token) return done(r);
      signIn.code = true; err.textContent = 'This email already has an Epinava account. To join it to your ORCID iD, we send one code to it. Press the button again.'; send.textContent = 'Email me a code'; return;
    }
    await call('code', {email});
    const err2 = errBox(), go = el('button', {class: 'main'}, 'Sign in'), f2 = el('form', {novalidate: true}, el('p', {}, 'We sent a code to ', el('b', {}, email), '. It works for 10 minutes. Not there? Look in spam.'),
      el('label', {class: 'f', for: 'rc-code'}, 'The code'), el('input', {id: 'rc-code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6}), err2, el('div', {class: 'row'}, go));
    f2.onsubmit = doing(go, err2, async () => done(await call('verify', {email, code: val('rc-code'), ticket})));
    box('Enter your code', f2); document.getElementById('rc-code').focus();
    if (window.CONSORTIUM_CODE) f2.prepend(el('p', {class: 'good'}, 'Preview only: no email is sent. Your code is ' + window.CONSORTIUM_CODE() + '.'));
  });
  box(ticket ? 'One last step' : 'Use my email', form); document.getElementById('rc-email').focus();
}
const start = f => !me ? signIn(f) : !me.profile ? prefs(f) : f();

function prefs(then) {
  const p = me.profile || {}, o = me.from || {}, err = errBox(), b = el('button', {class: 'main'}, 'Save'), linked = p['ORCID connected'] === 'Yes' || o.orcid;
  const form = el('form', {novalidate: true}, orcidId && !linked && [el('button', {type: 'button', onclick: () => goOrcid(then)}, 'Fill this in from ORCID'), el('p', {class: 'help'}, 'You sign in at ORCID itself, so nobody can use someone else\'s iD. You can also type the answers.')],
    linked && el('p', {class: 'good'}, 'Your ORCID iD is connected', o.orcid && !me.profile ? '. Please check what we found there.' : '.'),
    F.text('f-name', 'Your name', '', 80, p.Name || o.name), F.text('f-inst', 'Where do you work or study?', 'The full name of the institution.', 120, p.Institution || o.inst), F.pick('f-career', 'Career stage', LISTS.career, p['Career stage']),
    el('div', {style: 'margin-top:1rem'}, F.tick('f-ok', el('span', {}, 'I am 18 or older. Epinava may use these details to form teams, and I accept the ', el('a', {href: 'research_consortium.html#epinavas-part', target: '_blank'}, 'rules of taking part'), '.'), me.profile)),
    fold('What happens to your details', 'Kept in a private Google Sheet.', el('p', {}, 'Only the organisers can open the Sheet. A project lead or editor sees your name, institution, ORCID iD and career stage when you ask to join, and your email only if they accept you. You can delete everything on My page.')), err, el('div', {class: 'row'}, b));
  form.onsubmit = doing(b, err, async () => { const m = await call('profile', {f: {name: val('f-name'), inst: val('f-inst'), career: val('f-career'), ok: val('f-ok')}}); shut(); setMe(m);
    if (me.profile.Affiliation === 'Not confirmed') affil(then || mine, 'One more step shows that you are who you say.', true); else then && then(); });
  box(me.profile ? 'Your details' : 'Three questions', form);
}

function create(c0, p) {   // p: a project that the lead changes
  const lead = !p && !me.owner && me.projects.find(x => x.lead && ['Waiting', 'Open', 'Closed', 'Paused'].includes(x.status));
  if (lead) return box('Create a project', el('p', {}, 'You already lead "' + lead.title + '". During the pilot, each person can lead one project.'), el('button', {class: 'main', onclick: mine}, 'Go to My page'));
  if (!p && me.profile.Affiliation === 'Not confirmed') return affil(() => create(c0), 'Project leads first confirm where they work or study. It takes a minute.');
  const type = el('select', {id: 'c-con'}, el('option', {value: ''}, 'Choose…'), GROUPS.filter(([, l]) => l[0] !== 'edit').map(([g, l]) => el('optgroup', {label: g}, l.map(c => el('option', {value: c, selected: c === (p ? p.con : c0), disabled: later.includes(c)}, CON[c].name + (later.includes(c) ? ' (opening later)' : '')))))), rest = el('div', {}), v = p || {};
  const fill = () => {
    const c = p ? p.con : type.value; if (!c) return rest.replaceChildren();
    const w = q(c), keep = {}; ['c-title', 'c-question', 'c-why', 'c-topic', 'c-by', 'c-hours', 'c-gets'].forEach(i => keep[i] = val(i));
    const err = errBox(), b = el('button', {class: 'main'}, p ? 'Save' : 'Send for checking'), rv = c === 'srma', made = c === 'digital' || c === 'ai', first = !p || p.stage === stages(c)[0];
    const lim = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10), seats = p ? p.seats : {Mentor: 1};
    const seat = (r, i) => { const n = el('input', {id: 'c-n' + i, type: 'number', min: 0, max: 4, inputmode: 'numeric', value: seats[r] || 0}), d = el('input', {id: 'c-d' + i, maxlength: 200, 'aria-label': r + ': what they will do', value: p && p.duties[r] || DUTY[r]}); d.hidden = !(+n.value > 0); n.oninput = () => { d.hidden = !(+n.value > 0); }; return el('div', {class: 'seat'}, el('label', {for: 'c-n' + i}, r), n, d); };
    const more = [!rv && F.pick('c-design', 'Design', CON[c].designs, v.design), F.text('c-p', w.p, '', 200, v.p), F.text('c-i', w.i, '', 200, v.i), F.text('c-c', w.c, '', 200, v.c), F.text('c-o', w.o, '', 200, v.o), !rv && F.text('c-place', w.place, '', 200, v.place), made && F.text('c-owner', w.owner[0], w.owner[1], 300, v.owner), !rv && [F.pick('c-ethics', 'Ethics approval so far', LISTS.ethics, v.ethics), F.pick('c-funds', 'Funding', LISTS.funds, v.funds, 'Epinava has no fund for projects yet.')]];
    const form = el('form', {novalidate: true}, rv && F.pick('c-design', 'Kind of review', CON[c].designs, v.design, 'Pick "Scoping review" to map what has been studied, or "Narrative review" to explain a topic. The others are systematic reviews.'), F.text('c-title', 'Title', '', 160, keep['c-title'] || v.title), F.text('c-question', made ? 'What do you want to make better?' : 'Your idea or question', 'One or two sentences.', 400, keep['c-question'] || v.question), F.text('c-why', 'Why it matters', '', 600, keep['c-why'] || v.why), F.text('c-known', w.known[0], w.known[1], 1000, v.known), F.pick('c-topic', 'Topic', LISTS.topics, keep['c-topic'] || v.topic),
      el('fieldset', {}, el('legend', {}, 'Help you need', el('span', {class: 'help'}, 'How many people for each role, not counting you, and what each will do. Work starts only once there is a mentor.')), CON[c].roles.map(seat), me.owner && first && F.tick('c-seek', 'Someone else will lead this. I only post the topic, and people can ask to be its project lead.', p && p.seats['Project lead'])),
      F.text('c-gets', 'What else people get', 'Everyone who contributes enough is invited to be an author. Add anything more, like a certificate or payment. If you leave this empty, it says that the work is unpaid.', 200, keep['c-gets'] || v.gets, true), F.pick('c-hours', 'Hours a week for each person', LISTS.hours, keep['c-hours'] || v.hours), el('label', {class: 'f', for: 'c-by'}, 'Apply by'), el('input', {id: 'c-by', type: 'date', min: lim(p ? -400 : 1), max: lim(119), value: keep['c-by'] || v.by || lim(28)}),
      el('details', {class: 'rc-f', open: !!p}, el('summary', {}, el('b', {}, 'More about the study'), ' ', el('span', {}, 'You can add this later, before the protocol.')), el('div', {}, more)),
      el('details', {class: 'rc-f'}, el('summary', {}, el('b', {}, 'What you need before the work starts'), ' ', el('span', {}, 'For this type of research.')), el('ul', {}, D[c].need.map(x => el('li', {}, x)))),
      el('div', {style: 'margin-top:1rem'}, !p && F.tick('c-searched', w.searched), F.tick('c-show', 'Show my name on the public page. If you leave this empty, only your team sees it.', p && p.showMe)),
      el('p', {}, p ? first ? 'If you change the title or the question, we check the project again before others see it.' : 'The title and question can\'t change now, because the team has agreed on them.' : 'Everyone will see this once we open it, except what is already known, ethics and funding. Please don\'t write patients\' details, phone numbers or emails.'), err, el('div', {class: 'row'}, b));
    form.onsubmit = doing(b, err, async () => {
      const places = {}, duties = {}; CON[c].roles.forEach((r, i) => { places[r] = val('c-n' + i); duties[r] = val('c-d' + i); });
      const f = {con: c, places, duties, seek: val('c-seek'), searched: val('c-searched'), show: val('c-show')}; ['design', 'topic', 'title', 'question', 'p', 'i', 'c', 'o', 'place', 'why', 'known', 'owner', 'ethics', 'funds', 'hours', 'by', 'gets'].forEach(k => f[k] = val('c-' + k));
      setMe(await call('create', {f, id: p ? p.id : undefined})); if (p) { load(); return mine(); }
      box('Sent for checking', el('p', {}, 'We check that the question is still open and that a small team can do it safely. You will get an email when your project opens. Then you can share its link in your groups.'), el('button', {class: 'main', onclick: mine}, 'Go to My page'));
    });
    rest.replaceChildren(form);
  };
  type.onchange = fill;
  box(p ? 'Change the project' : 'Create a project', !p && [el('p', {}, 'Start with your idea and the help you need. The rest can wait.'), el('label', {class: 'f', for: 'c-con'}, 'Type of research'), type], rest); fill();
}

// a journal's call for reviewers or editors
function post(p) {
  if (!p && me.profile.Affiliation === 'Not confirmed') return affil(() => post(), 'Editors first confirm where they work. It takes a minute.');
  const v = p || {}, err = errBox(), b = el('button', {class: 'main'}, p ? 'Save' : 'Send for checking'), lim = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10), R = CON.edit.roles;
  const form = el('form', {novalidate: true}, F.text('e-journal', 'Journal', '', 160, v.place), F.text('e-web', 'The journal\'s website', 'It starts with https://', 300, v.web), F.text('e-role', 'Your role there', 'For example chief editor or section editor. Only we and the people you accept see this.', 200, v.known),
    el('fieldset', {}, el('legend', {}, 'Who do you need?', el('span', {class: 'help'}, 'How many of each.')), R.map((r, i) => el('div', {class: 'seat'}, el('label', {for: 'e-n' + i}, r), el('input', {id: 'e-n' + i, type: 'number', min: 0, max: 9, inputmode: 'numeric', value: v.seats && v.seats[r] || 0})))),
    F.text('e-title', 'Title of your call', 'For example: two reviewers for a survey about sleep in nurses.', 160, v.title), F.text('e-question', 'What is it about?', 'The subject and the methods. Don\'t give the article\'s title or its authors.', 400, v.question), F.pick('e-topic', 'Topic', LISTS.topics, v.topic), F.text('e-why', 'Time, and what people get', 'How long a review may take, whether it is paid, and what else they get, like a certificate. Say "unpaid" if it is.', 600, v.why),
    el('label', {class: 'f', for: 'e-by'}, 'Answer by'), el('input', {id: 'e-by', type: 'date', min: lim(p ? -400 : 1), max: lim(119), value: v.by || lim(21)}),
    el('div', {style: 'margin-top:1rem'}, F.tick('e-mine', 'I work for this journal and may ask for reviewers or editors.', p)), el('p', {}, 'We check the journal before others see the call.'), err, el('div', {class: 'row'}, b));
  form.onsubmit = doing(b, err, async () => {
    const f = {con: 'edit', places: Object.fromEntries(R.map((r, i) => [r, val('e-n' + i)]))}; ['journal', 'web', 'role', 'title', 'question', 'topic', 'why', 'by', 'mine'].forEach(k => { f[k] = typeof val('e-' + k) === 'string' ? val('e-' + k).trim() : val('e-' + k); });
    setMe(await call('create', {f, id: p ? p.id : undefined})); if (p) { load(); return mine(); }
    box('Sent for checking', el('p', {}, 'We look at the journal and your role there. You will get an email when your call opens.'), el('button', {class: 'main', onclick: mine}, 'Go to My page'));
  });
  box(p ? 'Change the call' : 'Post a call', form);
}
function callBox(p, re) {
  const run = p.status === 'Open' || p.status === 'Closed', places = free(p).map(x => x[0]);
  const one = x => { const s = places.length > 1 && el('select', {'aria-label': 'Place'}, places.map(r => el('option', {value: r}, r))); return el('div', {class: 'box'}, el('p', {}, el('b', {}, x.career), x.match && '. Knows this topic'), el('p', {}, x.about), el('dl', {}, row('Topics', x.topics), row('ORCID', x.works)), el('div', {class: 'row'}, s, act('Ask this person', '', () => re('invite', {project: p.id, who: x.id, role: s ? s.value : places[0]})))); };
  return el('div', {class: 'box'}, el('h3', {}, p.title), el('p', {}, p.place + '. ' + ({Waiting: 'We are checking this call. You will get an email.', 'Not accepted': 'We could not open this call.', Finished: 'This call is finished.', Closed: 'Closed to new people.'}[p.status] || wants(p) + '.')),
    p.asks.length > 0 && [el('h3', {}, 'People who offered'), p.asks.map(a => el('div', {class: 'box'}, el('p', {}, el('b', {}, a.name), ', as ' + a.role.toLowerCase()), el('p', {}, a.note), el('dl', {}, row('Institution', a.inst && a.inst + '. ' + badge(a.aff, a.how || '')), row('ORCID iD', orcidLink(a.orcid)), row('Works', a.done), row('Career stage', a.career), row('Interests declared', a.interests)), el('div', {class: 'row'}, act('Accept', 'main', () => re('decide', {request: a.id, yes: true})), act('Not this time', '', () => re('decide', {request: a.id, yes: false})))))],
    p.crew.length > 1 && [el('h3', {}, 'Helping you'), el('ul', {}, p.crew.slice(1).map(t => el('li', {}, t.name + ', ' + t.role.toLowerCase() + ' (' + t.inst + '): ', el('a', {href: 'mailto:' + encodeURIComponent(t.email).replace('%40', '@')}, t.email))))],
    p.asked > 0 && el('p', {}, p.asked + (p.asked === 1 ? ' person you asked has' : ' people you asked have') + ' not answered yet.'),
    p.status === 'Open' && places.length > 0 && (p.willing.length ? el('details', {class: 'rc-f'}, el('summary', {}, el('b', {}, 'People you can ask'), ' ', el('span', {}, p.willing.length + ' willing. You see their name once they say yes.')), el('div', {}, p.willing.map(one))) : el('p', {}, 'Nobody else has offered yet. Share the call to reach more people.')),
    el('div', {class: 'row'}, run && shareBtn(p), ['Waiting', 'Open', 'Closed'].includes(p.status) && el('button', {onclick: () => post(p)}, 'Change the call'), run && act(p.status === 'Open' ? 'Close to new people' : 'Open again', '', () => re('gate', {project: p.id, open: p.status !== 'Open'})), run && act('Finish the call', '', () => re('stage', {project: p.id, stage: 'Finished'}))), report(p, re));
}
// ---------- fair work: what each person did, who gets credit, signatures and private reports ----------
const CREDIT = ['Author', 'Thanked by name', 'Not named'];
function fair(p, re) {
  const c = p.record, l = c && c.list, run = p.status === 'Open' || p.status === 'Closed', started = p.stage !== stages(p.con, p.design)[0]; if (!c) return null;
  const plan = l && l.kind === 'Plan', n = l ? l.lines.filter(x => !x.says).length : 0, stay = p.lead || p.mine && p.mine.status === 'Accepted', box1 = el('textarea', {id: 'w-' + p.id, rows: 2, maxlength: 300, placeholder: 'What you did, for example: screened 200 abstracts', 'aria-label': 'What you did'});
  return el('div', {class: 'fair'}, el('h3', {}, 'Who gets credit'),
    l ? [el('ol', {}, l.lines.filter(x => x.as === 'Author').map(x => lineOf(x, p, re))), l.lines.some(x => x.as !== 'Author') && el('ul', {}, l.lines.filter(x => x.as !== 'Author').map(x => lineOf(x, p, re))),
      el('p', {class: l.agreed ? 'good' : ''}, !l.covers ? 'Someone has joined or left since. The lead updates this list.' : l.agreed ? plan ? 'Everyone has signed the team agreement.' : 'Everyone has answered. The paper can be submitted.' : n > 0 ? n + (n === 1 ? ' person has' : ' people have') + ' not ' + (plan ? 'signed' : 'said yes') + ' yet.' : 'Someone doesn\'t agree yet.'),
      l.ask && run && el('div', {class: 'box'}, plan ? [el('p', {}, 'Read the agreement. If it is fair to you, sign it.'), el('div', {class: 'row'}, el('button', {class: 'main', onclick: () => signing(p, re)}, 'Read and sign'), !p.lead && el('button', {onclick: () => refuse(p, re)}, 'This isn\'t fair'))] : [el('p', {}, el('b', {}, 'Is this the right author list? ')), el('p', {}, 'The paper can\'t be submitted before you answer. If you are an author, your yes also means that you have read the final paper, approve it and answer for it.'), el('div', {class: 'row'}, act('Yes, it is right', 'main', () => re('sign', {project: p.id, list: l.id, yes: true})), el('button', {onclick: () => refuse(p, re)}, 'No, it isn\'t'))]),
      l.mine === 'No' && el('p', {}, 'You said that this isn\'t right. Your lead and mentor know.'), l.mine === 'On paper' && el('p', {}, 'You signed on paper. Give your lead the copy.'),
      l.text && el('div', {class: 'row'}, el('button', {class: 'plain', onclick: () => paperOf(p)}, 'See the agreement'))] : el('p', {}, p.lead ? 'Write down who is expected to be an author, in which order, and who is thanked. Then everyone signs.' : 'Your lead writes this down before the work starts.'),
    p.lead && run && !c.done && el('div', {class: 'row'}, el('button', {class: l && l.covers ? '' : 'main', onclick: () => creditForm(p)}, c.final ? l && !plan ? 'Change the final author list' : 'Write the final author list' : l ? 'Change the plan' : 'Write the plan')),
    started && [el('h3', {}, 'Work record'), el('p', {}, 'Write down what you do as you go. Nobody can change or remove it, the lead included. ' + (c.work.length ? '' : 'Nothing is here yet.')),
      c.work.length > 0 && fold('What people did', c.work.length + (c.work.length === 1 ? ' line' : ' lines'), el('ul', {}, c.work.map(x => el('li', {}, el('b', {}, x.name), ', ' + fmt(x.when) + ': ' + x.what)))),
      p.status !== 'Paused' && [box1, el('div', {class: 'row'}, act('Add to the record', '', () => re('log', {project: p.id, what: box1.value})), c.work.some(x => x.mine) && copyBtn('Copy my record', p.title + '\nhttps://epinava.org/research_consortium.html#' + p.id + '\n\n' + c.work.filter(x => x.mine).map(x => x.when + ': ' + x.what).join('\n')))]]);
}
function lineOf(x, p, re) {
  return el('li', {}, el('b', {}, x.name + (x.mine ? ' (you)' : '')), x.as !== 'Author' && ', ' + x.as.toLowerCase(), ': ' + x.what, x.says === 'Yes' ? p.record.list.kind === 'Plan' ? '. Signed.' : '. Agreed.' : x.says === 'No' ? '. Doesn\'t agree: ' + x.why : x.says === 'Settled' ? '. ' + x.why : x.says === 'On paper' ? '. Says they signed on paper.' : '. No answer yet.', x.says === 'On paper' && p.lead && act('I have the signed copy', '', () => re('paper', {project: p.id, who: x.id})));
}
// the lead: everyone on the team, how each is credited, and the authors' order
function creditForm(p) {
  const c = p.record, P = c.people, err = errBox(), b = el('button', {class: 'main'}, 'Send to the team'); let next = 0;
  const first = P.map((x, i) => x.place || (x.as && x.as !== 'Author' ? '' : ++next + P.filter(y => y.place).length));
  const form = el('form', {novalidate: true}, el('p', {}, c.final ? 'This is the list you submit the paper with. An author has done all four: a substantial contribution, writing or revising, approving the final paper, and answering for it. Everyone confirms the list first.' : 'Be open from the start. Everyone sees this list and signs the team agreement with it. You can change it later, and then everyone answers again.'),
    P.map((x, i) => { const a = el('select', {id: 'k-a' + i, 'aria-label': 'Credit for ' + x.name}, CREDIT.map(v => el('option', {value: v, selected: v === (x.as || 'Author')}, v))), o = el('input', {id: 'k-p' + i, type: 'number', min: 1, max: 30, inputmode: 'numeric', value: first[i], 'aria-label': 'Place of ' + x.name + ' in the order'}), w = el('label', {class: 'ord'}, 'Place', o), show = () => { w.hidden = a.value !== 'Author'; }; a.onchange = show; show();
      return el('div', {class: 'box'}, el('p', {}, el('b', {}, x.name), ', ' + x.role.toLowerCase() + (x.left ? ', has left' : '') + (c.final && !x.worked ? '. Nothing in the work record yet.' : '')), el('div', {class: 'two2'}, a, w), el('input', {id: 'k-w' + i, maxlength: 160, 'aria-label': 'What ' + x.name + ' does', placeholder: 'What they ' + (c.final ? 'did' : 'will do'), value: x.what || p.duties[x.role] && p.duties[x.role].slice(0, 160) || (x.role === 'Project lead' ? 'Runs the project and writes the first draft' : '')})); }),
    el('p', {}, 'Order follows the work, not seniority. Nobody gets a place as a gift, mentors included.'), err, el('div', {class: 'row'}, b));
  form.onsubmit = doing(b, err, async () => { setMe(await call('credit', {project: p.id, list: P.map((x, i) => ({id: x.id, as: val('k-a' + i), place: val('k-p' + i), what: val('k-w' + i)}))})); mine(); });
  box(c.final ? 'Final author list' : 'Plan for credit', form);
}
const textOf = p => el('div', {class: 'paper', tabindex: 0}, p.record.list.text.split('\n').map((x, i) => x && el(i === 0 || /^\d\. /.test(x) ? 'h3' : 'p', {}, x)));
function paperOf(p) {
  box('Team agreement', textOf(p), el('div', {class: 'row'}, printBtn(p), el('button', {class: 'main', onclick: mine}, 'Back')));
}
// a clean copy to print, with a line for each signature
function printBtn(p) {
  return el('button', {type: 'button', onclick: () => {
    const w = window.open('', '_blank'); if (!w) return; const d = w.document, put = (tag, x) => { const e = d.createElement(tag); e.textContent = x; d.body.append(e); return e; };
    d.title = 'Team agreement'; d.body.style.cssText = 'font:12pt/1.5 Georgia,serif;max-width:42rem;margin:2rem auto;padding:0 1rem';
    p.record.list.text.split('\n').forEach((x, i) => x && put(i === 0 ? 'h1' : /^\d\. /.test(x) ? 'h3' : 'p', x)); put('h3', 'Signatures');
    p.record.list.lines.forEach(x => { put('p', x.name + ':  ______________________________    Date: ______________').style.marginTop = '2rem'; }); put('p', 'For an institution (name, post, signature, date):  ______________________________').style.marginTop = '2rem'; w.print();
  }}, 'Print it');
}
function signing(p, re) {
  const l = p.record.list, e1 = errBox(), b1 = el('button', {class: 'main'}, 'Email me a code to sign');
  const form = el('form', {novalidate: true}, textOf(p), F.text('g-name', 'Type your full name', 'As it is in your details: ' + me.profile.Name + '.', 80), F.tick('g-ok', 'I have read this agreement, and I agree with it.'), e1, el('div', {class: 'row'}, b1, printBtn(p)), !p.lead && el('div', {}, el('p', {}, 'Prefer paper? Print it, sign it, and give it to your lead. Then type your name above and press this:'), act('I signed on paper', '', () => { if (!val('g-ok')) throw new Error('Please tick that you agree first.'); return re('sign', {project: p.id, list: l.id, yes: true, paper: true, name: val('g-name')}); })));
  form.onsubmit = doing(b1, e1, async () => {
    const name = val('g-name').trim(); if (!name) throw new Error('Please type your full name.'); if (!val('g-ok')) throw new Error('Please tick that you agree first.');
    await call('signcode', {project: p.id}); const e2 = errBox(), b2 = el('button', {class: 'main'}, 'Sign the agreement');
    const f2 = el('form', {novalidate: true}, window.CONSORTIUM_CODE && el('p', {class: 'good'}, 'Preview only: no email is sent. Your code is ' + window.CONSORTIUM_CODE() + '.'), el('p', {}, 'We sent a code to ', el('b', {}, me.email), '. Typing it signs the agreement as ', el('b', {}, name), '.'), el('label', {class: 'f', for: 'g-code'}, 'The code'), el('input', {id: 'g-code', class: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 9}), e2, el('div', {class: 'row'}, b2, el('button', {type: 'button', class: 'plain', onclick: () => signing(p, re)}, 'Go back')));
    f2.onsubmit = doing(b2, e2, async () => { setMe(await call('sign', {project: p.id, list: l.id, yes: true, name, code: val('g-code')})); box('Signed', el('p', {}, 'Your signature and the date are kept with this exact text. Once everyone has signed, each of you gets a copy by email.'), el('button', {class: 'main', onclick: mine}, 'Go to My page')); });
    box('Sign the agreement', f2); document.getElementById('g-code').focus();
  });
  box('Team agreement', form);
}
function refuse(p, re) {
  const e = errBox(), b = el('button', {class: 'main'}, 'Send'), form = el('form', {novalidate: true}, F.text('n-why', 'What is not right?', 'Your lead and your mentor see this. The rest of the team sees only that not everyone has agreed.', 500), e, el('div', {class: 'row'}, b));
  form.onsubmit = doing(b, e, async () => { setMe(await call('sign', {project: p.id, list: p.record.list.id, yes: false, why: val('n-why')})); mine(); });
  box('Say what is wrong', form, el('p', {}, 'If you would rather not tell them, use "Report a problem privately" on My page.'));
}
function report(p, re) {
  return el('div', {}, (p.reports || []).map(x => el('p', {}, el('b', {}, 'Your private report of ' + fmt(x.when) + ': '), x.status === 'Answered' ? x.note : 'we are looking at it.')), el('button', {class: 'plain', onclick: () => {
    const e = errBox(), b = el('button', {class: 'main'}, 'Send privately'), form = el('form', {novalidate: true}, el('p', {}, 'Use this for unfair credit, too much work, pressure, bad behaviour or made-up data. Only the organiser of the consortium reads it. The team and the lead are not told.'), F.text('q-what', 'What happened?', '', 1000), e, el('div', {class: 'row'}, b), el('p', {}, 'If it is about the organiser, write to the person outside the teams instead.'));
    form.onsubmit = doing(b, e, async () => { setMe(await call('report', {project: p.id, what: val('q-what')})); box('Sent privately', el('p', {}, 'We read it and answer by email, and on My page.'), el('button', {class: 'main', onclick: mine}, 'Go to My page')); });
    box('Report a problem privately', form);
  }}, 'Report a problem privately'));
}
const land = c => { try { return /^[A-Z]{2}$/.test(c || '') ? new Intl.DisplayNames(['en'], {type: 'region'}).of(c) : c; } catch (e) { return c; } };

const row = (k, v) => v ? [el('dt', {}, k), el('dd', {}, v)] : null;
const facts = p => { if (p.con === 'edit') return el('dl', {}, row('Journal', el('span', {}, p.place, p.web && [el('br'), el('a', {href: p.web, target: '_blank', rel: 'noopener noreferrer nofollow'}, p.web)])), row('What it is about', p.question), row('Looking for', free(p).map(([r, n]) => r + (n > 1 ? ' (' + n + ')' : '')).join(', ')), row('Time, and what you get', p.why), p.open && row('Answer by', fmt(p.by)), row('Role of the person asking', p.known)); const w = q(p.con); return el('dl', {}, row(p.con === 'digital' ? 'Aim' : 'Question', p.question), row('Why it matters', p.why), free(p).length > 0 && row('Help needed', el('ul', {}, free(p).map(([r, n]) => el('li', {}, el('b', {}, r + (n > 1 ? ' (' + n + ')' : '')), p.duties && p.duties[r] ? ': ' + p.duties[r] : '')))), row('Hours a week', p.hours), p.open && row('Apply by', fmt(p.by)), row(w.p, p.p), row(w.i, p.i), row(w.c, p.c), row(w.o, p.o), row(w.place, p.place), row(w.known[0], p.known), row('Ownership', p.owner), row('Ethics so far', p.ethics), row('Funding', p.funds), row(p.con === 'srma' ? 'Kind of review' : 'Design', p.design), row('Registration', p.reg)); };
// the same promise in every project, shown before anyone joins
const benefits = p => p.con !== 'edit' && el('div', {class: 'gets'}, el('h3', {}, 'What you get'), el('ul', {}, el('li', {}, el('b', {}, 'Authorship: '), 'if you make a substantial contribution, you are invited to write or revise, to approve the paper and to be an author.'), el('li', {}, el('b', {}, 'Otherwise: '), 'you are thanked by name, if you agree.'), el('li', {}, el('b', {}, 'Proof: '), 'your work goes into a dated record that nobody else can change.'), el('li', {}, el('b', {}, 'Pay: '), p.gets ? p.gets + (/[.!?]$/.test(p.gets) ? '' : '.') + ' Unless this says otherwise, the work is unpaid.' : 'none. The work is unpaid.')), el('p', {}, el('a', {href: 'research_consortium.html#fair', target: '_blank'}, 'How we keep it fair')));
const link = p => 'https://epinava.org/' + (p.con === 'edit' ? PAGE.edit : 'research_consortium.html') + '#' + p.id;
const month = m => new Date(m + '-15').toLocaleDateString('en-GB', {month: 'short', year: 'numeric'});
const wins = p => (p.badges || []).length > 0 && el('ul', {class: 'wins'}, p.badges.map(b => el('li', {}, el('b', {}, b.kind), ' ', month(b.when), el('br'), b.what, b.link && [' ', el('a', {href: b.link, target: '_blank', rel: 'noopener'}, b.doi ? 'doi.org/' + b.doi : 'Link')], b.status === 'Waiting' ? ' (we are checking it)' : b.status === 'Not shown' ? ' (not confirmed)' : '')));
const people = p => p.con !== 'edit' && (p.team.length > 0 || !p.open) && [el('h3', {}, 'Team'), p.team.length > 0 && el('ul', {}, p.team.map(t => el('li', {}, el('b', {}, t.name), ', ' + t.role.toLowerCase()))), p.others > 0 && el('p', {}, p.team.length ? 'and ' + p.others + (p.others === 1 ? ' more person.' : ' more people.') : p.others + (p.others === 1 ? ' person' : ' people') + ', who have not put their names here.')];
// the phone's own share sheet, or a copy
function shareBtn(p, cls) {
  const b = el('button', {type: 'button', class: cls || ''}, 'Share'), say = el('span', {role: 'status'});
  b.onclick = async () => { const text = shareText(p); if (navigator.share) { try { await navigator.share({text}); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(text); say.textContent = ' Copied. Paste it in your groups.'; } catch (e) { say.textContent = ' ' + link(p); } };
  return el('span', {}, b, say);
}
function details(p) {
  try { sessionStorage.setItem('epinava-rc-last', p.id); } catch (e) {}     // the list comes back to this project
  const mineP = me && me.projects.find(x => x.id === p.id);
  box(p.title, labels(p), wins(p) && [el('h3', {}, 'What came out of it'), wins(p)], facts(p), benefits(p), people(p), mineP ? el('div', {class: 'row go'}, el('button', {class: 'main', onclick: mine}, mineP.lead ? p.con === 'edit' ? 'This is your call' : 'You lead this project' : 'See it on My page'), shareBtn(p)) :
    el('div', {class: 'row go'}, p.open && free(p).length > 0 && el('button', {class: 'main', onclick: () => start(() => join(p))}, p.con === 'edit' ? 'Offer to help' : 'Ask to join'), choice(p.id) !== 1 && p.open && el('button', {onclick: () => { shut(); swipe(p, 1); }}, 'Save'), shareBtn(p)));
}
function join(p) {
  if (me.profile.Affiliation === 'Not confirmed') return affil(() => join(p), 'Everyone confirms where they work or study before they join, so that teams know who they are working with.');
  if (me.projects.some(x => x.id === p.id && ['Asked', 'Accepted', 'Invited'].includes(x.mine && x.mine.status) || x.id === p.id && x.lead)) return mine();
  const duty = el('p', {class: 'help', role: 'status'}); setTimeout(() => { const e = document.getElementById('j-role'), f = () => { duty.textContent = p.duties[e.value] || ''; }; if (e) { e.onchange = f; f(); } });
  const err = errBox(), b = el('button', {class: 'main'}, 'Send my request');
  const form = el('form', {novalidate: true}, el('p', {}, el('b', {}, p.title)), F.pick('j-role', 'Which place would you like?', free(p).map(x => x[0]), free(p).length === 1 ? free(p)[0][0] : ''), duty, F.text('j-note', p.con === 'edit' ? 'What do you know about this?' : 'What can you do?', p.con === 'edit' ? 'The subject and methods you know, and your experience as a reviewer or editor.' : 'What you have done before, and how many hours a week you have. No experience is fine: say so.', 500),
    F.text('j-int', 'Interests to declare', 'Money, jobs, patents, or close links to the topic. Write "None" if there are none.', 201, ''), el('p', {style: 'margin-top:1rem'}, (p.con === 'edit' ? 'The editor' : 'The project lead') + ' will see your name, institution, ORCID iD, career stage and this note. They see your email only if they accept you.'), p.con !== 'edit' && F.tick('j-show', 'If I join, show my name and role on the project\'s public page. You can change this later.'), err, el('div', {class: 'row'}, b));
  form.onsubmit = doing(b, err, async () => { const m = await call('join', {project: p.id, f: {role: val('j-role'), note: val('j-note'), interests: val('j-int'), show: val('j-show')}}); setMe(m); box('Request sent', el('p', {}, (p.con === 'edit' ? 'The editor' : 'The project lead') + ' gets a list of everyone who asked, once a day. You will get an email with their answer.'), el('button', {class: 'main', onclick: shut}, p.con === 'edit' ? 'Back to the calls' : 'Back to projects')); });
  box('Ask to join', form);
}

// ---------- affiliation ----------
const badge = (aff, how) => aff === 'Confirmed' ? 'Confirmed (' + (/added it to ORCID$/.test(how) ? how : how.charAt(0).toLowerCase() + how.slice(1)) + ')' : aff === 'Waiting for a check' ? 'We are checking it' : 'Not confirmed';
const orcidLink = i => i && el('span', {}, el('a', {href: 'https://orcid.org/' + i, target: '_blank', rel: 'noopener'}, i), ' (signed in at ORCID)');
function affil(then, why, later) {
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
    orcidId && p['ORCID connected'] !== 'Yes' && [el('h3', {}, 'Or with ORCID'), el('p', {}, 'Signing in at ORCID shows that the iD is yours. It confirms where you work only if your institution added that to your record itself.'), el('button', {onclick: () => goOrcid()}, 'Connect my ORCID iD')],
    later && el('div', {class: 'row'}, el('button', {class: 'plain', onclick: () => { shut(); then && then !== mine && then(); }}, 'Do this later. I only want to look around')));
}
// ORCID sends the person back to this page with a one-time code. Only the browser that asked can use it.
function goOrcid(then) {
  if (window.CONSORTIUM_ORCID) return box('Sign in at ORCID', el('p', {class: 'good'}, 'Preview only: on the real site, ORCID\'s own sign-in page opens here.'), el('p', {}, 'You enter your ORCID password there, never on this site. ORCID then tells us which iD is yours.'), el('button', {class: 'main', onclick: () => gotOrcid(window.CONSORTIUM_ORCID(), then)}, 'Continue as a sample person'));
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
  return gotOrcid(code);
}
async function gotOrcid(code, then) {
  if (!me) {   // signing in: straight in for a known iD, and an email first for someone new
    box('Signing you in', el('p', {role: 'status'}, 'One moment…'));
    try { const r = await call('orcidin', {code}); if (r.ticket) return signIn(then || mine, r.ticket); token = r.token; mem.set('token', token); shut(); setMe(r.me); return (then || mine)(); }
    catch (x) { return box('That did not work', el('p', {}, x.message), el('button', {class: 'main', onclick: () => signIn(then || mine)}, 'Try again')); }
  }
  box('Connecting your ORCID iD', el('p', {role: 'status'}, 'One moment…'));
  try { setMe(await call('orcid', {code})); me.profile ? mine() : prefs(mine); } catch (x) { box('ORCID is not connected', el('p', {}, x.message), el('button', {class: 'main', onclick: mine}, 'Go to My page')); }
}

// ---------- mentors ----------
const MSAY = {Offered: 'We are looking at your offer. You will get an email.', Approved: 'Your offer is approved.', 'Not now': 'We could not take up your offer this time.', Paused: 'Your offer is paused. Nobody will ask you for new teams.'};
function offer() {
  if (me.profile.Affiliation === 'Not confirmed') return affil(offer, 'First confirm where you work. It takes a minute.');
  const o = me.mentor || {types: con ? [con] : [], topics: me.profile.Topics, teams: '1'}, err = errBox(), b = el('button', {class: 'main'}, me.mentor ? 'Save my offer' : 'Send my offer');
  const form = el('form', {novalidate: true}, me.mentor && el('p', {}, el('b', {}, MSAY[o.status]), o.approved.length > 0 && ' Approved for: ' + o.approved.map(k => CON[k].name).join(', ') + '.'),
    !me.mentor && el('p', {}, con === 'edit' ? 'Tell us what you can review or edit. We look at each offer first. Then editors whose journals we have checked can ask you, without seeing your name. You say yes or no each time.' : 'A mentor checks the question, the plan and the draft, and meets the team about once a month. It is unpaid. We look at each offer, and you say yes or no to every team.'),
    el('fieldset', {id: 'm-types'}, el('legend', {}, con === 'edit' ? 'What would you like to do?' : 'Which types of research can you guide?', el('span', {class: 'help'}, 'Tick "Editors and reviewers" to review articles or edit for journals. Tick a type of research to mentor teams.')), Object.keys(CON).map(k => el('label', {class: 'tick'}, el('input', {type: 'checkbox', value: k, checked: o.types.includes(k)}), CON[k].name))),
    F.many('m-topics', 'Topics', LISTS.topics, o.topics), F.pick('m-teams', con === 'edit' ? 'How many at a time?' : 'How many teams at a time?', ['1', '2', '3'], o.teams), F.text('m-about', 'Your experience', con === 'edit' ? 'Your subject and methods, and reviews or editing you have done. Editors see this, so leave out your name.' : 'Studies you have published or guided, in a few words.', 500, o.about), F.text('m-link', 'Link to your publications', 'For example ORCID, Google Scholar or your staff page.', 300, o.link, true),
    el('div', {style: 'margin-top:1rem'}, el('p', {}, 'Nothing about you is public. Editors see your topics, career stage and experience, not your name. For each team you say yes to, you choose whether your name shows.')), err,
    el('div', {class: 'row'}, b, me.mentor && me.mentor.status !== 'Paused' && act('Stop offering', 'plain', async () => { setMe(await call('offer', {stop: true})); offer(); })));
  form.onsubmit = doing(b, err, async () => { setMe(await call('offer', {f: {types: val('m-types'), topics: val('m-topics'), teams: val('m-teams'), about: val('m-about'), link: val('m-link').trim()}}));
    box('Thank you', el('p', {}, MSAY[me.mentor.status]), el('button', {class: 'main', onclick: shut}, 'Back to projects')); });
  box(me.mentor ? 'My offer' : con === 'edit' ? 'Offer to review or edit' : 'Offer to mentor', form);
}
function invited(p, re) {
  const L = p.toLead || (p.mine.status === 'Invited' && p.mine.role === 'Project lead' && p.mine.id);
  if (L) return el('div', {class: 'box'}, el('h3', {}, p.title), el('p', {}, 'The organiser asks you to lead this project. The lead runs it, chooses the team and is usually first author.'), labels(p), facts(p), F.text('i-' + L, 'Your interests to declare', 'Money, jobs, patents, or close links to the topic. Write "None" if there are none.', 201, ''), F.tick('n-' + L, 'Show my name on the project\'s public page.'), el('p', {}, 'If you say yes, the team sees your name, institution and email.'),
    el('div', {class: 'row'}, act('Yes, I will lead it', 'main', () => re('answer', {request: L, yes: true, interests: val('i-' + L), show: val('n-' + L)})), act('No, thank you', '', () => re('answer', {request: L, yes: false}))));
  if (p.con === 'edit') return el('div', {class: 'box'}, el('h3', {}, p.title), el('p', {}, 'An editor asks if you can be their ' + p.mine.role.toLowerCase() + '. They have not seen your name.'), facts(p), F.text('i-' + p.mine.id, 'Your interests to declare', 'Money, jobs, or links to the journal or the topic. Write "None" if there are none.', 201, ''), el('p', {}, 'If you say yes, the editor sees your name, institution and email.'),
    el('div', {class: 'row'}, act('Yes, I can help', 'main', () => re('answer', {request: p.mine.id, yes: true, interests: val('i-' + p.mine.id)})), act('Not this time', '', () => re('answer', {request: p.mine.id, yes: false}))));
  return el('div', {class: 'box'}, el('h3', {}, p.title), el('p', {}, 'The organiser asks you to mentor this team.'), labels(p), facts(p), F.text('i-' + p.mine.id, 'Your interests to declare', 'Money, jobs, patents, or close links to the topic. Write "None" if there are none.', 201, ''), F.tick('n-' + p.mine.id, 'Show my name on the project\'s public page.'), el('p', {}, 'If you say yes, the team sees your name, institution and email.'),
    el('div', {class: 'row'}, act('Yes, I will mentor it', 'main', () => re('answer', {request: p.mine.id, yes: true, interests: val('i-' + p.mine.id), show: val('n-' + p.mine.id)})), act('Not this one', '', () => re('answer', {request: p.mine.id, yes: false}))));
}

// ---------- My page ----------
function act(label, cls, f) { const e = errBox(), b = el('button', {class: cls}, label); b.onclick = doing(b, e, f); return el('div', {}, b, e); }
function mine() {
  if (!me) return signIn(mine); if (!me.profile && !me.owner) return prefs(mine);
  // came here to sign in from another page (e.g. the journal's My journal page): go back there
  try { const b = sessionStorage.getItem('ep-back'); if (b) { sessionStorage.removeItem('ep-back'); location.href = b; return; } } catch (e) {}
  const re = async (a, o) => { setMe(await call(a, o)); await load(); mine(); };
  const lead = me.projects.filter(p => p.lead), asked = me.projects.filter(p => !p.lead && p.mine.status !== 'Invited'), ask1 = p => !p.lead && (p.toLead || p.mine.status === 'Invited'), toLead = p => p.toLead || p.mine.role === 'Project lead', inv = me.projects.filter(p => ask1(p) && !toLead(p)), run = me.projects.filter(p => ask1(p) && toLead(p));
  box('My page', el('p', {}, 'Signed in as ' + me.email), me.hold && el('div', {class: 'box'}, el('p', {}, el('b', {}, 'Your account is on hold. '), me.hold), el('p', {}, 'You can still report a problem in a project, or delete your details.')),
    run.length > 0 && [el('h2', {}, run.length === 1 ? 'Can you lead this project?' : 'Can you lead one of these projects?'), run.map(p => invited(p, re))],
    inv.length > 0 && [el('h2', {}, inv.every(p => p.con === 'edit') ? 'A journal asks for your help' : 'Can you help these teams?'), inv.map(p => invited(p, re))],
    me.owner && me.reportsWaiting > 0 && el('p', {}, el('b', {}, el('a', {href: 'admin.html#mentors'}, 'Reports and disputes on the Admin page')), ': ' + me.reportsWaiting + ' to answer'),
    me.owner && el('p', {}, el('a', {href: 'admin.html#mentors'}, 'Offers on the Admin page'), me.offers > 0 && ': ' + me.offers + (me.offers === 1 ? ' new offer' : ' new offers')),
    me.owner && me.check.length > 0 && [el('h2', {}, 'Affiliations to check'), me.check.map(a => el('div', {class: 'box'}, el('p', {}, el('b', {}, a.name)), el('dl', {}, row('Says they are at', a.inst), row('Email there, confirmed by code', a.work), row('Their page', a.page && el('a', {href: a.page, target: '_blank', rel: 'noopener noreferrer nofollow'}, a.page)), row('ORCID iD', orcidLink(a.orcid)), row('Works', a.done)),
      el('p', {}, 'Open links only if they look right. Search for the institution yourself if you are not sure.'), el('div', {class: 'row'}, act('Confirm', 'main', () => re('affiliation', {email: a.email, yes: true})), act('Can\'t confirm', '', () => re('affiliation', {email: a.email, yes: false})))))],
    me.owner && [el('h2', {}, 'New projects to check'), me.waiting.length ? el('div', {class: 'rc', style: 'margin:0'}, deck(me.waiting, {yes: 'Open it', no: 'Not now', hint: 'Swipe right to open the project to everyone, left to turn it down. The lead gets an email either way.', act: (p, v) => re('review', {project: p.id, yes: !!v}).catch(x => box('That did not work', el('p', {}, x.message))), open: p => box(p.title, labels(p), facts(p), el('dl', {}, row('Lead', p.leadName), row('Career stage', p.leadCareer), row('Institution', p.leadInst && p.leadInst + '. ' + (p.leadAff === 'Confirmed' ? 'Confirmed.' : 'Not confirmed yet.'))), el('button', {class: 'main', onclick: mine}, 'Back'))})) : el('p', {}, 'Nothing is waiting.')],
    lead.length > 0 && [el('h2', {}, lead.every(p => p.con === 'edit') ? 'Your calls' : 'Projects you lead'), lead.map(p => p.con === 'edit' ? callBox(p, re) : leadBox(p, re))],
    asked.length > 0 && [el('h2', {}, asked.every(p => p.con === 'edit') ? 'Journals you offered to help' : 'Projects you asked to join'), asked.map(p => el('div', {class: 'box'}, el('h3', {}, p.title), el('p', {}, p.mine.status === 'Left' && p.mine.role === 'Project lead' ? 'You led this project before. Another person leads it now.' : {Asked: 'Waiting for an answer, as ', Accepted: 'You are on the team, as ', Declined: 'Not this time, as ', Left: 'You left this team, as ', 'Now leads': 'You led this project after joining as '}[p.mine.status] + p.mine.role.toLowerCase() + '.'),
      p.crew && p.con === 'edit' && el('p', {}, 'The editor: ' + p.crew[0].name + ', ', el('a', {href: 'mailto:' + encodeURIComponent(p.crew[0].email).replace('%40', '@')}, p.crew[0].email), '. Keep the article confidential.'),
      p.crew && p.con !== 'edit' && [fair(p, re), el('h3', {}, 'Your team'), team(p), nameBtn(p, re), wins({badges: p.allBadges}), el('p', {}, el('b', {}, 'Now: '), p.stage, p.reg && ' (' + p.reg + ')')],
      p.mine.status === 'Left' && p.record && fair(p, re), report(p, re),
      ['Asked', 'Accepted'].includes(p.mine.status) && act(p.mine.status === 'Asked' ? 'Withdraw my request' : p.con === 'edit' ? 'I can no longer help' : 'Leave this team', 'plain', () => re('leave', {request: p.mine.id}))))],
    !me.projects.length && me.profile && el('p', {}, 'You are not in any project yet. Swipe through the projects, or create one.'),
    me.profile && [el('h2', {}, 'Your affiliation'), el('p', {}, el('b', {}, me.profile.Institution), el('br'), badge(me.profile.Affiliation, me.profile['Confirmed by']), me.profile['ORCID iD'] && [el('br'), 'ORCID: ', orcidLink(me.profile['ORCID iD'])]),
      el('div', {class: 'row'}, me.profile.Affiliation !== 'Confirmed' && el('button', {class: me.profile.Affiliation === 'Not confirmed' ? 'main' : '', onclick: () => affil()}, me.profile.Affiliation === 'Not confirmed' ? 'Confirm it' : 'Confirm it another way'), orcidId && me.profile['ORCID connected'] !== 'Yes' && el('button', {onclick: () => goOrcid()}, 'Connect my ORCID iD'))],
    me.profile && [el('h2', {}, 'Mentoring and reviewing'), el('p', {}, me.mentor ? MSAY[me.mentor.status] : 'Have you published studies or reviews? You can guide a team, review articles or edit for a journal.'), el('div', {class: 'row'}, el('button', {onclick: offer}, me.mentor ? 'Change my offer' : 'Offer to help'))],
    el('h2', {}, 'Your details'), el('div', {class: 'row'}, el('button', {onclick: () => prefs(mine)}, me.profile ? 'Change my details' : 'Add my details'), el('button', {onclick: () => { shut(); out(); }}, 'Sign out')),
    el('button', {class: 'plain', onclick: () => box('Delete my details', el('p', {}, 'This removes your details, requests, swipes, offers, signatures and work record from our Sheet for good. We can\'t bring them back, and you may lose the proof of what you did. Copy your record first if you want to keep it.'), act('Delete everything about me', 'main', async () => { await call('forget'); sw = {}; mem.set('swipes', null); shut(); out(); load(); }), el('button', {onclick: mine}, 'Keep them'))}, 'Delete my details'));
}
// a paper, a talk or another result
function achieve(p) {
  const err = errBox(), b = el('button', {class: 'main'}, 'Send for checking'), form = el('form', {novalidate: true}, F.pick('b-kind', 'What is it?', BADGES), F.text('b-what', 'Title', 'The paper\'s title, or the talk and the name of the meeting.', 200), F.text('b-id', 'DOI or link', 'A paper or preprint needs its DOI, like 10.1000/xyz123. For a talk, paste a link to the programme or book of abstracts.', 300), el('label', {class: 'f', for: 'b-when'}, 'Month and year'), el('input', {id: 'b-when', type: 'month', placeholder: '2027-05', max: new Date().toISOString().slice(0, 7)}), el('p', {style: 'margin-top:1rem'}, 'We look the DOI up and check it before the badge shows.'), err, el('div', {class: 'row'}, b));
  form.onsubmit = doing(b, err, async () => { setMe(await call('achieve', {project: p.id, f: {kind: val('b-kind'), what: val('b-what'), id: val('b-id').trim(), when: val('b-when')}})); mine(); });
  box('Add an achievement', form);
}
const nameBtn = (p, re) => act(p.showMe ? 'Hide my name on the public page' : 'Show my name on the public page', 'plain', () => re('show', {project: p.id, yes: !p.showMe}));
const team = p => el('ul', {}, p.crew.map(t => el('li', {}, t.name + ', ' + t.role.toLowerCase() + (t.inst ? ' (' + t.inst + ')' : '') + ': ', el('a', {href: 'mailto:' + encodeURIComponent(t.email).replace('%40', '@')}, t.email), t.role !== 'Project lead' && (t.agreed ? '. Agreement signed.' : '. Agreement not signed yet.'))));
function leadBox(p, re) {
  const S = stages(p.con, p.design), step = el('select', {id: 's-' + p.id, 'aria-label': 'Step'}, S.map(x => el('option', {value: x, selected: x === p.stage}, x))), has = x => S.includes(x), run = p.status === 'Open' || p.status === 'Closed';
  const reg = has('Registered') && F.text('r-' + p.id, p.con === 'srma' ? p.design === 'Scoping review' ? 'Registration link, for example on the Open Science Framework' : 'PROSPERO or other registration number' : 'Trial registration number', '', 80, p.reg), eth = has('Ethics approved') && F.text('e-' + p.id, 'Ethics approval number, or who said it is exempt', '', 160, p.ethicsRef);
  return el('div', {class: 'box'}, el('h3', {}, p.title), el('p', {}, {Waiting: 'We are checking this project. You will get an email.', 'Not accepted': 'We could not open this project.', Finished: 'This project is finished.', Paused: 'This project is paused.', Closed: 'Closed to new people.'}[p.status] || wants(p) + '. ' + p.liked + (p.liked === 1 ? ' person has' : ' people have') + ' saved it.'),
    p.asks.length > 0 && [el('h3', {}, 'People who asked to join'), p.asks.map(a => el('div', {class: 'box'}, el('p', {}, el('b', {}, a.name), ', as ' + a.role.toLowerCase()), el('p', {}, a.note), el('dl', {}, row('Institution', a.inst && a.inst + '. ' + badge(a.aff, a.how || '')), row('ORCID iD', orcidLink(a.orcid)), row('Career stage', a.career), row('Country', land(a.country)), row('Has done', a.done), row('Hours a week', a.hours), row('Interests declared', a.interests)), el('div', {class: 'row'}, act('Accept', 'main', () => re('decide', {request: a.id, yes: true})), act('Not this time', '', () => re('decide', {request: a.id, yes: false})))))],
    p.crew.length > 1 && [el('h3', {}, 'Your team'), team(p), fair(p, re)],
    run && [el('h3', {}, 'Where the project is now'), step, reg, eth, act('Save the step', 'main', () => re('stage', {project: p.id, stage: step.value, reg: reg ? val('r-' + p.id) : undefined, ethics: eth ? val('e-' + p.id) : undefined}))],
    (run || p.status === 'Finished') && p.stage !== S[0] && [el('h3', {}, 'Achievements'), wins({badges: p.allBadges}) || el('p', {}, 'Papers, talks and other results show as badges on your project.'), el('button', {onclick: () => achieve(p)}, 'Add an achievement')],
    el('div', {class: 'row'}, run && shareBtn(p), ['Waiting', 'Open', 'Closed'].includes(p.status) && el('button', {onclick: () => create('', p)}, 'Change the project'), run && act(p.status === 'Open' ? 'Close to new people' : 'Open to new people', '', () => re('gate', {project: p.id, open: p.status !== 'Open'}))),
    nameBtn(p, re), report(p, re), p.con === 'srma' && !REVIEW[p.design] && el('div', {class: 'row'}, copyBtn('Copy a PROSPERO worksheet', prospero(p))));
}
function copyBtn(t, s) {
  const b = el('button', {type: 'button'}, t), area = el('textarea', {readonly: true, rows: 8, hidden: true, 'aria-label': t}, s);
  b.onclick = async () => { try { await navigator.clipboard.writeText(s); b.textContent = 'Copied'; setTimeout(() => b.textContent = t, 2000); } catch (e) { area.hidden = false; area.select(); } };
  return el('div', {style: 'width:100%'}, b, area);
}
const shareText = p => p.con === 'edit' ? [p.place + ' is looking for ' + free(p).map(([r, n]) => r.toLowerCase() + (n > 1 ? ' (' + n + ')' : '')).join(', ') + '.', '', p.title, p.question, '', 'Answer by ' + fmt(p.by) + ': ' + link(p)].join('\n') : [(p.open === false ? 'Our project: ' : 'Looking for collaborators: ') + p.title, '', p.question, '', ...(free(p).length ? ['We need:', ...free(p).map(([r, n]) => '- ' + r + (n > 1 ? ' (' + n + ')' : '') + (p.duties[r] ? ': ' + p.duties[r] : ''))] : []), '', p.hours + ' hours a week. Apply by ' + fmt(p.by) + '.', 'Type: ' + (REVIEW[p.design] && p.con === 'srma' ? p.design : CON[p.con].name) + '.', '', 'Read more and ask to join: ' + link(p)].join('\n');
const prospero = p => ['PROSPERO WORKSHEET', 'Fill the gaps with your team, then copy each part into the form on PROSPERO. Its headings may be worded differently.', '', 'Review title: ' + p.title, 'Review question: ' + p.question, 'Kind of review: ' + p.design, 'Population: ' + p.p, 'Intervention or exposure: ' + p.i, 'Comparator: ' + (p.c || 'None'), 'Main outcome: ' + p.o, 'Other outcomes: ', 'Why it is needed, and similar reviews: ' + p.why + (p.known ? ' ' + p.known : ''), '',
  'Which studies we include and leave out: ', 'Databases and registers to search, with dates and languages: ', 'Who screens, and how we settle disagreements: ', 'What data we collect, and who collects it: ', 'Risk of bias tool: ', 'How we combine results, or describe them if we can\'t: ', 'Subgroups planned in advance: ', '',
  'Start date: ', 'Expected end date: ', 'Funding: ', 'Interests of each member: ', 'Guarantor (usually the senior member): ', '', 'Team:', ...(p.crew || []).map(t => '- ' + t.name + ' (' + t.role + '), ' + t.email), '', 'Remember: PROSPERO shows every member\'s name and email in public, and each member must approve the record. Register before data collection starts.'].join('\n');

// ---------- start ----------
async function load() { if (!ON) return; failed = false; try { const r = await call('list'); all = r.projects; later = r.later; orcidId = r.orcid; orcidJoin = !!r.orcidJoin; loaded = true; } catch (e) { failed = !loaded; } draw(); toProject(); }
let asked = '';
function toProject() { const h = location.hash.slice(1); if (!/^P\d+$/.test(h) || h === asked || !loaded) return; asked = h; const p = all.find(x => x.id === h); p ? details(p) : box('We can\'t find this project', el('p', {}, 'It may not be open yet, or it has been taken down.'), el('button', {class: 'main', onclick: shut}, 'See the other projects')); }
function route() { asked = ''; toProject(); const h = location.hash.slice(1); if (/^P\d+$/.test(h)) return; if (fixed) return; if (PAGE[h]) return location.replace(PAGE[h]); if (CON[h]) { con = h; again = false; draw(); root.scrollIntoView(); } else if (con) { con = ''; draw(); if (h) { const t = document.getElementById(h); if (t) t.scrollIntoView(); } } }
addEventListener('hashchange', route);
if (window.CONSORTIUM_PREVIEW) window.CONSORTIUM_PREVIEW({as: async t => { shut(); token = t; me = null; sw = {}; mem.set('token', t); mem.set('swipes', null); if (t) try { setMe(await call('me')); } catch (e) {} await load(); if (t) mine(); }});
if (!fixed && CON[location.hash.slice(1)]) { const h = location.hash.slice(1); if (PAGE[h]) location.replace(PAGE[h]); else con = h; }
draw(); loadP = load();
if (SOON && token && (API || TEST)) call('me').then(m => { if (!m.owner) return; ON = true; setMe(m); return load().then(fromOrcid); }).catch(() => {});
else if (ON) (token ? call('me').then(setMe).catch(() => {}) : Promise.resolve()).then(fromOrcid);
// the Sign in button in the top bar links here with ?signin=1
try { const b = new URLSearchParams(location.search).get('back'); if (b && /^\/[\w\-./]*$/.test(b)) sessionStorage.setItem('ep-back', b); } catch (e) {}
if (ON && /[?&]sign(in|up)=1/.test(location.search)) { const up = /[?&]signup=1/.test(location.search); history.replaceState(null, '', location.pathname + location.hash); setTimeout(() => token ? mine() : signIn(mine, null, up), 0); }
})();
