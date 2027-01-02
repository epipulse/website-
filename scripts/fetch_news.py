"""Fetch public health news from RSS feeds and write data/news.json.

Run daily by .github/workflows/daily-news.yml. Uses only the Python standard
library so the workflow needs no installs. Stores headline, source, date and
link (plus a short official summary for WHO / CDC / ECDC items); readers are
sent to the original source for the full story.
"""

import html
import json
import sys
import re
import urllib.request
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
OUT_FILES = [ROOT / "data" / "news.json", ROOT / "docs" / "data" / "news.json"]
sys.path.insert(0, str(Path(__file__).resolve().parent))
import decisions  # noqa: E402  (admin choices from the swipe app, stored in Firebase)
import news_dupes  # noqa: E402  (one card per story)


def add_manual(items):
    """News added by hand in the admin app (kept for 14 days)."""
    have = {decisions.key_id("news", it["title"]) for it in items}
    cutoff = (datetime.now(timezone.utc) - timedelta(days=14)).isoformat()
    for id_, x in decisions.load_added().items():
        if isinstance(x, dict) and x.get("k") == "news" and id_ not in have and str(x.get("date", "")) >= cutoff:
            items.append({"title": x.get("title", ""), "link": x.get("url", ""), "source": x.get("org", ""),
                          "date": x.get("date", ""), "category": x.get("category", "India"), "summary": x.get("summary", "")})
    return items


def apply_decisions(items, D):
    """Drop headlines hidden in the admin app and put pinned ones first."""
    items = add_manual(items)
    out = []
    for it in items:
        it.pop("pinned", None)
        d = D.get(decisions.key_id("news", it["title"])) or {}
        if d.get("s") == "hidden":
            continue
        if d.get("s") == "pinned":
            it["pinned"] = True
        it.pop("checked", None)
        if d.get("s") in ("approved", "pinned"):
            it["checked"] = True              # a person kept it: the website may show it
        it.pop("edited", None)
        if d.get("s") in ("approved", "pinned") and isinstance(d.get("sx"), str):      # the reviewer's own summary ("" = left out)
            it["summary"], it["edited"] = d["sx"][:500], True
            it.pop("ai_summary", None)
            if d.get("sa") and d["sx"]:
                it["ai_summary"] = True       # first written by AI, then edited
        out.append(it)
    pinned = [x for x in out if x.get("pinned")]
    rest = sorted((x for x in out if not x.get("pinned")), key=lambda x: x["date"], reverse=True)
    out = pinned + rest
    fold_stories(out)
    return out


NOT_SAME = []            # pairs a person called "Not the same story", passed on to summarise_news.py in news.json


def fold_stories(items):
    """Same story from several outlets: one card (scripts/news_dupes.py). A person's "Not the same story" wins."""
    try:
        said_not = {k for k, v in (decisions.load_extra("pairs") or {}).items() if isinstance(v, dict) and v.get("a") == "different"}
    except Exception:  # Firebase not reachable: fold by the robot's own judgement only
        said_not = set()
    NOT_SAME[:] = sorted(said_not)
    try:        # policy headlines kept in earlier weeks are still on the website: a new report of one is a duplicate too
        have = {decisions.key_id("news", x["title"]) for x in items}
        older = [dict(x, checked=True) for x in json.loads(OUT_FILES[0].with_name("policy.json").read_text(encoding="utf-8")).get("items", [])
                 if decisions.key_id("news", x["title"]) not in have]
    except (OSError, ValueError):
        older = []
    n = news_dupes.fold(older + items, said_not=said_not)
    print(f"{n} headlines folded into the same story as another card")


def write(payload):
    for out in OUT_FILES:
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")


POLICY_DAYS = 110        # a little less than the 120 days that review decisions are kept


def is_policy(item, d):
    return "policy" in item.get("category", "").lower() or "Policy" in ((d or {}).get("tg") or [])


