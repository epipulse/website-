/* Shared pieces for the health calculators: page elements, CSV files, column matching and charts.
   Everything runs in the reader's browser. Files are read here and never sent anywhere. */
window.HealthTools = (function () {
  'use strict';
  const SVG = 'http://www.w3.org/2000/svg';

  // h('p', { class: 'x', onclick: f }, 'text', child). Text is always set as text, never as HTML.
  function h(tag, attrs) {
    const svg = /^(svg|g|path|line|circle|rect|text|polyline|title)$/.test(tag);
    const el = svg ? document.createElementNS(SVG, tag) : document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value' && !svg) el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (let i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) c.forEach((x) => add(el, x));
    else el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }
  const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  const fill = (el, ...kids) => { clear(el); add(el, kids); return el; };

  let ids = 0;
  // A labelled control. opts for a select: [[value, label], ...]
  function field(label, control, hint) {
    const id = control.id || (control.id = 'ht-' + (++ids));
    const hintEl = hint && h('small', { id: id + '-h' }, hint);
    if (hint) control.setAttribute('aria-describedby', id + '-h');
    return h('div', { class: 'ht-field' }, h('label', { for: id }, label), control, hintEl);
  }
  const select = (opts, value, onchange) => {
    const s = h('select', { onchange }, opts.map((o) => h('option', { value: o[0] }, o[1])));
    if (value !== undefined) s.value = value;
    return s;
  };
  const number = (attrs) => h('input', Object.assign({ type: 'number', inputmode: 'decimal', step: 'any', min: '0' }, attrs));

  function tabs(list, label) {
    const panels = list.map((t) => h('div', { role: 'tabpanel', class: 'ht-panel', 'aria-label': t.name, hidden: true }, t.body));
    const buttons = list.map((t, i) => h('button', { type: 'button', role: 'tab', onclick: () => show(i), onkeydown: (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (step) { const j = (i + step + list.length) % list.length; show(j); buttons[j].focus(); }
    } }, t.name));
    function show(i) {
      buttons.forEach((b, j) => { b.setAttribute('aria-selected', j === i); b.tabIndex = j === i ? 0 : -1; });
      panels.forEach((p, j) => { p.hidden = j !== i; });
      if (list[i].shown) list[i].shown();
    }
    show(0);
    return h('div', {}, h('div', { role: 'tablist', class: 'ht-tabs', 'aria-label': label }, buttons), panels);
  }

  const num = (s) => {
    const t = String(s === null || s === undefined ? '' : s).trim().replace(/^(\d{1,3})((,\d{2,3})+)(?=\.|$)/, (m) => m.replace(/,/g, ''));
    return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
  };
  // 2024-05-31, or day first as in India: 31/05/2024, 31-5-2024, 31.05.2024. Answer: day number, or null.
  function dayNumber(s) {
    const t = String(s || '').trim();
    let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t), y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(t))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
    else return null;
    const u = new Date(Date.UTC(y, mo - 1, d));
    return u.getUTCFullYear() === y && u.getUTCMonth() === mo - 1 && u.getUTCDate() === d ? Math.round(u / 864e5) : null;
  }

  // ---- CSV ----
  function parseCsv(text) {
    text = text.replace(/^\uFEFF/, '');
    const first = text.split(/\r?\n/, 1)[0];
    const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
      } else if (c === '"' && cell === '') quoted = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        rows.push(row); row = [];
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    const full = rows.filter((r) => r.some((x) => x.trim() !== ''));
    const names = (full.shift() || []).map((x, i) => x.trim() || 'column ' + (i + 1));
    return { names, rows: full.map((r) => names.map((_, i) => (r[i] === undefined ? '' : r[i]))) };
  }
  const toCsv = (names, rows) => [names].concat(rows).map((r) => r.map((x) => {
    const s = x === null || x === undefined ? '' : String(x);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n') + '\r\n';

  function saveFile(fileName, blob) {
    const url = URL.createObjectURL(blob), a = h('a', { href: url, download: fileName });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return Promise.resolve();
  }
  const saveCsv = (fileName, text) => api.saveFile(fileName, new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }));
  function saveButtons(fileName, make) {
    const note = h('span', { class: 'ht-note', role: 'status' });
    return h('div', { class: 'ht-actions' },
      h('button', { type: 'button', class: 'ht-main', onclick: () => saveCsv(fileName, make()) }, 'Download results (CSV)'),
      h('button', { type: 'button', onclick: () => {
        const p = navigator.clipboard ? navigator.clipboard.writeText(make()) : Promise.reject();
        p.then(() => { note.textContent = 'Copied. Paste it into a spreadsheet or a text file.'; }, () => { note.textContent = 'Your browser did not allow copying.'; });
      } }, 'Copy results'), note);
  }

  /* File picker with column matching.
     o: { fields: [{ id, name, words: [...], needed }], sample: () => csv text, sampleName, extra: element, run(get, table),
        blank: { name, heads: [[heading, what to write], ...] } } */
  function filePanel(o) {
    const status = h('p', { class: 'ht-note', role: 'status' }), mapBox = h('div'), out = h('div');
    const file = h('input', { type: 'file', accept: '.csv,.txt,text/csv', onchange: () => {
      const f = file.files[0];
      if (!f) return;
      if (/\.xlsx?$/i.test(f.name)) { status.textContent = 'This is an Excel file. In Excel, choose Save as and pick CSV, then choose that file here.'; return; }
      f.text().then((t) => load(t, f.name), () => { status.textContent = 'This file could not be read.'; });
    } });
    function load(text, name) {
      clear(out);
      const t = parseCsv(text);
      if (!t.rows.length) { clear(mapBox); status.textContent = 'No rows were found in ' + name + '.'; return; }
      status.textContent = name + ': ' + t.rows.length.toLocaleString('en-IN') + ' rows, ' + t.names.length + ' columns.';
      const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      const used = {}, picks = {};
      const controls = o.fields.map((f) => {
        let hit = t.names.findIndex((n, i) => !used[i] && f.words.indexOf(plain(n)) >= 0);
        if (hit >= 0) used[hit] = true;
        const s = select([['', 'Not in my file']].concat(t.names.map((n, i) => [String(i), n])), hit >= 0 ? String(hit) : '');
        picks[f.id] = s;
        return field(f.name + (f.needed ? ' (needed)' : ''), s, f.hint);
      });
      fill(mapBox, h('h3', {}, 'Match your columns'), h('p', {}, 'Check each match. Leave out what your file does not have.'), h('div', { class: 'ht-grid' }, controls), o.extra,
        h('div', { class: 'ht-actions' }, h('button', { type: 'button', class: 'ht-main', onclick: () => {
          const lacking = o.lacking ? o.lacking((id) => picks[id].value !== '') : null;
          if (lacking) { fill(out, h('p', { class: 'ht-warn' }, lacking)); return; }
          const col = {}; for (const id in picks) col[id] = picks[id].value === '' ? -1 : +picks[id].value;
          fill(out, h('p', {}, 'Working...'));
          setTimeout(() => { fill(out, o.run((row, id) => (col[id] < 0 ? '' : row[col[id]].trim()), t)); out.scrollIntoView({ block: 'start' }); }, 20);
        } }, 'Calculate')));
    }
    return h('div', {},
      h('p', {}, o.intro),
      h('div', { class: 'ht-grid' }, field('Your CSV file', file, 'The file stays on your device.'),
        h('div', { class: 'ht-field' }, h('span', { class: 'ht-label' }, 'Starting a new file?'), h('button', { type: 'button', onclick: () => saveCsv(o.blank.name, o.blank.heads.map((x) => x[0]).join(',') + '\r\n') }, 'Download blank CSV'), h('small', {}, 'Only the headings. Fill one row for each person or family.')),
        h('div', { class: 'ht-field' }, h('span', { class: 'ht-label' }, 'No file at hand?'), h('button', { type: 'button', onclick: () => load(o.sample(), o.sampleName) }, 'Try with made-up data'))),
      h('details', {}, h('summary', {}, 'What to write under each heading'), table(['Heading', 'What to write'], o.blank.heads)),
      status, mapBox, out);
  }

  // Up to 20 rows, all columns, scrolls sideways
  function preview(names, rows) {
    return h('details', {}, h('summary', {}, 'See the first ' + Math.min(20, rows.length) + ' rows'),
      h('div', { class: 'ht-scroll' }, h('table', { class: 'ht-first' }, h('thead', {}, h('tr', {}, names.map((n) => h('th', {}, n)))),
        h('tbody', {}, rows.slice(0, 20).map((r) => h('tr', {}, r.map((x) => h('td', {}, x === null || x === undefined ? '' : x))))))));
  }
  function table(head, rows, cls) {
    return h('div', { class: 'ht-scroll' }, h('table', { class: cls }, h('thead', {}, h('tr', {}, head.map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map((r) => h('tr', {}, r.map((x, i) => h(i ? 'td' : 'th', { scope: i ? null : 'row' }, x)))))));
  }
  // Horizontal bars. rows: [{ label, value (0 to 1), text }]
  function bars(rows, caption) {
    const top = Math.max.apply(null, rows.map((r) => r.value).concat(0.0001));
    return h('div', { class: 'ht-bars', role: 'img', 'aria-label': caption + ': ' + rows.map((r) => r.label + ' ' + r.text).join(', ') }, rows.map((r) =>
      h('div', { class: 'ht-bar' }, h('span', {}, r.label), h('span', { class: 'ht-track' }, h('i', { style: 'width:' + (r.value / top * 100).toFixed(1) + '%' })), h('b', {}, r.text))));
  }

  // ---- charts ----
  function ticks(lo, hi, n) {
    const raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw);
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Number(v.toFixed(6)));
    return out;
  }
  // The lines as points, and the ends of both axes
  function chartScale(o, N) {
    const [x0, x1] = o.xs, data = o.lines.map((l) => {
      const pts = [];
      for (let i = 0; i <= N; i++) { const x = x0 + (x1 - x0) * i / N, y = l.f(x); if (y !== null && isFinite(y)) pts.push([x, y]); }
      return pts;
    });
    const ys = [].concat.apply([], data).map((p) => p[1]).concat(o.points.map((p) => p.y), (o.bars || []).map((b) => b.y));
    let y0 = o.yFrom0 ? 0 : Infinity, y1 = -Infinity;
    ys.forEach((v) => { if (v < y0) y0 = v; if (v > y1) y1 = v; });
    const padY = (y1 - y0) * 0.04; y1 += padY; if (!o.yFrom0) y0 -= padY;
    return { x0, x1, y0, y1, data };
  }
  /* o: { title, xName, yName, xs:[lo,hi], lines:[{ name, cls, f(x) }], points:[{ x, y, label }], xText(x), digits, step,
          bars:[{ x0, x1, y }] (for a histogram), yFrom0 } */
  function chart(o) {
    const box = h('figure', { class: 'ht-chart' }, h('figcaption', {}, o.title));
    box.spec = o; // kept for the shared picture
    const holder = h('div', { class: 'ht-plot' }), tip = h('div', { class: 'ht-tip', hidden: true });
    box.appendChild(holder);
    let width = 0;
    function draw() {
      const W = holder.clientWidth;
      if (!W || W === width) return;
      width = W;
      const H = Math.min(520, Math.max(300, W * 0.72)), L = 46, R = o.lines.length ? (o.pad || 46) : 12, T = 12, B = 44;
      const { x0, x1, y0, y1, data } = chartScale(o, 120);
      const X = (x) => L + (x - x0) / (x1 - x0) * (W - L - R), Y = (y) => T + (y1 - y) / (y1 - y0) * (H - T - B);
      const svg = h('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': o.title });
      ticks(y0, y1, 6).forEach((v) => add(svg, [h('line', { class: 'grid', x1: L, x2: W - R, y1: Y(v), y2: Y(v) }), h('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end' }, o.yText ? o.yText(v) : v)]));
      (o.xTicks || ticks(x0, x1, W < 480 ? 6 : 10)).forEach((v) => add(svg, h('text', { x: X(v), y: H - B + 18, 'text-anchor': 'middle' }, o.xTick ? o.xTick(v) : v)));
      add(svg, [h('text', { x: L + (W - L - R) / 2, y: H - 6, 'text-anchor': 'middle', class: 'axis' }, o.xName), h('text', { x: 4, y: 11, class: 'axis' }, o.yName)]);
      (o.bars || []).forEach((b) => { if (b.y > 0) add(svg, h('rect', { class: 'bar', x: X(b.x0) + 1, width: Math.max(1, X(b.x1) - X(b.x0) - 2), y: Y(b.y), height: Y(0) - Y(b.y), rx: 2 })); });
      const ends = [];
      data.forEach((pts, i) => {
        if (!pts.length) return;
        add(svg, h('path', { class: 'curve ' + o.lines[i].cls, d: 'M' + pts.map((p) => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join('L') }));
        const last = pts[pts.length - 1];
        ends.push({ y: Y(last[1]), x: X(last[0]), name: o.lines[i].name });
      });
      ends.sort((a, b) => a.y - b.y);
      let prev = -99;
      ends.forEach((e) => { const y = Math.max(e.y, prev + 12); prev = y; if (o.endLabels !== false) add(svg, h('text', { class: 'end', x: e.x + 5, y: y + 4 }, e.name)); });
      const many = o.points.length > 40;
      o.points.forEach((p) => add(svg, h('circle', { class: many ? 'dot many' : 'dot', cx: X(p.x), cy: Y(p.y), r: many ? 4 : 6 })));
      const cross = h('line', { class: 'cross', y1: T, y2: H - B, visibility: 'hidden' });
      add(svg, cross);
      const read = (e) => {
        const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
        let x = Math.min(x1, Math.max(x0, x0 + (px - L) / (W - L - R) * (x1 - x0)));
        let near = null, best = 24;
        o.points.forEach((p) => { const d = Math.hypot(X(p.x) - px, Y(p.y) - py); if (d < best) { best = d; near = p; } });
        if (near) x = near.x; else if (o.step) x = Math.round(x / o.step) * o.step;
        const bar = (o.bars || []).find((b) => x >= b.x0 && x < b.x1);
        cross.setAttribute('x1', X(x)); cross.setAttribute('x2', X(x)); cross.setAttribute('visibility', 'visible');
        fill(tip, near && h('div', {}, h('b', {}, near.label)), bar ? h('div', {}, h('b', {}, bar.text)) : null,
          bar ? null : h('div', {}, o.xText(x)), bar ? null : o.lines.slice().reverse().map((l) => { const v = l.f(x); return v === null ? null : h('div', {}, h('b', {}, v.toFixed(o.digits)), ' ' + l.name); }));
        tip.hidden = false;
        const tw = tip.offsetWidth;
        tip.style.left = Math.max(0, Math.min(W - tw, X(x) > W / 2 ? X(x) - tw - 12 : X(x) + 12)) + 'px';
        tip.style.top = T + 'px';
      };
      const off = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
      svg.addEventListener('pointermove', read); svg.addEventListener('pointerdown', read);
      svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') off(); });
      fill(holder, svg, tip);
    }
    if (window.ResizeObserver) new ResizeObserver(draw).observe(holder); else setTimeout(draw, 50);
    return box;
  }

  const ordinal = (n) => { const r = Math.round(n), t = r % 100, u = r % 10; return r + (t > 10 && t < 14 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th'); };
  const pctText = (p) => p < 0.1 ? 'below 0.1st percentile' : p < 1 ? p.toFixed(1) + 'th percentile' : p > 99.9 ? 'above 99.9th percentile' : p > 99 ? p.toFixed(1) + 'th percentile' : ordinal(p) + ' percentile';
  const rupees = (n) => '\u20B9' + Math.round(n).toLocaleString('en-IN');
  const signed = (z) => (z < 0 ? '\u2212' : z > 0 ? '+' : '') + Math.abs(z).toFixed(2);
  // Same made-up numbers every time
  function seeded(s) { return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

  /* ---- survey mode: many people, one after another, then one CSV ----
     Switched on in the app's Help. Each person's result is added to that calculator's list, which is kept on this device
     (localStorage) after every entry, so a reload or a closed tab loses nothing. The list stays until the person clears it,
     and leaving the page with people not yet downloaded asks first. Nothing is sent to Epinava. */
  const SKEY = 'epinava-survey-v1', smem = {};
  const sload = () => { try { return JSON.parse(localStorage.getItem(SKEY)) || { on: false, lists: {} }; } catch (e) { return smem.d || { on: false, lists: {} }; } };
  const ssave = (d) => { smem.d = d; try { localStorage.setItem(SKEY, JSON.stringify(d)); return true; } catch (e) { return false; } };
  // Calculators where each result is one person in a survey (not EDD, sample size, rates or test accuracy)
  const SURVEY_TOOLS = ['growth', 'muac', 'bmi', 'ses', 'idrs', 'cbac', 'phq9', 'gds15', 'katz', 'audit', 'ftnd', 'diet', 'house', 'vaccines', 'work', 'noise', 'lift'];
  const survey = {
    tools: SURVEY_TOOLS,
    on: () => !!sload().on,
    set: (v) => { const d = sload(); d.on = !!v; ssave(d); document.dispatchEvent(new CustomEvent('ht-survey')); },
    list: (tool) => sload().lists[tool] || { name: tool, rows: [], saved: 0 },
    // rep: the calculator's report ({ title, who, date, rows: [{ name, value, score, word, plain }] })
    // fields: [[label, value]] typed or chosen on the screen (the measurements), saved before the results
    add(tool, rep, fields) {
      const d = sload(), l = d.lists[tool] || { name: rep.title || tool, rows: [], saved: 0 }, now = new Date();
      const cells = [['Date', now.toLocaleDateString('en-CA')], ['Time', now.toTimeString().slice(0, 5)]].concat(fields || []);
      if (rep.who) cells.push(['Person', rep.who]);
      (rep.rows || []).forEach((r) => { cells.push([r.name, [r.value, r.score].filter((x) => x !== undefined && x !== null && x !== '').join(' ')]); if (r.plain || r.word) cells.push([r.name + ': result', r.plain || r.word]); });
      l.rows.push(cells); d.lists[tool] = l;
      const ok = ssave(d); document.dispatchEvent(new CustomEvent('ht-survey'));
      return ok ? l.rows.length : -1;
    },
    remove(tool, i) { const d = sload(), l = d.lists[tool]; if (!l) return; l.rows.splice(i, 1); l.saved = Math.min(l.saved, l.rows.length); ssave(d); document.dispatchEvent(new CustomEvent('ht-survey')); },
    clear(tool) { const d = sload(); delete d.lists[tool]; ssave(d); document.dispatchEvent(new CustomEvent('ht-survey')); },
    unsaved: () => Object.values(sload().lists).reduce((n, l) => n + l.rows.length - (l.saved || 0), 0),
    csv(tool) {
      const l = survey.list(tool), names = [];
      l.rows.forEach((r) => r.forEach((c) => { if (names.indexOf(c[0]) < 0) names.push(c[0]); }));
      return toCsv(names, l.rows.map((r) => names.map((n) => { const c = r.find((x) => x[0] === n); return c ? c[1] : ''; })));
    },
    download(tool) {
      const l = survey.list(tool), name = 'epinava-survey-' + String(l.name || tool).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + new Date().toLocaleDateString('en-CA') + '.csv';
      return saveCsv(name, survey.csv(tool)).then(() => { const d = sload(); if (d.lists[tool]) { d.lists[tool].saved = d.lists[tool].rows.length; ssave(d); } document.dispatchEvent(new CustomEvent('ht-survey')); });
    }
  };
  addEventListener('beforeunload', (e) => { if (survey.unsaved() > 0) { e.preventDefault(); e.returnValue = ''; } });

  const api = { h, add, clear, fill, field, select, number, tabs, num, dayNumber, parseCsv, toCsv, saveButtons, filePanel, preview, table, bars, chart, chartScale, ticks, saveFile, ordinal, pctText, rupees, signed, seeded, survey, saveCsv };
  return api;
})();
