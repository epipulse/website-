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
  // data/decisions.json: the robots' copy of the decisions for today's cards, from Firebase and the Sheet (the record).
  // Firebase keeps only recent decisions; for the same card the newer one wins, so a change made in the Sheet counts.
  const when = d => Date.parse(d && d.at) || 0;
  const baked = () => fetch(base + 'data/decisions.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : {}).then(j => j.items || {}).catch(() => ({}));
  function merge(sheet, fire) { const o = Object.assign({}, sheet); Object.entries(fire).forEach(([id, d]) => { if (!o[id] || when(d) >= when(o[id])) o[id] = d; }); return o; }
  function load() {
    if (pending) return pending;
    pending = (async () => {
      let items = {}, added = {}, extra = {}, ok = true;
      try {
        const c = sessionStorage.getItem('epinava-decisions');
        if (c) { const j = JSON.parse(c); if (Date.now() - j.at < 5 * 60e3) { items = j.items; added = j.added || {}; extra = j.extra || {}; } else throw 0; }
        else throw 0;
      } catch (_) {
        try {
          const cfg = await fetch(base + 'firebase-config.json', {cache: 'no-cache'}).then(r => r.json());
          if (cfg.projectId && cfg.apiKey) {
            const get = name => fetch(`https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/public/${name}?key=${cfg.apiKey}`)
              .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => val({mapValue: {fields: d.fields || {}}}) || {});
            const [d, a, b, aw] = await Promise.all([get('decisions'), get('added').catch(() => ({})), baked(), fetch(base + 'data/awards.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : {}).catch(() => ({}))]);
            items = merge(b, d.items || {}); added = a.items || {}; extra = {pairs: a.pairs || {}, awards: aw || {}, badges: a.badges || {}, jobs: a.jobs || ''};
          } else { items = await baked(); ok = Object.keys(items).length > 0; }
          if (ok) sessionStorage.setItem('epinava-decisions', JSON.stringify({at: Date.now(), items, added, extra}));
        } catch (_) { items = await baked(); ok = Object.keys(items).length > 0; /* Firebase unreachable: the decisions copied from the Sheet each morning; failing that, only cards marked as reviewed in the daily file */ }
      }
      const manual = kind => Object.entries(added).filter(([, x]) => x && x.k === kind && x.title).map(([id, x]) => Object.assign({_id: id}, x));
      return {ok, items, added, extra, manual, keyId, get: (kind, title) => items[keyId(kind, title)]};
    })();
    return pending;
  }
  // The rule for every robot-made card: readers see it only after a person kept (or pinned) it.
  // If the decisions cannot be loaded, only cards marked as reviewed in this morning's file are shown.
  const kept = d => !!d && (d.s === 'approved' || d.s === 'pinned');
  async function applyNews(items) {
    const D = await load();
    const have = new Set(items.map(it => keyId('news', it.title)));
    D.manual('news').filter(x => !have.has(x._id) && Date.now() - new Date(x.date) < 14 * 864e5).forEach(x =>
      items.push({title: x.title, link: x.url, source: x.org, date: x.date, category: x.category || 'India', summary: x.summary || ''}));
    items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const out = [];
    items.forEach(it => {
      const d = D.get('news', it.title);
      if (D.ok ? !kept(d) : !it.checked) return;
      if (d && d.s === 'pinned') it.pinned = true;
      if (d && d.bn) it.added_by = d.bn;
      if (d && typeof d.sx === 'string') { it.summary = d.sx; it.ai_summary = !!d.sa && !!d.sx; it.edited = true; }      // the reviewer's own words
      if (d && Array.isArray(d.tg)) it.tags = d.tg.map(String).slice(0, 3);     // tags the reviewer left on the card
      if (d && typeof d.tn === 'string' && d.tn.trim()) it.title = d.tn.trim().slice(0, 200);     // title edited by the reviewer (shown only; the card is still found by its first title)
      if (d && typeof d.pi === 'string') it.pic_icon = d.pi;      // picture icon and key figure chosen by the reviewer
      if (d && typeof d.pf === 'string') it.pic_fig = d.pf;
      out.push(it);
    });
    return out.filter(x => x.pinned).concat(out.filter(x => !x.pinned));
  }
  // Funding calls and events: only kept ones, with what the reviewer corrected; one card per call.
  async function applyOpportunities(items) {
    const D = await load();
    const have = new Set(items.map(x => keyId('opportunity', x.title)));
    D.manual('opportunity').filter(x => !have.has(x._id)).forEach(x => items.unshift({title: x.title, org: x.org, type: x.type, areas: x.areas || ['All areas'],
      region: x.region || 'India', place: x.place || '', open_to: x.open_to || '', open_countries: x.open_countries || '', audience: x.audience || [], supports: x.supports || [], govt_college: x.govt_college || '', quals: x.quals || [], url: x.url, date: x.date, note: x.summary || '', amount: x.amount || '', listed: !!x.hold,
      deadline: 'Not stated', deadline_date: '', source: 'Latest call', original: true}));
    if (window.OppSame && D.ok) items = OppSame.apply(items, D.extra.pairs, keyId, id => kept(D.items[id]));
    return items.filter(x => {
      const d = D.get('opportunity', x.title);
      if (/^(Job \/ post|Postdoctoral fellowship)$/.test(x.type || '') && D.extra.jobs !== 'live') return false;      // not released yet
      if (!D.ok) return !!x.checked;
      if (!kept(d)) return false;
      // changed on the funder's page after it was kept: readers see what was reviewed until someone looks again
      if (x.changed && Date.parse(x.changed.at) > Date.parse(d.at || 0)) Object.entries(x.changed.what || {}).forEach(([f, v]) => { x[f] = v[0]; });
      x.checked = true;
      if (d.bn) x.added_by = d.bn;
      if (typeof d.sx === 'string') x.note = d.sx;      // the reviewer's own words
      if (typeof d.tn === 'string' && d.tn.trim()) x.title = d.tn.trim().slice(0, 200);     // title edited by the reviewer
      if (/^https:\/\//.test(d.ln || '')) x.url = d.ln;
      if (d.pl) x.place = d.pl;                   // corrected by the reviewer
      if (d.op) x.open_to = d.op;
      if (d.oc) x.open_countries = d.oc;
      if (d.ar && d.ar.length) x.areas = d.ar;
      if (d.au) x.audience = d.au;
      if (d.su) x.supports = d.su;
      if (d.qu) x.quals = d.qu;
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
