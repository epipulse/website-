/* When Gemini cannot be used, the funders' pages it has not read wait in data/ai_waiting.json.
   This lets Ollama on the admin's own laptop read them while admin.html is open there. The answer is
   saved for the robot, which checks it like any other AI answer the next morning (scripts/fetch_sources.py):
   nothing the AI writes goes to readers directly. Only http://localhost is ever contacted.
   Laptop set-up: install Ollama, "ollama pull <model>", and set OLLAMA_ORIGINS to this site's address. */
(function () {
  const URL_ = 'http://localhost:11434', K = 'epinava-laptop-ai';
  const setting = () => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch (_) { return {}; } };
  const remember = o => { try { localStorage.setItem(K, JSON.stringify(Object.assign(setting(), o))); } catch (_) { /* private window */ } };
  async function models() {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 4000);
    try { const r = await fetch(URL_ + '/api/tags', {signal: c.signal}); if (!r.ok) throw new Error(String(r.status)); return ((await r.json()).models || []).map(m => m.name).filter(n => !/embed/.test(n)); }
    finally { clearTimeout(t); }
  }
  async function ask(model, prompt) {
    const r = await fetch(URL_ + '/api/generate', {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({model, prompt, format: 'json', stream: false, options: {temperature: 0.1, num_ctx: 16384}})});
    if (!r.ok) throw new Error('Ollama answered ' + r.status);
    const reply = String((await r.json()).response || '').trim(); JSON.parse(reply);      // must at least be JSON
    if (reply.length > 30000) throw new Error('the answer is too long');
    return reply;
  }
  let busy = false;
  /* pages: the waiting list; done: ids already answered; save(id, reply): stores one answer; say(text): progress */
  async function run(pages, done, save, say) {
    if (busy) return 0; busy = true; let n = 0, bad = 0;
    try {
      const todo = pages.filter(p => /^[a-f0-9]{16}$/.test(p.id) && !done.includes(p.id));
      if (!todo.length) { say('Nothing is waiting for the AI.'); return 0; }
      let list; try { list = await models(); } catch (_) { say(`${todo.length} page${todo.length > 1 ? 's wait' : ' waits'} for the AI, and Ollama was not found on this computer. Is it running, and is OLLAMA_ORIGINS set to ${location.origin}?`); return 0; }
      const model = list.includes(setting().model) ? setting().model : list[0];
      if (!model) { say('Ollama is running but has no model yet. Download one first.'); return 0; }
      for (const p of todo) {
        say(`Reading ${p.source} with ${model} (${n + bad + 1} of ${todo.length}). Keep this page open.`);
        try { await save(p.id, await ask(model, p.prompt)); n++; } catch (e) { bad++; }
      }
      say(`${n} page${n === 1 ? '' : 's'} read by ${model}.${bad ? ` ${bad} could not be read and will be tried again.` : ''} The cards come with tomorrow morning's run.`);
      return n;
    } finally { busy = false; }
  }
  /* suggestions for news cards, 10 at a time: cards, make(batch) -> prompt, use(batch, reply) */
  async function tips(cards, make, use, say) {
    if (busy) return 0; busy = true; let n = 0;
    try {
      let list; try { list = await models(); } catch (_) { say(`Ollama was not found on this computer. Is it running, and is OLLAMA_ORIGINS set to ${location.origin}?`); return 0; }
      const model = list.includes(setting().model) ? setting().model : list[0]; if (!model) { say('Ollama is running but has no model yet. Download one first.'); return 0; }
      for (let i = 0; i < cards.length; i += 10) {
        const b = cards.slice(i, i + 10); say(`${model} is reading headlines ${i + 1} to ${i + b.length} of ${cards.length}. You can start reviewing.`);
        try { n += await use(b, await ask(model, make(b))); } catch (_) { /* this batch stays without suggestions */ }
      }
      say(`Suggestions ready for ${n} headline${n === 1 ? '' : 's'}.`); return n;
    } finally { busy = false; }
  }
  window.LaptopAI = {tips, run, models, setting, remember};
})();