def keep_policy(items, D):
    """Policy headlines a person kept stay available for about three and a half months (data/policy.json);
    the news list itself holds only the last week."""
    f = OUT_FILES[0].with_name("policy.json")
    try:
        old = json.loads(f.read_text(encoding="utf-8")).get("items", [])
    except (OSError, ValueError):
        old = []
    rows = {decisions.key_id("news", x["title"]): x for x in old}
    try:
        made = json.loads((ROOT / "data" / "summary_cache.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        made = {}
    for it in items:
        id_ = decisions.key_id("news", it["title"])
        if it.get("checked") and is_policy(it, D.get(id_)):
            rows[id_] = {**{k: it[k] for k in ("title", "link", "source", "date", "category", "summary", "ai_summary", "edited") if it.get(k)}, "checked": True}
    for id_, x in rows.items():              # their summaries stay with them
        d = D.get(id_) or {}
        if isinstance(d.get("sx"), str):
            x["summary"], x["edited"], x["ai_summary"] = d["sx"][:500], True, bool(d.get("sa") and d["sx"])
        elif not x.get("summary") and not x.get("edited") and (made.get(id_) or {}).get("summary"):
            x["summary"], x["ai_summary"] = made[id_]["summary"], True
    since = (datetime.now(timezone.utc) - timedelta(days=POLICY_DAYS)).isoformat()
    # removed on the admin page since: gone here too (if the decisions could not be read, nothing is dropped)
    keep = [x for i, x in rows.items() if x["date"] >= since and (not D or (D.get(i) or {}).get("s") in ("approved", "pinned"))]
    keep.sort(key=lambda x: x["date"], reverse=True)
    for out in OUT_FILES:
        out.with_name("policy.json").write_text(json.dumps({"items": keep}, ensure_ascii=False, indent=1), encoding="utf-8")


def apply_only():
    """Re-apply admin settings to today's list without fetching the feeds again."""
    payload = json.loads(OUT_FILES[0].read_text(encoding="utf-8"))
    D = decisions.load()
    payload["items"] = apply_decisions(payload.get("items", []), D)
    keep_policy(payload["items"], D)
    payload["count"] = len(payload["items"])
    payload["not_same"] = NOT_SAME
    write(payload)
    print(f"Applied admin settings; {payload['count']} items")
MAX_ITEMS = 160
PER_FEED = 25  # keeps one busy feed from crowding out the rest
UA = "Mozilla/5.0 (compatible; Epinava-news-aggregator/1.0)"


def gnews(query):
    q = urllib.request.quote(query)
    return f"https://news.google.com/rss/search?q={q}+when:3d&hl=en-IN&gl=IN&ceid=IN:en"


# (source label, url, category, keep_summary, needs_keyword_filter, days_back)
# WHO's own RSS feed is no longer kept current, so WHO items come via Google News.
FEEDS = [
    ("WHO", gnews("site:who.int").replace("when:3d", "when:14d"), "Global", False, False, 30),
    ("CDC", "https://tools.cdc.gov/api/v2/resources/media/132608.rss", "Global", True, False, 30),
    ("ECDC", "https://www.ecdc.europa.eu/en/taxonomy/term/1307/feed", "Outbreaks", True, False, 30),
    ("PIB / MoHFW", gnews("site:pib.gov.in (health OR MoHFW OR Ayushman OR vaccination OR TB)"), "India: Policy", False, True, 7),
    ("India news", gnews('"Union Health Ministry" OR MoHFW OR ICMR OR "National Health Mission" OR "Ayushman Bharat"'), "India: Policy", False, True, 7),
    ("India news", gnews('"public health" India'), "India", False, False, 7),
    ("India news", gnews("India outbreak OR cases (dengue OR malaria OR cholera OR measles OR Nipah OR influenza OR tuberculosis)"), "Outbreaks", False, False, 7),
    ("The Hindu", "https://www.thehindu.com/sci-tech/health/feeder/default.rss", "India", False, True, 7),
]

KEYWORDS = re.compile(
    r"health|disease|vaccin|immunis|immuniz|outbreak|virus|infect|tb\b|tubercul|malaria|dengue|"
    r"cancer|diabet|hypertens|nutrition|anaemi|anemi|maternal|child|mortality|hospital|icmr|who\b|"
    r"mohfw|ayushman|pollution|mental|tobacco|alcohol|epidemic|pandemic|antimicrobial|amr\b|drug",
    re.I,
)
CATEGORY_HINTS = [
    ("Outbreaks", re.compile(r"outbreak|cases rise|surge|epidemic|nipah|cholera|dengue|measles|h5n1|bird flu|mpox|ebola|marburg", re.I)),
    ("Research", re.compile(r"study|research|lancet|trial|journal|scientists|icmr study|bmj|nejm", re.I)),
]


def text(el, tag):
    found = el.find(tag)
    return (found.text or "").strip() if found is not None and found.text else ""


def clean(s, limit=None):
    s = html.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    s = re.sub(r"\s+", " ", s).strip()
    if limit and len(s) > limit:
        s = s[: limit - 1].rsplit(" ", 1)[0] + "…"
    return s


def parse_date(s):
    if not s:
        return None
    try:
        d = parsedate_to_datetime(s)
    except (TypeError, ValueError):
        try:
            d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        except ValueError:
            return None
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return ET.fromstring(r.read())


def main():
    now = datetime.now(timezone.utc)
    items, seen, errors = [], set(), []
    for label, url, category, keep_summary, filter_kw, days_back in FEEDS:
        cutoff = now - timedelta(days=days_back)
        taken = 0
        try:
            root = fetch(url)
        except Exception as exc:  # one bad feed must not stop the rest
            errors.append(f"{label}: {type(exc).__name__}")
            continue
        for it in root.iter("item"):
            if taken >= PER_FEED:
                break
            title = clean(text(it, "title"))
            link = text(it, "link")
            date = parse_date(text(it, "pubDate"))
            if not title or not link or not date or date < cutoff:
                continue
            source = label
            src_el = it.find("source")
            if src_el is not None and src_el.text:  # Google News gives the outlet
                source = src_el.text.strip()
                title = re.sub(r"\s+-\s+" + re.escape(source) + r"$", "", title)
            if filter_kw and not KEYWORDS.search(title):
                continue
            if re.search(r"job description|vacanc|recruitment|tender|internship", title, re.I):
                continue
            if sum(ord(c) > 0x24F for c in title) > len(title) * 0.2:
                continue  # keep the page English-only
            key = re.sub(r"\W+", "", title.lower())[:80]
            if key in seen:
                continue
            seen.add(key)
            cat = category
            for name, rx in CATEGORY_HINTS:
                if rx.search(title):
                    cat = name
                    break
            items.append({
                "title": title,
                "link": link,
                "source": source,
                "date": date.isoformat(),
                "category": cat,
                "summary": clean(text(it, "description"), 240) if keep_summary else "",
            })
            taken += 1

    items.sort(key=lambda x: x["date"], reverse=True)
    D = decisions.load()
    items = apply_decisions(items, D)
    keep_policy(items, D)
    payload = {
        "generated": datetime.now(timezone.utc).isoformat(timespec="minutes"),
        "count": len(items[:MAX_ITEMS]),
        "errors": errors,
        "items": items[:MAX_ITEMS],
        "not_same": NOT_SAME,
    }
    write(payload)
    print(f"Wrote {payload['count']} items; feed errors: {errors or 'none'}")


if __name__ == "__main__":
    apply_only() if "--apply-only" in sys.argv else main()
