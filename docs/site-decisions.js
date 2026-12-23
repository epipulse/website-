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
    if ('timestampValue' in v) return v.timestampValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
    if ('mapValue' in v) { const o = {}; Object.entries(v.mapValue.fields || {}).forEach(([k, x]) => o[k] = val(x)); return o; }
    return null;
  }
  const base = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, '');
  let pending = null;
  function load() {
    if (pending) return pending;
    pending = (async () => {
      let items = {}, added = {};
      try {
        const c = sessionStorage.getItem('epinava-decisions');
        if (c) { const j = JSON.parse(c); if (Date.now() - j.at < 5 * 60e3) { items = j.items; added = j.added || {}; } else throw 0; }
        else throw 0;
      } catch (_) {
        try {
          const cfg = await fetch(base + 'firebase-config.json', {cache: 'no-cache'}).then(r => r.json());
          if (cfg.projectId && cfg.apiKey) {
            const get = name => fetch(`https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/public/${name}?key=${cfg.apiKey}`)
              .then(r => r.ok ? r.json() : {}).then(d => val((d.fields || {}).items || {mapValue: {}}) || {}).catch(() => ({}));
            [items, added] = await Promise.all([get('decisions'), get('added')]);
          }
          sessionStorage.setItem('epinava-decisions', JSON.stringify({at: Date.now(), items, added}));
        } catch (_) { /* offline or not set up: show everything */ }
      }
      const manual = kind => Object.entries(added).filter(([, x]) => x && x.k === kind && x.title).map(([id, x]) => Object.assign({_id: id}, x));
      return {items, added, manual, keyId, get: (kind, title) => items[keyId(kind, title)]};
    })();
    return pending;
  }
  // News: drop hidden headlines, put pinned ones first.
  async function applyNews(items) {
    const D = await load();
    const have = new Set(items.map(it => keyId('news', it.title)));
    D.manual('news').filter(x => !have.has(x._id) && Date.now() - new Date(x.date) < 14 * 864e5).forEach(x =>
      items.push({title: x.title, link: x.url, source: x.org, date: x.date, category: x.category || 'India', summary: x.summary || ''}));
    items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const out = [];
    items.forEach(it => { const d = D.get('news', it.title); if (d && d.s === 'hidden') return; if (d && d.s === 'pinned') it.pinned = true; if (d && d.bn && (d.s === 'approved' || d.s === 'pinned')) it.added_by = d.bn; out.push(it); });
    return out.filter(x => x.pinned).concat(out.filter(x => !x.pinned));
  }
  // Funding calls: drop hidden ones; add closing dates and the "checked" mark from the admin.
  async function applyOpportunities(items) {
    const D = await load();
    const have = new Set(items.map(x => keyId('opportunity', x.title)));
    D.manual('opportunity').filter(x => !have.has(x._id)).forEach(x => items.unshift({title: x.title, org: x.org, type: x.type, areas: x.areas || ['All areas'],
      region: x.region || 'India', place: x.place || '', open_to: x.open_to || '', open_countries: x.open_countries || '', audience: x.audience || [], supports: x.supports || [], govt_college: x.govt_college || '', url: x.url, date: x.date, note: x.summary || '', amount: x.amount || '', listed: !!x.hold,
      deadline: 'Not stated', deadline_date: '', source: 'Latest call'}));
    return items.filter(x => {
      const d = D.get('opportunity', x.title), a = D.added[keyId('opportunity', x.title)];
      if (a && a.hold && !(d && ['approved', 'pinned'].includes(d.s))) return false;   // from an imported list: shown only once a reviewer keeps it
      if (!d) return true;
      if (d.s === 'hidden') return false;
      if (d.s === 'unsure') return true;          // waiting for the admin: shown as found
      x.checked = true;
      if (d.bn) x.added_by = d.bn;
      if (d.pl) x.place = d.pl;                   // corrected by the reviewer
      if (d.op) x.open_to = d.op;
      if (d.oc) x.open_countries = d.oc;
      if (d.ar && d.ar.length) x.areas = d.ar;
      if (d.au) x.audience = d.au;
      if (d.su) x.supports = d.su;
      if (d.gm != null) x.govt_college = d.gm ? 'only' : '';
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
