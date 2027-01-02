/* News pictorials: a small drawn icon for the story's topic and, when the checked summary (or the headline) states one,
   its key figure, e.g. "26 new cases" or "1.43% of GDP" with a ten-block bar. Everything is worked out here in the
   reader's browser from words already on the card: no AI, no images, no API use. If no clear figure is found, only
   the icon and topic show, so nothing is guessed. */
(function () {
  'use strict';
  const P = {
    mosquito: 'M12 9v9M10 11l-6-4M14 11l6-4M10 14l-5 1M14 14l5 1M10 17l-3 3M14 17l3 3M12 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 6V3',
    syringe: 'M18 2l4 4M20 4l-9.5 9.5M15 5l4 4M9 11l4 4-6 6H3v-4l6-6zM7 13l1.5 1.5M5 15l1.5 1.5',
    lungs: 'M12 4v8M12 12c-2 0-3-2-5-2S3 12 3 16s1 5 3 5 4-2 4-5v-4M12 12c2 0 3-2 5-2s4 2 4 6-1 5-3 5-4-2-4-5v-4',
    virus: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5L19 19M5 19l3.5-3.5M15.5 8.5L19 5',
    ribbon: 'M12 3a4 4 0 0 0-4 4c0 3 4 7 4 7s4-4 4-7a4 4 0 0 0-4-4zM10 13l-4 8 3-1 1.5 2.5L12 17M14 13l4 8-3-1-1.5 2.5L12 17',
    brain: 'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a3 3 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1',
    heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
    drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
    pill: 'M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7zM7 10l7 7',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    water: 'M12 3s5 5.5 5 9a5 5 0 0 1-10 0c0-3.5 5-9 5-9zM3 20c2 0 2-1.5 4.5-1.5S10 20 12 20s2-1.5 4.5-1.5S19 20 21 20',
    food: 'M4 11h16a8 8 0 0 1-16 0zM9 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4M3 21h18',
    mother: 'M9 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 22v-6a5 5 0 0 1 9-3M16 14a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM12 22v-2a4 4 0 0 1 8 0v2',
    baby: 'M12 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM7 21v-5a5 5 0 0 1 10 0v5M9 14h6',
    elder: 'M10 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 22l2-8 3-3 2 4v7M16 10v12M16 10c1-1 3-1 3 1',
    phone: 'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2',
    shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
    scale: 'M12 4v16M5 20h14M6 8h12M6 8l-3 6a3 3 0 0 0 6 0zM18 8l-3 6a3 3 0 0 0 6 0z',
    microscope: 'M9 3l4 2-4 8-4-2zM11 9l3 2M6 21h12M9 17a5 5 0 0 0 9-4M14 21v-3',
    stethoscope: 'M6 3v6a4 4 0 0 0 8 0V3M10 13v3a5 5 0 0 0 10 0v-2M20 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    tooth: 'M8 3c-3 0-4 3-3 6l1.5 8c.4 2 2.5 2 2.8 0L10 13h4l.7 4c.3 2 2.4 2 2.8 0L19 9c1-3 0-6-3-6-1.5 0-2.5 1-4 1S9.5 3 8 3z',
    kidney: 'M10 4C6 4 4 8 4 12s2 8 6 8c2 0 3-2 2-4s-2-3 0-5 2-3 1-5-1-2-3-2zM14 12h4M18 12v8',
    smoke: 'M3 15h13v3H3zM18 15h1.5M21 15v3M18 12c0-2 2-2 2-4s-2-2-2-4M3 3l18 18',
    bottle: 'M10 2h4v4l2 3v12H8V9l2-3zM8 13h8M3 3l18 18',
    leaf: 'M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l8-8',
    globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    hospital: 'M4 21V5h16v16M2 21h20M12 8v6M9 11h6M9 21v-3h6v3'
  };
  // first rule whose words appear in the headline or summary wins
  const TOPICS = [
    [/dengue|malaria|mosquito|chikungunya|zika|filaria|kala.?azar/, 'mosquito', 'Vector-borne disease'],
    [/nipah|ebola|mers\b|leprosy|covid|corona|influenza|\bflu\b|h5n1|bird flu|measles|mpox|monkeypox|outbreak|variant|virus|cholera|hepatitis|rabies/, 'virus', 'Infection'],
    [/tuberculosis|\btb\b|pneumon|respirat|lung|asthma|copd/, 'lungs', 'Lung health'],
    [/vaccin|immuni[sz]|\bdoses?\b|polio/, 'syringe', 'Vaccines'],
    [/cancer|oncolog|tumou?r/, 'ribbon', 'Cancer'],
    [/mental|suicide|depress|anxiety|tele.?manas|psychiat/, 'brain', 'Mental health'],
    [/heart|cardi|hypertens|blood pressure|stroke/, 'heart', 'Heart health'],
    [/tobacco|smok|cigarette|vap(e|ing)/, 'smoke', 'Tobacco'],
    [/alcohol|liquor|drink.?driv/, 'bottle', 'Alcohol'],
    [/diabet|insulin|blood sugar/, 'drop', 'Diabetes'],
    [/blood (donat|bank)|donor|anaemi|anemi|thalass|sickle/, 'drop', 'Blood'],
    [/drug|medicine|pharma|cough syrup|antibiotic|antimicrobial|\bamr\b|cdsco|spurious/, 'pill', 'Medicines'],
    [/heat ?wave|heatstroke|temperature|\bheat\b/, 'sun', 'Heat'],
    [/water|sanitation|toilet|hygiene|diarrh/, 'water', 'Water and sanitation'],
    [/nutrition|malnutri|food|diet|obes|stunting|anganwadi/, 'food', 'Nutrition'],
    [/maternal|pregnan|mother|antenatal|delivery|abortion/, 'mother', 'Mothers'],
    [/child|infant|newborn|neonat|baby|paediatr|pediatr|school/, 'baby', 'Children'],
    [/elderly|older (people|adults)|ageing|aging|senior citizen|geriatr/, 'elder', 'Older people'],
    [/digital|abdm|\bapp\b|online|\bqr\b|telemedic|tele.?consult|\bai\b|artificial intelligence|e-?sanjeevani/, 'phone', 'Digital health'],
    [/eye|vision|blind|cataract/, 'eye', 'Eye health'],
    [/dental|oral health|teeth|tooth/, 'tooth', 'Oral health'],
    [/kidney|dialysis|renal/, 'kidney', 'Kidney health'],
    [/climate|pollution|air quality|environment/, 'leaf', 'Environment'],
    [/research|study|trial|icmr|genom|scientist/, 'microscope', 'Research'],
    [/insurance|ayushman|pm-?jay|budget|expenditure|fund|crore|scheme/, 'shield', 'Health financing'],
    [/\blaw\b|\bact\b|\bbill\b|regulat|court|policy|guideline|rules?\b/, 'scale', 'Law and policy'],
    [/hospital|doctor|nurse|medical college|aiims|staff|beds?\b/, 'hospital', 'Health services'],
    [/\bwho\b|global|world|international|united nations/, 'globe', 'Global health']
  ];
  const UNITS = 'cases|deaths|died|dead|patients|people|persons|children|women|men|babies|infants|beds|facilities|hospitals|centres|centers|clinics|colleges|seats|doses|samples|tests|districts|states|villages|registrations|cells|doctors|nurses|workers|students|beneficiaries|users|vaccinations|infections|admissions|surgeries|crore|lakh|million|billion';
  const N = '(\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)';
  const FIG = [
    // deaths and cases first: the figure readers look for
    [new RegExp(N + '\\s*(?:(crore|lakh|million|thousand)\\s+)?((?:[A-Za-z][\\w-]*\\s+){0,2}?)(deaths|died|dead|cases|infections)\\b', 'i'), m => [m[1] + (m[2] ? ' ' + m[2] : ''), (m[3] + m[4]).replace(/died|dead/i, 'deaths')]],
    [new RegExp('\\b(?:kill(?:s|ed)?|claim(?:s|ed))\\s+(?:over\\s+|at least\\s+)?' + N + '\\b', 'i'), m => [m[1], 'deaths']],
    [new RegExp(N + '\\s?(%|per ?cent)(?:\\s+((?:of|in|among|from|rise|drop|fall|increase|decline)\\b(?:\\s+[A-Za-z][\\w-]*){1,3}))?', 'i'), m => trim(m[3]) ? [m[1] + '%', trim(m[3]), parseFloat(m[1])] : null],
    [new RegExp('(?:₹|rs\\.?|inr)\\s?' + N + '\\s*-?\\s*(crore|lakh|million|billion)?', 'i'), m => ['₹' + m[1] + (m[2] ? ' ' + m[2] : ''), 'amount']],
    [new RegExp(N + '\\s*(?:(crore|lakh|million|billion|thousand)\\s+)?((?:[A-Za-z][\\w-]*\\s+){0,2}?)(' + UNITS + ')\\b', 'i'), m => [m[1] + (m[2] ? ' ' + m[2] : ''), (m[3] + m[4]).trim()]]
  ];
  const trim = s => String(s || '').replace(/[.,;]$/, '').replace(/(\s+(?:from|under|to|in|of|the|a|an|by|for|with|since|and|among|between|at|on|as|is|was|were))+$/i, '').replace(/^(?:from|to|in|by|and)$/i, '');
  const year = s => /^(19|20)\d\d$/.test(s);

  function figure(text) {
    for (const [re, out] of FIG) {
      const g = new RegExp(re.source, re.flags + 'g');
      let m;
      while ((m = g.exec(text))) {
        if (year(m[1]) && !/%|crore|lakh|million|billion/i.test(m[0])) continue;   // a year, not a figure
        const r = out(m);
        if (!r || /^(?:crore|lakh|million|billion)$/i.test(r[1] || '')) continue;   // a percentage with no 'of what', or a bare unit
        return r;
      }
    }
    return null;
  }
  function topic(text) {
    const t = text.toLowerCase();
    for (const [re, ic, label] of TOPICS) if (re.test(t)) return [ic, label];
    return ['stethoscope', 'Public health'];
  }
  const svg = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[name] || P.stethoscope}"/></svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

  // the icons a reviewer can pick in admin, with their topic names
  const LIST = [];
  TOPICS.forEach(([, ic, label]) => { if (!LIST.some(x => x[0] === ic)) LIST.push([ic, label]); });
  LIST.push(['stethoscope', 'Public health']);
  function make(it) {
    const words = (it.title || '') + ' ' + (it.summary || '');
    const picked = LIST.find(x => x[0] === it.pic_icon);             // chosen by a reviewer in admin
    const [ic, label] = picked || topic(words);
    const typed = typeof it.pic_fig === 'string' ? it.pic_fig.trim() : '';    // typed by a reviewer: '-' means no figure
    const f = typed === '-' ? null : typed ? [typed.slice(0, 60), ''] : figure(it.summary || '') || figure(it.title || '');
    const box = document.createElement('div');
    box.className = 'npic';
    let html = `<span class="npic-ic">${svg(ic)}</span><span class="npic-t">`;
    if (f) {
      html += `<b class="npic-n">${esc(f[0])}</b>` + (f[1] && f[1] !== 'amount' ? `<span class="npic-u">${esc(f[1])}</span>` : '');
      if (f[2] != null && f[2] <= 100) {
        const on = Math.round(f[2] / 10);
        html += `<span class="npic-bar" aria-hidden="true">${Array.from({length: 10}, (_, i) => `<i${i < on ? ' class="on"' : ''}></i>`).join('')}</span>`;
      }
      html += `<span class="npic-k">${esc(label)}</span>`;
    } else html += `<span class="npic-k solo">${esc(label)}</span>`;
    box.innerHTML = html + '</span>';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', label + (f ? ': ' + f[0] + (f[1] && f[1] !== 'amount' ? ' ' + f[1] : '') : ''));
    return box;
  }
  window.NewsPic = {make, figure, topic, list: LIST};
})();
