/* Admin decisions made in the swipe app (admin.html), read by the public pages.
   EpinavaDecisions.load() -> {get(kind, title) -> decision or undefined}.
   Uses Firestore's REST API (no Firebase library needed); cached for 5 minutes. */
(function () {
  function keyId(kind, title) {   // same as key_id() in scripts/decisions.py
    const s = String(title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 80);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = (((h << 5) + h) + s.charCodeAt(i)) >>> 0;
    return kind[0] + h.toString(16);
  }
  function val(v) {
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return +v.integerValue;
    if ('doubleValue' in v) return v.doubleValue;
    if ('mapValue' in v) { const o = {}; Object.entries(v.mapValue.fields || {}).forEach(([k, x]) => o[k] = val(x)); return o; }
    return null;
  }
  const base = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, '');
  let pending = null;
  function load() {
    if (pending) return pending;
    pending = (async () => {
      let items = {};
      try {
        const c = sessionStorage.getItem('epinava-decisions');
        if (c) { const j = JSON.parse(c); if (Date.now() - j.at < 5 * 60e3) items = j.items; else throw 0; }
        else throw 0;
      } catch (_) {
        try {
          const cfg = await fetch(base + 'firebase-config.json', {cache: 'no-cache'}).then(r => r.json());
          if (cfg.projectId && cfg.apiKey) {
            const r = await fetch(`https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/public/decisions?key=${cfg.apiKey}`);
            if (r.ok) { const d = await r.json(); items = val((d.fields || {}).items || {mapValue: {}}) || {}; }
          }
          sessionStorage.setItem('epinava-decisions', JSON.stringify({at: Date.now(), items}));
        } catch (_) { /* offline or not set up: show everything */ }
      }
      return {items, keyId, get: (kind, title) => items[keyId(kind, title)]};
    })();
    return pending;
  }
  // News: drop hidden headlines, put pinned ones first.
  async function applyNews(items) {
    const D = await load();
    const out = [];
    items.forEach(it => { const d = D.get('news', it.title); if (d && d.s === 'hidden') return; if (d && d.s === 'pinned') it.pinned = true; if (d && d.bn && d.s !== 'hidden') it.added_by = d.bn; out.push(it); });
    return out.filter(x => x.pinned).concat(out.filter(x => !x.pinned));
  }
  // Funding calls: drop hidden ones; add closing dates and the "checked" mark from the admin.
  async function applyOpportunities(items) {
    const D = await load();
    return items.filter(x => {
      const d = D.get('opportunity', x.title); if (!d) return true;
      if (d.s === 'hidden') return false;
      x.checked = true;
      if (d.bn) x.added_by = d.bn;
      if (d.r) { x.rolling = true; x.deadline_date = ''; x.deadline = 'Open (no fixed closing date)'; }
      else if (d.d) x.deadline_date = d.d;
      if (d.es) x.event_start = d.es;
      if (d.ee) x.event_end = d.ee;
      if (d.ab) x.abstract_date = d.ab;
      return true;
    });
  }
  window.EpinavaDecisions = {load, keyId, applyNews, applyOpportunities};
})();
