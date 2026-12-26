/* The site takes the colour of the health day, week or month on now in the Epinava calendar.
 *
 * - The date is always India's, wherever the reader is. With nothing on, this file changes nothing
 *   and the site keeps its own green.
 * - One day comes before a week, and a week before a month. Of two equally long events, the one
 *   that began later wins; "first" in scripts/build_calendar.py settles a tie.
 * - Every green of the site is swapped for a shade of the day's colour that is exactly as light or
 *   dark, so text stays as readable as it is in green. The logo, warnings, the orange button and
 *   the colours of news cards are not touched.
 * - The list below is written by scripts/build_calendar.py: change it there, not here.
 * - To see any date: add ?day=2027-12-01 to a page's address.
 */
(function () {
  'use strict';
  // id, title, first day, last day, colour, its name, q = quiet colours / f = first in a tie
  const DAYS = /*DAYS*/[
    ["2027-01-12-national-youth-day", "National Youth Day", "2027-01-12", "2027-01-12", "#E07A00", "saffron", ""],
    ["2027-01-24-national-girl-child-day", "National Girl Child Day", "2027-01-24", "2027-01-24", "#D6458B", "pink", ""],
    ["2027-01-30-anti-leprosy-day-sparsh-leprosy-awareness-campaign-begins", "Anti-Leprosy Day (Sparsh Leprosy Awareness Campaign begins)", "2027-01-30", "2027-01-30", "#3F5E8C", "slate blue", "qf"],
    ["2027-01-30-world-neglected-tropical-diseases-day", "World Neglected Tropical Diseases Day", "2027-01-30", "2027-01-30", "#E8730C", "orange", ""],
    ["2027-01-31-world-leprosy-day", "World Leprosy Day", "2027-01-31", "2027-01-31", "#2F6DB5", "blue", ""],
    ["2027-02-04-world-cancer-day", "World Cancer Day", "2027-02-04", "2027-02-04", "#FF7342", "orange", ""],
    ["2027-02-06-international-day-of-zero-tolerance-for-female-genital-mutil", "International Day of Zero Tolerance for Female Genital Mutilation", "2027-02-06", "2027-02-06", "#6B5B8C", "muted violet", "q"],
    ["2027-02-08-international-epilepsy-day", "International Epilepsy Day", "2027-02-08", "2027-02-08", "#7B3FA0", "purple", ""],
    ["2027-02-10-national-deworming-day-round-1", "National Deworming Day (round 1)", "2027-02-10", "2027-02-10", "#4C8C2B", "leaf green", ""],
    ["2027-02-11-international-day-of-women-and-girls-in-science", "International Day of Women and Girls in Science", "2027-02-11", "2027-02-11", "#5B4BB7", "indigo", ""],
    ["2027-02-28-rare-disease-day", "Rare Disease Day", "2027-02-28", "2027-02-28", "#D6177A", "pink", "f"],
    ["2027-02-28-national-science-day", "National Science Day", "2027-02-28", "2027-02-28", "#2563B8", "blue", ""],
    ["2027-03-03-world-hearing-day", "World Hearing Day", "2027-03-03", "2027-03-03", "#0077B6", "blue", ""],
    ["2027-03-08-international-women-s-day", "International Women's Day", "2027-03-08", "2027-03-08", "#7B2D8E", "purple", ""],
    ["2027-03-11-world-kidney-day", "World Kidney Day", "2027-03-11", "2027-03-11", "#C8501E", "burnt orange", ""],
    ["2027-03-16-national-vaccination-day", "National Vaccination Day", "2027-03-16", "2027-03-16", "#1F6FB2", "blue", ""],
    ["2027-03-20-world-oral-health-day", "World Oral Health Day", "2027-03-20", "2027-03-20", "#0086A8", "aqua", ""],
    ["2027-03-21-world-down-syndrome-day", "World Down Syndrome Day", "2027-03-21", "2027-03-21", "#1D5FBF", "blue", ""],
    ["2027-03-22-world-water-day", "World Water Day", "2027-03-22", "2027-03-22", "#0A7EC2", "water blue", ""],
    ["2027-03-24-world-tuberculosis-day", "World Tuberculosis Day", "2027-03-24", "2027-03-24", "#C8102E", "red", ""],
    ["2027-04-02-world-autism-awareness-day", "World Autism Awareness Day", "2027-04-02", "2027-04-02", "#C99700", "gold", ""],
    ["2027-04-07-world-health-day", "World Health Day", "2027-04-07", "2027-04-07", "#0093D5", "WHO blue", ""],
    ["2027-04-11-national-safe-motherhood-day", "National Safe Motherhood Day", "2027-04-11", "2027-04-11", "#C2476F", "rose", ""],
    ["2027-04-14-world-chagas-disease-day", "World Chagas Disease Day", "2027-04-14", "2027-04-14", "#8A5A2B", "earth brown", ""],
    ["2027-04-17-world-haemophilia-day", "World Haemophilia Day", "2027-04-17", "2027-04-17", "#C8102E", "red", ""],
    ["2027-04-24-world-immunization-week", "World Immunization Week", "2027-04-24", "2027-04-30", "#1F6FB2", "blue", ""],
    ["2027-04-25-world-malaria-day", "World Malaria Day", "2027-04-25", "2027-04-25", "#C65A11", "burnt orange", ""],
    ["2027-05-04-world-asthma-day", "World Asthma Day", "2027-05-04", "2027-05-04", "#3C7DB0", "sky blue", ""],
    ["2027-05-05-world-hand-hygiene-day", "World Hand Hygiene Day", "2027-05-05", "2027-05-05", "#008C95", "turquoise", ""],
    ["2027-05-08-world-thalassaemia-day", "World Thalassaemia Day", "2027-05-08", "2027-05-08", "#C8102E", "red", ""],
    ["2027-05-12-international-nurses-day", "International Nurses Day", "2027-05-12", "2027-05-12", "#2B6CB0", "blue", ""],
    ["2027-05-16-national-dengue-day", "National Dengue Day", "2027-05-16", "2027-05-16", "#8F3B1B", "rust", ""],
    ["2027-05-17-world-hypertension-day", "World Hypertension Day", "2027-05-17", "2027-05-17", "#B5273A", "red", ""],
    ["2027-05-28-menstrual-hygiene-day", "Menstrual Hygiene Day", "2027-05-28", "2027-05-28", "#C92A3B", "red", ""],
    ["2027-05-31-world-no-tobacco-day", "World No Tobacco Day", "2027-05-31", "2027-05-31", "#6B675F", "ash grey", ""],
    ["2027-06-05-world-environment-day", "World Environment Day", "2027-06-05", "2027-06-05", "#2E8B2E", "leaf green", ""],
    ["2027-06-07-world-food-safety-day", "World Food Safety Day", "2027-06-07", "2027-06-07", "#B7791F", "amber", ""],
    ["2027-06-14-world-blood-donor-day", "World Blood Donor Day", "2027-06-14", "2027-06-14", "#C8102E", "red", ""],
    ["2027-06-15-world-elder-abuse-awareness-day", "World Elder Abuse Awareness Day", "2027-06-15", "2027-06-15", "#7A4B9A", "purple", "q"],
    ["2027-06-19-world-sickle-cell-day", "World Sickle Cell Day", "2027-06-19", "2027-06-19", "#8E1B3A", "burgundy", ""],
    ["2027-06-21-international-day-of-yoga", "International Day of Yoga", "2027-06-21", "2027-06-21", "#E2711D", "saffron", ""],
    ["2027-06-26-international-day-against-drug-abuse-and-illicit-trafficking", "International Day against Drug Abuse and Illicit Trafficking", "2027-06-26", "2027-06-26", "#34507A", "slate blue", ""],
    ["2027-07-01-national-doctors-day", "National Doctors' Day", "2027-07-01", "2027-07-01", "#1E6091", "blue", ""],
    ["2027-07-06-world-zoonoses-day", "World Zoonoses Day", "2027-07-06", "2027-07-06", "#6B7A1E", "olive", ""],
    ["2027-07-11-world-population-day", "World Population Day", "2027-07-11", "2027-07-11", "#E07B00", "orange", ""],
    ["2027-07-25-world-drowning-prevention-day", "World Drowning Prevention Day", "2027-07-25", "2027-07-25", "#0077C8", "blue", ""],
    ["2027-07-28-world-hepatitis-day", "World Hepatitis Day", "2027-07-28", "2027-07-28", "#3E9B35", "green", ""],
    ["2027-07-29-ors-day", "ORS Day", "2027-07-29", "2027-07-29", "#E07B39", "orange", ""],
    ["2027-08-01-world-breastfeeding-week", "World Breastfeeding Week", "2027-08-01", "2027-08-07", "#D4A017", "gold", ""],
    ["2027-08-10-national-deworming-day-round-2", "National Deworming Day (round 2)", "2027-08-10", "2027-08-10", "#4C8C2B", "leaf green", ""],
    ["2027-08-25-national-eye-donation-fortnight", "National Eye Donation Fortnight", "2027-08-25", "2027-09-08", "#2A6F97", "deep blue", ""],
    ["2027-08-29-national-sports-day", "National Sports Day", "2027-08-29", "2027-08-29", "#1D4ED8", "blue", ""],
    ["2027-09-01-rashtriya-poshan-maah-national-nutrition-month", "Rashtriya Poshan Maah (National Nutrition Month)", "2027-09-01", "2027-09-30", "#6A8F1B", "harvest green", ""],
    ["2027-09-01-national-nutrition-week", "National Nutrition Week", "2027-09-01", "2027-09-07", "#C05E14", "carrot orange", ""],
    ["2027-09-10-world-suicide-prevention-day", "World Suicide Prevention Day", "2027-09-10", "2027-09-10", "#E8A317", "muted yellow", "q"],
    ["2027-09-11-world-first-aid-day", "World First Aid Day", "2027-09-11", "2027-09-11", "#D12A2A", "red", ""],
    ["2027-09-17-world-patient-safety-day", "World Patient Safety Day", "2027-09-17", "2027-09-17", "#F28C00", "orange", ""],
    ["2027-09-21-world-alzheimer-s-day", "World Alzheimer's Day", "2027-09-21", "2027-09-21", "#6F3FA0", "purple", ""],
    ["2027-09-26-world-contraception-day", "World Contraception Day", "2027-09-26", "2027-09-26", "#C23B7A", "magenta", ""],
    ["2027-09-28-world-rabies-day", "World Rabies Day", "2027-09-28", "2027-09-28", "#B23A2E", "brick red", ""],
    ["2027-09-29-world-heart-day", "World Heart Day", "2027-09-29", "2027-09-29", "#D0021B", "red", ""],
    ["2027-10-01-international-day-of-older-persons", "International Day of Older Persons", "2027-10-01", "2027-10-01", "#874B78", "plum", ""],
    ["2027-10-01-breast-cancer-awareness-month", "Breast Cancer Awareness Month", "2027-10-01", "2027-10-31", "#E0559A", "pink", ""],
    ["2027-10-10-world-mental-health-day", "World Mental Health Day", "2027-10-10", "2027-10-10", "#3A9D45", "green", ""],
    ["2027-10-14-world-sight-day", "World Sight Day", "2027-10-14", "2027-10-14", "#1E73BE", "blue", ""],
    ["2027-10-15-global-handwashing-day", "Global Handwashing Day", "2027-10-15", "2027-10-15", "#0096B4", "aqua", ""],
    ["2027-10-16-world-food-day", "World Food Day", "2027-10-16", "2027-10-16", "#D08A12", "wheat gold", ""],
    ["2027-10-21-global-iodine-deficiency-disorders-prevention-day", "Global Iodine Deficiency Disorders Prevention Day", "2027-10-21", "2027-10-21", "#5A4FA3", "iodine violet", ""],
    ["2027-10-24-world-polio-day", "World Polio Day", "2027-10-24", "2027-10-24", "#D32011", "red", ""],
    ["2027-10-29-world-stroke-day", "World Stroke Day", "2027-10-29", "2027-10-29", "#A83262", "crimson", ""],
    ["2027-11-12-world-pneumonia-day", "World Pneumonia Day", "2027-11-12", "2027-11-12", "#0072CE", "blue", ""],
    ["2027-11-14-world-diabetes-day", "World Diabetes Day", "2027-11-14", "2027-11-14", "#1F74C4", "blue", ""],
    ["2027-11-15-national-newborn-week", "National Newborn Week", "2027-11-15", "2027-11-21", "#B85C8E", "soft pink", ""],
    ["2027-11-17-world-copd-day", "World COPD Day", "2027-11-17", "2027-11-17", "#E77A12", "orange", ""],
    ["2027-11-18-world-amr-awareness-week", "World AMR Awareness Week", "2027-11-18", "2027-11-24", "#2E9BD6", "light blue", ""],
    ["2027-11-19-world-toilet-day", "World Toilet Day", "2027-11-19", "2027-11-19", "#1E88A8", "teal blue", ""],
    ["2027-12-01-world-aids-day", "World AIDS Day", "2027-12-01", "2027-12-01", "#C8102E", "red", ""],
    ["2027-12-03-international-day-of-persons-with-disabilities", "International Day of Persons with Disabilities", "2027-12-03", "2027-12-03", "#6D3FA9", "purple", ""],
    ["2027-12-12-universal-health-coverage-day", "Universal Health Coverage Day", "2027-12-12", "2027-12-12", "#0E7FB8", "blue", ""]
  ]/*END*/;
  // Pages with their own colours that mean something
  if (/\/admin(\.html)?$/.test(location.pathname)) return;

  const asked = window.EPINAVA_DAY || (/[?&]day=(\d{4}-\d\d-\d\d)\b/.exec(location.search) || [])[1];
  const today = asked || new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);      // India is UTC+5:30
  const length = d => Date.parse(d[3]) - Date.parse(d[2]);
  const on = DAYS.filter(d => d[2] <= today && today <= d[3]).sort((a, b) =>
    length(a) - length(b) || (a[2] < b[2] ? 1 : a[2] > b[2] ? -1 : 0) || b[6].includes('f') - a[6].includes('f'));
  if (!on.length) return;
  const day = on[0], quiet = day[6].includes('q');

  /* ---- colour sums: sRGB <-> OKLCH, and the lightness that WCAG contrast is measured with ---- */
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const gam = v => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055);
  const lum = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
  const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function toLch(c) {
    const [r, g, b] = c.map(lin);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b),
      m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b),
      s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
  }
  function fromLch(L, C, h) {      // null when the screen cannot show it
    const A = C * Math.cos(h), B = C * Math.sin(h);
    const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3,
      s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
    const c = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
      -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
    return c.some(v => v < -.0005 || v > 1.0005) ? null : c.map(v => gam(Math.min(1, Math.max(0, v))));
  }
  const accent = toLch(rgbOf(day[4]));
  const strength = Math.min(2.4, accent[1] / .083) * (quiet ? .4 : 1);      // .083: how colourful the site's own green is
  function shade(c) {      // same lightness, the day's hue
    const Y = lum(c), from = toLch(c);
    for (let C = from[1] * strength; ; C *= .94) {
      let lo = 0, hi = 1, best = null;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2, t = fromLch(mid, C, accent[2]);
        // Outside the screen's range: judge by lightness alone and keep looking
        const y = t ? lum(t) : mid ** 3;
        if (t && Math.abs(y - Y) < .0004) { best = t; break; }
        if (y < Y) lo = mid; else hi = mid;
      }
      if (best) return best.map(Math.round);
      if (C < .002) return c;
    }
  }

  /* ---- the site's greens ---- */
  const GREENS = ('0e6b61 0b2f2a 0e4c45 14532d 113f47 eef6f2 e3ebe8 d7ebe4 e3efe9 e3f1ec f1f7f4 f6faf8 eef2f0 dde6e2 cfdcd7 '
    + 'cfe3dc cfe2da d6e4de b7c4bf f3f7f5 e6f2ee e1ebe6 dfe9e5 dfe8e4 f3f8f6 d5e0dc 8fa39d 9db0aa 7fd1b9 d4e8de e2efe7 d6e8e1 '
    // shades the theme works out from them for hover, focus and tables
    + '0b564e 062b27 87b5b0 cfe1df 0d645a 0e3239 295259').split(' ').map(h => rgbOf('#' + h));
  const known = new Map();
  function swap(text) {
    return text.replace(/#[0-9a-f]{6}\b|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(,\s*[\d.]+%?\s*)?\)/gi, t => {
      const c = t[0] === '#' ? rgbOf(t) : t.match(/[\d.]+/g).slice(0, 3).map(Number);
      const i = GREENS.findIndex(g => g.every((v, k) => Math.abs(v - c[k]) < 1));
      if (i < 0) return t;
      if (!known.has(i)) known.set(i, shade(GREENS[i]));
      const n = known.get(i).join(', '), alpha = t[0] === '#' ? null : (t.match(/,\s*([\d.]+%?)\s*\)$/) || [])[1];
      return /^rgba/i.test(t) ? `rgba(${n}, ${alpha})` : `rgb(${n})`;
    });
  }
  // Bootstrap keeps some colours as bare numbers: --bs-primary-rgb: 14, 107, 97
  const bare = (p, v) => /-rgb$/.test(p) ? swap(`rgb(${v.trim()})`).replace(/^rgb\(|\)$/g, '') : swap(v);

  function walk(rules) {
    for (const r of rules) {
      if (r.style && /#|rgb/i.test(r.cssText)) {
        for (const p of Array.from(r.style)) {
          const v = r.style.getPropertyValue(p);
          if (!v || !/#|rgb|,/.test(v)) continue;
          const n = bare(p, v);
          if (n !== v) r.style.setProperty(p, n, r.style.getPropertyPriority(p));
        }
      }
      if (r.cssRules && r.cssRules.length) walk(r.cssRules);
      else if (r.styleSheet) sheet(r.styleSheet);
    }
  }
  const done = new WeakSet();
  function sheet(s) {
    if (!s || done.has(s)) return;
    try { const rules = s.cssRules; if (!rules) return; done.add(s); walk(rules); } catch (e) { /* another site's sheet, e.g. fonts */ }
  }
  const all = () => Array.from(document.styleSheets).forEach(sheet);

  /* ---- the line that says what the colour is for ---- */
  const inIndia = (d, o) => new Date(d + 'T00:00Z').toLocaleDateString('en-IN', Object.assign({timeZone: 'UTC', day: 'numeric', month: 'long'}, o));
  const contrast = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  function strip() {
    const meta = document.querySelector('meta[name="quarto:offset"]'), base = (meta ? meta.content : './') + 'public_health_days.html#';
    const el = (tag, text, more) => Object.assign(document.createElement(tag), {textContent: text}, more);
    const box = el('div', '', {id: 'epinava-day', className: quiet ? 'quiet' : ''}), long = day[2] !== day[3];
    box.setAttribute('role', 'note');
    const back = quiet ? shade(rgbOf('#0e4c45')) : rgbOf(day[4]);      // the campaign's own colour, unchanged
    const ink = contrast(lum(back), 1) >= 4.5 ? [255, 255, 255] : [0, 0, 0];
    box.style.setProperty('--b', `rgb(${back})`); box.style.setProperty('--i', `rgb(${ink})`);
    const p = el('p', long ? '' : 'Today is ');
    p.append(el('a', day[1].replace(/ \(.*\)$/, ''), {href: base + day[0]}));
    if (long) p.append(` is on until ${inIndia(day[3])}`);
    p.append('.');
    // On a quiet day only other one-day events are named, not the week or month around it
    const also = on.slice(1).filter(d => !quiet || length(d) <= length(day)).map(d => el('a', d[1].replace(/ \(.*\)$/, ''), {href: base + d[0]}));
    if (also.length) {
      p.append(' Also on: ');
      also.forEach((a, i) => p.append(...(i ? [', ', a] : [a]))); p.append('.');
    }
    box.append(p);
    return box;
  }
  const css = document.createElement('style');
  css.textContent = `#epinava-day{background:var(--b);color:var(--i)}
#epinava-day p{max-width:1220px;margin:0 auto;padding:.55rem 1.25rem;font-size:.92rem;line-height:1.45;color:inherit;text-align:center}
#epinava-day a{color:inherit;font-weight:700;text-decoration:underline;text-underline-offset:.18em}
#epinava-day a:focus-visible{outline:2px solid currentColor;outline-offset:2px}
@media print{#epinava-day{display:none}}`;

  document.documentElement.dataset.day = day[0];
  document.head.append(css);
  all();
  let placed = false;
  function place() {
    if (placed) return;
    const at = document.getElementById('quarto-content');
    if (at) { placed = true; at.before(strip()); }
  }
  // Styles further down the page, or added by a script later, are recoloured before they are painted
  new MutationObserver(list => {
    place();
    for (const m of list) for (const n of m.addedNodes) {
      if (n.nodeName === 'STYLE') { if (n.sheet) sheet(n.sheet); }
      else if (n.nodeName === 'LINK' && /stylesheet/i.test(n.rel)) n.addEventListener('load', all);
    }
  }).observe(document.documentElement, {childList: true, subtree: true});
  /* ---- once a day, a small card that opens the day's explainer (Health days explained) ----
     Shown once per reader per day, easy to close, never on the explainer page itself or in the installed apps. */
  const GLAD = /Doctors|Nurses|Women's Day|Youth Day|Science Day|Yoga|Sports Day|Girl Child|Women and Girls in Science|Older Persons/;
  function popup() {
    if (/public_health_days|\/calc\//.test(location.pathname) || matchMedia('(display-mode: standalone)').matches) return;
    const KEY = 'epinava-day-card', seen = (() => { try { return localStorage.getItem(KEY); } catch (e) { return today + day[0]; } })();
    if (!asked && seen === today + day[0]) return;
    if (!asked) try { localStorage.setItem(KEY, today + day[0]); } catch (e) { /* private window: shown again next time */ }
    const meta = document.querySelector('meta[name="quarto:offset"]'), name = day[1].replace(/ \(.*\)$/, '');
    const card = document.createElement('div'); card.id = 'epinava-day-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', name);
    card.style.setProperty('--b', day[4]);
    const long = day[2] !== day[3];
    card.innerHTML = `<button type="button" aria-label="Close">\u00D7</button><b></b><span></span><a></a>`;
    card.querySelector('b').textContent = GLAD.test(name) ? 'Happy ' + name + '!' : (long ? name + ' is on' : 'Today is ' + name);
    card.querySelector('span').textContent = 'What it is for, the key facts, and what you can do.';
    const a = card.querySelector('a'); a.textContent = 'See it explained \u2192'; a.href = (meta ? meta.content : './') + 'public_health_days.html#' + day[0];
    const shut = () => { card.classList.remove('in'); setTimeout(() => card.remove(), 300); };
    card.querySelector('button').onclick = shut;
    addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
    document.body.append(card); requestAnimationFrame(() => card.classList.add('in'));
    setTimeout(() => { if (card.isConnected && !card.matches(':hover,:focus-within')) shut(); }, 20000);
  }
  const pcss = document.createElement('style');
  pcss.textContent = `#epinava-day-card{position:fixed;z-index:1050;right:16px;bottom:16px;width:min(340px,calc(100vw - 32px));background:#fff;border-radius:16px;border-top:6px solid var(--b);box-shadow:0 18px 50px rgba(0,0,0,.25);padding:14px 16px 16px;display:grid;gap:6px;font-size:.95rem;transform:translateY(130%);transition:transform .35s cubic-bezier(.2,.8,.2,1)}
#epinava-day-card.in{transform:none}
#epinava-day-card b{font-size:1.08rem;padding-right:34px;color:#10201c}
#epinava-day-card span{color:#4b5d57}
#epinava-day-card a{justify-self:start;margin-top:4px;background:#0e6b61;color:#fff;border-radius:999px;padding:.5rem 1rem;font-weight:700;text-decoration:none}
#epinava-day-card button{position:absolute;top:6px;right:8px;width:40px;height:40px;border:0;background:none;font-size:1.5rem;line-height:1;cursor:pointer;color:#4b5d57}
@media (prefers-reduced-motion: reduce){#epinava-day-card{transition:none}}
@media print{#epinava-day-card{display:none}}`;
  document.head.append(pcss);
  document.addEventListener('DOMContentLoaded', () => setTimeout(popup, 1500));
  document.addEventListener('DOMContentLoaded', () => { place(); all(); });
  window.addEventListener('load', all);
  window.EpinavaDay = {today, day, shade, contrast, lum, rgbOf, swap};      // for the tests
})();
