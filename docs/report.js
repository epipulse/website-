/* "Report a mistake" for every page of the website (and each news / funding card).
   Saves the report in Firebase (collection "reports"); the admin is notified within the
   hour and handles it in the swipe app (admin.html, Reader reports).
   EpinavaReport.open({item: 'title of the card'}) opens the form for one card. */
(function () {
  if (window.EpinavaReport) return;
  const base = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const REASONS = ['Wrong or outdated information', 'Wrong date or deadline', 'Broken link', 'Not relevant / spam', 'Spelling or language', 'Other'];

  const css = document.createElement('style');
  css.textContent = `
  .rp-fab{position:fixed;right:1rem;bottom:1rem;z-index:900;border:1px solid #b7c4bf;background:#fff;color:#33413d;border-radius:999px;padding:.45rem .9rem;font:500 .85rem/1.2 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.12);cursor:pointer}
  .rp-fab:hover{border-color:#9f1239;color:#9f1239}
  .rp-back{position:fixed;inset:0;z-index:1000;background:rgba(15,30,35,.45);display:flex;align-items:center;justify-content:center;padding:1rem}
  .rp-box{background:#fff;border-radius:16px;max-width:460px;width:100%;padding:1.3rem 1.4rem;font:15px/1.45 system-ui,sans-serif;color:#1f2d2a;box-shadow:0 20px 50px rgba(0,0,0,.25)}
  .rp-box h3{margin:0 0 .3rem;font-size:1.15rem}
  .rp-box p.s{margin:0 0 .8rem;color:#5f6f69;font-size:.88rem}
  .rp-box label{display:block;font-weight:600;font-size:.88rem;margin:.6rem 0 .25rem}
  .rp-box select,.rp-box textarea,.rp-box input{width:100%;box-sizing:border-box;border:1px solid #b7c4bf;border-radius:8px;padding:.45rem .6rem;font:inherit}
  .rp-box .item{background:#f6faf8;border-radius:8px;padding:.4rem .6rem;font-size:.88rem}
  .rp-row{display:flex;gap:.5rem;justify-content:flex-end;margin-top:1rem}
  .rp-row button{border:1px solid #0e6b61;border-radius:999px;padding:.45rem 1rem;font:inherit;cursor:pointer;background:#fff;color:#0e6b61}
  .rp-row .go{background:#0e6b61;color:#fff}
  .rp-hp{position:absolute;left:-5000px}
  .rp-msg{font-size:.9rem;margin-top:.6rem}
  .rp-card-btn{border:0;background:none;color:#8a9a94;font-size:.78rem;cursor:pointer;padding:0;text-decoration:underline}
  @media print{.rp-fab{display:none}}`;
  document.head.appendChild(css);

  let cfgP = null;
  const cfg = () => cfgP || (cfgP = fetch(base + 'firebase-config.json', {cache: 'no-cache'}).then(r => r.json()).catch(() => ({})));

  function recent() {
    const t = JSON.parse(localStorage.getItem('epinava-reports') || '[]').filter(x => Date.now() - x < 3600e3);
    return t;
  }

  async function send(data) {
    const c = await cfg();
    if (!c.projectId || !c.apiKey) throw new Error('Reporting is not switched on yet.');
    const S = v => ({stringValue: String(v || '')});
    const body = {fields: {reason: S(data.reason), details: S(data.details), page: S(data.page), item: S(data.item),
      email: S(data.email), status: S('new'), at: {timestampValue: new Date().toISOString()}}};
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${c.projectId}/databases/(default)/documents/reports?key=${c.apiKey}`,
      {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
    if (!r.ok) throw new Error('The report could not be sent (' + r.status + ').');
  }

  function open(opts) {
    opts = opts || {};
    const back = document.createElement('div');
    back.className = 'rp-back';
    back.innerHTML = `<form class="rp-box" role="dialog" aria-modal="true" aria-labelledby="rp-t">
      <h3 id="rp-t">Report a mistake</h3>
      <p class="s">Thank you for helping us keep this page correct. The Epinava team reviews every report.</p>
      ${opts.item ? `<div class="item">${esc(opts.item)}</div>` : ''}
      <label for="rp-r">What is wrong?</label>
      <select id="rp-r">${REASONS.map(r => `<option>${esc(r)}</option>`).join('')}</select>
      <label for="rp-d">Details</label>
      <textarea id="rp-d" rows="4" maxlength="1000" required placeholder="What should it say? A link to the correct source helps."></textarea>
      <label for="rp-e">Your e-mail (optional, only if you would like a reply)</label>
      <input id="rp-e" type="email" maxlength="110" autocomplete="email">
      <input class="rp-hp" id="rp-w" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="rp-msg" id="rp-m" role="status"></div>
      <div class="rp-row"><button type="button" id="rp-c">Cancel</button><button class="go" type="submit">Send report</button></div>
    </form>`;
    (document.querySelector('dialog[open]') || document.body).appendChild(back);     // above the full-screen cards
    const $ = id => back.querySelector('#' + id);
    const close = () => back.remove();
    $('rp-c').onclick = close;
    back.addEventListener('click', e => { if (e.target === back) close(); });
    back.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
    $('rp-d').focus();
    back.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      if ($('rp-w').value) { close(); return; }                // filled only by spam robots
      const t = recent();
      if (t.length >= 5) { $('rp-m').textContent = 'Thank you: you have sent several reports this hour. Please try again later.'; return; }
      const btn = back.querySelector('.go'); btn.disabled = true; $('rp-m').textContent = 'Sending…';
      try {
        await send({reason: $('rp-r').value, details: $('rp-d').value.trim().slice(0, 1000),
          email: $('rp-e').value.trim().slice(0, 110), page: (location.pathname + location.search).slice(0, 290), item: String(opts.item || document.title).slice(0, 290)});
        t.push(Date.now()); localStorage.setItem('epinava-reports', JSON.stringify(t));
        back.querySelector('form').innerHTML = '<h3>Thank you</h3><p>Your report has reached the Epinava team.</p><div class="rp-row"><button class="go" type="button">Close</button></div>';
        back.querySelector('button').onclick = close;
      } catch (err) { $('rp-m').textContent = err.message + ' You can also write to us from the Contact page.'; btn.disabled = false; }
    });
  }

  function fab() {
    if (document.querySelector('.rp-fab') || /admin\.html$/.test(location.pathname)) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'rp-fab'; b.textContent = '⚑ Report a mistake';
    b.onclick = () => open();
    document.body.appendChild(b);
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fab) : fab();
  const cardButton = item => `<button type="button" class="rp-card-btn" data-report="${esc(item)}">Report a mistake</button>`;
  document.addEventListener('click', e => { const b = e.target.closest('[data-report]'); if (b) open({item: b.dataset.report}); });
  window.EpinavaReport = {open, cardButton};
})();
