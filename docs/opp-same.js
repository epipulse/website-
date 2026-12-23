/* One card per call: applies the admin's answers to "Same call?" at once, on the public page and in the review app.
   The robot does the same every morning (scripts/dedupe.py). pairs: {"<id>_<id>": {a: "same" | "different"}}.
   A merged card holds the other calls under .merged and its own first version under .own, so a merge can be undone. */
(function () {
  const pairId = (a, b) => [a, b].sort().join('_');
  function apply(items, pairs, keyId, decided) {
    pairs = pairs || {}; const id = x => keyId('opportunity', x.title), said = (a, b) => (pairs[pairId(id(a), id(b))] || {}).a;
    let out = [];
    items.forEach(x => {                                   // "not the same call": give the merged ones back
      const own = x.own || x, back = (x.merged || []).filter(m => said(own, m) === 'different');
      if (!back.length) { out.push(x); return; }
      const rest = x.merged.filter(m => !back.includes(m));
      out.push(rest.length ? Object.assign({}, x, {merged: rest}) : own); out.push(...back);
    });
    Object.entries(pairs).forEach(([k, p]) => {            // "same call": one card, a kept one first, then the funder's own
      if (!p || p.a !== 'same') return;
      const [a, b] = k.split('_').map(i => out.find(x => id(x) === i)); if (!a || !b || a === b) return;
      const rank = x => (decided && decided(id(x)) ? 4 : 0) + (x.direct ? 2 : 0) + (x.original ? 1 : 0);
      const [lead, other] = rank(a) >= rank(b) ? [a, b] : [b, a], card = Object.assign({}, lead);
      if ((other.direct && !lead.direct) || (other.original && !lead.original)) { ['url', 'org', 'direct', 'original', 'deadline_date'].forEach(f => { if (other[f]) card[f] = other[f]; }); delete card.unconfirmed; }
      Object.keys(other).forEach(f => { if (!['own', 'merged', 'unconfirmed', 'why', 'hold', 'title'].includes(f) && (card[f] == null || card[f] === '' || (Array.isArray(card[f]) && !card[f].length))) card[f] = other[f]; });
      card.own = lead.own || lead; card.merged = (lead.merged || []).concat(other);
      out = out.filter(x => x !== a && x !== b); out.push(card);
    });
    return out;
  }
  window.OppSame = {apply, pairId};
})();
