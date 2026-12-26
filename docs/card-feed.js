/* Full-screen reading, one card at a time: tap a card in the list, then swipe up for the next one until the end.
   Used by public_health_news.html and opportunities.html. The list, its filters and its search stay as they are:
   the feed shows exactly the cards that are in the list at that moment, in the same order.

   CardFeed.wire({list, title, items, view, what, more, audio})
     list   element that holds the cards; title  selector of the card's title link
     items  () -> the items shown now, in the order of the list
     view   item -> {area, tags, due, title, org, lines: [[label, text]], text, ai, by, url, action, share: {title, text}}
     what   () -> e.g. "news updates in NCDs"; more  {text, href} link on the last screen; audio  <audio> element, if any
   Everything is written as text, never as HTML. */
(function () {
  // background and picture for each domain; white text on all of them has a contrast above 6:1
  const LOOK = {'Epidemiology': ['#1d4e63', '📈'], 'Research methods & biostatistics': ['#3b4a7a', '🔬'], 'Infectious diseases': ['#8a2f3b', '🦠'], 'NCDs': ['#7a3d1d', '🫀'],
    'Occupational health': ['#5b4a1e', '🦺'], 'Travel medicine': ['#1f5a7a', '✈️'], 'Environmental health & climate': ['#2f5d34', '🌍'], 'Maternal & child health': ['#7a2f5e', '👶'],
    'Nutrition': ['#5a5a16', '🥗'], 'Mental health': ['#4b3f7f', '🧠'], 'Health systems & policy': ['#0f5a52', '🏛️'], 'Digital health & AI': ['#334e8a', '💻'],
    'One Health & AMR': ['#3f5f2a', '🐾'], 'Equity & gender': ['#6d3a7a', '⚖️']};
  const OTHER = ['#0f3d3a', '🩺'], HINT = 'epinava-feed-hint';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (cls, text, on) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', on); return b; };
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const web = u => /^https?:\/\//i.test(u || '');

  const css = el('style'); css.textContent = `
  .cf{border:0;padding:0;margin:0;width:100vw;max-width:none;height:100vh;height:100dvh;max-height:none;background:#0b1f1d;color:#fff;font-family:inherit;overflow:hidden}
  .cf::backdrop{background:#0b1f1d}
  .cf-here{outline:3px solid #f2b632;outline-offset:3px;border-radius:12px;transition:outline-color 1s}
  .cf *{box-sizing:border-box}
  .cf-card p,.cf-card h2,.cf-lines div,.cf-lines b{color:#fff !important}      /* the site's own text colour is dark */
  .cf-scroll{height:100%;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;outline:none;scrollbar-width:none}
  .cf-scroll::-webkit-scrollbar{display:none}
  .cf-card{min-height:100%;scroll-snap-align:start;scroll-snap-stop:always;display:flex;flex-direction:column;justify-content:center;max-width:560px;margin:0 auto;padding:4.6rem 1.4rem 5rem;background:var(--c);position:relative;outline:none}
  .cf-pic{font-size:3.6rem;line-height:1;margin-bottom:1rem}
  .cf-tags{display:flex;flex-wrap:wrap;gap:.4rem;margin-bottom:.8rem}
  .cf-tags span{background:rgba(255,255,255,.18);border-radius:999px;padding:.12rem .7rem;font-size:.82rem;font-weight:600}
  .cf-due{align-self:flex-start;background:#fff;color:#7a1f2b;border-radius:8px;padding:.2rem .65rem;font-size:.92rem;font-weight:700;margin-bottom:.8rem}
  .cf-card h2{margin:0 0 .6rem;padding:0;border:0;color:#fff;font-size:1.65rem;line-height:1.25;font-weight:700;overflow-wrap:anywhere}
  .cf-card.long h2{font-size:1.3rem}
  .cf-org{margin:0 0 .9rem;font-size:.95rem;opacity:.92}
  .cf-text{margin:0 0 .9rem;font-size:1.06rem;line-height:1.5}
  .cf-ai{background:#fbf1cf;color:#54440f;border-radius:4px;padding:0 .4rem;font-size:.75rem;font-weight:700;margin-right:.4rem}
  .cf-lines{margin:0 0 .9rem;font-size:.95rem;line-height:1.45}.cf-lines b{font-weight:700}.cf-lines div{margin-bottom:.2rem}
  .cf-do{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;margin-top:.5rem}
  .cf-do a,.cf-do button,.cf-top button,.cf-step button{font:inherit;cursor:pointer;min-height:44px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center}
  .cf-do .go{background:#fff;color:#12312e;font-weight:700;text-decoration:none;padding:.4rem 1.2rem}
  .cf-do button{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.75);padding:.4rem 1rem}
  .cf-do .quiet{border:0;text-decoration:underline;padding:.4rem .3rem;font-size:.88rem}
  .cf-by{margin:.9rem 0 0;font-size:.85rem;opacity:.9}
  .cf-hint{position:absolute;left:0;right:0;bottom:1.6rem;text-align:center;font-size:.95rem;font-weight:600}
  .cf-top{position:absolute;z-index:2;top:0;left:0;right:0;max-width:560px;margin:0 auto;padding:.55rem .8rem .4rem;display:flex;gap:.5rem;align-items:center;justify-content:space-between}
  .cf-top button{background:rgba(0,0,0,.42);color:#fff;border:0;padding:.3rem 1rem;font-weight:600}
  .cf-top span{background:rgba(0,0,0,.42);border-radius:999px;padding:.3rem .8rem;font-size:.9rem;font-weight:600}
  .cf-bar{position:absolute;z-index:3;top:0;left:0;height:4px;background:#ffd166;width:0;transition:width .2s}
  .cf-step{position:absolute;z-index:2;right:max(1rem,calc(50% - 350px));bottom:1.2rem;display:none;flex-direction:column;gap:.5rem}
  .cf-step button{width:48px;height:48px;background:#fff;color:#12312e;border:0;font-size:1.3rem}
  .cf-step button:disabled{opacity:.35;cursor:default}
  .cf :focus-visible{outline:3px solid #ffd166;outline-offset:2px}
  @media (hover:hover) and (pointer:fine){.cf-step{display:flex}.cf-hint{display:none}}
  @media (prefers-reduced-motion:reduce){.cf-bar{transition:none}}
  .cf-on{overflow:hidden}
  .cf-list > *{cursor:pointer}`;
  document.head.appendChild(css);

  function wire(o) {
    let box = null, cards = [], at = 0, pushed = false, from = null, seen = null;
    o.list.classList.add('cf-list');
    const KEY = 'epinava-feed-at:' + location.pathname + location.search;
    // coming back to this page in the same tab: once the list is drawn, bring back the card you were reading
    let want = ''; try { want = sessionStorage.getItem(KEY) || ''; } catch (_) { /* private window */ }
    if (want && !location.hash) {
      const find = () => { const t = [...o.list.querySelectorAll(o.title)].find(a => a.textContent.trim().slice(0, 120) === want); if (!t) return false;
        const row = [...o.list.children].find(k => k.contains(t)); (row || t).scrollIntoView({block: 'center'}); if (row) { row.classList.add('cf-here'); setTimeout(() => row.classList.remove('cf-here'), 2600); } return true; };
      if (!find()) { const mo = new MutationObserver(() => { if (find()) mo.disconnect(); }); mo.observe(o.list, {childList: true, subtree: true}); setTimeout(() => mo.disconnect(), 12000); }
    }

    function card(x, i, n) {
      const v = o.view(x), [c, pic] = CardFeed.look(v.area), a = el('article', 'cf-card' + ((v.title + (v.text || '')).length > 260 || v.title.length > 120 ? ' long' : ''));
      a.style.setProperty('--c', c); a.tabIndex = -1; a.setAttribute('aria-label', `${i + 1} of ${n}: ${v.title}`);
      const p = el('div', 'cf-pic', pic); p.setAttribute('aria-hidden', 'true'); a.append(p);
      const tags = (v.tags || []).filter(Boolean); if (tags.length) { const t = el('div', 'cf-tags'); tags.slice(0, 4).forEach(s => t.append(el('span', '', s))); a.append(t); }
      if (v.due) a.append(el('div', 'cf-due', v.due));
      a.append(el('h2', '', v.title)); if (v.org) a.append(el('p', 'cf-org', v.org));
      if (v.text) { const t = el('p', 'cf-text'); if (v.ai) t.append(el('span', 'cf-ai', v.ai)); t.append(v.text); a.append(t); }
      const lines = (v.lines || []).filter(l => l[1] && !/^see the announcement$/i.test(l[1])); if (lines.length) { const d = el('div', 'cf-lines'); lines.forEach(([k, s]) => { const r = el('div'); r.append(el('b', '', k + ': '), s); d.append(r); }); a.append(d); }
      const act = el('div', 'cf-do');
      if (web(v.url)) { const g = el('a', 'go', v.action + ' ↗'); g.href = v.url; g.target = '_blank'; g.rel = 'noopener noreferrer'; act.append(g); }
      if (v.share) act.append(button('', 'Share', async e => {
        const b = e.currentTarget;
        if (navigator.share) { try { await navigator.share(v.share); return; } catch (err) { if (err && err.name === 'AbortError') return; } }      // sharing not allowed here: copy instead
        try { await navigator.clipboard.writeText([v.share.text, v.share.url].filter(Boolean).join('\n')); b.textContent = 'Copied ✓'; } catch (_) { b.textContent = 'Could not copy'; }
        setTimeout(() => { b.textContent = 'Share'; }, 2500);
      }));
      if (window.EpinavaReport) act.append(button('quiet', 'Report a mistake', () => EpinavaReport.open({item: v.title})));
      a.append(act); if (v.by) a.append(el('p', 'cf-by', '✓ Added by ' + v.by));
      return a;
    }
    function last(n) {
      const a = el('article', 'cf-card'); a.style.setProperty('--c', OTHER[0]); a.tabIndex = -1;
      a.append(el('div', 'cf-pic', '✓'), el('h2', '', 'That is everything'), el('p', 'cf-text', `You have reached the end of ${n === 1 ? 'the 1 card' : `all ${n} cards`} in ${o.what()}. New ones come every morning.`));
      const act = el('div', 'cf-do'); act.append(Object.assign(button('go', 'Back to the list', close), {style: 'border:0;background:#fff;color:#12312e'}), button('', 'Start again', () => go(0)));
      if (o.more) { const m = el('a', '', o.more.text); m.href = o.more.href; m.style.cssText = 'color:#fff;padding:.4rem .3rem'; act.append(m); }
      a.append(act); return a;
    }
    function mark() {
      const n = cards.length - 1, end = at >= n;
      box.count.textContent = end ? 'The end' : `${at + 1} of ${n}`; box.bar.style.width = Math.round(100 * Math.min(at + 1, n) / n) + '%';
      box.prev.disabled = at === 0; box.next.disabled = end;
      if (at > from) { const h = box.d.querySelector('.cf-hint'); if (h) h.remove(); try { localStorage.setItem(HINT, '1'); } catch (_) { /* private window */ } }
    }
    function go(i, focus) {
      i = Math.max(0, Math.min(cards.length - 1, i)); const far = Math.abs(i - at) > 1; at = i; mark();
      cards[i].scrollIntoView({block: 'start', behavior: calm() || far ? 'auto' : 'smooth'});
      if (focus !== false) cards[i].focus({preventScroll: true});          // a screen reader then reads the new card
    }
    function open(i) {
      const items = o.items(); if (!items.length || box) return;
      from = i; at = i;
      const d = el('dialog', 'cf'); d.setAttribute('aria-label', 'Reading ' + o.what() + ', one card at a time');
      const s = el('div', 'cf-scroll'), top = el('div', 'cf-top'), count = el('span'), bar = el('div', 'cf-bar'), step = el('div', 'cf-step');
      count.setAttribute('aria-live', 'polite');
      cards = items.map((x, k) => card(x, k, items.length)); cards.push(last(items.length)); s.append(...cards);
      const prev = button('', '↑', () => go(at - 1)), next = button('', '↓', () => go(at + 1)); prev.setAttribute('aria-label', 'Previous card'); next.setAttribute('aria-label', 'Next card'); step.append(prev, next);
      const back = button('', '← List', close); back.setAttribute('aria-label', 'Back to the list'); top.append(back);
      if (o.audio && !o.audio.paused) {                                   // the daily discussion goes on while reading
        const t = button('', '⏸ Discussion', () => o.audio.paused ? o.audio.play() : o.audio.pause());
        const name = () => { t.textContent = (o.audio.paused ? '▶' : '⏸') + ' Discussion'; t.setAttribute('aria-label', (o.audio.paused ? 'Play' : 'Pause') + ' the daily discussion'); };
        name(); o.audio.addEventListener('play', name); o.audio.addEventListener('pause', name); top.append(t);
      }
      top.append(count); d.append(bar, top, s, step); document.body.append(d);
      let hinted = false; try { hinted = !!localStorage.getItem(HINT); } catch (_) { /* private window */ }
      if (!hinted) { const h = el('div', 'cf-hint', '↑ Swipe up for the next one'); h.setAttribute('aria-hidden', 'true'); cards[i].append(h); }
      box = {d, count, bar, prev, next};
      document.documentElement.classList.add('cf-on');
      d.showModal(); cards[i].scrollIntoView({block: 'start', behavior: 'auto'}); cards[i].focus({preventScroll: true}); mark();
      seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const k = cards.indexOf(e.target); if (k >= 0 && k !== at) { at = k; mark(); } } }), {root: s, rootMargin: '-50% 0px -50% 0px'});
      cards.forEach(c => seen.observe(c));
      d.addEventListener('cancel', e => { e.preventDefault(); if (!d.querySelector('.rp-back')) close(); });
      d.addEventListener('close', () => { if (box && box.d === d) close(); });       // the phone's Back button can close it by itself
      d.addEventListener('keydown', e => {
        if (e.target.closest('input,textarea,select,.rp-back') || e.altKey || e.ctrlKey || e.metaKey) return;
        const k = {ArrowDown: at + 1, PageDown: at + 1, ArrowUp: at - 1, PageUp: at - 1, Home: 0, End: cards.length - 1}[e.key] ?? (e.key === ' ' && !e.target.closest('button,a') ? at + (e.shiftKey ? -1 : 1) : null);
        if (k !== null) { e.preventDefault(); go(k); }
      });
      // the phone's own Back button or gesture closes the feed instead of leaving the page
      pushed = false; if (o.history !== false) { try { history.pushState({feed: true}, ''); pushed = true; } catch (_) { /* not allowed here */ } }
    }
    function shut() {
      if (!box) return; const b = box; box = null; if (seen) seen.disconnect();
      if (b.d.open) b.d.close(); b.d.remove(); document.documentElement.classList.remove('cf-on');
      // back in the list at the card you stopped on (not the one you first tapped), and remembered for when you come back
      const rows = [...o.list.children].filter(k => k.querySelector(o.title)), t = rows[Math.min(at, rows.length - 1)], l = t && t.querySelector(o.title);
      if (t) { t.scrollIntoView({block: 'center', behavior: 'auto'}); if (l) l.focus({preventScroll: true}); try { sessionStorage.setItem(KEY, l ? l.textContent.trim().slice(0, 120) : ''); } catch (_) { /* private window */ } }
    }
    function close() { if (pushed) { pushed = false; history.back(); } shut(); }
    window.addEventListener('popstate', () => { pushed = false; shut(); });

    o.list.addEventListener('click', e => {
      const c = [...o.list.children].find(k => k.contains(e.target)); if (!c || !c.querySelector(o.title)) return;
      const a = e.target.closest('a'); if (e.target.closest('button,input,select,label,summary,[role=menu]') || (a && !a.matches(o.title))) return;
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;              // open the report in a new tab as usual
      if (!a && String(window.getSelection ? getSelection() : '').length > 0) return;         // someone is marking text
      if (typeof HTMLDialogElement === 'undefined') return;                                  // an old browser: the link works as before
      e.preventDefault(); open([...o.list.children].filter(k => k.querySelector(o.title)).indexOf(c));
    });
    return {open, close};
  }
  window.CardFeed = {wire, look: area => LOOK[area] || OTHER};
})();
