/* Submission form helpers (journal Submit page):
   - fills the author's details from their Epinava sign-in;
   - "Fill basic details (free)": reads the title page and manuscript in the browser (Word .docx or PDF) and fills
     title, abstract, keywords, authors and co-authors' emails;
   - "Fill with AI": the author's own Gemini key, kept only in this browser; files go straight to Google;
   - blindCheck(): looks for author names / email in the anonymised manuscript before it is sent.
   Nothing here sends anything to Epinava. */
window.AF = (function () {
  const LIBS = {zip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', pdf: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'};
  const loaded = {};
  const lib = k => loaded[k] || (loaded[k] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIBS[k]; s.onload = ok; s.onerror = () => no(new Error('Could not load a helper; check your connection.')); document.head.append(s); }));
  let $, render;

  async function textOf(file) {
    if (!file) return '';
    const name = file.name.toLowerCase();
    if (name.endsWith('.docx')) {
      await lib('zip');
      const zip = await JSZip.loadAsync(file), xml = await zip.file('word/document.xml').async('string');
      return xml.replace(/<w:tab\/>/g, '\t').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    }
    if (name.endsWith('.pdf')) {
      await lib('pdf'); pdfjsLib.GlobalWorkerOptions.workerSrc = LIBS.pdf.replace('pdf.min.js', 'pdf.worker.min.js');
      const doc = await pdfjsLib.getDocument({data: new Uint8Array(await file.arrayBuffer())}).promise; let out = '';
      for (let i = 1; i <= Math.min(doc.numPages, 40); i++) {
        const tc = await (await doc.getPage(i)).getTextContent(); let lastY = null;
        tc.items.forEach(it => { const y = Math.round(it.transform[5]); out += (lastY !== null && Math.abs(y - lastY) > 4 ? '\n' : ' ') + it.str; lastY = y; });
        out += '\n';
      }
      return out;
    }
    if (/\.(txt|rtf)$/.test(name)) return await file.text();
    return '';
  }
  const lines = t => t.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const say = (m, bad) => { const e = $('af-msg'); e.textContent = m; e.style.color = bad ? '#a33' : ''; };
  function put(id, v, force) {
    const el = $(id); if (!el || v == null || v === '' || (Array.isArray(v) && !v.length)) return false;
    if (el.value.trim() && !force) return false;
    if (el.tagName === 'SELECT') { const o = [...el.options].find(x => x.text.toLowerCase() === String(v).toLowerCase() || x.text.toLowerCase().startsWith(String(v).toLowerCase().slice(0, 12))); if (!o) return false; el.value = o.value; }
    else el.value = Array.isArray(v) ? v.join(', ') : String(v);
    el.classList.add('af-filled'); return true;
  }

  // ---------- free: simple rules
  async function free() {
    const ms = $('f-ms').files[0], tp = $('f-tp').files[0];
    if (!ms && !tp) return say('Attach the manuscript and the title page first.', true);
    say('Reading your files…');
    try {
      const T = await textOf(tp), M = await textOf(ms), L = lines(M), TL = lines(T); let n = 0;
      if (!T && !M) return say('These files can be read only if they are Word (.docx) or PDF. Please fill the form by hand.', true);
      const title = (TL.find(x => x.length > 25 && !/@|title page|running title|^\d/i.test(x)) || L.find(x => x.length > 25) || '').replace(/^title\s*[:\-]\s*/i, '');
      n += put('f-title', title);
      const all = M || T, abs = all.match(/\babstract\b\s*[:\-]?\s*([\s\S]{80,3000}?)(?:\n\s*(?:key ?words?|introduction|background\s*\n|1\.\s*introduction)\b)/i);
      if (abs) n += put('f-abstract', abs[1].replace(/\s*\n\s*/g, '\n').trim());
      const kw = all.match(/key ?words?\s*[:\-]\s*([^\n]{3,300})/i);
      if (kw) { const el = $('f-mesh'); if (el && !el.value) { el.value = kw[1].split(/[;,]/)[0].trim(); el.dispatchEvent(new Event('input')); n++; } }
      // co-authors: names with emails on the title page
      const emails = [...new Set((T.match(/[^\s,;<>()]+@[^\s,;<>()]+\.[a-z]{2,}/gi) || []).map(x => x.toLowerCase()))];
      const me = $('f-email').value.trim().toLowerCase(), co = emails.filter(e => e !== me);
      if (co.length && !$('f-co').value.trim()) { $('f-co').value = co.map(e => { const l = TL.find(x => x.toLowerCase().includes(e)) || ''; const nm = l.replace(e, '').replace(/[<>(),;:*]|e-?mail/gi, ' ').replace(/\s+/g, ' ').trim(); return `${nm.length < 60 ? nm : ''}, ${e}`.replace(/^, /, ', '); }).join('\n'); $('f-co').classList.add('af-filled'); n++; }
      render && render();
      say(n ? `Filled ${n} field${n > 1 ? 's' : ''} (highlighted in yellow). Please check them, and fill the rest by hand.` : 'Nothing could be picked out automatically. Please fill the form by hand.');
    } catch (e) { say(e.message || 'These files could not be read.', true); }
  }

  // ---------- AI: the author's own Gemini key, straight from this browser to Google
  const KEYNAME = 'jeaph-gemini-key';
  async function ai() {
    const key = $('af-key').value.trim(), ms = $('f-ms').files[0], tp = $('f-tp').files[0];
    if (!key) return say('Paste your Gemini API key first.', true);
    if (!ms && !tp) return say('Attach the manuscript and the title page first.', true);
    try { $('af-remember').checked ? localStorage.setItem(KEYNAME, key) : localStorage.removeItem(KEYNAME); } catch (e) {}
    say('Asking Gemini to read your files (about 20–40 seconds)…'); $('af-ai').disabled = true;
    try {
      const parts = [];
      for (const [f, label] of [[tp, 'TITLE PAGE'], [ms, 'MANUSCRIPT']]) {
        if (!f) continue;
        if (/\.pdf$/i.test(f.name) && f.size < 15 * 1048576) {
          const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(f); });
          parts.push({text: label + ':'}, {inline_data: {mime_type: 'application/pdf', data: b64}});
        } else { const t = await textOf(f); if (t) parts.push({text: `${label}:\n${t.slice(0, 120000)}`}); }
      }
      if (!parts.length) throw new Error('These files can be read only if they are Word (.docx) or PDF.');
      const types = [...$('f-type').options].map(o => o.text), guides = [...$('f-guide').options].map(o => o.text).filter(Boolean);
      parts.unshift({text: `You help an author fill in a journal submission form. Read the title page and manuscript below and return ONLY JSON with these keys (use "" when the files do not say; never invent facts):
{"title":"","authors":[{"name":"","email":"","affiliation":""}],"corresponding":{"name":"","email":"","orcid":""},"institutions":"","country":"","abstract":"","keywords":[""],
"article_type":"one of: ${types.join(' | ')}","guideline":"one of: ${guides.join(' | ')}",
"problem":"the problem it addresses, 1-2 sentences","contribution":"what is new, 1-2 sentences","measure":"how the problem is measured","action":"solution or action it points to","implementation":"who delivers it, through which programme","next_questions":"what the next study should do",
"ethics":"committee, number and date, or Not required with reason","trial":"","funding":"","coi":"","data":"","ai":""}`});
      const ask = async model => {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {method: 'POST', headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({contents: [{role: 'user', parts}], generationConfig: {responseMimeType: 'application/json', temperature: 0.1}})});
        const j = await r.json(); if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || 'Gemini did not answer.'), {status: r.status});
        return JSON.parse(((((j.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('') || '{}');
      };
      let d; try { d = await ask('gemini-3.5-flash-lite'); } catch (e) { if (e.status === 400 && /key/i.test(e.message)) throw e; d = await ask('gemini-2.5-flash'); }
      let n = 0; const c = d.corresponding || {};
      n += put('f-name', c.name); n += put('f-email', c.email); n += put('f-orcid', c.orcid); n += put('f-inst', d.institutions); n += put('f-country', d.country, false);
      n += put('f-title', d.title); n += put('f-authors', (d.authors || []).map(a => a.name).filter(Boolean)); n += put('f-abstract', d.abstract);
      n += put('f-type', d.article_type); n += put('f-guide', d.guideline);
      ['problem', 'contribution', 'measure', 'action', 'implementation'].forEach(k => { n += put('f-' + k, d[k]); }); n += put('f-next', d.next_questions);
      n += put('f-ethics', d.ethics); n += put('f-trial', d.trial); n += put('f-fund', d.funding); n += put('f-coi', d.coi); n += put('f-data', d.data); n += put('f-ai', d.ai);
      const me = ($('f-email').value || '').toLowerCase(), co = (d.authors || []).filter(a => a.email && a.email.toLowerCase() !== me);
      if (co.length && !$('f-co').value.trim()) { $('f-co').value = co.map(a => `${a.name}, ${a.email}`).join('\n'); $('f-co').classList.add('af-filled'); n++; }
      if ((d.keywords || []).length && !$('f-mesh').value) { $('f-mesh').value = d.keywords[0]; $('f-mesh').dispatchEvent(new Event('input')); }
      if (!$('f-ai').value.trim()) { $('f-ai').value = 'Gemini (Google) used only to fill in this submission form'; $('f-ai').classList.add('af-filled'); }
      render && render();
      say(`Filled ${n} field${n === 1 ? '' : 's'} (highlighted in yellow). AI can make mistakes: please read every field before you submit. Add MeSH terms from the suggestions.`);
    } catch (e) { say('AI fill did not work: ' + (e.message || e) + ' You can use the free fill or type the details.', true); }
    $('af-ai').disabled = false;
  }

  async function blindCheck(file, names, email) {
    try {
      const t = (await textOf(file)).toLowerCase(); if (!t) return [];
      const words = [...new Set(String(names).split(/[,;]/).map(x => x.trim().split(/\s+/).pop()).filter(x => x && x.length > 3).map(x => x.toLowerCase()))];
      const hits = words.filter(w => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(t));
      if (email && t.includes(String(email).toLowerCase())) hits.push(email);
      return hits.slice(0, 6);
    } catch (e) { return []; }
  }

  function start(o) {
    $ = o.$; render = o.render;
    $('af-free').addEventListener('click', free);
    $('af-ai').addEventListener('click', ai);
    try { const k = localStorage.getItem(KEYNAME); if (k) { $('af-key').value = k; $('af-remember').checked = true; } } catch (e) {}
    document.addEventListener('input', e => e.target.classList && e.target.classList.remove('af-filled'));
    // signed in? fill the corresponding author's details
    const fill = m => { if (!m) return; put('f-name', m.name); put('f-email', m.email); put('f-orcid', m.orcid); put('f-inst', m.institution); render && render(); };
    const tryMe = (n = 0) => { const A = window.EpinavaAccount; if (A) A.fetchMe().then(fill).catch(() => {}); else if (n < 40) setTimeout(() => tryMe(n + 1), 250); };
    tryMe();
  }
  return {start, blindCheck};
})();
