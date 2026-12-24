/* The Listen tab of the admin app (admin.html > Website > Listen): what the public Listen page (listen.html) shows.
   Two lists, kept apart:
     Audio  - the daily AI briefs (made by the robot, data/episodes.json) and any MP3 links added here; each can be shown or hidden.
     Video  - YouTube links added here, with date, title and summary; each can be shown or hidden.
   A master switch for each turns all audio or all video off on the Listen page.
   Saved in Firebase at public/listen (anyone may read it, only the team may change it, like public/decisions).
   The Listen page reads it directly, so a change shows there within a few minutes. */
window.AdminVideos = (function () {
  let fb = null, ready = false, tab = 'audio', editing = -1, said = '';
  let cfg = {videos: [], audio: [], hideAudio: [], keepAudio: [], audioOff: false, videoOff: false}, robot = [];
  // older than 7 days: hidden on the Listen page on its own (the newest audio and newest video always stay), unless switched on here
  const cutoff = () => new Date(Date.now() + 5.5 * 36e5 - 7 * 864e5).toISOString().slice(0, 10);
  const box = () => document.getElementById('videos');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|v=|\/shorts\/|\/live\/|\/embed\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : /^[A-Za-z0-9_-]{11}$/.test(String(u || '').trim()) ? String(u).trim() : ''; };
  const today = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10);
  const day = iso => { const d = new Date(String(iso).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('en-IN', {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'}); };
  const mins = s => s ? Math.max(1, Math.round(+s / 60)) + ' min' : '';
  const topics = () => (window.OppFields && OppFields.AREAS) || [];
  const ref = () => fb.doc(fb.db, 'public', 'listen');

  function start(f) {
    fb = f;
    fetch('data/episodes.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : {}).then(d => { robot = (d.episodes || []).filter(e => e.audio); if (!box().hidden) draw(); }).catch(() => {});
    fb.onSnapshot(ref(), snap => { const d = snap.data() || {}; cfg = {videos: d.videos || [], audio: d.audio || [], hideAudio: d.hideAudio || [], keepAudio: d.keepAudio || [], audioOff: !!d.audioOff, videoOff: !!d.videoOff}; ready = true; if (!box().hidden) draw(); }, () => { ready = true; });
  }
  async function save(change, note) {
    const next = Object.assign({}, cfg, change);
    next.videos = next.videos.slice().sort((a, b) => b.date.localeCompare(a.date));
    next.audio = next.audio.slice().sort((a, b) => b.date.localeCompare(a.date));
    await fb.setDoc(ref(), Object.assign({}, next, {updated: fb.serverTimestamp()}));
    cfg = next; said = note; editing = -1; draw();
  }
  const sw = (on, attr, label) => `<label class="ls-sw" title="${on ? 'Shown on the Listen page' : 'Hidden from the Listen page'}"><input type="checkbox" ${attr} ${on ? 'checked' : ''} aria-label="${esc(label)}"><span></span><em>${on ? 'Shown' : 'Hidden'}</em></label>`;

  // ---- audio: the robot's daily briefs, plus MP3 links added here ----
  function audioPart() {
    let rows = robot.map(e => ({date: e.date, title: e.title, url: e.audio, mp4: e.video_file || '', yt: e.youtube || '', len: mins(e.seconds), mine: false, hide: cfg.hideAudio.includes(e.date), keep: cfg.keepAudio.includes(e.date)}))
      .concat(cfg.audio.map((a, i) => ({date: a.date, title: a.title, url: a.url, len: a.duration || '', mine: true, i, hide: !!a.hide, keep: !!a.keep})))
      .sort((a, b) => b.date.localeCompare(a.date));
    const newest = (rows.find(r => !r.hide) || {}).date;
    rows = rows.map(r => Object.assign(r, {old: r.date < cutoff() && r.date !== newest}, {on: !r.hide && (r.date >= cutoff() || r.date === newest || r.keep)}));
    return `${sw(!cfg.audioOff, 'data-master="audioOff"', 'Show audio on the Listen page')} <b class="ls-mlabel">Audio on the Listen page</b>
      <p class="adm-small">Daily briefs are made by the robot every morning. New ones show on their own; after 7 days they hide on their own, but the newest always stays. Switch any of them on or off by hand. You can also add an MP3 link.</p>
      <ul class="ls-rows">${rows.map(r => `<li class="${r.on && !cfg.audioOff ? '' : 'off'}">
        <span class="ls-ic">🎧</span><div><b>${esc(day(r.date))}</b><span class="adm-small">${esc(r.title || '')}${r.len ? ' · ' + esc(r.len) : ''}${r.mine ? ' · added by you' : ''}${r.old && !r.keep && !r.hide ? ' · older than a week, hidden on its own' : ''}</span>
        <a href="${esc(r.url)}" target="_blank" rel="noopener" class="ls-link">${esc(String(r.url).replace(/^https?:\/\//, '').slice(0, 60))}…</a>${r.yt ? ` <a href="${esc(r.yt)}" target="_blank" rel="noopener" class="ls-link">On YouTube ↗</a>` : r.mp4 ? ` <a href="${esc(r.mp4)}" class="ls-link" download>Video file for YouTube (MP4)</a>` : ''}${r.mine ? ` <button type="button" class="ls-x" data-adel="${r.i}">Delete</button>` : ''}</div>
        ${r.mine ? sw(r.on, `data-amine="${r.i}" data-old="${r.old ? 1 : ''}"`, 'Show ' + r.date) : sw(r.on, `data-adate="${esc(r.date)}" data-old="${r.old ? 1 : ''}"`, 'Show ' + r.date)}</li>`).join('') || '<li class="adm-small">No audio yet.</li>'}</ul>
      <form class="ls-form" id="ls-aform" novalidate><h3>Add an MP3 link</h3>
        <div class="ls-two"><label>Date <input name="date" type="date" value="${today()}" required></label><label>Length <span class="adm-small">(optional)</span><input name="duration" placeholder="e.g. 7 min"></label></div>
        <label>Title <input name="title" maxlength="140" required></label>
        <label>Link to the MP3 file <input name="url" type="url" inputmode="url" placeholder="https://…/brief.mp3" required></label>
        <p class="ls-err" role="alert"></p><button class="adm-btn" type="submit">Add audio</button></form>`;
  }

  // ---- video: YouTube links ----
  function videoForm(v) {
    v = v || {date: today(), episode: true, topics: []};
    return `<form class="ls-form" id="ls-vform" novalidate><h3>${editing >= 0 ? 'Edit video' : 'Add a YouTube video'}</h3>
      <label>YouTube link <input name="youtube" type="url" inputmode="url" placeholder="https://youtu.be/…" value="${esc(v.youtube)}" required></label>
      <div id="ls-prev"></div>
      <div class="ls-two"><label>Date <input name="date" type="date" value="${esc(v.date)}" required></label><label>Length <span class="adm-small">(optional)</span><input name="duration" placeholder="e.g. 6:40" value="${esc(v.duration)}"></label></div>
      <label>Title <input name="title" maxlength="140" value="${esc(v.title)}" required></label>
      <label>Short summary <span class="adm-small">(one or two sentences)</span><textarea name="summary" rows="3" maxlength="600">${esc(v.summary)}</textarea></label>
      <fieldset><legend>Topics</legend><div class="ls-chips">${topics().map(t => `<label><input type="checkbox" value="${esc(t)}" ${(v.topics || []).includes(t) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div></fieldset>
      <label class="ls-tick"><input type="checkbox" name="episode" ${v.episode !== false ? 'checked' : ''}> Show it together with that day's audio brief</label>
      <p class="ls-err" role="alert"></p>
      <div class="ls-btns"><button class="adm-btn" type="submit">${editing >= 0 ? 'Save changes' : 'Add video'}</button>${editing >= 0 ? '<button class="adm-btn ghost" type="button" data-cancel>Cancel</button>' : ''}</div></form>`;
  }
  function videoPart() {
    return `${sw(!cfg.videoOff, 'data-master="videoOff"', 'Show video on the Listen page')} <b class="ls-mlabel">Video on the Listen page</b>
      <p class="adm-small">Upload on YouTube as Public or Unlisted, then paste the link here. The newest video always shows; others hide on their own after 7 days unless you switch them on.</p>
      ${videoForm(editing >= 0 ? cfg.videos[editing] : null)}
      <h3>Saved videos (${cfg.videos.length})</h3>
      <ul class="ls-rows">${cfg.videos.map((v, i) => { const newest = (cfg.videos.find(x => !x.hide) || {}).date, old = v.date < cutoff() && v.date !== newest, on = !v.hide && (!old || v.keep); return `<li class="${on && !cfg.videoOff ? '' : 'off'}">
        <img alt="" loading="lazy" src="https://i.ytimg.com/vi/${esc(ytId(v.youtube))}/mqdefault.jpg"><div><b>${esc(day(v.date))}</b><span class="adm-small">${esc(v.title)}${v.duration ? ' · ' + esc(v.duration) : ''}${old && !v.keep && !v.hide ? ' · older than a week, hidden on its own' : ''}</span>
        <a href="${esc(v.youtube)}" target="_blank" rel="noopener" class="ls-link">${esc(v.youtube)}</a> <button type="button" class="ls-x" data-vedit="${i}">Edit</button> <button type="button" class="ls-x" data-vdel="${i}">Delete</button></div>
        ${sw(on, `data-vshow="${i}" data-old="${old ? 1 : ''}"`, 'Show ' + v.title)}</li>`; }).join('') || '<li class="adm-small">No videos yet.</li>'}</ul>`;
  }

  function draw() {
    const b = box(); if (!b) return;
    if (!ready) { b.innerHTML = '<p>Loading…</p>'; return; }
    b.innerHTML = `<h2>Listen page</h2>
      <p class="adm-small">Choose what <a href="listen.html" target="_blank" rel="noopener">Listen and watch</a> shows. Changes appear there within a few minutes.</p>
      <div class="ls-seg" role="tablist"><button type="button" role="tab" data-tab="audio" aria-selected="${tab === 'audio'}">🎧 Audio</button><button type="button" role="tab" data-tab="video" aria-selected="${tab === 'video'}">▶ Video</button></div>
      ${said ? `<p class="ls-ok" role="status">${esc(said)}</p>` : ''}
      <div class="ls-part">${tab === 'audio' ? audioPart() : videoPart()}</div>
      <style>
      #videos{max-width:760px}.ls-seg{display:flex;background:#eef5f2;border-radius:999px;padding:4px;gap:2px;margin:.6rem 0 .8rem;max-width:360px}
      .ls-seg button{flex:1;border:0;background:none;border-radius:999px;min-height:42px;font-weight:600;color:#33413d}.ls-seg button[aria-selected=true]{background:#0e6b61;color:#fff}
      .ls-mlabel{vertical-align:middle}.ls-ok{color:#0e6b61;font-weight:600}
      .ls-sw{display:inline-flex;align-items:center;gap:.4rem;cursor:pointer;flex:none;vertical-align:middle}.ls-sw input{position:absolute;opacity:0;width:1px;height:1px}
      .ls-sw span{width:44px;height:26px;border-radius:999px;background:#c9d4d0;position:relative;transition:background .15s}.ls-sw span::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:left .15s}
      .ls-sw input:checked+span{background:#0e6b61}.ls-sw input:checked+span::after{left:21px}.ls-sw input:focus-visible+span{outline:3px solid #f2b632;outline-offset:2px}.ls-sw em{font-style:normal;font-size:.8rem;color:#5f6f69;min-width:3.3rem}
      .ls-rows{list-style:none;padding:0;margin:.5rem 0 1rem;display:grid;gap:.5rem}.ls-rows li{display:flex;gap:.7rem;align-items:center;background:#fff;border:1px solid #d6e4de;border-radius:12px;padding:.55rem .7rem}
      .ls-rows li.off{background:#f5f7f6}.ls-rows li.off>div{opacity:.55}.ls-rows li>div{flex:1;min-width:0}.ls-rows b{display:block}.ls-rows .adm-small{display:block}
      .ls-rows img{width:96px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;flex:none}.ls-ic{width:40px;height:40px;border-radius:50%;background:#eef5f2;display:grid;place-items:center;flex:none}
      .ls-link{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.8rem;vertical-align:bottom}
      .ls-x{border:0;background:none;color:#0e6b61;font-weight:600;font-size:.82rem;padding:.2rem .3rem;min-height:32px}
      .ls-form{background:#fff;border:1px solid #d6e4de;border-radius:14px;padding:1rem;margin:.6rem 0 1rem}.ls-form h3{margin:0 0 .5rem}
      .ls-form label{display:block;font-weight:600;margin:.5rem 0 .2rem}.ls-form input:not([type=checkbox]),.ls-form textarea{display:block;width:100%;box-sizing:border-box;font:inherit;padding:.55rem .7rem;border:1px solid #b7c4bf;border-radius:10px;margin-top:.25rem;min-height:44px}
      .ls-two{display:grid;grid-template-columns:1fr 1fr;gap:.6rem}.ls-form fieldset{border:0;padding:0;margin:.5rem 0 0;min-width:0}.ls-form legend{font-weight:600}
      .ls-chips{display:flex;flex-wrap:wrap;gap:.35rem}.ls-form .ls-chips label{display:inline-flex;gap:.3rem;align-items:center;font-weight:400;margin:0;border:1px solid #b7c4bf;border-radius:999px;padding:.25rem .7rem;font-size:.88rem}
      .ls-form .ls-tick{display:flex;gap:.5rem;align-items:center;font-weight:400}.ls-err{color:#9f1d1d;font-weight:600;min-height:1.2em;margin:.4rem 0}.ls-btns{display:flex;gap:.4rem;flex-wrap:wrap}
      #ls-prev img{width:100%;max-width:300px;border-radius:10px;margin:.4rem 0}
      @media(max-width:600px){.ls-two{grid-template-columns:1fr}.ls-rows img{width:72px}.ls-sw em{display:none}}
      </style>`;
    wire(b);
  }

  function wire(b) {
    const fail = e => { said = 'Could not save: ' + (e.code === 'permission-denied' ? 'this account may not change the Listen page.' : e.message); draw(); };
    b.querySelectorAll('.ls-seg [data-tab]').forEach(x => x.onclick = () => { tab = x.dataset.tab; editing = -1; said = ''; draw(); });
    b.querySelectorAll('[data-master]').forEach(x => x.onchange = () => { const k = x.dataset.master; save({[k]: !x.checked}, x.checked ? 'Now shown on the Listen page.' : 'Now hidden from the Listen page.').catch(fail); });
    b.querySelectorAll('[data-adate]').forEach(x => x.onchange = () => { const d = x.dataset.adate, h = cfg.hideAudio.filter(k => k !== d), k = cfg.keepAudio.filter(q => q !== d); if (!x.checked) h.push(d); else if (x.dataset.old) k.push(d); save({hideAudio: h, keepAudio: k}, x.checked ? 'Shown.' : 'Hidden.').catch(fail); });
    b.querySelectorAll('[data-amine]').forEach(x => x.onchange = () => { const a = cfg.audio.slice(), i = +x.dataset.amine; a[i] = Object.assign({}, a[i], {hide: !x.checked, keep: x.checked && !!x.dataset.old}); save({audio: a}, x.checked ? 'Shown.' : 'Hidden.').catch(fail); });
    b.querySelectorAll('[data-adel]').forEach(x => x.onclick = () => { const i = +x.dataset.adel; if (confirm('Delete this audio link from the Listen page?')) save({audio: cfg.audio.filter((_, k) => k !== i)}, 'Deleted.').catch(fail); });
    b.querySelectorAll('[data-vshow]').forEach(x => x.onchange = () => { const v = cfg.videos.slice(), i = +x.dataset.vshow; v[i] = Object.assign({}, v[i], {hide: !x.checked, keep: x.checked && !!x.dataset.old}); save({videos: v}, x.checked ? 'Shown.' : 'Hidden.').catch(fail); });
    b.querySelectorAll('[data-vedit]').forEach(x => x.onclick = () => { editing = +x.dataset.vedit; said = ''; draw(); b.scrollIntoView({block: 'start'}); });
    b.querySelectorAll('[data-vdel]').forEach(x => x.onclick = () => { const i = +x.dataset.vdel; if (confirm('Delete "' + cfg.videos[i].title + '" from the Listen page? The video stays on YouTube.')) save({videos: cfg.videos.filter((_, k) => k !== i)}, 'Deleted.').catch(fail); });
    const c = b.querySelector('[data-cancel]'); if (c) c.onclick = () => { editing = -1; said = ''; draw(); };

    const af = b.querySelector('#ls-aform');
    if (af) af.onsubmit = e => {
      e.preventDefault();
      const err = af.querySelector('.ls-err'), a = {date: af.elements.date.value, title: af.elements.title.value.trim(), url: af.elements.url.value.trim(), duration: af.elements.duration.value.trim(), hide: false};
      err.textContent = !/^\d{4}-\d{2}-\d{2}$/.test(a.date) ? 'Please choose the date.' : !a.title ? 'Please give it a title.' : !/^https:\/\/\S+$/.test(a.url) ? 'Please paste the full link to the audio file (starting with https://).' : '';
      if (!err.textContent) save({audio: cfg.audio.concat(a)}, 'Added.').catch(fail);
    };
    const vf = b.querySelector('#ls-vform');
    if (vf) {
      const link = vf.elements.youtube, prev = b.querySelector('#ls-prev');
      const show = () => { const id = ytId(link.value); prev.innerHTML = id ? `<img alt="Video thumbnail" src="https://i.ytimg.com/vi/${id}/mqdefault.jpg">` : ''; };
      link.oninput = show; show();
      vf.onsubmit = e => {
        e.preventDefault();
        const err = vf.querySelector('.ls-err'), id = ytId(link.value);
        const v = {youtube: id ? 'https://youtu.be/' + id : '', date: vf.elements.date.value, title: vf.elements.title.value.trim(), duration: vf.elements.duration.value.trim(), summary: vf.elements.summary.value.trim(),
          topics: [...vf.querySelectorAll('.ls-chips input:checked')].map(x => x.value), episode: vf.elements.episode.checked, hide: editing >= 0 ? !!cfg.videos[editing].hide : false};
        err.textContent = !id ? 'Please paste a YouTube link (youtu.be/… or youtube.com/watch?v=…).' : !/^\d{4}-\d{2}-\d{2}$/.test(v.date) ? 'Please choose the date.' : !v.title ? 'Please give the video a title.' : '';
        if (err.textContent) return;
        const list = cfg.videos.slice(); if (editing >= 0) list[editing] = v; else list.push(v);
        save({videos: list}, editing >= 0 ? 'Saved.' : 'Added. It shows on the Listen page within a few minutes.').catch(fail);
      };
    }
  }
  return {start, show: draw};
})();
