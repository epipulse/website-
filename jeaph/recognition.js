/* Reviewer and editor recognition on the journal website (Guidelines for reviewers, Editorial board).
   Numbers come from the editorial office's tracker (Apps Script web app): journal-wide figures, and only the
   people who confirmed by email that they want to be listed. Certificates are emailed to the address typed,
   and only if that address has completed reviews or editorial decisions. */
(function () {
  const API = 'https://script.google.com/macros/s/AKfycbwxNdrDidGT-icwZhixaZG9YDACIW13U3OvEzV1RjyJCy2chTS_-XZKJsIuTzR3Ki3UgQ/exec';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  let n = 0;
  const jsonp = q => new Promise((ok, no) => {
    const cb = 'jeaphRc' + Date.now() + (n++), s = document.createElement('script'), t = setTimeout(() => { done(); no(new Error('timeout')); }, 20000);
    const done = () => { clearTimeout(t); delete window[cb]; s.remove(); };
    window[cb] = d => { done(); ok(d); };
    s.onerror = () => { done(); no(new Error('network')); };
    s.src = API + '?' + new URLSearchParams(Object.assign({}, q, {callback: cb}));
    document.head.appendChild(s);
  });
  const css = `<style>
  .rc-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:.6rem;margin:.6rem 0 1rem}
  .rc-stat{background:var(--gj-card,#fff);border:1px solid var(--gj-line,#dfe7e3);border-radius:14px;padding:.8rem .9rem}
  .rc-stat b{display:block;font-size:1.6rem;color:#0e6b61;line-height:1.1}.rc-stat small{color:var(--gj-muted,#5b6b66);font-size:.82rem}
  .rc-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:.6rem;margin:.6rem 0 1rem}
  .rc-p{background:var(--gj-card,#fff);border:1px solid var(--gj-line,#dfe7e3);border-radius:14px;padding:.7rem .9rem}
  .rc-p h4{margin:0 0 .2rem;font-size:1rem}.rc-p small{display:block;color:var(--gj-muted,#5b6b66);font-size:.84rem}
  .rc-form{background:#f1f7f4;border:1px solid #cfe2da;border-radius:16px;padding:1rem 1.1rem;margin:.8rem 0 1.4rem}
  .rc-form h3{margin:0 0 .3rem;font-size:1.1rem}.rc-form p{margin:.2rem 0 .6rem;font-size:.92rem}
  .rc-row{display:flex;flex-wrap:wrap;gap:.5rem}.rc-row input{flex:1 1 220px;min-width:0;min-height:46px;padding:.5rem .8rem;border:1px solid #b9cfc7;border-radius:12px;font:inherit}
  .rc-acts{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.6rem}
  .rc-acts button{min-height:44px;padding:.45rem 1rem;border-radius:999px;border:1px solid #0e6b61;background:#fff;color:#0e6b61;font-weight:700;cursor:pointer}
  .rc-acts button.p{background:#0e6b61;color:#fff}.rc-acts button:disabled{opacity:.5}
  .rc-msg{margin:.6rem 0 0;font-size:.92rem;color:#0b4f47}.rc-msg.bad{color:#a33}
  .rc-note{font-size:.84rem;color:var(--gj-muted,#5b6b66)}
  </style>`;
  const stat = (v, label) => v == null ? '' : `<div class="rc-stat"><b>${esc(v)}</b><small>${esc(label)}</small></div>`;

  function stats(box, d, who) {
    const j = d && d.journal;
    if (!j || (!j.reviewsCompleted && !j.decided)) { box.innerHTML = '<p class="rc-note">The journal is new: these figures appear once the first reviews and decisions are complete.</p>'; return; }
    box.innerHTML = `<div class="rc-stats">${who === 'editors'
      ? stat(j.medianDaysToFirstDecision != null ? j.medianDaysToFirstDecision + ' days' : null, 'median, submission to first decision') + stat(j.decided, 'final decisions made') + stat(j.acceptanceRate != null ? j.acceptanceRate + '%' : null, 'acceptance rate') + stat(j.submissions, 'manuscripts received')
      : stat(j.reviewsCompleted, 'peer reviews completed') + stat(j.medianDaysToReview != null ? j.medianDaysToReview + ' days' : null, 'median time to return a review') + stat(j.onTimeReviews != null ? j.onTimeReviews + '%' : null, `reviews on time (within ${j.reviewDays} days)`) + stat(j.reviewers, 'reviewers so far')}</div>
      <p class="rc-note">Updated ${esc(new Date(d.updated).toLocaleDateString('en-IN', {day: 'numeric', month: 'long', year: 'numeric'}))}. Figures cover the whole journal; nobody's individual numbers are shown unless they chose to be listed.</p>`;
  }
  function list(box, d, who) {
    const people = ((d && d.listed) || []).filter(p => who === 'editors' ? p.editorDecisions : p.reviews);
    box.innerHTML = people.length ? `<div class="rc-list">${people.map(p => `<div class="rc-p"><h4>${esc(p.name)}</h4>${who === 'editors'
      ? `<small>${p.editorDecisions} manuscript${p.editorDecisions > 1 ? 's' : ''} handled${p.editorMedianDays != null ? ` · median ${p.editorMedianDays} days to first decision` : ''}</small>`
      : `<small>${p.reviews} review${p.reviews > 1 ? 's' : ''}${p.reviewsYear ? ` (${p.reviewsYear} in ${d.year})` : ''}${p.medianDays != null ? ` · median ${p.medianDays} days` : ''}</small>`}</div>`).join('')}</div>`
      : `<p class="rc-note">No one is listed yet. ${who === 'editors' ? 'Editors' : 'Reviewers'} can choose to appear here with the form below.</p>`;
  }
  function form(box, who) {
    box.innerHTML = `<form class="rc-form" novalidate><h3>${who === 'editors' ? 'Editors: your certificate' : 'Reviewers: your certificate and listing'}</h3>
      <p>Type the email address you use with the journal. We email your certificate${who === 'editors' ? ' of editorial service' : ' (all your completed reviews)'} to that address only. No manuscript is named.</p>
      <div class="rc-row"><input type="email" name="email" inputmode="email" autocomplete="email" placeholder="you@institution.org" required aria-label="Your email address"></div>
      <div class="rc-acts"><button type="submit" class="p" value="cert">Email my certificate</button>${who === 'editors' ? '' : '<button type="submit" value="share">Show my name on the thank-you list</button><button type="submit" value="stop">Stop showing my name</button>'}</div>
      <p class="rc-msg" role="status" aria-live="polite"></p>
      ${who === 'editors' ? '' : `<p class="rc-note">"Show my name" lists your name with your number of ${who === 'editors' ? 'manuscripts handled and median days to first decision' : 'reviews and median days to return a review'}, after you confirm from the email we send. You can stop at any time.</p>`}</form>`;
    const f = box.querySelector('form'), msg = f.querySelector('.rc-msg');
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const what = (e.submitter && e.submitter.value) || 'cert', email = f.email.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { msg.className = 'rc-msg bad'; msg.textContent = 'Please type a valid email address.'; f.email.focus(); return; }
      const bs = f.querySelectorAll('button'); bs.forEach(b => { b.disabled = true; }); msg.className = 'rc-msg'; msg.textContent = 'Sending…';
      try {
        const r = await jsonp({a: 'request', email, what});
        if (!r || r.ok === undefined || /manuscript number/i.test(r.message || '')) throw new Error('not ready');      // the office has not updated its script yet
        msg.className = r.ok ? 'rc-msg' : 'rc-msg bad'; msg.textContent = r.message;
      } catch (err) { msg.className = 'rc-msg bad'; msg.textContent = 'This could not be sent just now. Please try again later, or write to the editorial office.'; }
      bs.forEach(b => { b.disabled = false; });
    });
  }
  function start() {
    const boxes = document.querySelectorAll('[data-recognition]'); if (!boxes.length) return;
    document.head.insertAdjacentHTML('beforeend', css);
    const need = [...boxes].some(b => b.dataset.recognition !== 'form');
    const data = need ? jsonp({a: 'metrics'}).catch(() => null) : Promise.resolve(null);
    boxes.forEach(b => {
      const [kind, who] = b.dataset.recognition.split(':');
      if (kind === 'form') return form(b, who || 'reviewers');
      b.innerHTML = '<p class="rc-note">Loading…</p>';
      data.then(d => { if (d && !d.journal) d = null; (kind === 'list' ? list : stats)(b, d, who || 'reviewers'); });
    });
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
