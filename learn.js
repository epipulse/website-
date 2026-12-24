/* The review training (srma_tutorial.qmd) and the "pick one" boxes (r_guide.qmd, research_hub.qmd). All study data here are made up. */
(() => {
'use strict';
const add = (n, kids) => { kids.flat(9).forEach(k => k != null && k !== false && n.append(k)); return n; };
const props = (n, a) => { for (const [k, v] of Object.entries(a || {})) if (k.startsWith('on')) n[k] = v; else if (v === true) n.setAttribute(k, ''); else if (v !== false && v != null) n.setAttribute(k, v); return n; };
const el = (t, a, ...k) => add(props(document.createElement(t), a), k);
const sv = (t, a, ...k) => add(props(document.createElementNS('http://www.w3.org/2000/svg', t), a), k);
const pic = (w, h, label, ...k) => sv('svg', {viewBox: `0 0 ${w} ${h}`, class: 'pic', role: 'img', 'aria-label': label, 'font-family': 'Inter, Segoe UI, Arial, sans-serif', 'font-size': 13, fill: '#1c2624'}, k);
const say = () => el('p', {class: 'say', 'aria-live': 'polite'});
const tell = (n, text, kind) => { n.className = 'say' + (kind ? ' ' + kind : ''); n.textContent = text; };
const G = '#0e6b61', D = '#0b2f2a', A = '#F2B632', R = '#c2410c', L = '#c9d8d2';
const btns = (list, now, pick, cls) => el('div', {class: 'row'}, list.map((t, i) => el('button', {type: 'button', class: (cls || '') + (now(i) ? ' on' : ''), 'aria-pressed': String(!!now(i)), onclick: () => pick(i)}, t)));

/* ---------- pooling: inverse variance, and random effects by REML with a Hartung-Knapp interval ---------- */
const T975 = [0, 12.706205, 4.302653, 3.182446, 2.776445, 2.570582, 2.446912, 2.364624, 2.306004, 2.262157, 2.228139, 2.200985, 2.178813, 2.160369, 2.144787];
const sum = a => a.reduce((x, y) => x + y, 0);
function pool(y, v, random) {
  const k = y.length, at = t => { const w = v.map(x => 1 / (x + t)), W = sum(w), m = sum(w.map((x, i) => x * y[i])) / W; return {w, W, m}; };
  const f = at(0), Q = sum(f.w.map((w, i) => w * (y[i] - f.m) ** 2));
  let t = 0;
  if (k > 1) for (let n = 0; n < 500; n++) {
    const {w, W, m} = at(t), w2 = sum(w.map(x => x * x)), next = Math.max(0, sum(w.map((x, i) => x * x * ((y[i] - m) ** 2 - v[i]))) / w2 + 1 / W);
    if (Math.abs(next - t) < 1e-12) { t = next; break; } t = next;
  }
  const c = sum(f.w) - sum(f.w.map(x => x * x)) / sum(f.w), typ = k > 1 ? (k - 1) / c : 0, I2 = k > 1 ? 100 * t / (t + typ) : 0;   // I2 as metafor gives it for REML
  const r = random ? at(t) : f; let se = Math.sqrt(1 / r.W), z = 1.959964;
  if (random && k > 2) { se *= Math.sqrt(sum(r.w.map((w, i) => w * (y[i] - r.m) ** 2)) / (k - 1)); z = T975[k - 1]; }
  return {m: r.m, lo: r.m - z * se, hi: r.m + z * se, w: r.w.map(x => 100 * x / r.W), t, I2, Q, k};
}
const TRIALS = [['Study A', 120, 200, 92, 198], ['Study B', 45, 90, 38, 92], ['Study C', 210, 400, 188, 402], ['Study D', 33, 60, 20, 58], ['Study E', 150, 310, 149, 305]]
  .map(([n, a, n1, c, n2]) => ({n, a, n1, c, n2, y: Math.log(a / n1 / (c / n2)), v: 1 / a - 1 / n1 + 1 / c - 1 / n2}));
const rr = x => Math.exp(x).toFixed(2);

/* choose a clear wording for each part of a question */
function builder(P, line, done) {
  const got = {}, top = el('div', {class: 'pico'}), q = el('div', {class: 'pico-q'}), opts = el('div', {}), note = say(); let at = 0;
  const draw = () => {
    top.replaceChildren(...P.map((p, i) => el('button', {type: 'button', class: i === at ? 'on' : '', style: 'background:' + p[2], 'aria-pressed': String(i === at), onclick: () => { at = i; tell(note, ''); draw(); }}, el('span', {}, p[0]), p[1])));
    const m = i => el('mark', {class: got[i] == null ? 'gap' : '', style: 'background:' + P[i][2]}, got[i] == null ? P[i][1].toLowerCase() : low(P[i][3 + got[i]][0]));
    q.replaceChildren(...line(m));
    opts.replaceChildren(btns([3, 4].map(j => P[at][j][0]), i => got[at] === i, i => { got[at] = i; tell(note, P[at][3 + i][1], i ? '' : 'no'); const left = P.map((_, x) => x).filter(x => got[x] !== 1); if (i && !left.length) tell(note, done); draw(); if (i && left.length) top.children[left[0]].style.outline = '3px solid ' + A; }));
  };
  const low = s => s[0].toLowerCase() + s.slice(1);
  draw(); return ['Build the question: tap a letter, then choose', top, opts, note, q];
}

/* ---------- the practice boxes ---------- */
const TRY = {
  pico() {
    const P = [['P', 'People', '#0e6b61', ['Everyone', 'Too wide. Studies of children, pregnant women and older adults can\'t be combined.'], ['Adults with high blood pressure', 'Clear: you can tell from an abstract who is in and who is out.']],
      ['I', 'What is done', '#1d5f9e', ['Health education', 'Too vague. A poster and a year of visits would both count.'], ['Monthly home visits by a community health worker', 'Clear: who does it, where and how often.']],
      ['C', 'Compared with', '#8a4b08', ['Not stated', 'A reader can\'t tell what the visits were better than.'], ['Usual care at the health centre', 'Clear: the visits are judged against what people get today.']],
      ['O', 'Result', '#7a2e6d', ['Better health', 'Can\'t be measured or combined.'], ['Blood pressure under 140/90 at 12 months', 'Clear: what is measured, and when.']]];
    return builder(P, m => ['In ', m(0), ', do ', m(1), ', compared with ', m(2), ', lead to ', m(3), '?'], 'That is a question a review can answer. Every later step uses these four parts.');
  },
  pcc() {
    return builder([['P', 'Population', '#0e6b61', ['Patients', 'Too vague. Which patients?'], ['Adults with high blood pressure', 'Clear: you can tell who is in and who is out.']],
      ['C', 'Concept', '#1d5f9e', ['Healthcare', 'Too wide. You would map everything.'], ['Support from community health workers', 'Clear, and still broad: visits, calls and training all count.']],
      ['C', 'Context', '#8a4b08', ['Everywhere', 'Allowed, but a team of three can\'t read it all.'], ['Primary care in South Asia', 'Clear: a place and a level of care.']]],
    m => ['What is known about ', m(1), ' for ', m(0), ' in ', m(2), '?'], 'A scoping question: broad, with clear limits. It asks what is known, not what works best.');
  },
  kind(box) {
    const K = {sys: ['Systematic review', G, 'Every study on one focused question, judged and summed up. Its answer can guide practice.', 'Systematic'], sco: ['Scoping review', '#1d5f9e', 'A map of what has been studied, how, and where the gaps are.', 'Scoping'], nar: ['Narrative review', '#8a4b08', 'An expert overview that explains a topic. It isn\'t proof that something works.', 'Narrative']};
    const Q = {start: ['What do you want at the end?', [['An answer that can guide practice', 'a1'], ['A map of what has been studied', 'b1'], ['An overview that explains a topic', 'c1']]],
      a1: ['Are there studies on that exact question?', [['Yes, several alike', '=sys'], ['I don\'t know, or they are very mixed', '=sco']]],
      b1: ['Why a map, and not one answer?', [['To see the range and the gaps', '=sco'], ['It looks quicker than a systematic review', '!sco']]],
      c1: ['Will readers use it to choose a treatment?', [['Yes', '=sys'], ['No, to understand the topic', '=nar']]]};
    const WHY = {'a1=sco': 'Map the field first. If you find enough similar studies, a systematic review can follow.', 'c1=sys': 'A choice of treatment needs every study, found and judged. An overview can miss the ones that disagree.'};
    let at = 'start', from = ''; const hold = el('div', {});
    const again = () => btns(['Start again'], () => 0, () => { at = 'start'; draw(); });
    const draw = () => {
      if (Q[at]) return hold.replaceChildren(el('p', {}, el('b', {}, Q[at][0])), btns(Q[at][1].map(o => o[0]), () => 0, i => { from = at; at = Q[at][1][i][1]; draw(); }), at === 'start' ? '' : again());
      if (at[0] === '!') return hold.replaceChildren(el('p', {class: 'say no'}, 'That isn\'t a good reason. A scoping review also needs a protocol, a wide search and two people who choose the studies. Pick it for the question, not for the time.'), again());
      const k = K[at.slice(1)]; hold.replaceChildren(el('div', {class: 'kind', style: 'border-color:' + k[1]}, el('p', {class: 'big'}, k[0]), el('p', {}, WHY[from + at] || k[2])), el('div', {class: 'row'}, el('button', {type: 'button', class: 'main', onclick: () => { const t = [...document.querySelectorAll('.pick .names button')].find(b => b.textContent === k[3]); if (t) { t.click(); t.closest('.pick').scrollIntoView({block: 'start'}); } }}, 'Show me the steps')), again());
    };
    draw(); return ['Answer two questions', hold];
  },
  gapmap(box) {
    const R1 = ['Home visits', 'Phone calls', 'Training'], C1 = ['Trials', 'Surveys', 'Interviews'], N = [[9, 4, 2], [3, 5, 0], [1, 2, 6]], hold = el('div', {}), note = say(); let at = null;
    const draw = () => hold.replaceChildren(pic(360, 236, 'Map of 32 sources by kind of support and kind of study. The empty cell is phone calls with interviews', C1.map((c, i) => sv('text', {x: 140 + i * 88, y: 18, 'text-anchor': 'middle', 'font-weight': 600}, c)), R1.map((t, y) => [sv('text', {x: 6, y: 66 + y * 68, 'font-weight': 600}, t), N[y].map((n, x) => { const on = at && at[0] === y && at[1] === x, press = () => { at = [y, x]; tell(note, n ? `${n} source${n > 1 ? 's' : ''}: ${R1[y].toLowerCase()}, studied with ${C1[x].toLowerCase()}. ${n < 3 ? 'Thin, but not empty.' : 'Well covered.'}` : 'Yes, a gap. Nobody has asked people what they think of phone calls. That could be the next study.', n ? 'mid' : ''); draw(); };
      return sv('g', {role: 'button', tabindex: 0, 'aria-label': `${R1[y]}, ${C1[x]}: ${n}`, style: 'cursor:pointer', onclick: press, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); } }}, sv('rect', {x: 98 + x * 88, y: 28 + y * 68, width: 84, height: 64, rx: 6, fill: on ? '#fff6dc' : '#f3f8f6', stroke: on ? A : L}), n ? sv('circle', {cx: 140 + x * 88, cy: 60 + y * 68, r: 7 + Math.sqrt(n) * 7, fill: '#1d5f9e'}) : null, sv('text', {x: 140 + x * 88, y: 65 + y * 68, 'text-anchor': 'middle', 'font-weight': 700, fill: n ? '#fff' : '#4a5a55'}, n)); })])));
    draw(); return ['Read the map: tap the biggest gap', hold, note, el('p', {class: 'made'}, 'A made-up map of 32 sources. Each number counts sources, and says nothing about what works.')];
  },
  sanra(box) {
    const T = [['Why it matters', 'You say why readers need this review.'], ['Aims', 'You state what it will and won\'t cover.'], ['Search', 'You name the databases and the words.'], ['References', 'Every key statement has one.'], ['Reasoning', 'You say how strong the evidence is.'], ['Numbers', 'You give the results, not only "improved".']], v = [2, 1, 0, 1, 1, 0], W = ['Missing', 'Partly', 'Fully'], hold = el('div', {});
    const draw = () => { const n = sum(v), low = T[v.indexOf(Math.min(...v))], note = say(); tell(note, n === 12 ? 'All six are there. Ask a colleague to score it too, without seeing your marks.' : `Fix this first: ${low[0].toLowerCase()}. ${low[1]}`, n <= 4 ? 'no' : n < 12 ? 'mid' : '');
      hold.replaceChildren(el('div', {class: 'dom'}, T.map((t, i) => el('button', {type: 'button', 'aria-label': `${t[0]}: ${W[v[i]]}. Tap to change`, onclick: () => { v[i] = (v[i] + 1) % 3; draw(); }}, el('span', {class: 'lamp l' + (2 - v[i])}, v[i]), el('span', {}, el('b', {}, t[0]), el('br'), el('small', {}, t[1])), el('em', {}, W[v[i]])))), el('p', {class: 'big', style: 'margin-top:.8rem'}, `${n} of 12`), note); };
    draw(); return ['Score a draft: tap a line to change it', hold, el('p', {class: 'made'}, 'Our short version of the six SANRA topics. SANRA sets no pass mark, but its authors say that 4 or less suggests very poor quality.')];
  },
  protocol(box) {
    const S = ['Question', 'Protocol', 'Search', 'Screen', 'Collect data', 'Analyse'], note = say(), hold = el('div', {});
    const SAY = [['A little early. Write the protocol first, because the form asks for your methods.', 'mid'], ['The best moment. Your methods are public before you have seen a single result.', ''], ['PROSPERO still accepts it, but a reader can\'t be sure the plan came before the search.', 'mid'], ['PROSPERO still accepts it, but you have already seen the studies. Register now, and say so in the paper.', 'mid'], ['Too late for PROSPERO: it doesn\'t accept a review once data collection has started.', 'no'], ['Too late for PROSPERO. Say openly in the paper that the review was not registered in advance.', 'no']];
    let at = -1;
    const draw = () => {
      const c = i => i === 1 ? G : i > 3 ? R : i ? A : '#8aa39b';
      hold.replaceChildren(pic(360, 96, 'Six stages of a review. Registering is best at the protocol, still possible until data collection starts, and too late after that.',
        S.map((s, i) => [i < 5 && sv('rect', {x: 30 + i * 60, y: 30, width: 60, height: 6, fill: c(i + 1)}), sv('circle', {cx: 30 + i * 60, cy: 33, r: i === at ? 16 : 11, fill: c(i)}), i === at && sv('path', {d: `M${23 + i * 60} 33l5 6 9-12`, stroke: i > 0 && i < 4 && i !== 1 ? D : '#fff', 'stroke-width': 3, fill: 'none'}),
          s.split(' ').map((w, n) => sv('text', {x: 30 + i * 60, y: 68 + n * 15, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': i === at ? 700 : 400}, w))])),
        btns(S, i => at === i, i => { at = i; tell(note, ...SAY[i]); draw(); }));
    };
    draw(); return ['When is it too late to register? Tap the stage you are at', hold, note];
  },
  search(box) {
    const Ps = ['hypertension', 'high blood pressure', 'raised blood pressure'], Is = ['community health worker', 'lay health worker', 'ASHA', 'home visit'];
    const ST = ['00o', '00', '10o', '03', '12', '01o', '23', '00o', '11', '20'], wp = [4000, 1500, 600], wi = [.04, .015, .01, .05];
    const p = new Set([0]), i = new Set([0]); let out = false; const hold = el('div', {}), quote = w => w.includes(' ') ? '"' + w + '"' : w;
    const flip = (s, x) => { s.has(x) && s.size > 1 ? s.delete(x) : s.add(x); draw(); };
    const draw = () => {
      const hit = ST.map(s => p.has(+s[0]) && i.has(+s[1]) && (!out || s[2])), n = hit.filter(Boolean).length, read = Math.round(sum([...p].map(x => wp[x])) * sum([...i].map(x => wi[x])) * (out ? .3 : 1));
      const or = (s, w) => '(' + [...s].sort().map(x => quote(w[x])).join(' OR ') + ')', note = say();
      tell(note, out ? `You lost studies: ${10 - n} of 10 are missed. Many abstracts don't name every result, so leave the result out of the search.` : n === 10 ? 'All ten found. More words mean more to read, and that is the price of not missing a study.' : `${10 - n} of 10 studies are missed, because their authors used other words. Add more words for the same idea.`, out || n < 6 ? 'no' : n < 10 ? 'mid' : '');
      hold.replaceChildren(el('p', {}, el('b', {}, 'Idea 1: the people')), btns(Ps, x => p.has(x), x => flip(p, x), 'chip'), el('p', {}, el('b', {}, 'Idea 2: what is done')), btns(Is, x => i.has(x), x => flip(i, x), 'chip'),
        el('p', {}, el('b', {}, 'Idea 3: the result')), btns(['blood pressure control'], () => out, () => { out = !out; draw(); }, 'chip'),
        el('code', {class: 'q'}, or(p, Ps), el('b', {}, ' AND '), or(i, Is), out && [el('b', {}, ' AND '), '("blood pressure control")']),
        pic(360, 92, `${n} of 10 relevant studies found, about ${read} records to read`, hit.map((h, x) => [sv('rect', {x: 8 + x * 35, y: 10, width: 28, height: 36, rx: 4, fill: h ? G : '#fff', stroke: h ? G : '#8aa39b', 'stroke-width': 1.5, 'stroke-dasharray': h ? null : '4 3'}), h ? sv('path', {d: `M${15 + x * 35} 28l5 6 9-12`, stroke: '#fff', 'stroke-width': 3, fill: 'none'}) : sv('text', {x: 22 + x * 35, y: 33, 'text-anchor': 'middle', fill: '#4a5a55'}, '?')]),
          sv('text', {x: 8, y: 74, 'font-weight': 700, 'font-size': 15}, `${n} of 10 studies found`), sv('text', {x: 352, y: 74, 'text-anchor': 'end'}, `${read} records to read`)), note);
    };
    draw(); return ['Find all ten studies: tap words to add them', hold, el('p', {class: 'made'}, 'The ten studies and the counts are made up.')];
  },
  duplicates(box) {
    const Q = [[['Home visits for blood pressure control in rural adults', 'Rao S, Das M. 2021;14:201-9', 'PubMed'], ['Home visits for blood-pressure control in rural adults.', 'S. Rao, M. Das. 2021, vol 14, p 201', 'Scopus'], 0, 'Same authors, year, volume and page: one paper found twice. Keep one record.'],
      [['Home visits for blood pressure control in rural adults', 'Rao S, Das M. 2021. 400 adults, one year', 'PubMed'], ['Quality of life after home visits: the same trial', 'Das M, Rao S. 2022. 400 adults, one year', 'PubMed'], 1, 'Two papers from one trial. Keep both and link them, but count the people once.'],
      [['Health worker visits and hypertension: a trial in Odisha', 'Sahu P. 2020. 310 adults', 'PubMed'], ['Health worker visits and hypertension: a trial in Kerala', 'Nair K. 2023. 305 adults', 'Embase'], 2, 'Other place, other authors, other people. The titles are alike, but they are two studies.']];
    let at = 0; const hold = el('div', {}), note = say();
    const draw = () => { const q = Q[at]; tell(note, ''); hold.replaceChildren(el('p', {}, `Pair ${at + 1} of ${Q.length}`), el('div', {class: 'recs'}, q.slice(0, 2).map(r => el('div', {}, el('b', {}, r[0]), r[1], el('br'), el('small', {}, 'From ' + r[2])))),
      btns(['Same paper twice', 'One study, two papers', 'Two studies'], () => 0, i => { const ok = i === q[2]; tell(note, (ok ? 'Yes. ' : 'Look again. ') + (ok ? q[3] : 'Compare the authors, the year, the pages and the people.'), ok ? '' : 'no'); if (ok) next.hidden = at === Q.length - 1; }));
      next.hidden = true; };
    const next = el('button', {type: 'button', class: 'main', onclick: () => { at++; draw(); }}, 'Next pair'); draw();
    return ['Is it the same study?', hold, note, el('div', {class: 'row'}, next), el('p', {class: 'made'}, 'Made-up records.')];
  },
  screen(box) {
    const C = [['Monthly visits by health workers for adults with hypertension: a cluster randomised trial', 'We randomised 24 villages to monthly home visits or usual care. After one year we compared blood pressure control.', 'i', 'Right people, visits, comparison and design.'],
      ['Home visits by health workers for newborn care: a randomised trial', 'Mothers and babies in 30 villages had home visits or usual care. We compared newborn survival.', 'e', 'Good trial, wrong people. Your question is about adults with high blood pressure.'],
      ['Phone reminders from a hospital pharmacist for adults with high blood pressure', 'We randomised 180 adults to weekly calls or usual care. We compared blood pressure at one year.', 'e', 'Phone calls by a pharmacist aren\'t home visits by a health worker.'],
      ['ASHA support for adults with raised blood pressure', 'We enrolled 240 adults. ASHAs supported them for a year, and blood pressure fell.', 'm', 'You can\'t tell whether there was a comparison group. When unsure, keep it and read the full text.'],
      ['Health workers and blood pressure: what have we learnt?', 'This narrative review describes programmes in six countries.', 'e', 'Not a trial. Still look through its reference list for studies you missed.']];
    let at = 0, right = 0; const card = el('div', {class: 'deck1', tabindex: 0, 'aria-label': 'Abstract. Press E to exclude, M for maybe or I to include'}), note = say(), act = el('div', {}), W = {i: 'Include', e: 'Exclude', m: 'Maybe'};
    const vote = v => { if (at >= C.length) return; const c = C[at], ok = v === c[2] || (c[2] === 'm' && v === 'i'); right += ok; tell(note, `${W[v]}: ${ok ? 'agreed. ' : 'the answer here is ' + W[c[2]].toLowerCase() + '. '}${c[3]}`, ok ? '' : 'no'); at++; draw(); };
    const draw = () => {
      card.style.transform = '';
      if (at >= C.length) { card.replaceChildren(el('h4', {}, `You agreed with the answer on ${right} of ${C.length}`), el('p', {}, 'In a real review a colleague votes on the same abstracts without seeing yours. Then you compare.')); act.replaceChildren(btns(['Start again'], () => 0, () => { at = right = 0; tell(note, ''); draw(); })); return; }
      card.replaceChildren(el('p', {}, el('small', {}, `Abstract ${at + 1} of ${C.length}`)), el('h4', {}, C[at][0]), el('p', {}, C[at][1]));
      act.replaceChildren(btns(['Exclude', 'Maybe', 'Include'], () => 0, i => vote('emi'[i])));
    };
    let x0 = null, dx = 0;
    card.onpointerdown = e => { x0 = e.clientX; dx = 0; try { card.setPointerCapture(e.pointerId); } catch (err) { /* old browser */ } };
    card.onpointermove = e => { if (x0 == null || at >= C.length) return; dx = e.clientX - x0; if (Math.abs(dx) > 8) card.style.transform = `translateX(${dx}px) rotate(${dx / 30}deg)`; };
    card.onpointerup = card.onpointerleave = () => { if (x0 == null) return; x0 = null; if (Math.abs(dx) > 80) vote(dx > 0 ? 'i' : 'e'); else card.style.transform = ''; dx = 0; };
    card.onpointercancel = () => { x0 = null; dx = 0; card.style.transform = ''; };
    card.onkeydown = e => { const k = e.key.toLowerCase(); if (W[k] && !e.ctrlKey && !e.metaKey) vote(k); };
    draw(); return ['Screen five abstracts: swipe right to include, left to exclude, or tap', el('p', {}, el('b', {}, 'Keep: '), 'randomised trials of home visits by health workers, in adults with high blood pressure, against usual care.'), card, act, note, el('p', {class: 'made'}, 'Made-up abstracts.')];
  },
  kappa(box) {
    const v = {a: 12, b: 3, c: 5, d: 30}, hold = el('div', {}), NAME = {a: 'Both said include', d: 'Both said exclude', b: 'Only you said include', c: 'Only your colleague said include'};
    const draw = () => {
      const {a, b, c, d} = v, n = a + b + c + d, po = (a + d) / n, pe = ((a + b) * (a + c) + (c + d) * (b + d)) / n / n, k = pe < 1 ? (po - pe) / (1 - pe) : NaN, note = say(), s = x => Math.sqrt(x / 40) * 66;
      tell(note, !n ? 'Add some votes.' : isNaN(k) ? 'Kappa can\'t be calculated when everyone gives one answer.' : k < .5 ? 'Low. Meet, compare how each of you read the criteria, and make them clearer before you go on.' : 'Good enough to go on. Still settle each disagreement one by one.', k < .5 || isNaN(k) ? 'no' : '');
      const sq = (x, y, z, f, t) => [sv('rect', {x, y, width: 84, height: 74, fill: '#f3f8f6', stroke: L}), sv('rect', {x: x + 42 - s(z) / 2, y: y + 37 - s(z) / 2, width: s(z), height: s(z), rx: 4, fill: f}), sv('text', {x: x + 6, y: y + 16, 'font-weight': 700}, z)];
      hold.replaceChildren(pic(360, 200, `You agreed on ${a + d} of ${n}. Kappa ${isNaN(k) ? 'not available' : k.toFixed(2)}`, sv('text', {x: 92, y: 14, 'text-anchor': 'middle', 'font-size': 12}, 'Colleague:'), sv('text', {x: 58, y: 30, 'text-anchor': 'middle', 'font-size': 12}, 'include'), sv('text', {x: 142, y: 30, 'text-anchor': 'middle', 'font-size': 12}, 'exclude'),
        sq(16, 36, a, G), sq(100, 36, b, R), sq(16, 110, c, R), sq(100, 110, d, G), sv('text', {x: 12, y: 73, 'text-anchor': 'middle', 'font-size': 12, transform: 'rotate(-90 12 73)'}, 'You: include'), sv('text', {x: 12, y: 147, 'text-anchor': 'middle', 'font-size': 12, transform: 'rotate(-90 12 147)'}, 'exclude'),
        sv('text', {x: 205, y: 62}, 'You agreed on'), sv('text', {x: 205, y: 90, 'font-size': 26, 'font-weight': 800}, n ? Math.round(100 * po) + '%' : '-'), sv('text', {x: 205, y: 124}, 'Kappa, after chance'), sv('text', {x: 205, y: 152, 'font-size': 26, 'font-weight': 800, fill: k < .5 ? R : G}, isNaN(k) ? '-' : k.toFixed(2))), note);
    };
    const sl = 'adbc'.split('').map(k => [el('label', {for: 'k-' + k}, NAME[k]), el('input', {type: 'range', id: 'k-' + k, min: 0, max: 40, value: v[k], oninput: e => { v[k] = +e.target.value; draw(); }})]);
    draw(); return ['Move the sliders and watch the agreement', hold, el('div', {class: 'two'}, sl.map(x => el('div', {}, x)))];
  },
  extract(box) {
    const ROWS = [['Randomised', '210', '208'], ['Counted at 12 months', '200', '198'], ['Blood pressure controlled', '120 (60%)', '92 (46%)'], ['Mean upper reading', '134 mmHg', '139 mmHg']];
    const ASK = [['People with controlled blood pressure, home visits', 2, 0], ['People counted at 12 months, home visits', 1, 0], ['People with controlled blood pressure, usual care', 2, 1], ['People counted at 12 months, usual care', 1, 1]];
    let at = 0; const hold = el('div', {}), note = say(), hit = new Set();
    const tap = (r, c) => { if (at >= 4) return; const q = ASK[at]; if (r === q[1] && c === q[2]) { hit.add(r + '-' + c); at++; tell(note, at < 4 ? 'Yes. Copy the number of people, not the percentage.' : ''); draw(); } else tell(note, r === 0 ? 'That is everyone who started. The result was counted in fewer people, so note both: the missing ones matter in step 8.' : r === 3 ? 'That is an average. Your outcome is the number of people with controlled blood pressure.' : c !== q[2] ? 'Right row, other group. Check the column.' : 'Look at another row.', 'no'); };
    const draw = () => { const s = TRIALS[0], w = 1.959964 * Math.sqrt(s.v);
      hold.replaceChildren(at < 4 ? el('p', {}, `Find ${at + 1} of 4: `, el('b', {}, ASK[at][0])) : el('div', {}, el('p', {class: 'big'}, `Risk ratio ${rr(s.y)} (${rr(s.y - w)} to ${rr(s.y + w)})`), el('p', {}, '120 of 200 against 92 of 198. People who had visits were about 1.3 times as likely to have controlled blood pressure. This is Study A in the forest plot in step 9.')),
        el('table', {class: 'ex'}, el('thead', {}, el('tr', {}, ['Table 2 of a made-up paper', 'Home visits', 'Usual care'].map(h => el('th', {scope: 'col'}, h)))), el('tbody', {}, ROWS.map((r, i) => el('tr', {}, el('th', {scope: 'row'}, r[0]), [0, 1].map(c => el('td', {}, el('button', {type: 'button', class: hit.has(i + '-' + c) ? 'hit' : '', onclick: () => tap(i, c)}, r[c + 1])))))))); };
    draw(); return ['Tap the right number in the paper\'s table', hold, note];
  },
  tool(box) {
    const T = [['Randomised trial', 'RoB 2', 'Five areas, judged for each result. Practise it below.'], ['Treatment study without randomisation', 'ROBINS-I', 'Starts from why people got one treatment and not the other, which is called confounding.'], ['Test accuracy study', 'QUADAS-2', 'Looks at who was tested, how the test was read, and what it was compared with.'], ['Cohort or case-control study of a risk factor', 'Newcastle-Ottawa Scale', 'Widely used. Report each item and not only the stars, because one total score hides which problem matters.']];
    let at = 0; const hold = el('div', {}); const draw = () => hold.replaceChildren(btns(T.map(t => t[0]), i => i === at, i => { at = i; draw(); }), el('p', {class: 'big'}, T[at][1]), el('p', {}, T[at][2]));
    draw(); return ['Which tool fits the study? Tap a design', hold];
  },
  bias(box) {
    const DM = [['How people were put into groups', 'Drawn by computer and hidden until the last moment?'], ['Whether people got what was planned', 'Did care differ between groups because of the trial?'], ['Missing results', 'Were many people lost, or more in one group?'], ['How the result was measured', 'Did the person measuring know the group?'], ['Which results were reported', 'Is this the result planned in the protocol?']], W = ['Low', 'Some concerns', 'High'], S = ['+', '?', '\u2212'], v = [0, 0, 1, 0, 0], hold = el('div', {});
    const draw = () => { const mid = v.filter(x => x === 1).length, all = v.includes(2) ? 2 : mid ? 1 : 0, note = say();
      tell(note, all === 2 ? 'High in one area makes the whole result high.' : mid > 1 ? `Some concerns in ${mid} areas. Together they can lower your trust so much that you judge it high. Decide, and write down why.` : mid ? 'One area with some concerns: the whole result can\'t be low.' : 'Low in all five, so low overall.', ['', 'mid', 'no'][all]);
      hold.replaceChildren(el('div', {class: 'dom'}, DM.map((d, i) => el('button', {type: 'button', 'aria-label': `${d[0]}: ${W[v[i]]}. Tap to change`, onclick: () => { v[i] = (v[i] + 1) % 3; draw(); }}, el('span', {class: 'lamp l' + v[i]}, S[v[i]]), el('span', {}, el('b', {}, d[0]), el('br'), el('small', {}, d[1])), el('em', {}, W[v[i]])))),
        el('div', {class: 'row'}, el('span', {class: 'lamp l' + all, style: 'width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:800;font-size:1.3rem'}, S[all]), el('span', {class: 'big'}, 'Overall: ' + W[all].toLowerCase())), note); };
    draw(); return ['Judge a trial: tap an area to change it', hold];
  },
  forest(box) {
    const on = TRIALS.map(() => true); let random = true; const hold = el('div', {});
    const X = l => 118 + (l - Math.log(.7)) / (Math.log(2.6) - Math.log(.7)) * 150;
    const draw = () => { const S = TRIALS.filter((_, i) => on[i]), p = pool(S.map(s => s.y), S.map(s => s.v), random), note = say(), H = 44 + TRIALS.length * 30; let j = -1;
      const cap = p.lo > 0 ? 'The diamond is clear of the line, so together the studies favour home visits.' : p.hi < 0 ? 'The diamond is clear of the line, on the side of usual care.' : 'The diamond touches the line, so together the studies can\'t rule out no difference.';
      tell(note, `${cap} Best estimate ${rr(p.m)}, and the true value could plausibly lie between ${rr(p.lo)} and ${rr(p.hi)}.` + (S.length === 1 ? ' One study is not a meta-analysis.' : ''), p.lo > 0 || p.hi < 0 ? '' : 'mid');
      hold.replaceChildren(btns(['One true effect (fixed)', 'Effects differ (random)'], i => (i === 1) === random, i => { random = i === 1; draw(); }),
        pic(360, H + 72, `Forest plot. Pooled risk ratio ${rr(p.m)}, from ${rr(p.lo)} to ${rr(p.hi)}`, sv('text', {x: 6, y: 18, 'font-weight': 700, 'font-size': 12}, 'Study'), sv('text', {x: 354, y: 18, 'font-weight': 700, 'font-size': 12, 'text-anchor': 'end'}, 'Risk ratio, weight'),
          sv('line', {x1: X(0), x2: X(0), y1: 26, y2: H + 26, stroke: '#4a5a55'}), sv('line', {x1: X(p.m), x2: X(p.m), y1: 30, y2: H, stroke: A, 'stroke-width': 1.5, 'stroke-dasharray': '4 3'}),
          TRIALS.map((s, i) => { const y = 44 + i * 30, w = 1.959964 * Math.sqrt(s.v), o = on[i]; if (o) j++; const z = o ? 5 + Math.sqrt(p.w[j]) * 1.7 : 5, x1 = Math.max(100, X(s.y - w)), x2 = Math.min(280, X(s.y + w));
            return sv('g', {opacity: o ? 1 : .3}, sv('text', {x: 6, y: y + 4}, s.n), sv('line', {x1, x2, y1: y, y2: y, stroke: D, 'stroke-width': 1.5}), sv('rect', {x: X(s.y) - z / 2, y: y - z / 2, width: z, height: z, fill: G}), sv('text', {x: 354, y: y + 4, 'text-anchor': 'end', 'font-size': 12}, o ? rr(s.y) + ', ' + Math.round(p.w[j]) + '%' : 'left out')); }),
          sv('path', {d: `M${X(p.lo)} ${H + 10}L${X(p.m)} ${H + 2}L${X(p.hi)} ${H + 10}L${X(p.m)} ${H + 18}Z`, fill: R}), sv('text', {x: 6, y: H + 14, 'font-weight': 700}, 'Together'), sv('text', {x: 354, y: H + 14, 'text-anchor': 'end', 'font-weight': 700, 'font-size': 12}, rr(p.m)),
          [.75, 1, 1.5, 2].map(t => sv('text', {x: X(Math.log(t)), y: H + 40, 'text-anchor': 'middle', 'font-size': 12}, t)), sv('text', {x: X(0) - 6, y: H + 58, 'text-anchor': 'end', 'font-size': 12, fill: '#4a5a55'}, 'usual care better'), sv('text', {x: X(0) + 6, y: H + 58, 'font-size': 12, fill: '#4a5a55'}, 'home visits better')),
        note, el('p', {style: 'margin-top:.8rem'}, el('b', {}, 'Leave a study out: '), 'does the answer change?'), btns(TRIALS.map(s => s.n), i => on[i], i => { if (on[i] && S.length === 1) return; on[i] = !on[i]; draw(); }, 'chip')); };
    draw(); return ['Build a forest plot from five made-up trials', hold];
  },
  spread(box) {
    const dev = [-.62, .5, -.3, .74, -.1, .2], v = [.02, .03, .012, .04, .01, .025], hold = el('div', {}), X = l => 180 + l * 105;
    const draw = q => { const y = dev.map(d => .25 + d * q * 1.3), p = pool(y, v, true), I = Math.round(Math.max(0, 100 * (p.Q - 5) / p.Q)) || 0, note = say();
      tell(note, I <= 40 ? 'The studies tell nearly the same story. What is left may be chance.' : I < 75 ? 'They differ more than chance would explain. Look for a reason you planned to check, such as dose or setting.' : 'They tell different stories. One average could mislead, so describe the studies side by side instead.', I <= 40 ? '' : I < 75 ? 'mid' : 'no');
      hold.replaceChildren(pic(360, 168, `Six studies. I squared is ${I} percent`, sv('line', {x1: X(0), x2: X(0), y1: 8, y2: 128, stroke: '#4a5a55'}), y.map((m, i) => { const w = 1.96 * Math.sqrt(v[i]), yy = 18 + i * 19; return [sv('line', {x1: X(m - w), x2: X(m + w), y1: yy, y2: yy, stroke: D, 'stroke-width': 1.5}), sv('rect', {x: X(m) - 5, y: yy - 5, width: 10, height: 10, fill: G})]; }),
        sv('text', {x: 8, y: 152}, 'I\u00b2'), sv('rect', {x: 34, y: 140, width: 260, height: 14, rx: 7, fill: '#e3ebe8'}), sv('rect', {x: 34, y: 140, width: Math.max(14, 2.6 * I), height: 14, rx: 7, fill: I <= 40 ? G : I < 75 ? A : R}), sv('text', {x: 352, y: 153, 'text-anchor': 'end', 'font-weight': 800, 'font-size': 16}, I + '%')), note); };
    draw(.35); return ['How different can the studies be?', el('label', {for: 'spread'}, 'Alike \u2192 very different'), el('input', {type: 'range', id: 'spread', min: 0, max: 100, value: 35, oninput: e => draw(e.target.value / 100)}), hold];
  },
  funnel(box) {
    const F = [[.17, .05], [.14, .07], [.2, .09], [.08, .12], [.25, .13], [.02, .17], [.32, .18], [-.1, .23], [.4, .24], [-.2, .29], [.5, .3], [-.32, .34], [.63, .35], [-.42, .39], [.72, .4]], lost = f => f[1] > .15 && f[0] < .1; let hide = false; const hold = el('div', {}), X = l => 180 + l * 145, Y = s => 14 + s * 330;
    const draw = () => { const S = F.filter(f => !(hide && lost(f))), p = pool(S.map(f => f[0]), S.map(f => f[1] ** 2)), note = say();
      tell(note, hide ? 'The lower left corner is empty and the average has moved up. Unpublished results are one possible reason. Small, weaker studies or real differences can also do this.' : 'Big studies sit near the top and close together. Small ones spread out evenly on both sides.', hide ? 'no' : '');
      hold.replaceChildren(btns(['All studies', 'Small negative studies never published'], i => (i === 1) === hide, i => { hide = i === 1; draw(); }), pic(360, 178, `Funnel plot of ${S.length} studies, average risk ratio ${rr(p.m)}`, sv('path', {d: `M${X(p.m)} 14L${X(p.m - .84)} 155H${X(p.m + .84)}Z`, fill: '#eef6f2', stroke: '#9cc9b8'}), sv('line', {x1: X(p.m), x2: X(p.m), y1: 10, y2: 155, stroke: R, 'stroke-width': 1.5}),
        S.map(f => sv('circle', {cx: X(f[0]), cy: Y(f[1]), r: 5, fill: G})), sv('text', {x: 8, y: 20, 'font-size': 12, fill: '#4a5a55'}, 'big'), sv('text', {x: 8, y: 152, 'font-size': 12, fill: '#4a5a55'}, 'small'), sv('text', {x: 352, y: 20, 'text-anchor': 'end', 'font-weight': 700}, 'Average ' + rr(p.m)), sv('text', {x: 180, y: 173, 'text-anchor': 'middle', 'font-size': 12, fill: '#4a5a55'}, 'each dot is one study')), note); };
    draw(); return ['Are studies missing?', hold, el('p', {class: 'made'}, 'Fifteen made-up studies.')];
  },
  grade(box) {
    const W = ['Very low', 'Low', 'Moderate', 'High'], Y = [['Risk of bias', 'the studies have problems'], ['Inconsistency', 'they disagree'], ['Indirectness', 'other people or outcomes than yours'], ['Imprecision', 'a wide interval, few people'], ['Publication bias', 'studies seem to be missing']], TXT = ['We have very little trust in this. The true effect is likely to be quite different.', 'Our trust is limited. The true effect may be quite different.', 'The true effect is probably close to this.', 'We are very sure that the true effect is close to this.'];
    const on = new Set(); let start = 3; const hold = el('div', {});
    const draw = () => { const at = Math.max(0, start - on.size), note = say(); tell(note, TXT[at], ['no', 'no', 'mid', ''][at]);
      hold.replaceChildren(el('p', {}, el('b', {}, 'Where do you start?')), btns(['Randomised trials', 'Other studies'], i => (i ? 1 : 3) === start, i => { start = i ? 1 : 3; draw(); }), el('p', {}, el('b', {}, 'What lowers your trust?')), btns(Y.map(y => y[0]), i => on.has(i), i => { on.has(i) ? on.delete(i) : on.add(i); draw(); }, 'chip'), el('p', {class: 'made'}, [...on].map(i => Y[i][0] + ': ' + Y[i][1]).join('. ') || 'Tap each problem that you see. Each takes at least one step off.'),
        pic(360, 118, 'Certainty: ' + W[at], W.map((w, i) => [sv('rect', {x: 6 + i * 88, y: 84 - i * 22, width: 84, height: 30 + i * 22 - 22 + 14, rx: 5, fill: i <= at ? [R, '#d98a2b', '#5b9b7a', G][at] : '#e3ebe8'}), sv('text', {x: 48 + i * 88, y: 78 - i * 22, 'text-anchor': 'middle', 'font-weight': i === at ? 800 : 400, 'font-size': 13}, w)])), note); };
    draw(); return ['How sure are you? Rate the evidence', hold];
  },
  flow(box) {
    const N = [['db', 'Records from databases', 620], ['reg', 'Records from registers', 30], ['dup', 'Duplicates removed', 140], ['oth', 'Removed for other reasons', 0], ['exc', 'Excluded on title and abstract', 460], ['ret', 'Full texts not found', 4]], v = Object.fromEntries(N.map(n => [n[0], n[2]])), why = [['No comparison group', 21], ['Other people', 12], ['', 0]], hold = el('div', {}), note = say(); v.st = 7; let pict;
    const num = (k, t, get, set) => el('div', {}, el('label', {for: 'f-' + k}, t), el('input', {type: 'number', id: 'f-' + k, min: 0, inputmode: 'numeric', value: get, oninput: e => { set(Math.max(0, Math.round(+e.target.value || 0))); draw(); }}));
    const draw = () => { const id = v.db + v.reg, scr = id - v.dup - v.oth, sou = scr - v.exc, ass = sou - v.ret, out = sum(why.map(w => w[1])), inc = ass - out;
      const bad = scr < 0 ? 'More records are removed than were found.' : sou < 0 ? 'More records are excluded than were screened.' : ass < 0 ? 'More full texts are missing than you looked for.' : inc < 0 ? 'More full texts are excluded than were read.' : v.st > inc ? 'There can\'t be more studies than reports.' : '';
      tell(note, bad || `It adds up: ${inc} reports of ${v.st} studies are included.`, bad ? 'no' : '');
      const wrap = t => { const o = ['']; t.split(' ').forEach(w => (o[o.length - 1] + ' ' + w).trim().length > 25 ? o.push(w) : o[o.length - 1] = (o[o.length - 1] + ' ' + w).trim()); return o; };
      const rows = [[['Records identified from:', `Databases (n\u00a0=\u00a0${v.db})`, `Registers (n\u00a0=\u00a0${v.reg})`], ['Records removed before', 'screening:', `Duplicates (n\u00a0=\u00a0${v.dup})`, `Other reasons (n\u00a0=\u00a0${v.oth})`]], [['Records screened', `(n\u00a0=\u00a0${scr})`], ['Records excluded', `(n\u00a0=\u00a0${v.exc})`]], [['Reports sought for retrieval', `(n\u00a0=\u00a0${sou})`], ['Reports not retrieved', `(n\u00a0=\u00a0${v.ret})`]], [['Reports assessed for', 'eligibility', `(n\u00a0=\u00a0${ass})`], [`Reports excluded (n\u00a0=\u00a0${out}):`, ...why.filter(w => w[0] || w[1]).flatMap(w => wrap(`${w[0] || 'Reason'} (n\u00a0=\u00a0${w[1]})`))]], [['Studies included in review', `(n\u00a0=\u00a0${v.st})`, 'Reports of included studies', `(n\u00a0=\u00a0${inc})`]]];
      let y = 6; const k = []; rows.forEach((r, i) => { const h = Math.max(...r.map(b => b.length)) * 16 + 14; r.forEach((b, c) => { const x = c ? 188 : 4; k.push(sv('rect', {x, y, width: 168, height: h, fill: '#fff', stroke: D, 'stroke-width': 1.2}), b.map((t, n) => sv('text', {x: x + 7, y: y + 19 + n * 16, 'font-size': 11.5}, t))); if (c) k.push(sv('path', {d: `M172 ${y + h / 2}h13m-5 -4l5 4l-5 4`, stroke: D, fill: 'none', 'stroke-width': 1.2})); }); if (i < 4) k.push(sv('path', {d: `M88 ${y + h}v18m-4 -5l4 5l4 -5`, stroke: D, fill: 'none', 'stroke-width': 1.2})); y += h + 20; });
      pict = pic(360, y - 12, `Flow diagram: ${id} records found, ${v.st} studies included`, sv('rect', {width: 360, height: y - 12, fill: '#fff'}), k); hold.replaceChildren(pict); };
    const save = () => { const s = new XMLSerializer().serializeToString(pict), h = +pict.getAttribute('viewBox').split(' ')[3], src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace('<svg ', `<svg width="1440" height="${h * 4}" `)), im = new Image(), give = (u, n) => { const a = el('a', {href: u, download: n}); document.body.append(a); a.click(); a.remove(); };
      im.onload = () => { try { const c = el('canvas', {width: 1440, height: h * 4}); c.getContext('2d').drawImage(im, 0, 0, 1440, h * 4); give(c.toDataURL('image/png'), 'prisma-flow-diagram.png'); } catch (e) { give(src, 'prisma-flow-diagram.svg'); } }; im.onerror = () => give(src, 'prisma-flow-diagram.svg'); im.src = src; };
    draw(); return ['Make your own flow diagram: change the numbers', el('div', {class: 'two'}, N.map(n => num(n[0], n[1], v[n[0]], x => { v[n[0]] = x; })), num('st', 'Studies included', v.st, x => { v.st = x; })), el('p', {style: 'margin:.8rem 0 0'}, el('b', {}, 'Why full texts were excluded')), el('div', {class: 'rs'}, why.map((w, i) => [el('input', {type: 'text', maxlength: 60, 'aria-label': `Reason ${i + 1}`, placeholder: 'Another reason', value: w[0], oninput: e => { w[0] = e.target.value; draw(); }}), el('input', {type: 'number', min: 0, inputmode: 'numeric', 'aria-label': `Number for reason ${i + 1}`, value: w[1], oninput: e => { w[1] = Math.max(0, Math.round(+e.target.value || 0)); draw(); }})])), note, hold, el('div', {class: 'row'}, el('button', {type: 'button', class: 'main', onclick: save}, 'Save as a picture'))];
  }
};
document.querySelectorAll('.try[data-try]').forEach(box => { const [t, ...k] = TRY[box.dataset.try](box); box.className = 'tr'; add(box, [el('h3', {}, t), k]); });

/* ---------- one answer at a time ---------- */
document.querySelectorAll('.pick').forEach(p => {
  const o = [...p.querySelectorAll('.opt')], bar = el('div', {class: 'names', role: 'group'});
  const show = n => { o.forEach((x, i) => { x.hidden = i !== n; }); [...bar.children].forEach((b, i) => { b.classList.toggle('on', i === n); b.setAttribute('aria-pressed', String(i === n)); }); };
  if (o.length > 7) { const s = el('select', {'aria-label': 'Pick one'}, o.map(x => el('option', {}, x.dataset.name))), at = () => o.forEach((x, i) => { x.hidden = i !== s.selectedIndex; }); s.onchange = at; o[0].before(s); return at(); }
  o.forEach((x, i) => bar.append(el('button', {type: 'button', onclick: () => show(i)}, x.dataset.name))); o[0].before(bar); show(0);
});

/* ---------- the training, one step at a time ---------- */
const nav = document.getElementById('srt-nav'), steps = [...document.querySelectorAll('section.srt')];
if (!nav || steps.length !== 12) return;
const map = document.getElementById('srt-map'), ICON = {Plan: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z', Find: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21', Judge: 'M12 4v16M7 20h10M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z', Combine: 'M4 6h9M4 11h12M8 16l4-2.5 4 2.5-4 2.5zM12 3v18', Tell: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7'};
const PH = [['Plan', 0, 2], ['Find', 2, 6], ['Judge', 6, 8], ['Combine', 8, 10], ['Tell', 10, 12]], icon = n => sv('svg', {viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true'}, sv('path', {d: ICON[n]}));
const OLD = {'define-research-question-and-protocol': 'question', 'develop-search-strategy': 'search', 'import-and-deduplicate-references': 'duplicates', 'screen-titles-and-abstracts': 'screen', 'full-text-review': 'full-text', 'data-extraction': 'extract', 'risk-of-bias-assessment': 'bias', 'assess-heterogeneity-and-subgroup-analyses': 'differences', 'assess-publication-bias': 'differences', 'generate-prisma-flow-diagram': 'report', 'report-results-and-conclusions': 'report'};
const title = s => s.querySelector('h2').textContent.trim(), short = s => title(s).replace(/^\d+\.\s*/, ''), KEY = 'epinava-review-training';
let seen = []; try { seen = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { /* private window */ }
const go = i => { location.hash = i < 0 ? 'start' : steps[i].id; };
steps.forEach((s, i) => s.append(el('div', {class: 'srt-foot'}, el('button', {type: 'button', onclick: () => go(i - 1)}, i ? 'Back' : 'All steps'), el('button', {type: 'button', class: 'main', onclick: () => go(i < 11 ? i + 1 : -1)}, i < 11 ? 'Next: ' + short(steps[i + 1]) : 'Finish'))));
const end = document.getElementById('srt-end'), intro = document.getElementById('srt-intro');
function show(first) {
  const id = decodeURIComponent(location.hash.slice(1)), inside = id && document.getElementById(id), at = steps.findIndex(s => s.id === (OLD[id] || id) || (inside && s.contains(inside))), i = at;
  document.body.classList.add('js-steps'); document.body.classList.toggle('srt-in', i >= 0);
  steps.forEach((s, n) => { s.hidden = n !== i; }); map.hidden = intro.hidden = i >= 0; nav.hidden = i < 0; if (end) end.hidden = i !== 11;
  if (i >= 0) {
    if (!seen.includes(i)) seen.push(i); try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) { /* private window */ }
    const ph = PH.findIndex(p => i < p[2]);
    nav.replaceChildren(el('div', {class: 'ph'}, PH.map((p, n) => el('button', {type: 'button', 'aria-current': n === ph ? 'step' : null, onclick: () => go(p[1])}, icon(p[0]), p[0]))), el('div', {class: 'bar', 'aria-hidden': 'true'}, steps.map((_, n) => el('i', {class: n === i ? 'now' : seen.includes(n) ? 'done' : ''}))), el('div', {class: 'where'}, el('span', {}, `Step ${i + 1} of 12`), el('button', {type: 'button', onclick: () => go(-1)}, 'All steps')));
  } else {
    const next = seen.length ? steps.findIndex((_, n) => !seen.includes(n)) : 0;
    map.replaceChildren(el('p', {}, el('button', {type: 'button', class: 'main', onclick: () => go(Math.max(0, next))}, seen.length && next > 0 ? 'Go on with step ' + (next + 1) : 'Start with step 1')), el('ol', {}, PH.map(p => el('li', {class: 'phase'}, el('span', {class: 'ico'}, icon(p[0])), el('div', {}, el('b', {}, p[0]), steps.slice(p[1], p[2]).map((s, n) => el('a', {href: '#' + s.id, class: seen.includes(p[1] + n) ? 'seen' : ''}, title(s))))))));
  }
  if (!first || (i >= 0)) (i < 0 ? map : nav).scrollIntoView({block: 'start'});
}
addEventListener('hashchange', () => show()); show(true);
})();
