/* Counts visits to the public pages, without cookies and without storing anything on the reader's device.
   It uses GoatCounter (goatcounter.com). CODE is the first part of the account's address: "epinava" for
   epinava.goatcounter.com. While CODE is empty nothing is counted and nothing is sent.
   The admin's Analytics tab reads the totals back; for that, switch on "Allow adding visitor counts on your website" in GoatCounter. */
(function () {
  const CODE = 'epinava';
  const base = CODE && `https://${CODE}.goatcounter.com`;
  async function total(path, start) {        // e.g. total('TOTAL', 'week')
    const r = await fetch(`${base}/counter/${encodeURIComponent(path)}.json${start ? '?start=' + start : ''}`);
    if (r.status === 404) return 0; if (!r.ok) throw new Error(String(r.status));
    return parseInt(String((await r.json()).count || '0').replace(/\D/g, ''), 10) || 0;
  }
  window.EpinavaVisits = {on: !!CODE, total, link: base};
  const skip = !CODE || !/(^|\.)epinava\.org$/.test(location.hostname) || /admin\.html$/.test(location.pathname) || navigator.webdriver || navigator.doNotTrack === '1' || navigator.globalPrivacyControl;
  if (skip) return;
  const path = location.pathname.replace(/index\.html$/, '');        // the address only: no search words, no name of the reader
  new Image().src = `${base}/count?p=${encodeURIComponent(path)}&t=${encodeURIComponent(document.title)}&r=${encodeURIComponent((document.referrer || '').split(/[?#]/)[0])}&rnd=${Math.random().toString(36).slice(2, 7)}`;
})();
