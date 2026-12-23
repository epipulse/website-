/* AI on the admin's own computer, for what Gemini has not read: funders' and job pages (data/ai_waiting.json)
   and suggestions for news cards. Two engines, nothing is sent to an outside AI service:
     1. the AI built into Chrome on a laptop (window.LanguageModel): no installation, Chrome downloads its model once;
     2. Ollama on the same laptop (http://localhost:11434), if it is running. It is used first when both are there,
        because its models are larger. Set-up: "ollama pull <model>", and OLLAMA_ORIGINS set to this site's address.
   A browser page cannot open other websites, so the robot fetches the pages and the AI here reads its copy.
   Every answer must be JSON, is tried twice, and is then checked by the robot against the page
   (scripts/fetch_sources.py): nothing the AI writes goes to readers directly. */
(function () {
  const URL_ = 'http://localhost:11434', K = 'epinava-laptop-ai', LANG = {expectedInputs: [{type: 'text', languages: ['en']}], expectedOutputs: [{type: 'text', languages: ['en']}]};
  const setting = () => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch (_) { return {}; } };
  const remember = o => { try { localStorage.setItem(K, JSON.stringify(Object.assign(setting(), o))); } catch (_) { /* private window */ } };
  async function limited(ms, work) { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { return await work(c.signal); } finally { clearTimeout(t); } }
  const models = () => limited(4000, async signal => { const r = await fetch(URL_ + '/api/tags', {signal}); if (!r.ok) throw new Error(String(r.status)); return ((await r.json()).models || []).map(m => m.name).filter(n => !/embed/.test(n)); });
  function json(text) {
    let t = String(text || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, ''); const a = t.search(/[[{]/); if (a > 0) t = t.slice(a);
    JSON.parse(t); if (t.length > 30000) throw new Error('the answer is too long'); return t;
  }
  const ollama = model => ({name: model, ask: prompt => limited(6 * 60e3, async signal => {
    const r = await fetch(URL_ + '/api/generate', {method: 'POST', signal, headers: {'Content-Type': 'application/json'}, body: JSON.stringify({model, prompt, format: 'json', stream: false, options: {temperature: 0.1, num_ctx: 16384}})});
    if (!r.ok) throw new Error('Ollama answered ' + r.status); return json((await r.json()).response);
  })});
  // 'available', 'downloadable', 'downloading' or 'unavailable' (phones, small or older computers, other browsers)
  const chrome = async () => { try { return window.LanguageModel ? await LanguageModel.availability(LANG) : 'unavailable'; } catch (_) { return 'unavailable'; } };
  const builtIn = say => ({name: "Chrome's own AI", ask: prompt => limited(6 * 60e3, async signal => {
    const s = await LanguageModel.create(Object.assign({signal, monitor(m) { m.addEventListener('downloadprogress', e => say(`Chrome is getting its AI ready: ${Math.round(e.loaded * 100)}%. This happens once.`)); }}, LANG));     // a new session each time: no page can influence the next
    try { return json(await s.prompt(prompt + '\n\nReply with the JSON only.', {signal})); } finally { s.destroy(); }
  })});
  async function engine(say) {
    try { const list = await models(), m = list.includes(setting().model) ? setting().model : list[0]; if (m) return ollama(m); } catch (_) { /* Ollama is not running */ }
    if (await chrome() !== 'unavailable') return builtIn(say);
    say(/Android|iPhone|iPad/i.test(navigator.userAgent) ? 'The AI on your own device needs a laptop. Open this page there in Chrome.'
      : `No AI was found on this computer. Update Chrome and try again, or start Ollama with OLLAMA_ORIGINS set to ${location.origin}.`);
    return null;
  }
  const twice = async (e, prompt) => { try { return await e.ask(prompt); } catch (_) { return e.ask(prompt); } };
  let busy = false;
  async function alone(work) { if (busy) return 0; busy = true; try { return await work(); } finally { busy = false; } }
  /* pages: the waiting list; done: ids already answered; save(id, reply): stores one answer; say(text): progress */
  const run = (pages, done, save, say) => alone(async () => {
    const todo = pages.filter(p => /^[a-f0-9]{16}$/.test(p.id) && !done.includes(p.id)); let n = 0, bad = 0;
    if (!todo.length) { say('Nothing is waiting for the AI.'); return 0; }
    const e = await engine(say); if (!e) return 0;
    for (const p of todo) {
      say(`Reading ${p.source} with ${e.name} (${n + bad + 1} of ${todo.length}). Keep this page open.`);
      try { await save(p.id, await twice(e, p.prompt)); n++; } catch (_) { bad++; }
    }
    say(`${n} page${n === 1 ? '' : 's'} read by ${e.name}.${bad ? ` ${bad} could not be read and will be tried again.` : ''}${n ? " The cards come with tomorrow morning's run." : ''}`);
    return n;
  });
  /* suggestions for news cards, 10 at a time: cards, make(batch) -> prompt, use(batch, reply) */
  const tips = (cards, make, use, say) => alone(async () => {
    const e = await engine(say); if (!e) return 0; let n = 0;
    for (let i = 0; i < cards.length; i += 10) {
      const b = cards.slice(i, i + 10); say(`${e.name} is reading headlines ${i + 1} to ${i + b.length} of ${cards.length}. You can start reviewing.`);
      try { n += await use(b, await twice(e, make(b))); } catch (_) { /* this batch stays without suggestions */ }
    }
    say(`Suggestions ready for ${n} headline${n === 1 ? '' : 's'}.`); return n;
  });
  window.LaptopAI = {tips, run, models, chrome, setting, remember};
})();
