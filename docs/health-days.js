/* Health days explained: every day in the 2027 calendar, with a small drawn character, the day's icon, facts from official
   sources (tap a card to see the fact and its reference), what anyone can do, and an Epinava tool where one fits.
   Data: data/calendar-2027.json (the days) and data/health-days-2027.json (the explainers, checked against official pages).
   Each day has its own link: public_health_days.html#<day id>. No images: characters and icons are drawn here, so the page is light. */
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (iso, o) => new Date(iso + 'T00:00').toLocaleDateString('en-IN', o);
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- icons: 24x24 line drawings ----
  const I = {
    lungs: 'M12 4v8M12 12c-2 0-3-2-5-2S3 12 3 16s1 5 3 5 4-2 4-5v-4M12 12c2 0 3-2 5-2s4 2 4 6-1 5-3 5-4-2-4-5v-4',
    mosquito: 'M12 9v9M10 11l-6-4M14 11l6-4M10 14l-5 1M14 14l5 1M10 17l-3 3M14 17l3 3M12 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 6V3',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    syringe: 'M18 2l4 4M20 4l-9.5 9.5M15 5l4 4M9 11l4 4-6 6H3v-4l6-6zM7 13l1.5 1.5M5 15l1.5 1.5',
    heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
    drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
    ribbon: 'M12 3a4 4 0 0 0-4 4c0 3 4 7 4 7s4-4 4-7a4 4 0 0 0-4-4zM10 13l-4 8 3-1 1.5 2.5L12 17M14 13l4 8-3-1-1.5 2.5L12 17',
    brain: 'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a3 3 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    ear: 'M7 9a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-5 2M10 10a2 2 0 0 1 4 0c0 1.5-2 2-2 3',
    tooth: 'M8 3c-3 0-4 3-3 6l1.5 8c.4 2 2.5 2 2.8 0L10 13h4l.7 4c.3 2 2.4 2 2.8 0L19 9c1-3 0-6-3-6-1.5 0-2.5 1-4 1S9.5 3 8 3z',
    kidney: 'M10 4C6 4 4 8 4 12s2 8 6 8c2 0 3-2 2-4s-2-3 0-5 2-3 1-5-1-2-3-2zM14 12h4M18 12v8',
    baby: 'M12 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM7 21v-5a5 5 0 0 1 10 0v5M9 14h6',
    mother: 'M9 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 22v-6a5 5 0 0 1 9-3M16 14a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM12 22v-2a4 4 0 0 1 8 0v2',
    child: 'M12 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 22v-7l-3-3M16 22v-7l3-3M8 11h8v4H8z',
    elder: 'M10 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 22l2-8 3-3 2 4v7M16 10v12M16 10c1-1 3-1 3 1',
    hands: 'M7 11V5a1.5 1.5 0 0 1 3 0v5M10 9V4a1.5 1.5 0 0 1 3 0v5M13 9V5a1.5 1.5 0 0 1 3 0v6M16 10a1.5 1.5 0 0 1 3 0v4a7 7 0 0 1-7 7c-3 0-5-2-7-5l-2-3a1.5 1.5 0 0 1 2.5-1.5L7 13',
    water: 'M12 3s5 5.5 5 9a5 5 0 0 1-10 0c0-3.5 5-9 5-9zM3 20c2 0 2-1.5 4.5-1.5S10 20 12 20s2-1.5 4.5-1.5S19 20 21 20',
    food: 'M4 11h16a8 8 0 0 1-16 0zM9 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4M3 21h18',
    leaf: 'M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l8-8',
    pill: 'M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7zM7 10l7 7',
    dna: 'M7 3c0 6 10 6 10 12s-10 6-10 6M17 3c0 6-10 6-10 12M9 6h6M8 10h8M8 14h8M9 18h6',
    microscope: 'M9 3l4 2-4 8-4-2zM11 9l3 2M6 21h12M9 17a5 5 0 0 0 9-4M14 21v-3',
    shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
    scale: 'M12 4v16M5 20h14M6 8h12M6 8l-3 6a3 3 0 0 0 6 0zM18 8l-3 6a3 3 0 0 0 6 0z',
    'cigarette-off': 'M3 15h13v3H3zM18 15h1.5M21 15v3M18 12c0-2 2-2 2-4s-2-2-2-4M3 3l18 18',
    'bottle-off': 'M10 2h4v4l2 3v12H8V9l2-3zM8 13h8M3 3l18 18',
    smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01',
    people: 'M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 21v-4a5 5 0 0 1 10 0v4M12 21v-4a5 5 0 0 1 10 0v4',
    run: 'M14 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 22l4-6 3 2 1 4M5 12l3-4 5 1 3 4 3-1M10 16l1-5',
    yoga: 'M12 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 8v7M4 9l8 2 8-2M8 21l4-6 4 6M5 21h14',
    book: 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z',
    stethoscope: 'M6 3v6a4 4 0 0 0 8 0V3M10 13v3a5 5 0 0 0 10 0v-2M20 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    virus: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5L19 19M5 19l3.5-3.5M15.5 8.5L19 5',
    bone: 'M7 4a2.5 2.5 0 0 0-2 4 2.5 2.5 0 0 0 3 3l5 5a2.5 2.5 0 0 0 3 3 2.5 2.5 0 0 0 4-2 2.5 2.5 0 0 0-2-4 2.5 2.5 0 0 0-3-3l-5-5a2.5 2.5 0 0 0-3-1z',
    female: 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 14v8M9 19h6',
    male: 'M10 20a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM14.5 9.5L21 3M15 3h6v6'
  };
  // How each icon moves when its day opens
  const MOVE = { mosquito: 'fly', sun: 'spin', heart: 'beat', drop: 'fall', water: 'fall', lungs: 'breathe', syringe: 'push', virus: 'spin', ribbon: 'sway', smile: 'beat', run: 'bob', yoga: 'breathe', globe: 'spin' };
  const icon = (name, cls) => `<svg class="${cls || ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[name] || I.stethoscope}"/></svg>`;

  // ---- characters: simple people drawn with circles and paths; the arm waves when the day opens ----
  const SKIN = ['#c68863', '#8d5524', '#e0ac69', '#a86b48'];
  function person(x, s, skin, top, extra) {
    return `<g transform="translate(${x} ${100 - 100 * s}) scale(${s})">
      <path class="hd-body" d="M30 96V62c0-10 8-16 20-16s20 6 20 16v34" fill="${top}"/>
      <g class="hd-arm"><path d="M68 62l14-14" stroke="${top}" stroke-width="8" stroke-linecap="round" fill="none"/><circle cx="83" cy="47" r="5" fill="${skin}"/></g>
      <path d="M32 62l-6 22" stroke="${top}" stroke-width="8" stroke-linecap="round" fill="none"/>
      <circle cx="50" cy="30" r="14" fill="${skin}"/><path d="M36 28c0-10 6-15 14-15s14 5 14 13c-6-4-14-6-28 2z" fill="#2b2b2b"/>
      <circle cx="45" cy="31" r="1.6" fill="#222"/><circle cx="55" cy="31" r="1.6" fill="#222"/><path d="M45 37c3 2 7 2 10 0" stroke="#222" stroke-width="1.6" fill="none" stroke-linecap="round"/>${extra || ''}</g>`;
  }
  const CHAR = {
    'health-worker': (c) => person(20, 1, SKIN[0], '#ffffff', `<path d="M50 46v18" stroke="${c}" stroke-width="3"/><path d="M42 50c0 12 16 12 16 0" stroke="#334" stroke-width="2.5" fill="none"/><circle cx="50" cy="62" r="3" fill="#334"/>`),
    child: (c) => person(28, 0.72, SKIN[2], c),
    mother: (c) => person(10, 1, SKIN[1], c) + `<g transform="translate(64 52)"><ellipse cx="14" cy="22" rx="14" ry="10" fill="#f6d7e6"/><circle cx="14" cy="10" r="8" fill="${SKIN[1]}"/></g>`,
    elder: (c) => person(16, 0.95, SKIN[3], c, '<path d="M38 22c4-6 20-6 24 0" stroke="#ddd" stroke-width="5" fill="none"/>') + '<path d="M22 100V64" stroke="#7a5230" stroke-width="4" stroke-linecap="round"/>',
    'young-adult': (c) => person(20, 1, SKIN[0], c),
    community: (c) => person(-8, 0.8, SKIN[1], c) + person(28, 0.95, SKIN[0], '#ffffff') + person(66, 0.78, SKIN[2], c)
  };
  const scene = (d, x) => `<svg class="hd-scene" viewBox="0 0 120 100" role="img" aria-label="${esc(d.title)}">
      <circle cx="96" cy="22" r="18" fill="${x.c}" opacity=".16"/>${(CHAR[x.character] || CHAR['young-adult'])(x.c)}</svg>
    <div class="hd-badge hd-${MOVE[x.icon] || 'float'}" style="--c:${x.c}">${icon(x.icon)}</div>`;

  // ---- the page ----
  const root = $('#hd-app');
  if (!root) return;
  Promise.all([fetch('data/calendar-2027.json', { cache: 'no-cache' }).then((r) => r.json()), fetch('data/health-days-2027.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))])
    .then(([cal, more]) => draw(cal.events || [], more || {}))
    .catch(() => { root.innerHTML = '<p>The health days could not be loaded. <a href="public_health_calendar.html">Open the calendar</a>.</p>'; });

  function draw(days, more) {
    const all = days.map((d) => { const x = more[d.id] || {}; return Object.assign({}, d, { x: { about: x.about || '', facts: x.facts || [], actions: x.actions || [], icon: I[x.icon] ? x.icon : 'stethoscope', character: CHAR[x.character] ? x.character : 'young-adult', tool: x.tool || '', links: x.links || [], c: (d.colour && d.colour.hex) || '#0e6b61' } }); });
    const today = new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10), next = all.find((d) => (d.end || d.start) >= today);
    root.innerHTML = `
      <div class="hd-tools"><input id="hd-q" type="search" placeholder="Search: malaria, mental health, children" aria-label="Search the health days">
        <select id="hd-m" aria-label="Month"><option value="">All months</option>${Array.from({ length: 12 }, (_, m) => `<option value="${m}">${new Date(2027, m, 1).toLocaleDateString('en-IN', { month: 'long' })}</option>`).join('')}</select>
        <label><input type="checkbox" id="hd-in"> India only</label></div>
      ${next ? `<p class="hd-next">Next: <a href="#${esc(next.id)}">${esc(next.title)}</a>, ${fmt(next.start, { day: 'numeric', month: 'long' })}</p>` : ''}
      <div id="hd-grid"></div>`;
    const grid = $('#hd-grid');
    function list() {
      const q = $('#hd-q').value.trim().toLowerCase(), m = $('#hd-m').value, inda = $('#hd-in').checked;
      const hit = all.filter((d) => (!q || (d.title + ' ' + d.theme + ' ' + d.x.about).toLowerCase().includes(q)) && (m === '' || new Date(d.start).getMonth() === +m) && (!inda || d.scope === 'India'));
      let html = '', last = -1;
      hit.forEach((d) => {
        const mm = new Date(d.start).getMonth();
        if (mm !== last) { html += `${last >= 0 ? '</div>' : ''}<h2 class="hd-month">${new Date(2027, mm, 1).toLocaleDateString('en-IN', { month: 'long' })}</h2><div class="hd-cards">`; last = mm; }
        html += `<button type="button" class="hd-card" data-id="${esc(d.id)}" style="--c:${d.x.c}" aria-label="${esc(d.title)}, ${fmt(d.start, { day: 'numeric', month: 'long' })}">
          <span class="hd-ico">${icon(d.x.icon)}</span><span class="hd-ct"><b>${esc(d.title)}</b><small>${fmt(d.start, { day: 'numeric', month: 'short' })}${d.end ? ' to ' + fmt(d.end, { day: 'numeric', month: 'short' }) : ''} · ${esc(d.scope)}</small></span></button>`;
      });
      grid.innerHTML = hit.length ? html + '</div>' : '<p>No health day matches. Try another word.</p>';
    }
    ['input', 'change'].forEach((ev) => root.addEventListener(ev, (e) => { if (e.target.closest('.hd-tools')) list(); }));
    list();

    // ---- one day, opened in a panel ----
    const box = document.createElement('dialog'); box.className = 'hd-dlg'; box.setAttribute('aria-labelledby', 'hd-title'); document.body.appendChild(box);
    function open(id, push) {
      const d = all.find((z) => z.id === id); if (!d) return;
      const x = d.x;
      box.style.setProperty('--c', x.c);
      box.innerHTML = `<div class="hd-top"><div class="hd-stage${still ? '' : ' go'}">${scene(d, x)}</div>
          <button type="button" class="hd-x" aria-label="Close">×</button>
          <p class="hd-when">${fmt(d.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${d.end ? ' to ' + fmt(d.end, { day: 'numeric', month: 'long' }) : ''} · ${esc(d.scope)}</p>
          <h2 id="hd-title">${esc(d.title)}</h2></div>
        <div class="hd-body">
          <p class="hd-about">${esc(x.about || d.theme)}</p>
          ${x.facts.length ? `<h3>Tap a card to see the fact</h3><div class="hd-facts">${x.facts.map((f, i) => `<button type="button" class="hd-fact" aria-expanded="false"><span class="hd-front">Fact ${i + 1}</span>
              <span class="hd-back">${esc(f.text)}<small>Source: <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.source)}</a>${f.date ? ', ' + esc(f.date) : ''}</small></span></button>`).join('')}</div>` : `<p class="hd-small">Theme: ${esc(d.theme)}. Organised by ${esc(d.organiser)}. Check the organiser's page for this year's theme.</p>`}
          ${x.actions.length ? `<h3>What you can do</h3><ul class="hd-do">${x.actions.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
          ${x.links.length ? `<p class="hd-links">${x.links.map((l) => `<a class="hd-btn" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)} ↗</a>`).join(' ')}</p>` : ''}
          <p class="hd-links">${x.tool ? `<a class="hd-btn p" href="${esc(x.tool)}">${x.tool.startsWith('calc') ? 'Open the calculator' : 'Read the daily bulletin'}</a>` : ''}
            <a class="hd-btn" href="public_health_calendar.html#${esc(d.id)}">Add to my calendar</a>
            <button type="button" class="hd-btn" data-share>Share</button></p>
          <p class="hd-small">${esc(d.organiser)} · ${esc(d.theme)}</p>
        </div>`;
      box.querySelector('.hd-x').onclick = () => box.close();
      box.querySelectorAll('.hd-fact').forEach((b) => (b.onclick = (e) => { if (e.target.closest('a')) return; const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); }));
      box.querySelector('[data-share]').onclick = async (e) => {
        const url = location.origin + location.pathname + '#' + d.id;
        try { if (navigator.share) await navigator.share({ title: d.title, url }); else { await navigator.clipboard.writeText(url); e.target.textContent = 'Link copied ✓'; } } catch (_) { /* closed */ }
      };
      if (!box.open) box.showModal();
      if (push !== false && location.hash !== '#' + d.id) history.replaceState(null, '', '#' + d.id);
    }
    box.addEventListener('close', () => { if (location.hash) history.replaceState(null, '', location.pathname + location.search); });
    box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
    grid.addEventListener('click', (e) => { const c = e.target.closest('.hd-card'); if (c) open(c.dataset.id); });
    root.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); open(a.getAttribute('href').slice(1)); } });
    const fromHash = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id && all.some((d) => d.id === id)) open(id, false); };
    window.addEventListener('hashchange', fromHash); fromHash();
  }
})();
