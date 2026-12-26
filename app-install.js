/* "Install this as an app" card for the team desk (admin.html: admin and volunteers) and the journal (JEAPH).
   The page sets window.EpinavaApp = {key, name, sub, icon, at} before loading this file; the manifest
   (team.webmanifest or jeaph/jeaph.webmanifest) is added by the site's include. ?install in a link highlights the card.
   Inside Instagram, WhatsApp and similar, installing only works in Chrome, so the button opens the page there. */
(function () {
  var A = window.EpinavaApp; if (!A) return;
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) return;
  var want = new URLSearchParams(location.search).has('install'), key = 'ai-hide-' + A.key;
  try { if (!want && Date.now() - (+localStorage.getItem(key) || 0) < 30 * 864e5) return; } catch (e) {}
  var ua = navigator.userAgent, inApp = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|WhatsApp|Snapchat|LinkedInApp|Line\/|; wv\)/i.test(ua), android = /Android/i.test(ua);
  var ask = null, card = null, how = null;
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; });
  var css = document.createElement('style');
  css.textContent = '.ai-card{position:relative;display:flex;align-items:center;gap:.7rem;margin:.7rem 0;padding:.7rem 2.1rem .7rem .8rem;border:1px solid #d5e0dc;border-radius:16px;background:#f6faf8;color:#17302b;font-family:inherit;text-align:left}' +
    '.ai-card.ai-want{border:2px solid #f2b632;box-shadow:0 0 0 6px rgba(242,182,50,.25)}' +
    '.ai-card img{width:42px;height:42px;flex:none;border-radius:10px}.ai-card>div{flex:1;min-width:0}.ai-card b{display:block;font-size:15px;line-height:1.25}.ai-card small{display:block;color:#4a5f5a;font-size:13px;line-height:1.3}' +
    '.ai-go{margin-left:auto;flex:none;border:0;border-radius:999px;background:#0e6b61;color:#fff;font-weight:700;padding:8px 16px;font-size:15px;cursor:pointer}' +
    '.ai-x{position:absolute;top:.2rem;right:.35rem;border:0;background:none;font-size:1.3rem;color:#6b7d78;cursor:pointer;line-height:1}' +
    '.ai-how{margin:-.3rem 0 .8rem;padding:.6rem .9rem;border:1px dashed #b9cbc5;border-radius:12px;background:#fff;font-size:.9rem;color:#17302b}.ai-how p{margin:.3rem 0}';
  document.head.appendChild(css);
  function place() {
    var at = document.querySelector(A.at); if (!at || card) return;
    card = document.createElement('div'); card.className = 'ai-card' + (want ? ' ai-want' : '');
    card.innerHTML = '<img src="' + A.icon + '" alt=""><div><b>' + (inApp ? 'Open in Chrome to install' : 'Get the ' + A.name + ' app') + '</b><small>' +
      (inApp ? 'This app\'s browser can\'t add apps to your phone.' : A.sub) + '</small></div>' +
      '<button type="button" class="ai-go">' + (inApp ? (android ? 'Chrome' : 'How') : 'Install') + '</button><button type="button" class="ai-x" aria-label="Hide">×</button>';
    at.parentNode.insertBefore(card, at.nextSibling);
    card.querySelector('.ai-x').onclick = function () { card.remove(); if (how) how.remove(); try { localStorage.setItem(key, Date.now()); } catch (e) {} };
    card.querySelector('.ai-go').onclick = function () {
      if (inApp && android) { location.href = 'intent://' + location.host + location.pathname + location.search + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(location.href) + ';end'; return; }
      if (ask) { ask.prompt(); ask.userChoice.then(function (r) { if (r.outcome === 'accepted') card.remove(); ask = null; }); return; }
      if (how) { how.remove(); how = null; return; }
      how = document.createElement('div'); how.className = 'ai-how';
      how.innerHTML = (inApp ? '<p><b>First open this page in your phone\'s browser:</b> tap this app\'s menu (<b>⋮</b> or <b>•••</b>) and choose <b>Open in Chrome</b> (iPhone: <b>Open in Safari</b>).</p>' : '') +
        '<p><b>Android (Chrome):</b> menu <b>⋮</b> → <b>Add to home screen</b> → <b>Install</b>.</p><p><b>iPhone (Safari):</b> <b>Share</b> → <b>Add to Home Screen</b>.</p>' +
        '<p><b>Computer (Chrome or Edge):</b> the install icon at the right end of the address bar.</p>';
      card.parentNode.insertBefore(how, card.nextSibling);
    };
    if (want) setTimeout(function () { card.scrollIntoView({block: 'center', behavior: 'smooth'}); }, 400);
  }
  addEventListener('appinstalled', function () { if (card) card.remove(); if (how) how.remove(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', place); else place();
  setTimeout(place, 1500);
})();
