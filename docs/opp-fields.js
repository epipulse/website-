/* Shared lists for funding calls, workshops and conferences: where they are, who may apply,
   areas of interest, and which review region ("lane") a card belongs to.
   Used by opportunities.html and admin.html. The robot has the same lists in scripts/opp_fields.py. */
(function () {
  const NOT_STATED = 'Not stated';
  const AREAS = ['Epidemiology', 'Research methods & biostatistics', 'Infectious diseases', 'NCDs', 'Occupational health', 'Travel medicine',
    'Environmental health & climate', 'Maternal & child health', 'Nutrition', 'Mental health', 'Health systems & policy', 'Digital health & AI',
    'One Health & AMR', 'Equity & gender', 'All areas'];
  // labels used before December 2026, still present in older cards and links
  const OLD_AREAS = {'Research methods & epidemiology': ['Epidemiology', 'Research methods & biostatistics'],
    'Environmental & occupational health': ['Environmental health & climate', 'Occupational health']};
  // the robot's rules for headlines (AREA_RULES in scripts/opp_fields.py), used for news domains
  const AREA_RX = [
    ['Epidemiology', String.raw`epidemiolog|disease surveillance|outbreak investigation|surveillance workshop|burden of`],
    ['Research methods & biostatistics', String.raw`biostatist|research method|systematic review|meta-analys|data analys|statistic|implementation research|evidence synthesis|clinical trial`],
    ['Infectious diseases', String.raw`tubercul|\bTB\b|malaria|dengue|\bHIV|hepatitis|vaccin|immuni[sz]|infectious|outbreak|neglected tropical|\bNTDs?\b|leprosy|cholera|influenza|schistosom|filaria|leishman|\bRSV\b|ebola|nipah|mpox`],
    ['NCDs', String.raw`cancer|oncolog|diabet|hypertens|cardio|heart|stroke|non-?communicable|\bNCDs?\b|tobacco|obesity|kidney|chronic disease|\bEACR\b`],
    ['Occupational health', String.raw`occupational|workplace|silicosis|pneumoconios|ergonomic|industrial hygien|miners\b|factory|workers['’] health|worker safety|cotton sector`],
    ['Travel medicine', String.raw`travel(?:l?er['’]?s?)? (?:medicine|health)|travell?ers?\b|migrant health|port health|points of entry|expedition medicine|yellow fever`],
    ['Environmental health & climate', String.raw`climate|environment|pollution|air quality|\bheat\b|\bWASH\b|water|sanitation|earth grant`],
    ['Maternal & child health', String.raw`maternal|child|newborn|neonat|infant|adolescent|reproductive|women['’]s health|girls|anaemi|anemi|pregnan`],
    ['Nutrition', String.raw`nutrition|malnutrition|stunting|food security|\bdiet|anaemi|anemi`],
    ['Mental health', String.raw`mental health|depress|suicid|psychiatr|wellbeing|well-being|substance`],
    ['Health systems & policy', String.raw`health system|policy|primary care|primary health|universal health|financing|governance|workforce|insurance|health services|health economics|\bCHE Research`],
    ['Digital health & AI', String.raw`digital|\bAI\b|artificial intelligence|machine learning|data science|telemedicine|mHealth|technology|innovation`],
    ['One Health & AMR', String.raw`one health|antimicrobial|\bAMR\b|zoono|animal health|veterinar`],
    ['Equity & gender', String.raw`equity|gender|women|girls|disabilit|tribal|marginali|inclusion|human rights`],
  ].map(([a, r]) => [a, new RegExp(r, 'i')]);
  const areasOf = text => AREA_RX.filter(([, r]) => r.test(text || '')).map(([a]) => a);
  const GENERAL = 'General public health';
  // domains of a headline: the tags a reviewer left on it, otherwise what its words say
  const newsAreas = x => { const t = (x.tags || []).filter(a => AREAS.includes(a)), w = t.length ? t : areasOf(x.title + ' ' + (x.summary || '')).slice(0, 3); return w.length ? w : [GENERAL]; };
  const isPolicy = x => (x.tags || []).includes('Policy') || /policy/i.test(x.category || '');
  // jobs and postdocs: a deck of its own, shown to readers only when the admin switches it on
  const JOB_TYPES = ['Job / post', 'Postdoctoral fellowship'];
  const QUALS = ['MD Community Medicine / PSM', 'MPH or public health degree', 'PhD / postdoctoral', 'MBBS or medical degree', 'Other degree'];
  const isJob = x => JOB_TYPES.includes(x.type);
  const areas = list => [...new Set((list && list.length ? list : ['All areas']).flatMap(a => OLD_AREAS[a] || [a]))];

  // country -> part of the world
  const REGION_COUNTRIES = {
    'India': ['India'],
    'Africa': ['Botswana', 'Cameroon', 'DR Congo', 'Egypt', 'Ethiopia', 'Gambia', 'Ghana', 'Ivory Coast', 'Kenya', 'Malawi', 'Mali', 'Morocco', 'Mozambique',
      'Namibia', 'Nigeria', 'Rwanda', 'Senegal', 'Sierra Leone', 'South Africa', 'Sudan', 'Tanzania', 'Tunisia', 'Uganda', 'Zambia', 'Zimbabwe'],
    'Asia': ['Bangladesh', 'Bhutan', 'Cambodia', 'China', 'Hong Kong', 'Indonesia', 'Iran', 'Israel', 'Japan', 'Laos', 'Malaysia', 'Maldives', 'Myanmar', 'Nepal',
      'Pakistan', 'Philippines', 'Qatar', 'Saudi Arabia', 'Singapore', 'South Korea', 'Sri Lanka', 'Taiwan', 'Thailand', 'Turkey', 'United Arab Emirates', 'Vietnam'],
    'Europe': ['Austria', 'Belgium', 'Denmark', 'Finland', 'France', 'Germany', 'Greece', 'Hungary', 'Ireland', 'Italy', 'Netherlands', 'Norway', 'Poland',
      'Portugal', 'Spain', 'Sweden', 'Switzerland', 'United Kingdom'],
    'North America': ['Canada', 'United States'],
    'Latin America': ['Argentina', 'Brazil', 'Chile', 'Colombia', 'Mexico', 'Peru'],
    'Oceania': ['Australia', 'New Zealand'],
  };
  const REGION_OF = {};
  Object.entries(REGION_COUNTRIES).forEach(([r, cs]) => cs.forEach(c => REGION_OF[c] = r));
  const OTHER_PLACES = ['Online', 'Several countries'];

  // who may apply
  const OPEN_TO = ['Any country', 'India', 'Asia', 'Africa', 'Low- and middle-income countries', 'Europe', 'North America', 'Latin America', 'Oceania'];
  const APPLICANTS = ['India', 'Rest of Asia', 'Africa', 'Europe', 'North America', 'Latin America', 'Oceania'];
  /* "I am applying from ...": an Indian applicant may also use calls open to Asia, to low- and
     middle-income countries and to any country, so the filter includes those. */
  function applicants(x) {
    const o = x.open_to || NOT_STATED;
    if (o === 'Any country') return APPLICANTS;
    if (o === 'Low- and middle-income countries') return ['India', 'Rest of Asia', 'Africa', 'Latin America'];
    if (o === 'Asia') return ['India', 'Rest of Asia'];
    if (o === NOT_STATED && regionsNamed(x.open_countries).length) return regionsNamed(x.open_countries);
    if (o === NOT_STATED) return x.place === 'India' ? ['India', NOT_STATED] : [NOT_STATED];
    return [o];
  }
  const openText = x => (x.open_to && x.open_to !== NOT_STATED ? x.open_to + (x.open_countries ? ` (${x.open_countries} only)` : '') : x.open_countries ? x.open_countries + ' only' : 'see the announcement');

  // ---------- who it is for, and what it pays for ----------
  const AUDIENCES = ['Students (UG, PG)', 'PhD & early career', 'Medical college faculty', 'Researchers & scientists', 'Health workers & clinicians',
    'NGOs & non-profits', 'Government & institutions', 'Start-ups & innovators', 'Other (such as journalists)'];
  const OLD_AUDIENCES = {'Researchers': ['Researchers & scientists'], 'Students & early career': ['Students (UG, PG)', 'PhD & early career'],
    'Health workers': ['Health workers & clinicians'], 'NGOs': ['NGOs & non-profits']};
  const audiences = list => { const n = (list || []).flatMap(a => OLD_AUDIENCES[a] || [a]); return AUDIENCES.filter(a => n.includes(a)); };
  const GOVT = 'Government medical colleges only';
  const SUPPORTS = ['Research project', 'Clinical trial', 'Implementation & programmes', 'Fellowship or degree', 'Workshop & training',
    'Travel & conference', 'Innovation & product', 'Centre or equipment'];
  const isEvent = x => /conference|webinar|workshop|training|course/i.test(x.type || '');
  // values for the filters; an event is something to attend, so "what it pays for" is left out unless stated
  const forWhom = x => { const a = audiences(x.audience).concat(x.govt_college === 'only' ? [GOVT] : []); return a.length ? a : [NOT_STATED]; };
  const paysFor = x => x.supports && x.supports.length ? x.supports : isEvent(x) || /registration|listing|nonprofits/i.test(x.title || '') ? [] : [NOT_STATED];
  const forText = x => forWhom(x).join('; ').replace(NOT_STATED, 'see the announcement');

  /* Does a reviewer with these ticks look at this card? person: {lanes, audience, supports}; nothing ticked = all.
     A card whose label is not stated never matches a ticked label, so it stays with the admin. */
  const ticked = (list, values) => !(list && list.length) || values.some(v => list.includes(v));
  const matchesLabels = (p, x) => ticked(p.audience, forWhom(x)) && (isEvent(x) || ticked(p.supports, paysFor(x)));   // events are attended, not funded

  // ---------- review regions: who on the team looks at a card ----------
  const LANES = ['India', 'Rest of Asia', 'Africa', 'International'];
  const laneOf = r => r === 'India' ? 'India' : r === 'Africa' ? 'Africa' : r === 'Asia' ? 'Rest of Asia' : '';
  function lane(x) {
    const o = x.open_to, p = REGION_OF[x.place];
    if (['India', 'Africa', 'Asia'].includes(o)) return o === 'Asia' && p === 'India' ? 'India' : laneOf(o);
    const named = regionsNamed(x.open_countries);        // e.g. "India, Nepal, Kenya" goes to India, "Kenya, Malawi" to Africa
    if (!o && named.length) return named.includes('India') ? 'India' : named.length === 1 && LANES.includes(named[0]) ? named[0] : 'International';
    if (p) return laneOf(p) || 'International';
    return x.region === 'India' && !x.place ? 'India' : 'International';
  }
  const WORD = {}; Object.keys(REGION_OF).forEach(c => WORD[c] = new RegExp('\\b' + (c === 'DR Congo' ? 'Congo' : c) + '\\b', 'i'));
  const regionsNamed = text => { const found = new Set(Object.keys(REGION_OF).filter(c => text && WORD[c].test(text)).map(c => REGION_OF[c] === 'Asia' ? 'Rest of Asia' : REGION_OF[c])); return APPLICANTS.filter(r => found.has(r)); };
  // a headline that is itself a list ("37 new opportunities"): to be split into single calls, never shown to readers
  const isRoundup = title => /\b(?!(?:19|20)\d\d\b)([5-9]|\d{2,3})\+? (?:new |open |latest |funding |grant |fully funded )*(?:opportunities|grants|calls|scholarships|fundings)\b|\bfunding round-?up\b|\b(?:monthly|weekly) (?:funding|grants?|opportunit\w+)|\b(?:january|february|march|april|may|june|july|august|september|october|november|december) 20\d\d funding opportunities/i.test(title || '');
  const INDIA_RX = /\bindia|ayushman|\bICMR\b|\bAIIMS\b|telangana|andhra|bengal|kerala|karnataka|maharashtra|tamil nadu|gujarat|odisha|bihar|assam|punjab|delhi|mumbai|rajasthan|uttar|u['’]khand/i;
  function newsLane(category, title, source) {
    const t = String(title || '');
    if (/^India/.test(category || '') || INDIA_RX.test(t)) return 'India';
    const c = Object.keys(REGION_OF).find(k => WORD[k].test(t));
    if (c) return laneOf(REGION_OF[c]) || 'International';
    if (/africa/i.test(t)) return 'Africa';
    if (category === 'Global' || /\bU\.?S\.?\b|europe|\bEU\b/i.test(t) || /world health|\bWHO\b|\bE?CDC\b/i.test(source || '')) return 'International';
    return 'India';                     // the other feeds are Indian newspapers
  }

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const opt = (v, sel, label) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(label || v)}</option>`;
  const placeOptions = sel => opt('', sel || '', NOT_STATED) + ['India'].concat(OTHER_PLACES).map(p => opt(p, sel)).join('') +
    Object.entries(REGION_COUNTRIES).filter(([r]) => r !== 'India').map(([r, cs]) => `<optgroup label="${r}">${cs.map(c => opt(c, sel)).join('')}</optgroup>`).join('');
  const openOptions = sel => opt('', sel || '', NOT_STATED) + OPEN_TO.map(o => opt(o, sel)).join('');

  window.OppFields = {NOT_STATED, areasOf, GENERAL, newsAreas, isPolicy, JOB_TYPES, QUALS, isJob, AUDIENCES, GOVT, SUPPORTS, audiences, isEvent, forWhom, paysFor, forText, matchesLabels, AREAS, OLD_AREAS, areas, REGION_OF, OTHER_PLACES, OPEN_TO, APPLICANTS, applicants, openText, LANES, lane, regionsNamed, isRoundup, newsLane, placeOptions, openOptions};
})();
