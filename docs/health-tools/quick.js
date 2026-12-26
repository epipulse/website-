/* Fast entry on a phone, the answer bar, the full-screen view for the patient, and sharing.
   Used by the growth and SES pages and by the phone app (calc/). Nothing entered here is stored or sent to the site. */
(function () {
  'use strict';
  const T = window.HealthTools, { h, fill, clear, add } = T;
  const APP = 'https://epinava.org/calc/';

  // Keep the answer bar above the phone's keyboard
  const vp = document.querySelector('meta[name=viewport]');
  if (vp && !/interactive-widget/.test(vp.content)) vp.content += ', interactive-widget=resizes-content';

  // The box being typed in must not sit behind the answer bar when the keyboard opens
  function keepClear() {
    const el = document.activeElement, panel = el && el.closest && el.closest('.ht-panel'), bar = panel && panel.querySelector('.ht-bar-fixed');
    if (!bar || bar.hidden || !/^(INPUT|SELECT)$/.test(el.tagName)) return;
    const over = el.getBoundingClientRect().bottom + 14 - (innerHeight - bar.offsetHeight - 10);
    if (over > 0) scrollBy(0, over);
  }
  addEventListener('resize', () => setTimeout(keepClear, 60));
  document.addEventListener('focusin', () => setTimeout(keepClear, 60));

  // ---- entry ----
  // One tap instead of a list. opts: [[value, label], ...]. The answer has .value and .set(v).
  function segment(label, opts, value, onpick) {
    const btns = opts.map((o) => h('button', { type: 'button', role: 'radio', onclick: () => { el.set(o[0]); if (onpick) onpick(o[0]); }, onkeydown: (e) => {
      const step = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      const j = (opts.indexOf(o) + step + opts.length) % opts.length; btns[j].focus(); el.set(opts[j][0]); if (onpick) onpick(opts[j][0], true);
    } }, o[1]));
    const el = h('div', { class: 'ht-seg', role: 'radiogroup', 'aria-label': label }, btns);
    el.set = (v) => { el.value = v; btns.forEach((b, i) => { const on = opts[i][0] === v; b.setAttribute('aria-checked', on); b.tabIndex = on || (!i && !opts.some((o) => o[0] === v)) ? 0 : -1; }); };
    el.set(value);
    return el;
  }

  // Day, month and year on the number pad. The next box opens by itself, and ondone runs when the year is in.
  function dateBoxes(label, onchange, ondone) {
    const mk = (name, len, ph) => h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: len, placeholder: ph, 'aria-label': label + ', ' + name, enterkeyhint: 'next' });
    const d = mk('day', 2, 'DD'), m = mk('month', 2, 'MM'), y = mk('year', 4, 'YYYY'), boxes = [d, m, y], said = h('small', { 'aria-live': 'polite' });
    const year = () => { const v = y.value; if (v.length !== 2) return v; const now = new Date().getFullYear(), c = 2000 + +v; return String(c > now ? c - 100 : c); };
    const el = h('div', { class: 'ht-field' }, h('span', { class: 'ht-label' }, label), h('div', { class: 'ht-date' }, boxes), said);
    el.text = () => (d.value && m.value && year().length === 4 ? year() + '-' + m.value.padStart(2, '0') + '-' + d.value.padStart(2, '0') : '');
    el.empty = () => !d.value && !m.value && !y.value;
    el.say = (t, bad) => { said.textContent = t || ''; said.className = bad ? 'ht-warn' : ''; };
    el.clear = () => { boxes.forEach((b) => { b.value = ''; }); el.say(''); };
    el.setText = (iso) => { const p = iso.split('-'); y.value = p[0]; m.value = p[1]; d.value = p[2]; };
    el.start = () => d.focus();
    boxes.forEach((b, i) => {
      b.addEventListener('focus', () => b.select());
      b.addEventListener('input', () => {
        const whole = T.dayNumber(b.value) !== null && b.value.length > 7;
        if (!whole) b.value = b.value.replace(/\D/g, '');
        const n = b.value.length, next = i === 0 ? n === 2 || +b.value > 3 : i === 1 ? n === 2 || +b.value > 1 : n === 4;
        onchange();
        if (next && document.activeElement === b) { if (i < 2) boxes[i + 1].focus(); else if (el.ok()) ondone(); }
      });
      b.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !b.value && i) { e.preventDefault(); boxes[i - 1].focus(); }
        else if (/^[ /.\-]$/.test(e.key) && b.value && i < 2) { e.preventDefault(); boxes[i + 1].focus(); }
        else if (e.key === 'Enter') { e.preventDefault(); if (i < 2) boxes[i + 1].focus(); else if (el.ok()) ondone(); }
      });
      b.addEventListener('paste', (e) => {
        const t = (e.clipboardData && e.clipboardData.getData('text')) || '', n = T.dayNumber(t);
        if (n === null) return;
        e.preventDefault(); el.setText(new Date(n * 864e5).toISOString().slice(0, 10)); onchange(); if (el.ok()) ondone();
      });
    });
    el.ok = () => T.dayNumber(el.text()) !== null;
    return el;
  }

  // The Next key on the number pad goes to the next box. On the last one it closes the keyboard.
  function chain(inputs, last) {
    inputs.forEach((b, i) => {
      b.setAttribute('enterkeyhint', i < inputs.length - 1 ? 'next' : 'done');
      b.addEventListener('focus', () => { if (b.select) b.select(); });
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const n = inputs.slice(i + 1).find((x) => x.offsetParent);
        if (n) n.focus(); else { b.blur(); if (last) last(); }
      });
    });
  }

  /* Questions answered with one tap each. A finished question folds up and the next one opens.
     items: [{ id, name, opts: [[value, label], ...], many, skip }], ans is filled in place. skip() true: not asked. */
  function questions(items, ans, onchange, ondone) {
    let open = 0;
    const el = h('div', { class: 'ht-qs' });
    const left = (it) => !(it.skip && it.skip()) && (it.many ? !it.seen : ans[it.id] === null || ans[it.id] === undefined);
    function next(i) {
      let j = items.findIndex((it, k) => k > i && left(it));
      if (j < 0) j = items.findIndex(left);
      open = j; draw();
      if (j < 0) { if (ondone) ondone(); return; }
      const box = el.children[j];
      box.querySelector('.ht-q').focus({ preventScroll: true });
      box.scrollIntoView({ block: 'nearest' });
    }
    function draw() {
      fill(el, items.map((it, i) => {
        if (it.skip && it.skip()) return h('section', { hidden: true });
        const chosen = it.many ? it.opts.filter((o) => ans[it.id].indexOf(o[0]) >= 0).map((o) => o[1]).join(', ') || (it.seen ? 'None' : '') : left(it) ? '' : it.opts.find((o) => o[0] === ans[it.id])[1];
        const on = i === open, id = 'q' + it.id;
        return h('section', { class: 'ht-qbox' + (on ? ' on' : '') },
          h('button', { type: 'button', class: 'ht-q', 'aria-expanded': on, onclick: () => { open = on ? -1 : i; draw(); } }, h('span', { id }, it.name), h('b', {}, chosen || (on ? '' : 'Choose'))),
          on ? h('div', { class: 'ht-opts' + (it.many ? ' many' : ''), role: it.many ? 'group' : 'radiogroup', 'aria-labelledby': id }, it.many ? [
            it.opts.map((o) => h('label', { class: 'ht-check' }, h('input', { type: 'checkbox', checked: ans[it.id].indexOf(o[0]) >= 0, onchange: (e) => { const a = ans[it.id], k = a.indexOf(o[0]); if (e.target.checked) a.push(o[0]); else if (k >= 0) a.splice(k, 1); onchange(); } }), ' ' + o[1])),
            h('button', { type: 'button', class: 'ht-main', onclick: () => { it.seen = true; onchange(); next(i); } }, 'Next')
          ] : it.opts.map((o) => h('button', { type: 'button', role: 'radio', 'aria-checked': ans[it.id] === o[0], onclick: () => { ans[it.id] = o[0]; onchange(); next(i); } }, o[1]))) : null);
      }));
    }
    el.redraw = (i) => { open = i; draw(); };
    el.reset = () => { items.forEach((it) => { ans[it.id] = it.many ? [] : null; it.seen = false; }); open = 0; draw(); };
    el.reset();
    return el;
  }

  // What is typed or chosen on the screen now: [[label, value]], visible fields only (not the other tab, not the bar)
  function inputsOf(root) {
    const out = [], seen = (el) => el.getClientRects().length > 0 && !el.closest('.ht-bar-fixed');
    const labelOf = (i) => (i.getAttribute('aria-label') || (i.labels && i.labels[0] && i.labels[0].textContent) || (i.closest('label') && i.closest('label').textContent) || (i.closest('.ht-field') && (i.closest('.ht-field').querySelector('.ht-label') || {}).textContent) || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    root.querySelectorAll('.ht-seg, input, select, textarea').forEach((i) => {
      if (!seen(i)) return;
      if (i.classList.contains('ht-seg')) { const on = i.querySelector('[aria-checked="true"]'); out.push([i.getAttribute('aria-label') || 'Choice', on ? on.textContent.trim() : '']); return; }
      if (/^(file|search|hidden|button|submit)$/.test(i.type) || (i.type === 'radio' && !i.checked)) return;
      const label = labelOf(i); if (!label) return;
      out.push([label, i.type === 'checkbox' ? (i.checked ? 'Yes' : 'No') : i.tagName === 'SELECT' ? ((i.selectedOptions[0] || {}).textContent || '').trim() : i.value]);
    });
    return out;
  }

  // ---- the survey list: who is in it, download, clear ----
  function surveySheet(tool) {
    const S = T.survey, body = h('div');
    function draw() {
      const l = S.list(tool), n = l.rows.length, left = n - (l.saved || 0);
      const val = (r, k) => { const c = r.find((x) => x[0] === k); return c ? c[1] : ''; };
      fill(body, h('h2', {}, 'Survey: ' + (l.name || tool)),
        h('p', { class: left ? 'ht-warn' : 'ht-note' }, n ? n + (n === 1 ? ' person' : ' people') + (left ? ', ' + left + ' not downloaded yet. Download before you clear the list or change phones.' : ', all downloaded.') : 'No one yet. After each person, press + Survey on the answer bar.'),
        n ? h('ol', { class: 'ht-slist' }, l.rows.map((r, i) => h('li', {}, h('span', {}, val(r, 'Date') + ' ' + val(r, 'Time') + ' \u00B7 ' + r.filter((c) => !/^(Date|Time)$/.test(c[0])).slice(0, 3).map((c) => c[1]).join(' \u00B7 ')),
          h('button', { type: 'button', class: 'ht-link', 'aria-label': 'Remove person ' + (i + 1), onclick: () => { if (confirm('Remove this person from the survey?')) { S.remove(tool, i); draw(); } } }, 'Remove')))) : null,
        h('div', { class: 'ht-actions' },
          h('button', { type: 'button', class: 'ht-main', disabled: !n, onclick: () => S.download(tool).then(draw) }, 'Download CSV'),
          h('button', { type: 'button', disabled: !n, onclick: () => {
            const l2 = S.list(tool), left2 = l2.rows.length - (l2.saved || 0);
            if (left2 && !confirm(left2 + ' people are not downloaded. Clearing deletes them from this phone for good. Clear anyway?')) return;
            if (!left2 && !confirm('Clear the list? You have downloaded it.')) return;
            S.clear(tool); draw();
          } }, 'Clear the list'),
          h('button', { type: 'button', onclick: () => d.close() }, 'Close')),
        h('p', { class: 'ht-note' }, 'The list is kept only on this phone or computer, and is not sent to Epinava. It stays after a reload, until you clear it.'));
    }
    const d = dialog('ht-survey', 'Survey list', body); draw();
  }

  // ---- the answer, always in view ----
  // set({ big, small, tone, report }) or set(null, 'what is still needed')
  function answerBar(goTo) {
    const words = h('button', { type: 'button', class: 'ht-says', onclick: () => { if (document.activeElement) document.activeElement.blur(); setTimeout(goTo, 60); } });
    const live = h('span', { class: 'ht-hidden', 'aria-live': 'polite' });
    const show = h('button', { type: 'button', class: 'ht-main' }, 'Show'), share = h('button', { type: 'button' }, 'Share');
    // survey mode (switched on in Help): add this person to the calculator's list; the list itself opens from the line above
    const addS = h('button', { type: 'button', class: 'ht-sadd', hidden: true }, '+ Survey');
    const sline = h('button', { type: 'button', class: 'ht-sline', hidden: true });
    const el = h('div', { class: 'ht-bar-fixed' }, words, live, show, share, addS, sline);
    const toolOf = () => { const v = el.closest('section[id^="view-"]'); return v ? v.id.slice(5) : /growth/.test(location.pathname) ? 'growth' : /ses_/.test(location.pathname) ? 'ses' : ''; };
    const S = T.survey;
    function sdraw() {
      const t = toolOf(), on = S && S.on() && S.tools.indexOf(t) >= 0;
      addS.hidden = !on || !report;
      el.classList.toggle('has-s', !addS.hidden);
      const l = on ? S.list(t) : null, n = l ? l.rows.length : 0, left = l ? n - (l.saved || 0) : 0;
      // a small badge with the count; it opens the list (amber while some are not downloaded)
      sline.hidden = !on || !n;
      sline.textContent = n;
      sline.title = n + (n === 1 ? ' person' : ' people') + ' in this survey' + (left ? ', ' + left + ' not downloaded' : ', all downloaded') + '. Open the list';
      sline.setAttribute('aria-label', sline.title);
      sline.classList.toggle('left', left > 0);
      addS.title = 'Add this person to the survey list';
    }
    addS.addEventListener('click', () => {
      if (!report) return;
      const n = S.add(toolOf(), report(), inputsOf(el.closest('section[id^="view-"]') || el.closest('.ht-panel') || el.parentNode));
      addS.textContent = n < 0 ? 'Not saved!' : 'Added \u2713'; setTimeout(() => { addS.textContent = '+ Survey'; }, 1400);
      if (n < 0) alert('This phone did not allow saving. Download the survey now so nothing is lost.');
    });
    sline.addEventListener('click', () => surveySheet(toolOf()));
    document.addEventListener('ht-survey', sdraw);
    // A tap here must not close the keyboard first, or the bar moves away from under the finger
    el.addEventListener('mousedown', (e) => e.preventDefault());
    let report = null, timer;
    show.addEventListener('click', () => report && showPatient(report()));
    share.addEventListener('click', () => report && shareSheet(report()));
    el.set = (a, need) => {
      clearTimeout(timer);
      report = a && a.report || null; show.hidden = share.hidden = !report;
      el.className = 'ht-bar-fixed ' + (a ? a.tone || 'ok' : 'wait'); sdraw();
      fill(words, a ? [h('b', {}, a.big), a.small ? h('span', {}, a.small) : null] : h('span', {}, need || ''));
      el.hidden = !a && !need; setTimeout(keepClear, 0);
      timer = setTimeout(() => { live.textContent = a ? a.big + '. ' + (a.small || '') : ''; }, 900);
    };
    return el;
  }

  // ---- report ----
  /* rep: { title, who, date, rows: [{ name, value, score, word, plain, tone }], ladder, chart (what T.chart drew), means: [text], ref, note, file } */
  const TONE = { ok: ['#e8f3ef', '#0b5d4e'], watch: ['#fdeee3', '#9a3412'], bad: ['#fbe4e7', '#8f1527'] };
  const toneClass = (t) => t || 'ok';

  function rowsOf(rep) {
    return h('div', { class: 'ht-reprows' }, rep.rows.map((r) => h('div', { class: 'ht-reprow ' + toneClass(r.tone) }, h('div', {}, h('span', {}, r.name), h('b', {}, r.plain || r.word)), h('div', {}, r.value, r.score ? h('small', {}, r.score) : null))));
  }
  function ladderOf(l) {
    return h('ol', { class: 'ht-ladder', 'aria-label': l.title }, l.steps.map((s) => h('li', { class: s.on ? 'on' : '', 'aria-current': s.on ? 'true' : null }, h('b', {}, s.name), h('span', {}, s.text))));
  }
  function dialog(cls, name, body) {
    const back = document.activeElement, d = h('dialog', { class: 'ht ' + cls, 'aria-label': name }, body);
    document.body.appendChild(d);
    d.addEventListener('close', () => { d.remove(); if (back && back.focus) back.focus({ preventScroll: true }); });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    return d;
  }
  // Large and plain, to turn the phone round
  function showPatient(rep) {
    const d = dialog('ht-patient', rep.title, [
      h('header', {}, h('div', {}, h('h2', {}, rep.title), h('p', {}, rep.who)), h('button', { type: 'button', autofocus: true, onclick: () => d.close() }, 'Close')),
      rowsOf(rep), rep.ladder ? ladderOf(rep.ladder) : null, rep.chart ? T.chart(rep.chart) : null,
      rep.means.map((m) => h('p', {}, m)), h('p', { class: 'ht-note' }, rep.note),
      h('div', { class: 'ht-actions' }, h('button', { type: 'button', class: 'ht-main', onclick: () => { d.close(); shareSheet(rep); } }, 'Share'), h('button', { type: 'button', onclick: () => d.close() }, 'Close'))]);
  }

  function message(rep, name) {
    const l = ['*' + rep.title + '*' + (name ? ' for ' + name : ''), rep.date, rep.who, ''];
    rep.rows.forEach((r) => { const v = [r.value, r.score].filter(Boolean).join(', '); l.push('\u2022 ' + r.name + ': ' + (rep.wordFirst ? r.word + (v ? ' (' + v + ')' : '') : v + ' (' + r.word + ')')); });
    if (rep.ladder) l.push('', rep.ladder.title + ':', rep.ladder.steps.map((s) => (s.on ? '*' + s.name + ': ' + s.text + '*' : s.name + ': ' + s.text)).join('\n'));
    l.push('', rep.means.join('\n'), '', 'Reference: ' + rep.ref, rep.note, '', 'Epinava calculators: ' + APP);
    return l.join('\n').replace(/\n{3,}/g, '\n\n');
  }

  // The report as a picture, drawn at twice the size of a phone screen
  function picture(rep, name) {
    const W = 1080, P = 56, c = document.createElement('canvas'), x = c.getContext('2d'), F = 'Inter, Roboto, system-ui, "Noto Sans", sans-serif';
    const font = (s, w) => { x.font = (w || 400) + ' ' + s + 'px ' + F; };
    const wrap = (t, w) => { const out = []; let l = ''; String(t).split(' ').forEach((k) => { const n = l ? l + ' ' + k : k; if (l && x.measureText(n).width > w) { out.push(l); l = k; } else l = n; }); if (l) out.push(l); return out; };
    const box = (px, py, w, hh, fillc, r) => { x.fillStyle = fillc; x.beginPath(); if (x.roundRect) x.roundRect(px, py, w, hh, r); else x.rect(px, py, w, hh); x.fill(); };
    function run(paint) {
      let y = 0;
      const text = (t, px, size, weight, color, w, lead) => { font(size, weight); const ls = wrap(t, w || W - 2 * P); ls.forEach((l) => { y += size * (lead || 1.32); if (paint) { x.fillStyle = color; x.fillText(l, px, y - size * 0.28); } }); };
      if (paint) { x.fillStyle = '#fff'; x.fillRect(0, 0, W, c.height); }
      const top = y; y += 30;
      const head = () => { text(rep.title + (name ? ' for ' + name : ''), P, 52, 700, '#fff'); text(rep.who, P, 33, 500, '#fff'); text(rep.date, P, 28, 400, '#d6e8e3'); };
      if (paint) { const keep = y; paint = false; head(); paint = true; box(0, top, W, y + 30 - top, '#0b2f2a', 0); y = keep; }
      head(); y += 30 + 26;
      rep.rows.forEach((r) => {
        const t = TONE[toneClass(r.tone)], y0 = y; font(42, 700);
        const words = wrap(r.plain || r.word, W - 2 * P - 360), hh = 62 + words.length * 50 + 16;
        if (paint) {
          box(P, y0, W - 2 * P, hh, t[0], 18); box(P, y0, 12, hh, t[1], 6);
          x.fillStyle = '#40544e'; font(28, 500); x.fillText(r.name, P + 36, y0 + 44);
          x.fillStyle = t[1]; font(42, 700); words.forEach((l, i) => x.fillText(l, P + 36, y0 + 94 + i * 50));
          x.textAlign = 'right'; x.fillStyle = '#17302c'; font(34, 600); x.fillText(r.value, W - P - 28, y0 + 52);
          if (r.score) { x.fillStyle = '#40544e'; font(28, 400); x.fillText(r.score, W - P - 28, y0 + 96); }
          x.textAlign = 'left';
        }
        y += hh + 16;
      });
      if (rep.ladder) {
        y += 14; text(rep.ladder.title, P, 30, 700, '#17302c'); y += 10;
        rep.ladder.steps.forEach((s) => { if (paint) { box(P, y, W - 2 * P, 66, s.on ? '#0b2f2a' : '#f1f6f4', 12); x.fillStyle = s.on ? '#fff' : '#33413d'; font(31, s.on ? 700 : 500); x.fillText(s.name, P + 28, y + 44); x.textAlign = 'right'; x.fillText(s.text, W - P - 28, y + 44); x.textAlign = 'left'; } y += 74; });
      }
      if (rep.chart) { y += 16; text(rep.chart.title, P, 30, 700, '#17302c'); if (paint) paintChart(x, rep.chart, P, y + 8, W - 2 * P, 640, font); y += 660; }
      y += 12; rep.means.forEach((m) => { text(m, P, 31, 500, '#17302c'); y += 8; });
      y += 10; text('Reference: ' + rep.ref, P, 26, 400, '#52665f'); text(rep.note, P, 26, 400, '#52665f'); text('epinava.org/calc', P, 28, 700, '#0e6b61');
      return y + 40;
    }
    c.width = W; c.height = Math.ceil(run(false)); run(true);
    return c;
  }
  const INK = { base: '#8fa39d', mid: '#0e6b61', warn: '#d9773f', far: '#a3182b' };
  function paintChart(x, o, X0, Y0, W, H, font) {
    const s = T.chartScale(o, 150), L = 64, R = 118, B = 76, Tp = 34, X = (v) => X0 + L + (v - s.x0) / (s.x1 - s.x0) * (W - L - R), Y = (v) => Y0 + Tp + (s.y1 - v) / (s.y1 - s.y0) * (H - Tp - B);
    x.lineWidth = 1.5; font(24, 400);
    T.ticks(s.y0, s.y1, 6).forEach((v) => { x.strokeStyle = '#e0e8e5'; x.beginPath(); x.moveTo(X0 + L, Y(v)); x.lineTo(X0 + W - R, Y(v)); x.stroke(); x.fillStyle = '#52665f'; x.textAlign = 'right'; x.fillText(v, X0 + L - 12, Y(v) + 8); });
    x.textAlign = 'center'; (o.xTicks || T.ticks(s.x0, s.x1, 8)).forEach((v) => x.fillText(o.xTick ? o.xTick(v) : v, X(v), Y0 + H - B + 34));
    font(25, 600); x.fillText(o.xName, X0 + L + (W - L - R) / 2, Y0 + H - 4); x.textAlign = 'left'; x.fillText(o.yName, X0, Y0 + 20);
    const ends = [];
    s.data.forEach((pts, i) => {
      if (!pts.length) return;
      const k = o.lines[i].cls; x.strokeStyle = INK[k]; x.lineWidth = k === 'mid' ? 5 : 3; x.beginPath(); pts.forEach((p, j) => x[j ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); x.stroke();
      const e = pts[pts.length - 1]; ends.push([Y(e[1]), X(e[0]), o.lines[i].name, INK[k]]);
    });
    ends.sort((a, b) => a[0] - b[0]); let prev = -99; font(24, 600);
    ends.forEach((e) => { prev = Math.max(e[0], prev + 26); x.fillStyle = e[3] === INK.base ? '#52665f' : e[3]; x.fillText(e[2], e[1] + 10, prev + 8); });
    o.points.forEach((p) => { x.beginPath(); x.arc(X(p.x), Y(p.y), 15, 0, 7); x.fillStyle = '#0b2f2a'; x.fill(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.stroke(); });
  }

  const touch = /Android|iPhone|iPad/i.test(navigator.userAgent);
  function shareSheet(rep) {
    const name = h('input', { type: 'text', autocomplete: 'off', maxlength: 60, oninput: later }), pic = h('div', { class: 'ht-pic' }), note = h('p', { class: 'ht-note', role: 'status' }), text = h('pre', { class: 'ht-msg' });
    let file = null, url = null, timer, turn = 0;
    const who = () => name.value.trim();
    const say = (t) => { note.textContent = t; };
    function later() { clearTimeout(timer); file = null; timer = setTimeout(make, 250); }
    // Ready before the tap, because a phone only opens its share list straight after a tap
    function make() {
      const mine = ++turn, cv = picture(rep, who());
      text.textContent = message(rep, who());
      cv.toBlob((b) => {
        if (mine !== turn || !b) return;
        file = new File([b], rep.file + '.png', { type: 'image/png' });
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(b);
        fill(pic, h('img', { src: url, alt: 'The report as a picture', width: cv.width, height: cv.height }));
      }, 'image/png');
    }
    const can = (d) => { try { return !!navigator.share && (!navigator.canShare || navigator.canShare(d)); } catch (e) { return false; } };
    const saved = () => T.saveFile(rep.file + '.png', file).then(() => say('Picture saved. In WhatsApp, attach it from your gallery or downloads.'), () => say('The picture could not be saved here. Press and hold the picture below to save it.'));
    const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(message(rep, who())) : Promise.reject()).then(() => say('Message copied. Paste it into the chat.'), () => say('Copying is not allowed here. The message is below.'));
    function both() {
      if (!file) { say('One moment, the picture is being made. Tap again.'); return; }
      const d = { files: [file], text: message(rep, who()) };
      if (can(d)) navigator.share(d).then(() => say('Sent to the app you chose.'), (e) => { if (e.name === 'AbortError') say(''); else { say('This browser did not open its share list.'); saved(); } });
      else saved();
    }
    // whatsapp:// opens the app on the phone itself, so the message does not pass through a web address
    function wa() {
      if (!touch) { copy(); return; }
      let left = false; const seen = () => { left = document.hidden || left; };
      document.addEventListener('visibilitychange', seen);
      location.href = 'whatsapp://send?text=' + encodeURIComponent(message(rep, who()));
      setTimeout(() => { document.removeEventListener('visibilitychange', seen); if (!left && !document.hidden) say('WhatsApp did not open here. Use the button above, or copy the message.'); }, 1800);
    }
    const d = dialog('ht-sheet', 'Share', [
      h('header', {}, h('h2', {}, 'Share this report'), h('button', { type: 'button', onclick: () => d.close() }, 'Close')),
      h('button', { type: 'button', class: 'ht-main ht-wide-btn', autofocus: true, onclick: both }, 'Share picture and values'),
      h('div', { class: 'ht-two' }, h('button', { type: 'button', onclick: wa }, touch ? 'WhatsApp message' : 'Copy message'), h('button', { type: 'button', onclick: () => (file ? saved() : say('One moment, tap again.')) }, 'Save picture')), note,
      T.field('Name or ID on the report (optional)', name, 'Left out unless you type it. It is not saved. Share only with the family or the treating team.'),
      pic, h('details', {}, h('summary', {}, 'See the message'), text, h('button', { type: 'button', onclick: copy }, 'Copy message'))]);
    d.addEventListener('close', () => { clearTimeout(timer); turn++; if (url) URL.revokeObjectURL(url); });
    make();
  }

  const today = () => new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  Object.assign(T, { segment, dateBoxes, chain, questions, answerBar, showPatient, shareSheet, picture, message, rowsOf, ladderOf, today });
})();
