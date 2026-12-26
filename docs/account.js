/* Account button in the top bar of every page (NGO site and journal).
   Uses the research consortium's sign-in (email code or ORCID): its token is kept in this browser
   as "epinava-rc-token"; your details live in the consortium's private Google Sheet.
   Saved posts (news, calls, events) are kept in this browser ("epinava-saved"). */
(() => {
  'use strict';
  if (window.EpinavaAccount) return;
  const ROOT = location.hostname.endsWith('epinava.org') || location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? '/' : (document.querySelector('meta[name="quarto:offset"]') || {}).content || './';
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const token = () => get('epinava-rc-token');
  const el = (t, a, ...kids) => { const n = document.createElement(t); Object.entries(a || {}).forEach(([k, v]) => k.startsWith('on') ? n.addEventListener(k.slice(2), v) : v != null && v !== false && n.setAttribute(k, v)); kids.flat().forEach(c => c != null && c !== false && n.append(c)); return n; };

  /* ---------- saved posts ---------- */
  const saved = {
    list: () => get('epinava-saved') || [],
    has: url => saved.list().some(x => x.url === url),
    toggle(item) {
      const l = saved.list(), i = l.findIndex(x => x.url === item.url);
      if (i >= 0) l.splice(i, 1); else l.unshift(Object.assign({saved: new Date().toISOString()}, item));
      put('epinava-saved', l.slice(0, 200)); draw(); sync(); document.dispatchEvent(new Event('epinava-saved')); return i < 0;
    },
    remove(url) { put('epinava-saved', saved.list().filter(x => x.url !== url)); draw(); sync(); },
  };

  /* ---------- keeping saved posts with the account (Epinava Site Apps Script, see _admin/epinava-site-apps-script) ---------- */
  const SITE_API = window.EPINAVA_SITE_API || 'https://script.google.com/macros/s/AKfycby4Fb1XNCK_-u1zc5qaVed5puoPg02u3Ui5DrVz4PL7wM_KMs2-OxDWawhY_hCrzmg-/exec';   // Epinava Site web app
  let syncTimer = null;
  async function post(body) { const r = await fetch(SITE_API, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(body)}).then(x => x.json()); if (!r.ok) throw new Error(r.error || 'failed'); return r; }
  function sync() {
    if (!SITE_API || !token()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => post({a: 'saved', t: token(), list: saved.list()}).then(() => { saved.synced = true; }).catch(() => {}), 800);
  }
  async function pull() {
    if (!SITE_API || !token()) return;
    try {
      const r = await post({a: 'saved', t: token()}), mine = saved.list(), seen = new Set(mine.map(x => x.url));
      const merged = mine.concat((r.list || []).filter(x => x.url && !seen.has(x.url))).sort((a, b) => String(b.saved).localeCompare(String(a.saved)));
      put('epinava-saved', merged.slice(0, 200)); saved.synced = true;
      if (merged.length !== (r.list || []).length) sync();
      document.dispatchEvent(new Event('epinava-saved')); draw();
    } catch (e) {}
  }

  /* ---------- who is signed in ---------- */
  async function api() {
    if (window.CONSORTIUM_API) return window.CONSORTIUM_API;
    await new Promise(ok => { const s = el('script', {src: ROOT + 'consortium-api.js?v=2'}); s.onload = s.onerror = ok; document.head.append(s); });
    return window.CONSORTIUM_API;
  }
  async function fetchMe() {
    const t = token(); if (!t) { put('epinava-acct', null); return null; }
    const c = get('epinava-acct');
    if (c && c.t === t && c.me && c.me.v === 3 && Date.now() - c.at < 6 * 3600e3) return c.me;
    try {
      const url = await api(); if (!url) return c && c.me;
      const r = await fetch(url, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify({a: 'me', t})}).then(x => x.json());
      if (!r.ok) { if (r.signIn) { put('epinava-rc-token', null); put('epinava-acct', null); } return null; }
      const m = r.data || r, p = m.profile || {};
      const me = {email: m.email || '', name: p['Your name'] || p.Name || p.name || '', orcid: (m.from || {}).orcid || p['ORCID iD'] || '', institution: p.Institution || p['Institution'] || '', stage: p['Career stage'] || '', country: p.Country || '', topics: p.Topics || '', experience: p.Experience || '', others: String(p['Other emails'] || '').split(/[\s,;]+/).filter(x => x.indexOf('@') > 0), owner: !!m.owner, v: 3};
      put('epinava-acct', {t, at: Date.now(), me}); return me;
    } catch (e) { return c && c.me; }
  }
  // a signed-in call to the account server (used by My profile for extra email addresses)
  async function call(a, o) {
    const url = await api(), t = token(); if (!url || !t) throw new Error('Please sign in first.');
    const r = await fetch(url, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(Object.assign({a, t}, o || {}))}).then(x => x.json());
    if (!r.ok) throw new Error(r.error || r.message || 'That did not work.');
    put('epinava-acct', null); return r.data;
  }
  function signOut() { put('epinava-rc-token', null); put('epinava-acct', null); location.reload(); }

  /* ---------- the button ---------- */
  let me = null, box = null;
  const initials = m => ((m.name || m.email || '?').match(/\b\w/g) || ['?']).slice(0, 2).join('').toUpperCase();
  function menu() {
    const n = saved.list().length;
    return el('div', {class: 'ep-acct-menu', role: 'menu'},
      me ? [el('div', {class: 'ep-acct-who'}, el('small', {}, 'Signed in as'), el('b', {}, me.name || me.email), me.name ? el('span', {}, me.email) : null),
        el('a', {href: ROOT + 'profile.html', role: 'menuitem'}, 'My profile'),
        el('a', {href: ROOT + 'profile.html#saved', role: 'menuitem'}, 'Saved posts' + (n ? ` (${n})` : '')),
        el('a', {href: ROOT + 'research_consortium.html', role: 'menuitem'}, 'Research consortium'),
        el('button', {type: 'button', role: 'menuitem', class: 'out', onclick: signOut}, 'Sign out')]
      : [el('a', {href: ROOT + 'research_consortium.html?signin=1&back=' + encodeURIComponent(location.pathname), role: 'menuitem', class: 'in'}, 'Sign in'),
         el('a', {href: ROOT + 'research_consortium.html?signup=1&back=' + encodeURIComponent(location.pathname), role: 'menuitem'}, 'Sign up'),
        el('p', {}, 'One account for the website, the journal and the consortium. Use ORCID, or your email (a one-time code, no password). New here? The same button creates your account.'),
        el('a', {href: ROOT + 'profile.html#saved', role: 'menuitem'}, 'Saved posts' + (n ? ` (${n})` : ''))]);
  }
  function draw() {
    if (!box) return;
    const open = box.classList.contains('open');
    box.replaceChildren(
      el('button', {type: 'button', class: 'ep-acct-btn' + (me ? ' on' : ''), 'aria-haspopup': 'true', 'aria-expanded': String(open), title: me ? 'Signed in as ' + me.email : 'Sign in',
        onclick: e => { e.stopPropagation(); box.classList.toggle('open'); draw(); }},
        me ? el('span', {class: 'ep-acct-av'}, initials(me)) : el('span', {class: 'ep-acct-ic', 'aria-hidden': 'true'}),
        el('span', {class: 'ep-acct-tx'}, me ? (me.name || me.email).split(' ')[0].split('@')[0] : 'Sign in')),
      ...(open ? [menu()] : []));
  }
  function place() {
    const nav = document.querySelector('#quarto-header .navbar-container, #quarto-header nav .container-fluid, #quarto-header nav');
    if (!nav) return false;
    // a dark top bar (the journal) gets a dark menu panel
    try { const c = (getComputedStyle(nav.closest('nav') || nav).backgroundColor.match(/\d+/g) || []).map(Number); if (c.length >= 3 && (c[3] === undefined || c[3] > 0) && c[0] * .3 + c[1] * .59 + c[2] * .11 < 110) document.documentElement.classList.add('ep-dark-nav'); } catch (e) { /* keep the light panel */ }
    box = el('div', {class: 'ep-acct'});
    const tools = nav.querySelector('.quarto-navbar-tools, #quarto-search');
    const toggler = nav.querySelector('.navbar-toggler');
    // keep it outside the collapsing menu so it shows on phones too
    if (tools && tools.parentNode === nav) nav.insertBefore(box, tools); else if (toggler && toggler.parentNode) toggler.parentNode.insertBefore(box, toggler.nextSibling); else nav.append(box);
    document.addEventListener('click', e => { if (box.classList.contains('open') && !box.contains(e.target)) { box.classList.remove('open'); draw(); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('open')) { box.classList.remove('open'); draw(); } });
    return true;
  }
  const css = `
.ep-acct{position:relative;display:flex;align-items:center;margin:0 .35rem 0 auto;order:9}
.ep-acct-btn{display:inline-flex;align-items:center;gap:.45rem;min-height:40px;padding:.25rem .8rem .25rem .3rem;border:1px solid #cfe0da;border-radius:999px;background:#fff;color:#0b2f2a;font:600 .9rem/1 Inter,Roboto,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
.ep-acct-btn:hover{border-color:#0e6b61}.ep-acct-btn:focus-visible{outline:3px solid #f0a37c;outline-offset:2px}
.ep-acct-ic{width:28px;height:28px;border-radius:50%;background:#eef5f2 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230e6b61' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='12' cy='8' r='4'/%3E%3Cpath d='M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6'/%3E%3C/svg%3E") center/18px no-repeat}
.ep-acct-av{width:28px;height:28px;border-radius:50%;background:#0e6b61;color:#fff;display:grid;place-items:center;font-size:.75rem;font-weight:700}
.ep-acct-menu{position:absolute;right:0;top:calc(100% + .4rem);z-index:2000;min-width:240px;max-width:86vw;background:#fff;border:1px solid #d5e0dc;border-radius:14px;box-shadow:0 12px 32px rgba(11,47,42,.18);padding:.5rem;font:400 .92rem/1.35 Inter,Roboto,system-ui,sans-serif}
.ep-acct-menu a,.ep-acct-menu button{display:block;width:100%;text-align:left;padding:.6rem .75rem;border-radius:10px;border:0;background:none;color:#17302c;text-decoration:none;font:inherit;cursor:pointer}
.ep-acct-menu a:hover,.ep-acct-menu button:hover{background:#eef5f2}
.ep-acct-menu a.in{background:#0e6b61;color:#fff;font-weight:700;text-align:center}
.ep-acct-menu .out{color:#b42318;border-top:1px solid #e5ece9;border-radius:0 0 10px 10px;margin-top:.3rem}
.ep-acct-menu p{margin:.4rem .75rem .5rem;color:#52665f;font-size:.82rem}
.ep-acct-who{padding:.5rem .75rem .7rem;border-bottom:1px solid #e5ece9;margin-bottom:.3rem;display:flex;flex-direction:column;gap:.1rem;word-break:break-word}
.ep-acct-who small{color:#52665f}.ep-acct-who span{color:#52665f;font-size:.82rem}
.ep-save{display:inline-flex;align-items:center;gap:.3rem;min-height:36px;padding:.2rem .7rem;border:1px solid #cfe0da;border-radius:999px;background:#fff;color:#0e6b61;font:600 .82rem/1 Inter,Roboto,system-ui,sans-serif;cursor:pointer}
.ep-save[aria-pressed="true"]{background:#0e6b61;color:#fff;border-color:#0e6b61}
@media (max-width:600px){.ep-acct-tx{display:none}.ep-acct-btn{padding:.25rem}.ep-acct{margin:0 .15rem}#quarto-header .navbar-container{flex-wrap:nowrap;min-width:0}#quarto-header .navbar-brand-container{margin-left:0!important;margin-right:auto!important;min-width:0}#quarto-header #quarto-search{margin-left:0!important}}
/* phones and tablets: the menu opens as a full-width panel under the top bar (computers keep the bar) */
@media (max-width:1199.98px){
#quarto-header nav.navbar{position:relative}
#quarto-header #navbarCollapse{position:absolute;top:100%;left:0;right:0;z-index:1040;background:#fff;border-top:1px solid #e3ebe8;box-shadow:0 0 0 100vmax rgba(11,47,42,.42);clip-path:inset(0 0 -100vmax 0);max-height:calc(100dvh - 62px);overflow-y:auto;overscroll-behavior:contain;padding:.35rem 1rem 1.1rem}
#quarto-header #navbarCollapse .navbar-nav{max-height:none;overflow:visible;width:100%;margin:0!important}
#quarto-header #navbarCollapse .nav-item{border-bottom:1px solid #edf2f0}
#quarto-header #navbarCollapse .nav-link{display:flex;align-items:center;justify-content:space-between;min-height:52px;padding:.55rem .35rem!important;font-size:1.02rem}
#quarto-header #navbarCollapse .dropdown-toggle::after{border:0;width:9px;height:9px;margin-left:.8rem;border-right:2px solid #6b7d77;border-bottom:2px solid #6b7d77;transform:rotate(45deg) translateY(-3px);transition:transform .2s}
#quarto-header #navbarCollapse .dropdown-toggle.show{color:#0e6b61!important}
#quarto-header #navbarCollapse .dropdown-toggle.show::after{transform:rotate(-135deg) translateY(-2px);border-color:#0e6b61}
#quarto-header #navbarCollapse .dropdown-menu{position:static!important;transform:none!important;inset:auto!important;box-shadow:none;border:0;background:#f2f7f5;border-radius:12px;padding:.3rem;margin:0 0 .7rem}
#quarto-header #navbarCollapse .dropdown-item{padding:.7rem .85rem;font-size:.96rem;white-space:normal;color:#17302c;border-radius:9px}
#quarto-header #navbarCollapse .dropdown-item:hover,#quarto-header #navbarCollapse .dropdown-item:active{background:#e2efea;color:#0e6b61}
#quarto-header #navbarCollapse .dropdown-header,#quarto-header #navbarCollapse .dropdown-divider{margin-inline:.85rem}
#quarto-header #navbarCollapse .navbar-nav.ms-auto .nav-item{border:0}
#quarto-header #navbarCollapse .navbar-nav.ms-auto .nav-link{justify-content:center;margin:1rem 0 0!important;min-height:50px;border-radius:12px;font-size:1.02rem}
#quarto-header .navbar-toggler{border:0;box-shadow:none}
html.ep-dark-nav #quarto-header #navbarCollapse{background:#0b2f2a;border-top-color:rgba(255,255,255,.14)}
html.ep-dark-nav #quarto-header #navbarCollapse .nav-item{border-bottom-color:rgba(255,255,255,.12)}
html.ep-dark-nav #quarto-header #navbarCollapse .nav-link{color:#eef6f2!important}
html.ep-dark-nav #quarto-header #navbarCollapse .dropdown-toggle::after{border-color:#9fc3b8}
html.ep-dark-nav #quarto-header #navbarCollapse .dropdown-toggle.show,html.ep-dark-nav #quarto-header #navbarCollapse .nav-link:hover{color:#F2B632!important}
html.ep-dark-nav #quarto-header #navbarCollapse .dropdown-toggle.show::after{border-color:#F2B632}
html.ep-dark-nav #quarto-header #navbarCollapse .dropdown-menu{background:rgba(255,255,255,.07)}
html.ep-dark-nav #quarto-header #navbarCollapse .dropdown-item{color:#e3efea}
html.ep-dark-nav #quarto-header #navbarCollapse .dropdown-item:hover{background:rgba(255,255,255,.1);color:#fff}
html.ep-dark-nav #quarto-header .navbar-toggler[aria-expanded="true"] .navbar-toggler-icon{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23ffffff' stroke-width='2.2' stroke-linecap='round'%3E%3Cpath d='M6 6l12 12M18 6L6 18'/%3E%3C/svg%3E")!important}
#quarto-header .navbar-toggler[aria-expanded="true"] .navbar-toggler-icon{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230b2f2a' stroke-width='2.2' stroke-linecap='round'%3E%3Cpath d='M6 6l12 12M18 6L6 18'/%3E%3C/svg%3E")}
}`;

  /* save buttons on any card that has a link: pages call EpinavaAccount.saveButton(item) */
  function saveButton(item) {
    const b = el('button', {type: 'button', class: 'ep-save', 'aria-pressed': String(saved.has(item.url)), title: 'Keep this in Saved posts as a reminder'});
    const label = () => { const on = saved.has(item.url); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '★ Saved' : '☆ Save'; };
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); saved.toggle(item); label(); });
    label(); return b;
  }
  /* any element <span class="ep-save-slot" data-url data-title data-kind data-source data-due> becomes a Save button */
  function fill(root) {
    (root || document).querySelectorAll('.ep-save-slot:not([data-done])').forEach(s => {
      s.setAttribute('data-done', '');
      const d = s.dataset; if (!d.url) return;
      s.append(saveButton({url: d.url, title: d.title || d.url, kind: d.kind || '', source: d.source || '', due: d.due || ''}));
    });
  }
  new MutationObserver(() => fill()).observe(document.documentElement, {childList: true, subtree: true});
  window.EpinavaAccount = {saved, saveButton, fill, me: () => me, fetchMe, call, signOut, ROOT, get synced() { return !!saved.synced; }};

  function start() {
    document.head.append(el('style', {}, css));
    if (!place()) return;
    const c = get('epinava-acct'); if (token() && c && c.t === token()) me = c.me;   // show at once, then check
    draw();
    fetchMe().then(m => { me = m; draw(); document.dispatchEvent(new CustomEvent('epinava-account', {detail: m})); if (m) pull(); });
  }

  // ---- remember where you were on the page --------------------------------------------------
  // News and calls are drawn after the page opens, so the browser cannot put you back where you were
  // when you return from a story (phones often reload the page while the story is open). Keep the
  // position for this page and go back to it once the cards are there.
  (function () {
    const KEY = 'ep-scroll:' + location.pathname + location.search;
    const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
    const write = o => { try { sessionStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
    let out = false, timer = 0;
    const save = () => write({y: Math.round(scrollY), t: Date.now(), out});
    addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(save, 150); }, {passive: true});
    addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
    document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a && (a.target === '_blank' || a.host !== location.host)) { out = true; save(); } }, true);
    addEventListener('pageshow', e => { if (e.persisted) out = false; });

    const was = read();
    const nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0] || {}).type;
    if (!was || was.y < 200 || location.hash) return;
    if (!(nav === 'back_forward' || nav === 'reload' || (was.out && Date.now() - was.t < 45 * 60e3))) return;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    let stop = false; const quit = () => { stop = true; };
    ['wheel', 'touchstart', 'keydown'].forEach(ev => addEventListener(ev, quit, {once: true, passive: true}));
    const t0 = Date.now();
    (function tryIt() {
      if (stop) return;
      const room = document.documentElement.scrollHeight - innerHeight;
      if (room >= was.y - 5) { scrollTo(0, was.y); out = false; save(); return; }
      if (Date.now() - t0 < 8000) setTimeout(tryIt, 120); else scrollTo(0, Math.max(0, room));
    })();
  })();
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
