/* JEAPH evidence-to-action journal: shared helpers (no build step). */
window.GJ = (function () {
  const STAGE_COLOR = {
    signal: '#c2410c', measure: '#d97706', understand: '#a16207', solution: '#0891b2',
    test: '#0e7490', implement: '#0f766e', policy: '#14532d'
  };
  let cache = null;
  // Journal contact email: set it here once the organisation's mailbox exists ('' = not yet).
  const EMAIL = 'office.jeaph@epinava.org';
  // Author status lookup: paste the Apps Script web app URL (ends in /exec) after deploying it.
  const STATUS_URL = 'https://script.google.com/macros/s/AKfycbwxNdrDidGT-icwZhixaZG9YDACIW13U3OvEzV1RjyJCy2chTS_-XZKJsIuTzR3Ki3UgQ/exec';
  // online submission goes to the same JEAPH Office web app
  const SUBMIT_URL = STATUS_URL;
  document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('.gj-email').forEach(n => {
    n.textContent = EMAIL || 'the editorial office (email address coming soon)'; }));
  // Folder that holds gjph.js (the journal root), so pages in sub-folders find data and links.
  const base = (document.currentScript && document.currentScript.src || '').replace(/gjph\.js(\?.*)?$/, '');
  const articleUrl = a => base + (a.url || `articles/${a.id}.html`);

  function load() {
    if (!cache) cache = fetch(base + 'data/network.json', {cache: 'no-cache'}).then(r => r.json());
    return cache;
  }

  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'style') n.style.cssText = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null) n.append(kid.nodeType ? kid : document.createTextNode(kid));
    return n;
  }

  const stageOf = (data, id) => data.stages.find(s => s.id === id);
  const threadOf = (data, id) => data.threads.find(t => t.id === id);
  const levelOf = (data, id) => { const s = stageOf(data, id); return s && (data.levels || []).find(l => l.n === s.level); };
  /* "Level 4 · Development: Effectiveness evaluation"; the gap level has one stage, so its name alone */
  const tagOf = (data, id) => { const s = stageOf(data, id), l = levelOf(data, id); return !l ? `${s.n}. ${s.label}` : l.name === s.label ? `Level ${l.n} · ${l.name}` : `Level ${l.n} · ${l.name}: ${s.label}`; };

  function chip(data, stageId) {
    const s = stageOf(data, stageId);
    return el('span', {class: 'gj-chip', style: `background:${STAGE_COLOR[stageId]}`, title: s.question}, tagOf(data, stageId));
  }

  function badges(a) {
    const out = [];
    if (a.policy) out.push(el('span', {class: 'gj-badge policy', title: a.policy}, '★ Policy / practice'));
    else if (a.actionable) out.push(el('span', {class: 'gj-badge', title: a.action}, '⚑ Actionable'));
    return out;
  }

  function fmtDate(d) {
    return new Date(d).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'});
  }

  function card(data, a) {
    return el('article', {class: 'gj-card' + (a.actionable || a.policy ? ' hl' : '')},
      el('div', {class: 'gj-meta'}, chip(data, a.stage), ...badges(a)),
      el('a', {class: 't', href: articleUrl(a)}, a.title),
      el('div', {class: 'gj-meta'}, `${a.article_type} · ${fmtDate(a.published)}${a.demo ? ' · DEMO' : ''}`),
      el('div', {style: 'font-size:.86rem'}, el('b', {}, 'Addresses: '), a.problem));
  }

  function pathway(data, activeStage) {
    return el('div', {class: 'gj-path'}, data.stages.map(s =>
      el('div', {class: 'gj-step' + (activeStage ? (s.id === activeStage ? ' on' : ' off') : ''), style: `--c:${STAGE_COLOR[s.id]}`},
        (data.levels ? el('small', {class: 'gj-lv'}, `Level ${s.level} · ${data.levels[s.level - 1].name}`) : null), el('b', {}, s.label), s.question)));
  }

  /* Mind map: problem side on the left, action side on the right, joined to the centre. */
  function mindMap(container, m) {
    const node = (title, text, color) => el('div', {class: 'gj-node' + (text ? '' : ' empty'), style: `--c:${color}`},
      el('h5', {}, title), el('p', {}, text || 'Not stated yet'));
    const left = el('div', {class: 'gj-col'},
      node('Problem it addresses', m.problem, STAGE_COLOR.signal),
      node('What it contributes', m.contribution, STAGE_COLOR.understand),
      node('How the problem is measured', m.measure, STAGE_COLOR.measure));
    const right = el('div', {class: 'gj-col'},
      node('Solution / action it points to', m.action, STAGE_COLOR.solution),
      node('Implementation & health-system step', m.implementation, STAGE_COLOR.implement),
      node(m.policy ? 'Policy / practice link' : 'Next questions', m.policy || m.next_questions, m.policy ? STAGE_COLOR.policy : '#6b8f9b'));
    const center = el('div', {class: 'gj-center' + (m.actionable || m.policy ? ' hl' : '')},
      el('div', {class: 'k'}, m.stageLabel || 'Article'),
      el('div', {class: 'tt'}, m.title || 'Your article title'),
      el('div', {class: 'k'}, m.threadTitle || ''));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'gj-wires');
    const wrap = el('div', {class: 'gj-mind'}, svg, left, center, right);
    container.replaceChildren(wrap);

    function draw() {
      const box = wrap.getBoundingClientRect();
      const c = center.getBoundingClientRect();
      svg.replaceChildren();
      for (const n of [...left.children, ...right.children]) {
        const r = n.getBoundingClientRect();
        const isLeft = left.contains(n);
        const x1 = (isLeft ? c.left : c.right) - box.left, y1 = c.top + c.height / 2 - box.top;
        const x2 = (isLeft ? r.right : r.left) - box.left, y2 = r.top + r.height / 2 - box.top;
        const mx = (x1 + x2) / 2;
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`);
        p.setAttribute('fill', 'none');
        p.setAttribute('stroke', getComputedStyle(n).getPropertyValue('--c') || '#999');
        p.setAttribute('stroke-width', '2.5');
        p.setAttribute('stroke-opacity', '.55');
        svg.append(p);
      }
    }
    requestAnimationFrame(draw);
    new ResizeObserver(draw).observe(wrap);
    return wrap;
  }

  return {EMAIL, STATUS_URL, SUBMIT_URL, base, articleUrl, STAGE_COLOR, load, el, chip, badges, card, pathway, mindMap, fmtDate, stageOf, threadOf, levelOf, tagOf};
})();
