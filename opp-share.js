/* Share button for opportunity cards (opportunities.html and opportunities-admin.html).
   Usage: OppShare.button(item) returns HTML; OppShare.wire(listOfItems) once after drawing. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const fmt = iso => { const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'}); };
  const pageUrl = () => location.origin + location.pathname.replace(/opportunities-admin\.html$/, 'opportunities.html');

  const openTo = x => window.OppFields ? 'Open to: ' + OppFields.openText(x) : '';

  function message(x) {
    const closes = x.deadline_date ? 'Closes: ' + fmt(x.deadline_date)
      : x.rolling ? 'Open (no fixed closing date)'
      : x.source === 'Latest call' ? 'Closing date: see the announcement' : (x.deadline || '');
    const link = pageUrl() + '?q=' + encodeURIComponent(x.title.slice(0, 40));
    return {
      title: x.title,
      // news links are very long, so daily calls point to the Epinava card, which links to the announcement
      text: (x.source === 'Latest call'
        ? [x.title, x.org, x.type + ' · ' + (x.place || x.region), openTo(x), closes, 'Details and how to apply: ' + link, '',
           'More public health funding calls, fellowships, workshops and conferences, updated daily by Epinava:', pageUrl()]
        : [x.title, x.org, x.type + ' · ' + (x.place || x.region), openTo(x), closes, 'Official page: ' + x.url, '',
           'More public health funding calls, fellowships, workshops and conferences, updated daily by Epinava:', link]).join('\n'),
      link,
    };
  }

  function button(x, i) {
    return `<div class="opp-share"><button type="button" class="opp-share-btn" data-share="${i}" aria-haspopup="true">Share</button></div>`;
  }

  function menu(m) {
    const t = encodeURIComponent(m.text), u = encodeURIComponent(m.link);
    return `<div class="opp-share-menu" role="menu">
      ${navigator.share ? '<button type="button" data-act="native">Share via…</button>' : ''}
      <a role="menuitem" target="_blank" rel="noopener" href="https://wa.me/?text=${t}">WhatsApp</a>
      <a role="menuitem" target="_blank" rel="noopener" href="https://t.me/share/url?url=${u}&text=${t}">Telegram</a>
      <a role="menuitem" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=${u}">LinkedIn</a>
      <a role="menuitem" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${encodeURIComponent(m.title + ' – ' + m.link)}">X</a>
      <a role="menuitem" href="mailto:?subject=${encodeURIComponent('Opportunity: ' + m.title)}&body=${t}">Email</a>
      <button type="button" data-act="copy">Copy details</button>
    </div>`;
  }

  let items = [];
  function wire(list) { items = list; }
  document.addEventListener('click', async e => {
    const open = document.querySelector('.opp-share-menu');
    const btn = e.target.closest('.opp-share-btn');
    const act = e.target.closest('.opp-share-menu [data-act]');
    if (act) {
      const m = message(items[+act.closest('.opp-share').querySelector('.opp-share-btn').dataset.share]);
      if (act.dataset.act === 'native') { try { await navigator.share({title: m.title, text: m.text}); } catch (_) {} }
      else { try { await navigator.clipboard.writeText(m.text); act.textContent = 'Copied ✓'; } catch (_) { prompt('Copy the details:', m.text); } return; }
    }
    if (open && !e.target.closest('.opp-share-menu')) open.remove();
    if (btn && (!open || open.parentElement !== btn.parentElement)) btn.insertAdjacentHTML('afterend', menu(message(items[+btn.dataset.share])));
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const m = document.querySelector('.opp-share-menu'); if (m) m.remove(); } });

  const css = document.createElement('style');
  css.textContent = `.opp-share{position:relative;display:inline-block}
  .opp-share-btn{border:1px solid #0e6b61;background:#fff;color:#0e6b61;border-radius:999px;padding:.2rem .8rem;font-size:.8rem;cursor:pointer}
  .opp-share-btn:hover{background:#0e6b61;color:#fff}
  .opp-share-menu{position:absolute;z-index:20;bottom:120%;left:0;min-width:170px;background:#fff;border:1px solid #d6e4de;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.12);padding:.35rem;display:flex;flex-direction:column}
  .opp-share-menu a,.opp-share-menu button{display:block;text-align:left;padding:.4rem .6rem;border:0;background:none;font:inherit;font-size:.88rem;color:#113f47;text-decoration:none;border-radius:6px;cursor:pointer}
  .opp-share-menu a:hover,.opp-share-menu button:hover{background:#eef6f2}`;
  document.head.appendChild(css);
  window.OppShare = {button, wire, message, esc, fmt};
})();
