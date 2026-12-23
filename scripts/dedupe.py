"""One card per call.

compare(a, b) -> "same"  the two are clearly one call: merged by the robot
                 "maybe" they look alike: the admin is asked "Same call?" (admin.html), and the answer is remembered
                 ""      different calls (also a new round of the same scheme)
run(items, choices, decided) -> (cards, pairs to ask about)

A merged card keeps the organiser's own link and the fullest details, and carries the calls merged into
it under "merged", so a merge can be undone. Answers are kept in Firebase (public/added, field "pairs"):
{"<id>_<id>": {"a": "same" | "different"}}; the ids are in alphabetical order.
"""

import re
from datetime import date
from urllib.parse import urlsplit

from decisions import key_id

COMMON = set((
    "a an and or of for in on to with from by at is are its new now open opens call calls apply applying application applications applicants invites "
    "invitation invited fund funds funded funding grant grants research fellowship fellowships scholarship scholarships award awards programme program "
    "programmes programs project projects proposal proposals opportunity opportunities fully health public global international national support launched "
    "launches launch early career offers offer up last date deadline announces announced announcement training course courses short world conference annual meeting "
    "meetings workshop workshops under scheme schemes this that rs usd worth news").split())
PLACES = set("india indian africa african asia asian".split())     # count for the match, but are not telling by themselves
MONTHS = "january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec".split()


def oid(x):
    return key_id("opportunity", x["title"])


def pair(a, b):
    return "_".join(sorted((a, b)))


def words(title):
    t = re.sub(r"['’]s\b", "", (title or "").lower())
    w = re.findall(r"\d+\.\d+|[^\W_]+", t)
    return {x for x in w if len(x) > 1 and x not in COMMON and x not in MONTHS and not re.fullmatch(r"(19|20)?\d{1,2}|(19|20)\d\d(st|nd|rd|th)?|\d+(st|nd|rd|th)", x)}


def years(title):
    return set(re.findall(r"\b20[2-4]\d\b", title or ""))


def address(url):
    u = urlsplit(url or "")
    q = "&".join(sorted(p for p in u.query.split("&") if p and not re.match(r"utm_|ref=|oc=|fbclid|gclid", p)))
    path = re.sub(r"/(index\.\w+)?$", "", u.path)
    return re.sub(r"^www\.", "", (u.hostname or "").lower()) + path + ("?" + q if q else "")


def telling_address(url):
    """A page about one thing, not a home page or a news search link."""
    a = address(url)
    return a if "/" in a and "news.google.com" not in a else ""


def funder(x):
    return re.sub(r"[^a-z0-9]", "", re.sub(r"\(.*?\)", "", (x.get("org") or "").lower()))


def days_apart(a, b):
    try:
        return abs((date.fromisoformat(a) - date.fromisoformat(b)).days)
    except (TypeError, ValueError):
        return None


def compare(a, b):
    ta, tb = words(a["title"]), words(b["title"])
    both = ta & tb
    small = min(len(ta), len(tb)) or 1
    share = len(both) / small
    telling = len(both - PLACES)
    ya, yb = years(a["title"]), years(b["title"])
    if ya and yb and not ya & yb:
        return ""                                              # another year's round
    due = lambda x: x.get("deadline_date") or x.get("event_start") or ""
    gap = days_apart(due(a), due(b)) if due(a) and due(b) else None
    link = telling_address(a.get("url"))
    if link and link == telling_address(b.get("url")):
        if a.get("direct") and b.get("direct") and share < 0.5:
            return ""                                          # one page that announces several calls
        return "same" if not gap else "maybe" if gap <= 60 else ""
    if a.get("direct") and b.get("direct") and funder(a) == funder(b):
        return "same" if ta == tb and due(a) == due(b) else ""   # the funder lists them as two calls
    if gap is not None and gap > 45:
        return ""                                              # a new round
    near = share >= 0.9 and telling >= 3
    if near and not gap and (funder(a) == funder(b) or (gap == 0 and telling >= 4)):
        return "same"
    if telling >= 2 and share >= 0.6:
        return "maybe"
    return ""


def fullness(x):
    return sum(bool(x.get(k)) for k in ("deadline_date", "rolling", "open_to", "place", "audience", "supports", "amount", "note", "event_start"))


def merge(a, b, decided):
    """One card from two. A decision already made keeps its card (and title); the organiser's link wins."""
    da, db = decided.get(oid(a)), decided.get(oid(b))
    rank = lambda x, d: (bool(d), str((d or {}).get("at") or ""), bool(x.get("direct")), bool(x.get("original")), fullness(x))
    lead, other = (a, b) if rank(a, da) >= rank(b, db) else (b, a)
    out = dict(lead)
    best = max((lead, other), key=lambda x: (bool(x.get("direct")), bool(x.get("original")), x is lead))
    if best is other:
        for k in ("url", "org", "direct", "original", "deadline_date", "deadline", "rolling"):
            if other.get(k):
                out[k] = other[k]
        if out.get("unconfirmed"):
            out.pop("unconfirmed")
            if not other.get("hold"):
                out.pop("hold", None)
    for k in ("deadline_date", "deadline", "place", "open_to", "open_countries", "audience", "supports", "govt_college", "amount", "note", "event_start", "event_end"):
        if not out.get(k) and other.get(k):
            out[k] = other[k]
    if out.get("areas") in (None, [], ["All areas"]) and other.get("areas"):
        out["areas"] = other["areas"]
    strip = lambda x: {k: v for k, v in x.items() if k != "merged"}
    out["merged"] = (lead.get("merged") or []) + [strip(other)] + (other.get("merged") or [])
    out.setdefault("own", strip(lead)) if not lead.get("own") else None      # the card before merging, for undo
    return out


def split(items):
    """Undo earlier merges, so every run starts from the single calls."""
    out = []
    for x in items:
        out.append(dict(x.get("own") or {k: v for k, v in x.items() if k not in ("merged", "own")}))
        out += [dict(m) for m in x.get("merged") or []]
    return out


def run(items, choices, decided):
    cards, ask = [], []
    choice = lambda a, b: (choices.get(pair(oid(a), oid(b))) or {}).get("a", "")
    for x in items:
        verdicts = []
        for i, c in enumerate(cards):
            parts = [c.get("own") or c] + (c.get("merged") or [])
            said = [choice(p, x) for p in parts]
            if any(oid(p) == oid(x) for p in parts):
                v = "same"
            elif "different" in said:
                v = ""
            elif "same" in said:
                v = "same"
            else:
                got = [compare(p, x) for p in parts]
                v = "same" if "same" in got else "maybe" if "maybe" in got else ""
            verdicts.append((v, i))
        hit = next((i for v, i in verdicts if v == "same"), None)
        if hit is not None:
            cards[hit] = merge(cards[hit], x, decided) if not any(oid(p) == oid(x) for p in [cards[hit].get("own") or cards[hit]] + (cards[hit].get("merged") or [])) else cards[hit]
        else:
            cards.append(x)
    for i, a in enumerate(cards):              # after merging: which of the remaining cards look alike?
        for b in cards[i + 1:]:
            pa, pb = [a.get("own") or a] + (a.get("merged") or []), [b.get("own") or b] + (b.get("merged") or [])
            said = {choice(p, q) for p in pa for q in pb}
            if "different" not in said and any(compare(p, q) == "maybe" for p in pa for q in pb):
                ask.append(pair(oid(a), oid(b)))
    return cards, ask
