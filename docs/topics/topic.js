/* Textbook courses (Epidemiology after Gordis, SPM after Park): draws a chapter from data/topics/<id>.json in the book's
   heading order, with flip cards, put-in-order and matching activities, quizzes, embedded calculation lessons, and a
   sidebar with the latest reviewed news on the chapter's topics. Content is written in our own words. Progress stays on this device. */
(function () {
  'use strict';
  const KEY = 'epinava-topics';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const rich = s => esc(s).replace(/&lt;(\/?)(b|i|sub|sup)&gt;/g, '<$1$2>');      // only these tags are allowed in the content
  const store = v => { try { if (v === undefined) return JSON.parse(localStorage.getItem(KEY) || '{}'); localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) { return {}; } };
  const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  function section(s, i, chap) {
    const done = (store()[chap] || {})[s.id];
    const el = document.createElement('section');
    el.className = 'tp-s' + (done ? ' done' : ''); el.id = s.id; el.dataset.words = (s.h + ' ' + (s.intro || '') + ' ' + (s.points || []).join(' ')).toLowerCase();
    el.innerHTML = `<button type="button" class="tp-h" aria-expanded="false"><span class="tp-n">${i + 1}</span><span class="tp-t">${rich(s.h)}</span><span class="tp-tick" aria-label="${done ? 'Done' : 'Not done yet'}">${done ? '✓' : ''}</span></button><div class="tp-b" hidden></div>`;
    el.querySelector('.tp-h').addEventListener('click', () => { const b = el.querySelector('.tp-b'), open = b.hidden; if (open && !b.dataset.built) build(s, b, chap, el); b.hidden = !open; el.querySelector('.tp-h').setAttribute('aria-expanded', String(open)); if (open) { history.replaceState(null, '', '#' + s.id); window.TopicNews && TopicNews.focus(s.h); } });
    return el;
  }
  function build(s, b, chap, el) {
    b.dataset.built = 1;
    let h = '';
    if (s.intro) h += `<p class="tp-intro">${rich(s.intro)}</p>`;
    if (s.points && s.points.length) h += `<ul class="tp-pts">${s.points.map(p => `<li>${rich(p)}</li>`).join('')}</ul>`;
    if (s.table && s.table.rows) h += `<div class="bio-tw"><table class="bio-tab tp-tab">${s.table.head ? `<thead><tr>${s.table.head.map(x => `<th>${rich(x)}</th>`).join('')}</tr></thead>` : ''}<tbody>${s.table.rows.map(r => `<tr>${r.map(x => `<td>${rich(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    if (s.cards && s.cards.length) h += `<div class="tp-k">Tap a card to turn it over</div><div class="tp-cards">${s.cards.map(c => `<button type="button" class="tp-card"><span class="f">${rich(c.f)}</span><span class="bk">${rich(c.b)}</span></button>`).join('')}</div>`;
    if (s.order && s.order.items) h += `<div class="tp-act tp-order"><div class="tp-k">${rich(s.order.q || 'Put these in order')}</div><p class="tp-hint">Tap the steps in the right order.</p><div class="tp-pool">${shuffle(s.order.items.map((t, k) => [t, k])).map(([t, k]) => `<button type="button" data-k="${k}">${rich(t)}</button>`).join('')}</div><ol class="tp-got"></ol><div class="tp-fb"></div><button type="button" class="ghost tp-reset">Start again</button></div>`;
    if (s.match && s.match.pairs) h += `<div class="tp-act tp-match"><div class="tp-k">${rich(s.match.q || 'Match the pairs')}</div><p class="tp-hint">Tap an item on the left, then its partner on the right.</p><div class="tp-mcols"><div>${s.match.pairs.map((p, k) => `<button type="button" data-l="${k}">${rich(p[0])}</button>`).join('')}</div><div>${shuffle(s.match.pairs.map((p, k) => [p[1], k])).map(([t, k]) => `<button type="button" data-r="${k}">${rich(t)}</button>`).join('')}</div></div><div class="tp-fb"></div></div>`;
    if (s.lesson && window.Bio && Bio.lessons[s.lesson]) { const first = lessonHome[s.lesson];
      h += first && first !== s.id ? `<p><a class="tp-tool" href="#${esc(first)}" data-go="${esc(first)}">Practise the calculation: ${esc(Bio.lessons[s.lesson].title)} →</a></p>` : `<div class="bio" data-bio="${esc(s.lesson)}"></div>`; }
    if (s.tool && s.tool.href && /^[\w-]+\.html(#[\w-]+)?$/.test(s.tool.href)) h += `<p><a class="tp-tool" href="${esc(s.tool.href)}">${esc(s.tool.text || 'Open the tool')} →</a></p>`;
    if (s.quiz && s.quiz.length) h += `<div class="tp-quiz"><div class="tp-k">Check yourself</div>${s.quiz.map((q, k) => `<div class="tp-q" data-q="${k}"><p><b>${k + 1}.</b> ${rich(q.q)}</p><div class="tp-opts">${q.o.map((o, j) => `<button type="button" data-j="${j}">${rich(o)}</button>`).join('')}</div><div class="tp-why" hidden>${rich(q.why || '')}</div></div>`).join('')}</div>`;
    h += `<p class="tp-foot"><button type="button" class="ghost tp-done">${(store()[chap] || {})[s.id] ? '✓ Done' : 'Mark as done'}</button></p>`;
    b.innerHTML = h;
    if (s.lesson && window.Bio) Bio.mount();
    const mark = () => { const all = store(); all[chap] = all[chap] || {}; all[chap][s.id] = 1; store(all); el.classList.add('done'); el.querySelector('.tp-tick').textContent = '✓'; b.querySelector('.tp-done').textContent = '✓ Done'; progress(); };
    b.addEventListener('click', e => {
      const t = e.target.closest('button, a[data-go]'); if (!t) return;
      if (t.classList.contains('tp-card')) return t.classList.toggle('flip');
      if (t.classList.contains('tp-done')) return mark();
      if (t.dataset.go) { e.preventDefault(); return openAt(t.dataset.go); }
      const q = t.closest('.tp-q');
      if (q && t.dataset.j != null) { const Q = s.quiz[+q.dataset.q]; if (q.dataset.ok) return; const ok = +t.dataset.j === Q.a; t.classList.add(ok ? 'right' : 'wrong'); if (ok) { q.dataset.ok = 1; q.querySelector('.tp-why').hidden = false; q.querySelectorAll('button').forEach(x => x.disabled = true); if ([...b.querySelectorAll('.tp-q')].every(x => x.dataset.ok)) mark(); } else q.dataset.miss = 1; return; }
      const ord = t.closest('.tp-order');
      if (ord) { if (t.classList.contains('tp-reset')) { ord.querySelector('.tp-got').innerHTML = ''; ord.querySelectorAll('.tp-pool button').forEach(x => { x.disabled = false; x.classList.remove('wrong'); }); ord.querySelector('.tp-fb').textContent = ''; return; }
        const got = ord.querySelector('.tp-got'), next = got.children.length;
        if (+t.dataset.k === next) { t.disabled = true; got.insertAdjacentHTML('beforeend', `<li>${t.innerHTML}</li>`); ord.querySelectorAll('.tp-pool button').forEach(x => x.classList.remove('wrong')); if (next + 1 === s.order.items.length) ord.querySelector('.tp-fb').innerHTML = '<span class="yes">✓ All in order!</span>'; }
        else { t.classList.add('wrong'); ord.querySelector('.tp-fb').innerHTML = '<span class="no">Not next. Think about what has to happen first.</span>'; }
        return; }
      const mt = t.closest('.tp-match');
      if (mt) { if (t.dataset.l != null) { mt.querySelectorAll('[data-l]').forEach(x => x.classList.remove('sel')); t.classList.add('sel'); return; }
        const sel = mt.querySelector('[data-l].sel'); if (!sel) { mt.querySelector('.tp-fb').innerHTML = '<span class="no">First tap an item on the left.</span>'; return; }
        if (sel.dataset.l === t.dataset.r) { sel.disabled = t.disabled = true; sel.classList.remove('sel'); sel.classList.add('right'); t.classList.add('right'); mt.querySelector('.tp-fb').innerHTML = mt.querySelectorAll('[data-l]:not(:disabled)').length ? '<span class="yes">✓ Pair found.</span>' : '<span class="yes">✓ All matched!</span>'; }
        else { t.classList.add('wrong'); setTimeout(() => t.classList.remove('wrong'), 600); mt.querySelector('.tp-fb').innerHTML = '<span class="no">Not a pair. Try again.</span>'; } }
    });
  }
  let chapKey = '', total = 0; const lessonHome = {};   // each practice lesson is shown once per chapter; later sections link back to it
  function progress() { const d = Object.keys(store()[chapKey] || {}).length, el = document.querySelector('.tp-prog'); if (el) el.innerHTML = `<span style="width:${total ? 100 * d / total : 0}%"></span><b>${d} of ${total} sections done</b>`; }

  async function mount(host) {
    const ids = host.dataset.topic.split(',').map(s => s.trim()); chapKey = ids[0].replace(/[ab]$/, '');
    const parts = await Promise.all(ids.map(id => fetch(`data/topics/${id}.json?v=1`, {cache: 'no-cache'}).then(r => r.ok ? r.json() : null).catch(() => null)));
    const ok = parts.filter(Boolean); if (!ok.length) { host.innerHTML = '<p>This chapter is being written. Please check back soon.</p>'; return; }
    const secs = []; ok.forEach(p => { if (ok.length > 1 && p.part) secs.push({part: p.part}); (p.sections || []).forEach(s => secs.push(s)); });
    total = secs.filter(s => !s.part).length; secs.forEach(s => { if (s.lesson && !lessonHome[s.lesson]) lessonHome[s.lesson] = s.id; });
    host.innerHTML = `<div class="tp-top"><div class="tp-prog"></div><input type="search" class="tp-find" placeholder="Search this chapter" aria-label="Search this chapter"><div class="tp-btns"><button type="button" class="ghost tp-openall">Open all</button></div></div><nav class="tp-map" aria-label="Sections"></nav><div class="tp-list"></div><p class="tp-src">${ok.map(p => esc(p.ref || '')).filter(Boolean).join(' ')}</p>`;
    const list = host.querySelector('.tp-list'), map = host.querySelector('.tp-map'); let n = 0;
    secs.forEach(s => { if (s.part) { list.insertAdjacentHTML('beforeend', `<h2 class="tp-part">${esc(s.part)}</h2>`); map.insertAdjacentHTML('beforeend', `<span class="tp-mp">${esc(s.part)}</span>`); return; }
      list.append(section(s, n, chapKey)); map.insertAdjacentHTML('beforeend', `<a href="#${esc(s.id)}" data-go="${esc(s.id)}">${n + 1}. ${rich(s.h)}</a>`); n++; });
    progress();
    map.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); openAt(a.dataset.go); });
    host.querySelector('.tp-find').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); list.querySelectorAll('.tp-s').forEach(s => { s.hidden = q && !s.dataset.words.includes(q); }); });
    host.querySelector('.tp-openall').addEventListener('click', e => { const open = e.target.textContent === 'Open all'; list.querySelectorAll('.tp-s').forEach(s => { const b = s.querySelector('.tp-b'); if (b.hidden === open) s.querySelector('.tp-h').click(); }); e.target.textContent = open ? 'Close all' : 'Open all'; });
    if (location.hash) { const h = decodeURIComponent(location.hash.slice(1)); openAt(h); setTimeout(() => { const el = document.getElementById(h); el && el.scrollIntoView({block: 'start'}); }, 400); }
    window.TopicNews && TopicNews.init(ok.flatMap(p => p.news || []));
  }
  function openAt(id) { const s = document.getElementById(id); if (!s || !s.classList.contains('tp-s')) return; if (s.querySelector('.tp-b').hidden) s.querySelector('.tp-h').click(); s.scrollIntoView({behavior: 'smooth', block: 'start'}); }
  document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('[data-topic]').forEach(mount));

  // ---------- latest news on the chapter's topics (reviewed cards only, as on the news page) ----------
  window.TopicNews = (function () {
    let items = null, words = [], box;
    const STOP = new Set('medicine medical health healthy disease diseases public india indian national programme programmes care concept concepts principles introduction other some their with from more general control prevention measures methods community social world'.split(' '));
    const when = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata'}); };
    const hit = (it, w) => { const t = ((it.title || '') + ' ' + (it.summary || '')).toLowerCase(); return w.filter(k => k && new RegExp('\\b' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(t)).length; };
    async function load() {
      if (items) return items;
      try {
        const data = await fetch('data/news.json', {cache: 'no-cache'}).then(r => r.json()), old = await fetch('data/policy.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : {}).catch(() => ({}));
        const have = new Set((data.items || []).map(it => it.title)), all = (data.items || []).concat((old.items || []).filter(it => !have.has(it.title)));
        items = window.EpinavaDecisions ? await EpinavaDecisions.applyNews(all) : all.filter(it => it.checked);
      } catch (_) { items = []; }
      return items;
    }
    async function draw(extra) {
      box = box || document.querySelector('.tp-news'); if (!box) return;
      const list = await load(), w = words.concat(extra || []);
      const scored = list.map(it => [hit(it, w) + (extra ? 2 * hit(it, extra) : 0), it]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0] || String(b[1].date).localeCompare(String(a[1].date))).slice(0, 8);
      box.querySelector('.tp-nl').innerHTML = scored.length ? scored.map(([, it]) => `<li><a href="${esc(it.link)}" target="_blank" rel="noopener">${esc(it.title)}</a><span>${esc(it.source || '')}${it.date ? ' · ' + when(it.date) : ''}</span></li>`).join('') : '<li class="none">No recent reviewed news on this chapter\'s topics. New stories appear here as they are added.</li>';
    }
    return {init: w => { words = [...new Set(w.map(s => String(s).toLowerCase()))]; draw(); }, focus: h => draw(String(h).toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length > 3 && !STOP.has(x)))};
  })();
})();
