"""One card per news story.

Different outlets often report the same event (one outbreak report, one policy launch, one study) under
different headlines. This module finds them and folds them into one card:

  * the lead card gets "also": the other outlets' source and link;
  * every other card of the story gets "same_as": the lead card's id, so the admin page does not ask about it
    again and the website never shows the story twice.

Two headlines are one story when
  * they lead to the same article address, or
  * their headlines share most of their telling words and were published within DAYS of each other, or
  * Gemini said so (scripts/summarise_news.py asks once a day; the answers are kept in data/news_same.json).
A person can say "Not the same story" on the admin page (Firebase public/added "pairs", {"a": "different"});
that always wins.

The lead is, in order: a card a person already kept (it is on the website), then an official source
(WHO, CDC, ECDC, PIB / MoHFW), then the card with a summary, then the earliest.
"""

import json
import re
from datetime import datetime
from pathlib import Path

from decisions import key_id

ROOT = Path(__file__).resolve().parent.parent
SAME = ROOT / "data" / "news_same.json"
DAYS = 4
OFFICIAL = re.compile(r"\b(WHO|World Health Organization|CDC|ECDC|PIB|MoHFW|Ministry of Health|ICMR)\b", re.I)
STOP = set((
    "a an and or of for in on to with from by at as is are was were be been its it this that these those after before over "
    "amid into about new says said say report reports reported reporting news latest today update updates live day week "
    "year years month india indian state states govt government minister ministry health public centre center national "
    "will can could may might more than first also how why what who when where which has have had not no".split()))


def nid(it):
    return key_id("news", it["title"])


def pair(a, b):
    return "_".join(sorted((a, b)))


def words(title):
    t = re.sub(r"['’]s\b", "", (title or "").lower())
    out = set()
    for w in re.findall(r"[a-z0-9]+", t):
        if len(w) < 3 or w in STOP:
            continue
        out.add(w[:-1] if len(w) > 4 and w.endswith("s") else w)
    return out


def when(it):
    try:
        return datetime.fromisoformat(str(it.get("date", "")).replace("Z", "+00:00"))
    except ValueError:
        return None


def address(url):
    """The article's address without tracking parts; the query stays (PIB and others name the page there)."""
    u = re.sub(r"#.*$", "", (url or "").lower())
    base, _, q = u.partition("?")
    q = "&".join(sorted(p for p in q.split("&") if p and not re.match(r"(utm_|ref=|fbclid|gclid|oc=|s=|amp)", p)))
    base = re.sub(r"^https?://(www\.|m\.|amp\.)?", "", base).rstrip("/")
    base = re.sub(r"/amp$", "", base)
    if "news.google.com" in base or "/" not in base:
        return ""
    return base + ("?" + q if q else "")


def close(a, b):
    la, lb = address(a.get("link")), address(b.get("link"))
    if la and la == lb:
        return True
    da, db = when(a), when(b)
    if da and db and abs((da - db).total_seconds()) > DAYS * 86400:
        return False
    wa, wb = words(a["title"]), words(b["title"])
    both = wa & wb
    small = min(len(wa), len(wb))
    return small >= 3 and len(both) >= 3 and len(both) / small >= 0.6


def load_same():
    try:
        return json.loads(SAME.read_text(encoding="utf-8")).get("pairs", {})
    except (OSError, ValueError):
        return {}


def save_same(pairs, items):
    """Keep only pairs whose cards are still in the list (about a week)."""
    have = {nid(it) for it in items}
    keep = {k: v for k, v in pairs.items() if all(i in have for i in k.split("_"))}
    SAME.write_text(json.dumps({"pairs": keep}, ensure_ascii=False, indent=0), encoding="utf-8")


def lead_rank(it):
    return (bool(it.get("pinned") or it.get("checked")), bool(OFFICIAL.search(it.get("source", ""))),
            bool(it.get("summary")), -(when(it).timestamp() if when(it) else 0))


def fold(items, said=None, said_not=None):
    """Mark the stories in place. said: {pair: True} from Gemini; said_not: pairs a person called different."""
    said = said if said is not None else load_same()
    said_not = said_not or set()
    ids = [nid(it) for it in items]
    parent = list(range(len(items)))

    def top(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            k = pair(ids[i], ids[j])
            if ids[i] == ids[j] or k in said_not:
                continue
            if said.get(k) or close(items[i], items[j]):
                parent[top(j)] = top(i)
    groups = {}
    for i in range(len(items)):
        groups.setdefault(top(i), []).append(i)
    for it in items:
        it.pop("same_as", None)
        it.pop("also", None)
    folded = 0
    for members in groups.values():
        if len(members) < 2:
            continue
        lead = max(members, key=lambda i: lead_rank(items[i]))
        items[lead]["also"] = [{"source": items[i].get("source", ""), "link": items[i].get("link", ""), "title": items[i]["title"]}
                               for i in members if i != lead][:6]
        for i in members:
            if i != lead:
                items[i]["same_as"] = ids[lead]
                folded += 1
    return folded
