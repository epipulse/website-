/* Turns a prepared list of funding calls (from a newsletter, for example) into separate review cards.
   Used by admin.html, Add new > "Import a list of calls". Nothing here is shown to readers: every imported
   call is saved with hold = true, and the public page leaves it out until a reviewer keeps it.
   OppImport.parse(text) -> rows; OppImport.check(rows, known, today) -> the same rows with .state:
   'new', 'same' (already listed), 'closed', 'fix' (title or the funder's own link is missing). */
(function () {
  const F = window.OppFields;
  const COLUMNS = ['Title', 'Funder', 'Link', 'Type', 'Place', 'Open to', 'Countries', 'Who can apply', 'What it pays for',
    'Government medical colleges only', 'Areas', 'Amount', 'Closing date', 'Summary'];
  const plain = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ALIAS = {title: 'title', name: 'title', call: 'title', funder: 'org', organisation: 'org', organization: 'org', link: 'url', url: 'url', type: 'type',
    place: 'place', country: 'place', opento: 'open', geographies: 'open', countries: 'countries', whocanapply: 'who', eligibility: 'who', whatitpaysfor: 'pays',
    governmentmedicalcollegesonly: 'govt', areas: 'areas', area: 'areas', amount: 'amount', closingdate: 'date', deadline: 'date', summary: 'summary'};

  // comma- or tab-separated text with a heading row; quotes may hold commas and line breaks
  function cells(text) {
    const s = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim(), sep = s.split('\n')[0].includes('\t') ? '\t' : ',';
    const rows = []; let row = [], c = '', q = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) { if (ch === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"' && !c.trim()) { q = true; c = ''; }
      else if (ch === sep) { row.push(c.trim()); c = ''; }
      else if (ch === '\n') { row.push(c.trim()); rows.push(row); row = []; c = ''; }
      else c += ch;
    }
    row.push(c.trim()); rows.push(row);
    return rows.filter(r => r.some(Boolean));
  }

  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function date(s) {   // -> {d: 'YYYY-MM-DD'}, {r: true} or {}; 10/01/2027 is read the Indian way, 10 January
    s = String(s || '').trim();
    if (/rolling|ongoing|any ?time|open all year|no (?:fixed|closing)|continuous/i.test(s)) return {r: true};
    let m, y, mo, d;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) [, y, mo, d] = m;
    else if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) [, d, mo, y] = m;
    else if ((m = s.match(/(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})/i))) { d = m[1]; mo = MONTHS.indexOf(m[2].toLowerCase()) + 1; y = m[3]; }
    else if ((m = s.match(/([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/i))) { mo = MONTHS.indexOf(m[1].toLowerCase()) + 1; d = m[2]; y = m[3]; }
    if (!y) return {};
    const t = new Date(Date.UTC(+y, mo - 1, +d));
    return t.getUTCMonth() === mo - 1 && t.getUTCDate() === +d ? {d: t.toISOString().slice(0, 10)} : {};
  }

  const find = (names, v) => names.find(n => plain(n) === plain(v));
  const split = v => String(v || '').split(/[;\n]/).map(x => x.trim()).filter(Boolean);
  const WHO = [[/^student|undergrad|postgrad|master/i, 0], [/ph\.?d|early.career|doctoral/i, 1], [/faculty/i, 2], [/research|scien|academ/i, 3], [/health ?worker|clinic|doctor|nurs/i, 4],
    [/ngo|non.?profit|civil|charit|cso/i, 5], [/govern|institution|universit|hospital/i, 6], [/start.?up|innovat|compan|enterprise/i, 7], [/journalis|other/i, 8]];
  function labels(names, v, loose, notes) {
    const out = split(v).flatMap(x => {
      if (find([F.NOT_STATED], x)) return [];
      const n = find(names, x) || (loose.find(([rx]) => rx.test(x)) || [])[1];
      if (n == null) notes.push(`“${x}” is not one of the label names`);
      return n == null ? [] : [typeof n === 'number' ? names[n] : n];
    });
    return names.filter(n => out.includes(n));
  }
  const PLACE = {uk: 'United Kingdom', usa: 'United States', us: 'United States', unitedstatesofamerica: 'United States', uae: 'United Arab Emirates', korea: 'South Korea',
    global: 'Several countries', multiple: 'Several countries', multiplecountries: 'Several countries', virtual: 'Online'};
  function openTo(v) {
    if (!v || find([F.NOT_STATED], v)) return '';
    const n = find(F.OPEN_TO, v); if (n) return n;
    if (/^(global|worldwide|any|all countries|international|no (?:geographic|country))/i.test(v)) return 'Any country';
    if (/^(lmics?|developing countries|low.? and middle|low.and.middle)/i.test(v)) return 'Low- and middle-income countries';
    if (/^(sub-?saharan )?africa$/i.test(v)) return 'Africa';
    if (/^(south|south-?east|asia.?pacific)? ?asia$|^asia.?pacific$/i.test(v)) return 'Asia';
    return null;                                   // probably a list of countries
  }
  const TYPES = ['Funding / call for proposals', 'Fellowship / scholarship', 'CSR / NGO grant', 'Workshop / training / course', 'Webinar / online event', 'National conference (India)', 'International conference'];
  const TYPE = [[/fellow|scholar|studentship/i, 1], [/csr/i, 2], [/webinar/i, 4], [/workshop|course|training/i, 3], [/conference/i, 6], [/./, 0]];

  function parse(text) {
    const all = cells(text), head = (all.shift() || []).map(h => ALIAS[plain(h)]);
    if (!head.includes('title') || !head.includes('url')) return null;       // no heading row
    return all.map(r => {
      const v = {}, notes = []; head.forEach((k, i) => { if (k && r[i]) v[k] = r[i]; });
      let open = openTo(v.open), countries = v.countries || '';
      if (open === null) { countries = countries || v.open; open = ''; }
      const one = F.regionsNamed(countries);
      if (!open && one.length === 1 && F.LANES.includes(one[0])) open = one[0] === 'Rest of Asia' ? 'Asia' : one[0];
      if (open === 'India' && plain(countries) === 'india') countries = '';
      const places = Object.keys(F.REGION_OF).concat(F.OTHER_PLACES), place = !v.place || find([F.NOT_STATED], v.place) ? '' : PLACE[plain(v.place)] || find(places, v.place) || '';
      if (v.place && !place && !find([F.NOT_STATED], v.place)) notes.push(`place “${v.place}” is not in the list`);
      const when = date(v.date); if (v.date && !when.d && !when.r && !find([F.NOT_STATED], v.date)) notes.push(`closing date “${v.date}” was not understood`);
      const supports = labels(F.SUPPORTS, v.pays, [], notes);
      const type = find(TYPES, v.type) || (v.type ? TYPES[TYPE.find(([rx]) => rx.test(v.type))[1]] : supports.join() === 'Fellowship or degree' ? TYPES[1] : TYPES[0]);
      return {title: String(v.title || '').slice(0, 200), org: String(v.org || '').slice(0, 100), url: String(v.url || '').slice(0, 500), type, place, open_to: open,
        open_countries: countries.slice(0, 120), region: place === 'India' || open === 'India' ? 'India' : 'Global', audience: labels(F.AUDIENCES, v.who, WHO, notes), supports,
        govt_college: /^(yes|true|only|y)$/i.test(v.govt || '') ? 'only' : '', areas: F.areas(split(v.areas).map(a => find(F.AREAS, a)).filter(Boolean)).slice(0, 4),
        amount: String(v.amount || '').slice(0, 80), summary: String(v.summary || '').slice(0, 300), date: when, notes};
    });
  }

  // ---------- already listed? ----------
  const COMMON = new Set(('the a an and or of for in on to with from by at is are its new now open opens call calls apply applications application applicants invites invitation fund funds funded funding grant grants '
    + 'research fellowship fellowships scholarship scholarships award awards programme program programmes programs project projects proposal proposals opportunity opportunities fully health public global '
    + 'training course courses short world congress conference annual meeting meetings workshop workshops international national india indian africa african support launched launches offers offer up lakh crore deadline early career researchers women innovation').split(' '));
  const words = s => new Set(String(s || '').toLowerCase().replace(/['’]s\b/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 1 && !COMMON.has(w) && !/^(19|20)?\d+$/.test(w)));
  const address = u => { try { const x = new URL(u); return x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + x.search.replace(/[?&](utm_[^&]*|ref=[^&]*)/g, ''); } catch (_) { return ''; } };
  function alike(a, b) {   // most of the telling words are the same (at least two of them)
    const A = words(a), B = words(b), both = [...A].filter(w => B.has(w)).length;
    return both >= 2 && both / Math.min(A.size, B.size) >= 0.7;
  }
  const NEWSLETTER = /(^|\.)(substack\.com|mailchi\.mp|beehiiv\.com|list-manage\.com)$/i;

  /* known: [{title, url}] = everything on the site, waiting, or already reviewed */
  function check(rows, known, today) {
    const seen = known.slice();
    return rows.map(x => {
      let host = ''; try { const u = new URL(x.url); host = /^https?:$/.test(u.protocol) ? u.hostname : ''; } catch (_) { /* not a link */ }
      const twin = seen.find(k => plain(k.title) === plain(x.title) || (address(k.url).includes('/') && address(k.url) === address(x.url)) || alike(k.title, x.title));
      const state = !x.title || !host || NEWSLETTER.test(host) ? 'fix' : x.date.d && x.date.d < today ? 'closed' : twin ? 'same' : 'new';
      if (state === 'new') seen.push(x);
      return Object.assign(x, {state, twin: state === 'same' ? twin.title : '',
        why: state === 'fix' ? (!x.title ? 'The title is missing' : !host ? 'The link is missing' : 'The link goes to the newsletter, not to the funder') : ''});
    });
  }
  window.OppImport = {COLUMNS, parse, check, date, alike};
})();
