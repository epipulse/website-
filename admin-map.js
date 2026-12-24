/* Website builder > Map (admin.html, owner only): the website as a network. Home in the middle, the menu groups
   around it, each page beside its group; thin lines show which pages link to which (from data/pages.json, field
   "by"). Tap a circle for the page's details, then edit it (opens it in Pages) or open it on the website. */
window.AdminMap = (function () {
  let data = null, sel = null, opts = null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const COLORS = ['#0e6b61', '#c2410c', '#1e40af', '#7c3aed', '#b45309', '#0f766e', '#be185d', '#4d7c0f', '#0369a1'];

  async function show(box, o) {
    opts = o;
    if (!data) {
      box.innerHTML = '<p>Loading the map…</p>';
      try { data = await fetch('data/pages.json', {cache: 'no-cache'}).then(r => r.json()); } catch (e) { box.innerHTML = '<p>The list of pages could not be loaded. Reload to try again.</p>'; return; }
    }
    draw(box);
  }

  function layout() {
    const pages = data.pages || [], byF = Object.fromEntries(pages.map(p => [p.f, p])), byT = {};
    pages.forEach(p => { byT[p.t] = p; });
    const groups = (data.menu || []).map((g, i) => ({id: 'g' + i, text: g.text, color: COLORS[i % COLORS.length], items: (g.items || []).filter(x => x.f && byF[x.f]).map(x => x.f).concat(g.f && byF[g.f] ? [g.f] : [])}));
    const placed = {}, nodes = [], links = [];
    const W = 1000, H = 1000, cx = W / 2, cy = H / 2;
    nodes.push({id: 'home', kind: 'home', label: 'Home', x: cx, y: cy, r: 30, color: '#0b2f2a', f: 'index.qmd'});
    placed['index.qmd'] = nodes[0];
    const R1 = 210, R2 = 380, G = groups.length || 1;
    groups.forEach((g, i) => {
      const a = -Math.PI / 2 + i * 2 * Math.PI / G, gx = cx + R1 * Math.cos(a), gy = cy + R1 * Math.sin(a);
      const gn = {id: g.id, kind: 'group', label: g.text, x: gx, y: gy, r: 20, color: g.color};
      nodes.push(gn); links.push({a: nodes[0], b: gn, kind: 'menu'});
      const fresh = g.items.filter(f => !placed[f]), span = Math.min(2 * Math.PI / G * 0.9, 0.22 * Math.max(fresh.length, 1));
      fresh.forEach((f, k) => {
        const t = fresh.length === 1 ? a : a - span / 2 + span * k / (fresh.length - 1), rr = R2 + (k % 2 ? 46 : 0);
        const p = byF[f], n = {id: f, kind: 'page', label: p.t, x: cx + rr * Math.cos(t), y: cy + rr * Math.sin(t), r: 11, color: g.color, f, page: p, group: g.text};
        placed[f] = n; nodes.push(n); links.push({a: gn, b: n, kind: 'menu'});
      });
      g.items.filter(f => placed[f] && placed[f].group !== g.text && placed[f].kind === 'page').forEach(f => links.push({a: gn, b: placed[f], kind: 'menu'}));
    });
    // pages not in the menu: an outer ring
    const rest = pages.filter(p => !placed[p.f]);
    rest.forEach((p, k) => {
      const t = -Math.PI / 2 + (k + .5) * 2 * Math.PI / Math.max(rest.length, 1), rr = 470;
      const n = {id: p.f, kind: 'page', label: p.t, x: cx + rr * Math.cos(t), y: cy + rr * Math.sin(t), r: 8, color: '#8aa39b', f: p.f, page: p, group: ''};
      placed[p.f] = n; nodes.push(n);
    });
    // links between pages ("by" = titles of pages that link here)
    pages.forEach(p => (p.by || []).forEach(t => { const from = byT[t]; if (from && placed[from.f] && placed[p.f] && from.f !== p.f) links.push({a: placed[from.f], b: placed[p.f], kind: 'link'}); }));
    return {nodes, links, W, H};
  }

  function draw(box) {
    const {nodes, links, W, H} = layout();
    const hidden = nodes.filter(n => n.page && n.page.hid).length, notMenu = nodes.filter(n => n.kind === 'page' && !n.group).length;
    const line = l => { const mx = (l.a.x + l.b.x) / 2 + (l.b.y - l.a.y) * .12, my = (l.a.y + l.b.y) / 2 - (l.b.x - l.a.x) * .12; return l.kind === 'link' ? `M${l.a.x},${l.a.y} Q${mx},${my} ${l.b.x},${l.b.y}` : `M${l.a.x},${l.a.y} L${l.b.x},${l.b.y}`; };
    box.innerHTML = `<div class="mp-head"><h2>Website map</h2><span class="adm-small">${nodes.filter(n => n.kind === 'page').length} pages · ${hidden} hidden · ${notMenu} not in the menu</span></div>
      <p class="adm-small">Each circle is a page, coloured by its menu group; grey ones are not in the menu. Lines from the middle follow the menu; thin curved lines are links from one page to another. Tap a circle.</p>
      <div class="mp-wrap"><svg viewBox="-60 -60 ${W + 120} ${H + 120}" role="img" aria-label="Map of the website's pages">
        <g class="mp-l">${links.map(l => `<path d="${line(l)}" class="${l.kind}" data-a="${esc(l.a.id)}" data-b="${esc(l.b.id)}"/>`).join('')}</g>
        <g>${nodes.map(n => `<g class="mp-n ${n.kind}${n.page && n.page.hid ? ' hid' : ''}" data-id="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.label)}" transform="translate(${n.x},${n.y})">
          <circle r="${n.r}" fill="${n.page && n.page.hid ? '#fff' : n.color}" stroke="${n.color}"/>${n.kind !== 'page' ? `<text dy="${n.r + 18}" text-anchor="middle">${esc(n.label)}</text>` : `<text class="pl" dy="${n.r + 14}" text-anchor="middle">${esc(n.label.length > 22 ? n.label.slice(0, 21) + '…' : n.label)}</text>`}</g>`).join('')}</g>
      </svg></div>
      <div class="mp-card" id="mp-card" hidden></div>
      <div class="mp-key"><span><i style="background:#0e6b61"></i>In the menu</span><span><i style="background:#8aa39b"></i>Not in the menu</span><span><i class="o"></i>Hidden page</span><span><i class="ln"></i>Link between pages</span></div>
      <style>
      .mp-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:.4rem 1rem}.mp-head h2{margin:.4rem 0}
      .mp-wrap{background:#f7faf9;border:1px solid #d6e4de;border-radius:16px;overflow:auto;max-height:78vh;touch-action:pan-x pan-y pinch-zoom}
      .mp-wrap svg{display:block;width:100%;min-width:640px;height:auto}
      .mp-l path{fill:none;stroke:#c9d8d2;stroke-width:1.4}.mp-l path.link{stroke:#9fb4ad;stroke-width:.9;stroke-dasharray:3 4}
      .mp-l path.on{stroke:#f2b632;stroke-width:2.6;stroke-dasharray:none}
      .mp-n{cursor:pointer}.mp-n circle{stroke-width:2.5;transition:r .15s}.mp-n:hover circle,.mp-n:focus circle,.mp-n.on circle{stroke:#f2b632;stroke-width:4}
      .mp-n text{font:600 15px system-ui,sans-serif;fill:#17302c;paint-order:stroke;stroke:#f7faf9;stroke-width:4px;pointer-events:none}.mp-n text.pl{font-size:11px;font-weight:500;fill:#4a5a55}
      .mp-n.home text{font-size:17px}.mp-n.dim{opacity:.25}
      .mp-card{position:sticky;bottom:64px;background:#fff;border:1px solid #d6e4de;border-radius:16px;padding:.9rem 1rem;margin:.7rem 0;box-shadow:0 8px 24px rgba(11,47,42,.12)}
      .mp-card h3{margin:0 0 .2rem}.mp-card .row{display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.6rem}.mp-card a.adm-btn{text-decoration:none;display:inline-flex;align-items:center;min-height:42px}
      .mp-key{display:flex;flex-wrap:wrap;gap:.4rem 1rem;font-size:.82rem;color:#4a5a55;margin:.5rem 0 1rem}.mp-key i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:.3rem;vertical-align:-1px}.mp-key i.o{border:2px solid #0e6b61;background:#fff}.mp-key i.ln{width:18px;height:0;border-top:2px dashed #9fb4ad;border-radius:0}
      </style>`;
    const svg = box.querySelector('svg'), card = box.querySelector('#mp-card');
    const pick = id => {
      const n = nodes.find(x => x.id === id); if (!n) return; sel = id;
      const near = new Set([id]);
      svg.querySelectorAll('.mp-l path').forEach(p => { const on = p.dataset.a === id || p.dataset.b === id; p.classList.toggle('on', on); if (on) { near.add(p.dataset.a); near.add(p.dataset.b); } });
      svg.querySelectorAll('.mp-n').forEach(g => { g.classList.toggle('on', g.dataset.id === id); g.classList.toggle('dim', !near.has(g.dataset.id)); });
      const p = n.page, into = links.filter(l => l.kind === 'link' && l.b.id === id).map(l => l.a.label), out = links.filter(l => l.kind === 'link' && l.a.id === id).map(l => l.b.label);
      card.hidden = false;
      card.innerHTML = n.kind === 'group' ? `<h3>${esc(n.label)}</h3><p class="adm-small">A menu group with ${links.filter(l => l.a.id === id).length} pages. Change the menu in the Menu tab.</p><div class="row"><button type="button" class="adm-btn" data-mpgo="menu">Edit the menu</button><button type="button" class="adm-btn ghost" data-mpclear>Close</button></div>`
        : `<h3>${esc(n.label)}</h3><p class="adm-small">${n.kind === 'home' ? 'The home page.' : n.group ? 'In the menu under <b>' + esc(n.group) + '</b>.' : 'Not in the menu.'}${p && p.hid ? ' <b>Hidden</b> from visitors.' : ''}${p && p.n ? ' ' + p.n + ' text blocks.' : ''}</p>
          ${into.length ? `<p class="adm-small">Linked from: ${esc(into.slice(0, 6).join(', '))}${into.length > 6 ? '…' : ''}</p>` : ''}${out.length ? `<p class="adm-small">Links to: ${esc(out.slice(0, 6).join(', '))}${out.length > 6 ? '…' : ''}</p>` : ''}
          <div class="row">${p && p.edit !== false ? `<button type="button" class="adm-btn" data-mpedit="${esc(n.f)}">Edit this page</button>` : ''}<a class="adm-btn ghost" href="${esc(p ? p.u : 'index.html')}" target="_blank" rel="noopener">Open ↗</a><button type="button" class="adm-btn ghost" data-mpclear>Close</button></div>`;
    };
    const clear = () => { sel = null; card.hidden = true; svg.querySelectorAll('.on,.dim').forEach(x => x.classList.remove('on', 'dim')); };
    svg.addEventListener('click', e => { const g = e.target.closest('.mp-n'); g ? pick(g.dataset.id) : clear(); });
    svg.addEventListener('keydown', e => { const g = e.target.closest('.mp-n'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g.dataset.id); } });
    card.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.mpclear != null) clear(); if (b.dataset.mpgo) opts.go(b.dataset.mpgo); if (b.dataset.mpedit) opts.edit(b.dataset.mpedit); });
    if (sel) pick(sel);
  }
  return {show};
})();
