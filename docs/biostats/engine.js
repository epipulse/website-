/* Biostatistics step by step: the lesson engine.
   A lesson = when and why + formula + a worked example you reveal step by step + "Your turn" problems (easy, medium, hard)
   made up fresh each time, where you type every in-between value and are checked as you go. Progress stays on this device.
   Lessons register with Bio.lesson({...}); a page shows them with <div class="bio" data-bio="id1,id2"></div>. */
(function () {
  'use strict';
  const L = {}, KEY = 'epinava-bio';
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  // ---- helpers the lessons use to write maths in plain HTML ----
  function fmt(x, dp = 2) {
    if (typeof x !== 'number') return String(x);
    if (!isFinite(x)) return x > 0 ? '∞' : '−∞';
    const v = Math.abs(x) < 1e-12 ? 0 : x, s = v.toFixed(dp);
    return (v < 0 ? '−' + s.slice(1) : s);
  }
  const fr = (n, d) => `<span class="fr"><span>${n}</span><span>${d}</span></span>`;
  const sq = x => `√<span class="sqv">${x}</span>`;
  const mat = (M, dp = 2) => `<span class="mat"><table>${M.map(r => `<tr>${r.map(v => `<td>${typeof v === 'number' ? fmt(v, Number.isInteger(v) ? 0 : dp) : v}</td>`).join('')}</tr>`).join('')}</table></span>`;
  const table = (head, rows, cls = '') => `<div class="bio-tw"><table class="bio-tab ${cls}">${head ? `<thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const list = a => a.join(', ');
  const n0 = x => fmt(x, Number.isInteger(x) ? 0 : 2);
  // seeded random numbers, so a problem can be shown again by its number
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const int = (rnd, lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
  function ints(rnd, n, m, s, lo = -Infinity, hi = Infinity) {     // n whole numbers roughly normal around m
    return Array.from({length: n}, () => { let z = 0; for (let i = 0; i < 6; i++) z += rnd(); z = (z - 3) * Math.SQRT2; return Math.min(hi, Math.max(lo, Math.round(m + s * z))); });
  }
  const store = v => { try { if (v === undefined) return JSON.parse(localStorage.getItem(KEY) || '{}'); localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) { return {}; } };
  function parse(s) {             // a number, or simple arithmetic such as 12/5 or (3+4)*2
    s = String(s).replace(/,/g, '').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').trim();
    if (!s || !/^[\d\s.+\-*/()eE]+$/.test(s)) return NaN;
    try { const v = Function('"use strict";return (' + s + ')')(); return typeof v === 'number' ? v : NaN; } catch (_) { return NaN; }
  }
  const close = (x, st) => (st.alt != null && near(x, st, st.alt)) || near(x, st, st.a);
  const near = (x, st, v) => { const tol = st.tol != null ? st.tol : Math.max(1.01 * Math.pow(10, -(st.dp == null ? 2 : st.dp)), 0.015 * Math.abs(v)); return Math.abs(x - v) <= tol; };

  // ---- one lesson ----
  function lesson(def) { L[def.id] = def; }
  const LEVELS = [['e', 'Easy'], ['m', 'Medium'], ['h', 'Hard']];
  function render(def, host) {
    const sec = document.createElement('section');
    sec.className = 'bio-l'; sec.id = def.id;
    const done = store()[def.id] || {};
    sec.innerHTML = `<h2>${def.title}</h2>${def.lead ? `<p class="bio-lead">${def.lead}</p>` : ''}
      <div class="bio-when">${(def.when || []).map(([h, t]) => `<div><b>${h}</b><p>${t}</p></div>`).join('')}</div>
      ${def.formula ? `<div class="bio-f"><span class="bio-k">Formula</span>${def.formula}</div>` : ''}
      <div class="bio-extra"></div>
      ${def.gen ? `<div class="bio-box bio-ex"><div class="bio-bh"><span class="bio-k">Worked example</span></div><div class="bio-body"></div></div>
      <div class="bio-box bio-try"><div class="bio-bh"><span class="bio-k">Your turn</span><span class="bio-lv">${LEVELS.map(([k, t]) => `<button type="button" data-lv="${k}">${t}<small>${done[k] ? ' ✓' + done[k] : ''}</small></button>`).join('')}</span></div><div class="bio-body"></div></div>` : ''}
      ${def.note ? `<div class="bio-note">${def.note}</div>` : ''}`;
    host.append(sec);
    if (def.extra) def.extra($('.bio-extra', sec), {fmt, fr, sq, mat, table});
    if (!def.gen) return;
    // worked example: fixed numbers, revealed one step at a time
    const ex = def.gen('e', rng(def.seed || 7)), exb = $('.bio-ex .bio-body', sec);
    exb.innerHTML = `<div class="bio-p">${ex.intro}</div><ol class="bio-steps">${ex.steps.map((s, i) => `<li class="bio-s" hidden><div class="bio-q">${s.q}</div><div class="bio-w">${s.show || ''}${s.a != null && typeof s.a === 'number' ? ` <b class="bio-v">= ${fmt(s.a, s.dp == null ? 2 : s.dp)}</b>` : s.choice ? ` <b class="bio-v">${s.choice[s.ans]}</b>` : ''}</div>${s.why ? `<div class="bio-why">${s.why}</div>` : ''}</li>`).join('')}</ol>
      ${ex.end ? `<div class="bio-end" hidden>${ex.end}</div>` : ''}<div class="bio-act"><button type="button" class="bio-next">Next step ▸</button><button type="button" class="bio-all ghost">Show all</button></div>`;
    let shown = 0;
    const reveal = all => { const li = exb.querySelectorAll('.bio-s'); do { if (shown < li.length) li[shown++].hidden = false; } while (all && shown < li.length); if (shown >= li.length) { const e = $('.bio-end', exb); if (e) e.hidden = false; $('.bio-next', exb).disabled = true; $('.bio-all', exb).disabled = true; } };
    $('.bio-next', exb).onclick = () => reveal(false); $('.bio-all', exb).onclick = () => reveal(true);
    // your turn
    const tb = $('.bio-try .bio-body', sec); let level = 'e', seed = 0;
    const lvBtns = sec.querySelectorAll('[data-lv]');
    function fresh(lv) {
      level = lv || level; seed = Math.floor(Math.random() * 1e6);
      lvBtns.forEach(b => b.classList.toggle('on', b.dataset.lv === level));
      const P = def.gen(level, rng(seed)); let at = 0, clean = true;
      tb.innerHTML = `<div class="bio-p">${P.intro}</div><ol class="bio-steps">${P.steps.map((s, i) => `<li class="bio-s" data-i="${i}"${i ? ' hidden' : ''}><div class="bio-q">${s.q}</div>
        <div class="bio-in">${s.choice ? s.choice.map((c, k) => `<button type="button" class="bio-c" data-k="${k}">${c}</button>`).join('') : `<input type="text" inputmode="decimal" autocomplete="off" aria-label="Your answer"${s.dp != null ? ` placeholder="${s.dp} decimal place${s.dp === 1 ? '' : 's'}"` : ''}><button type="button" class="bio-check">Check</button>`}<button type="button" class="bio-show ghost">Show me</button></div>
        <div class="bio-fb" aria-live="polite"></div><div class="bio-w" hidden>${s.show || ''}${typeof s.a === 'number' ? ` <b class="bio-v">= ${fmt(s.a, s.dp == null ? 2 : s.dp)}</b>` : ''}${s.choice ? ` <b class="bio-v">${s.choice[s.ans]}</b>` : ''}${s.why ? `<div class="bio-why">${s.why}</div>` : ''}</div></li>`).join('')}</ol>
        <div class="bio-end" hidden>${P.end || ''}</div><div class="bio-act"><button type="button" class="bio-new">New problem ↻</button><span class="bio-pn">Problem ${level.toUpperCase()}-${seed}</span></div>`;
      const next = () => {
        at++; const li = tb.querySelectorAll('.bio-s');
        if (at < li.length) { li[at].hidden = false; const f = $('input,button.bio-c', li[at]); if (f && document.activeElement && document.activeElement.closest('.bio-try') ) f.focus({preventScroll: true}); }
        else { $('.bio-end', tb).hidden = false; const all = store(), me = all[def.id] || {}; me[level] = (me[level] || 0) + 1; if (clean) me[level + 'c'] = (me[level + 'c'] || 0) + 1; all[def.id] = me; store(all);
          const b = sec.querySelector(`[data-lv="${level}"] small`); if (b) b.textContent = ' ✓' + me[level];
          $('.bio-end', tb).insertAdjacentHTML('afterbegin', `<p class="bio-done">${clean ? '🎉 All steps right on your own!' : '✓ Done. Try another one without “Show me”.'}</p>`); }
      };
      const finish = (li, ok, msg) => { const s = P.steps[li.dataset.i]; $('.bio-w', li).hidden = false; li.classList.add(ok ? 'ok' : 'seen'); li.querySelectorAll('input,button').forEach(b => b.disabled = true); $('.bio-fb', li).innerHTML = msg; next(); };
      tb.onclick = e => {
        const li = e.target.closest('.bio-s'); if (!li) { if (e.target.closest('.bio-new')) fresh(); return; }
        const s = P.steps[li.dataset.i], fb = $('.bio-fb', li);
        if (e.target.closest('.bio-show')) { clean = false; return finish(li, false, '<span class="no">Here is the working. Read it, then carry on.</span>'); }
        if (e.target.closest('.bio-c')) { const k = +e.target.closest('.bio-c').dataset.k; if (k === s.ans) return finish(li, true, '<span class="yes">✓ Right.</span>'); clean = false; e.target.closest('.bio-c').classList.add('wrong'); fb.innerHTML = `<span class="no">Not this one.</span> ${s.hint || ''}`; return; }
        if (e.target.closest('.bio-check')) check(li);
      };
      tb.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('.bio-s input')) check(e.target.closest('.bio-s')); };
      function check(li) {
        const s = P.steps[li.dataset.i], inp = $('input', li), x = parse(inp.value), fb = $('.bio-fb', li);
        if (isNaN(x)) { fb.innerHTML = '<span class="no">Type a number (you can type a sum such as 12/5).</span>'; return; }
        if (close(x, s)) return finish(li, true, '<span class="yes">✓ Right.</span>');
        clean = false; li.dataset.tries = (+li.dataset.tries || 0) + 1;
        fb.innerHTML = `<span class="no">Not yet.</span> ${s.hint || 'Check your working.'}${+li.dataset.tries > 1 ? ' Or tap <b>Show me</b>.' : ''}`;
        inp.select();
      }
    }
    lvBtns.forEach(b => b.onclick = () => fresh(b.dataset.lv));
    fresh('e');
  }
  function mount() {
    document.querySelectorAll('.bio[data-bio]').forEach(host => {
      if (host.dataset.done) return; host.dataset.done = 1;
      host.dataset.bio.split(',').map(s => s.trim()).filter(Boolean).forEach(id => { if (L[id]) render(L[id], host); else host.insertAdjacentHTML('beforeend', `<p>Lesson ${esc(id)} is missing.</p>`); });
    });
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 50); }
  }
  // shared steps: a value read from a table, and the decision
  const crit = (q, a, where) => ({q, a, dp: 3, tol: 0.02, show: `Read it from the <a href="biostats-tables.html#${where}" target="_blank" rel="noopener">${where === 'z' ? 'z' : where === 't' ? 't' : where === 'chi' ? 'chi-square' : 'F'} table</a>.`, hint: 'Find the row for your degrees of freedom and the column for α = 0.05.'});
  const decide = (stat, c, name) => ({q: 'Decision at α = 0.05', choice: ['Reject H₀: significant', 'Do not reject H₀: not significant'], ans: Math.abs(stat) > c ? 0 : 1,
    why: `|${name}| = ${fmt(Math.abs(stat), 3)} is ${Math.abs(stat) > c ? 'bigger' : 'smaller'} than the critical value ${fmt(c, 3)}, so ${Math.abs(stat) > c ? 'a result this far from H₀ would be rare (p < 0.05) if H₀ were true.' : 'a result like this could easily happen by chance (p ≥ 0.05) if H₀ were true.'}`,
    hint: 'Compare the size of your test value with the critical value: bigger means reject H₀.'});
  // keep made-up numbers away from the edge, so rounding never flips the decision
  const clear = (stat, c) => Math.abs(Math.abs(stat) / c - 1) > 0.06;
  window.Bio = {crit, decide, clear, lesson, mount, lessons: L, progress: () => store(), fmt, fr, sq, mat, table, list, n0, rng, int, pick, ints, esc, parse};
  document.addEventListener('DOMContentLoaded', mount);
})();
