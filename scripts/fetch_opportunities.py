"""Collect public health funding calls, fellowships, workshops and conferences.

Run daily by .github/workflows/daily-news.yml, after the news. Standard library only.

Writes data/opportunities.json (and the copy in docs/data) with:
  - "standing": the hand-checked list in data/opportunities_curated.json
    (funders and training programmes whose pages stay the same), and
  - "latest": recent announcements found through Google News searches,
    sorted into type and area by keywords.

Only the headline, source, date and link are stored; readers go to the original
page. Every item says to confirm details on the official site.
"""

import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from xml.etree import ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_news import clean, parse_date, text  # noqa: E402  (shared helpers)
import decisions  # noqa: E402  (admin choices from the swipe app, stored in Firebase)
import dedupe  # noqa: E402  (one card per call)
import fetch_sources  # noqa: E402  (funders' and organisers' own pages)
import originals  # noqa: E402  (the organiser's page behind a news headline)
import opp_fields  # noqa: E402  (place, who may apply, areas of interest)

ROOT = Path(__file__).resolve().parent.parent
CURATED = ROOT / "data" / "opportunities_curated.json"
OUT_FILES = [ROOT / "data" / "opportunities.json", ROOT / "docs" / "data" / "opportunities.json"]
UA = "Mozilla/5.0 (compatible; Epinava-news-aggregator/1.0)"
KEEP_DAYS = 60
MAX_LATEST = 150


def gsearch(query, days):
    q = urllib.parse.quote(f"{query} when:{days}d")
    return f"https://news.google.com/rss/search?q={q}&hl=en-IN&gl=IN&ceid=IN:en"


# (query, default type, region hint, days)
SEARCHES = [
    ('"call for proposals" (health OR "public health" OR medical) India', "Funding / call for proposals", "India", 30),
    ('"call for proposals" OR "request for proposals" "global health"', "Funding / call for proposals", "Global", 30),
    ('ICMR OR DHR OR ANRF OR BIRAC "call for proposals" OR "invites proposals" OR "invites applications"', "Funding / call for proposals", "India", 60),
    ('"research grant" OR "seed grant" "public health" applications', "Funding / call for proposals", "", 30),
    ('"public health" fellowship OR scholarship "applications open" OR "call for applications"', "Fellowship / scholarship", "", 30),
    ('India Alliance OR ICMR fellowship applications', "Fellowship / scholarship", "India", 45),
    ('CSR grant NGO health OR nutrition OR WASH India "applications" OR "call for proposals" OR "open call"', "CSR / NGO grant", "India", 30),
    ('workshop OR "training programme" OR "short course" epidemiology OR biostatistics OR "public health" India', "Workshop / training / course", "India", 30),
    ('"systematic review" OR "research methodology" workshop registration', "Workshop / training / course", "", 30),
    ('"public health" conference 2027 "abstract submission" OR "call for abstracts"', "Conference / webinar", "", 60),
    ('webinar "public health" OR epidemiology registration', "Conference / webinar", "", 21),
    ('("travel medicine" OR "travel health") (course OR conference OR fellowship OR workshop)', "Workshop / training / course", "", 60),
    ('"occupational health" (conference OR workshop OR course OR fellowship OR grant) (apply OR registration OR abstracts)', "Workshop / training / course", "", 45),
    ('("non-communicable diseases" OR NCD OR hypertension OR diabetes) ("call for proposals" OR "research grant" OR fellowship) applications', "Funding / call for proposals", "", 30),
    ('epidemiology (fellowship OR scholarship OR course OR "training programme") applications', "Fellowship / scholarship", "", 30),
    ('health (fellowship OR grant OR scholarship) ("African researchers" OR "African scholars" OR "for Africans" OR "in Africa") applications', "Fellowship / scholarship", "", 30),
    ('health (fellowship OR grant OR scholarship) ("Asian researchers" OR "Southeast Asia" OR "Asia-Pacific" OR "Indian students") applications', "Fellowship / scholarship", "", 30),
]

TYPE_RULES = [
    ("Fellowship / scholarship", re.compile(r"fellowship|scholarship|studentship|fellows\b|internship", re.I)),
    ("Workshop / training / course", re.compile(r"workshop|training|course|bootcamp|summer school|winter school|certificate programme", re.I)),
    ("Conference / webinar", re.compile(r"conference|congress|symposium|summit|webinar|call for abstracts|abstract submission", re.I)),
    ("CSR / NGO grant", re.compile(r"\bCSR\b|\bNGOs?\b|civil society|non-?profit|empanelment", re.I)),
    ("Funding / call for proposals", re.compile(r"call for proposals|request for proposals|\bRFP\b|grant|funding|award|prize|challenge|invites proposals", re.I)),
]

# Headlines that are articles about funding rather than calls (guides, listicles, results).
SKIP = re.compile(
    r"^(how|why|what|which|where|when|who|is|are|can|should|\d+\s+(ways|tips|things|csr foundations))\b|"
    r"\bwins?\b|\bwinners?\b|\bawarded\b|\breceives?\b|\bbags\b|\bsecures?\b|\bannounces winners\b|"
    r"\bobituar|\bresults declared\b|\bbegins\b|\bbegan\b|\borganis|\borganiz|\bconclud|\binaugurat|\bheld\b|"
    r"\bfocuses on\b|\brecruitment\b|\bvacanc|\bjobs?\b|\bhiring\b|\badmissions?\b|\bphd in\b|\bwalk-?in\b|"
    r"must-see|\d+\+ |\bfuel\b|\bpermit\b|fee increases",
    re.I,
)
RELEVANT = re.compile(
    r"health|medic|clinical|epidemi|disease|nutrition|hospital|nurs|pharma|vaccin|wash\b|sanitation|"
    r"mental|maternal|child|tubercul|malaria|cancer|diabet|biostat|research|science|ngo|csr",
    re.I,
)


# A real opportunity invites action: applying, registering, submitting or nominating.
ACTION = re.compile(
    r"apply|applications?|call for|invit|register|registration|open\b|opens\b|deadline|nominat|"
    r"abstracts?|submission|scholarship|fellowship|grant|funding|award|prize|challenge|webinar|workshop|"
    r"course|training programme|symposium|conference|summer school|winter school",
    re.I,
)


def fix_text(t):
    t = re.sub(r"(?<=\w)\ufffd(?=s\b)", "\u2019", t)
    return t.replace("\ufffd", "\u2013")


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}
_MON = r"(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?"
DEADLINE_RX = [
    # "Deadline: 15 January 2027", "apply by 15th Jan", "last date 31 Dec 2026"
    re.compile(r"(?:deadline|last date|apply by|apply before|closes?(?: on)?|closing date|due(?: date)?|submit by|until|till)\s*[:\-–]?\s*(?:on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+" + _MON + r"(?:,?\s+(\d{4}))?", re.I),
    # "Deadline: January 15, 2027"
    re.compile(r"(?:deadline|last date|apply by|apply before|closes?(?: on)?|closing date|due(?: date)?|submit by|until|till)\s*[:\-–]?\s*(?:on\s+)?" + _MON + r"\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?", re.I),
]


def parse_deadline(title, announced=None):
    """Closing date written in a headline, as YYYY-MM-DD, or '' if none is stated."""
    base = announced or datetime.now(timezone.utc)
    for k, rx in enumerate(DEADLINE_RX):
        m = rx.search(title)
        if not m:
            continue
        if k == 0:
            day, mon, year = m.group(1), m.group(2), m.group(3)
        else:
            mon, day, year = m.group(1), m.group(2), m.group(3)
        try:
            month = MONTHS[mon[:3].lower()]
            y = int(year) if year else base.year
            d = datetime(y, month, int(day), tzinfo=timezone.utc)
            if not year and d < base - timedelta(days=60):
                d = d.replace(year=y + 1)  # "apply by 15 Jan" announced in December
            # a yearless date just before the announcement stays in this year (already closed)
            return d.date().isoformat()
        except (KeyError, ValueError):
            continue
    return ""


def apply_deadline(item, D, today):
    """Apply the admin's choice (swipe app) and the closing date.
    Return False when the item should not be shown (hidden, or closed)."""
    item.pop("checked", None), item.pop("added_by", None)
    if not item.get("original"):          # dates from the organiser's own page stay
        for k in ("rolling", "event_start", "event_end", "abstract_date", "open_countries"):
            item.pop(k, None)
    d = D.get(decisions.key_id("opportunity", item["title"])) or {}
    if d.get("s") == "hidden":
        return False
    if d.get("s") == "unsure":       # a volunteer asked the admin to decide: show as found
        d = {}
    if d and str((item.get("changed") or {}).get("at", ""))[:19] > str(d.get("at", ""))[:19]:
        # dates or eligibility changed on the organiser's page after the review: a person must look again
        d = {k: v for k, v in d.items() if k not in ("d", "r", "es", "ee", "ab", "op", "oc")}
    elif d:
        item["checked"] = True
    if d:
        if d.get("bn"):
            item["added_by"] = d["bn"]          # "Added by" credit on the website
        # corrected by the reviewer: place, who may apply, countries (if only some), areas,
        # who it is for, what it pays for, whether government medical colleges can apply
        for key, field in (("pl", "place"), ("op", "open_to"), ("oc", "open_countries"), ("ar", "areas")):
            if d.get(key):
                item[field] = d[key]
        for key, field in (("au", "audience"), ("su", "supports")):      # may be empty: a wrong tick taken off
            if key in d:
                item[field] = d[key]
        if isinstance(d.get("sx"), str):         # the reviewer's own summary
            item["note"], item["edited"] = d["sx"][:400], True
        if "gm" in d:
            item["govt_college"] = "only" if d["gm"] else ""
        if str(d.get("ln", "")).startswith("https://"):       # the reviewer pasted the organiser's link
            item["url"], item["original"] = d["ln"], True
            item.pop("unconfirmed", None)
    if d.get("r"):
        item["deadline_date"], item["rolling"], item["deadline"] = "", True, "Open (no fixed closing date)"
        return True
    if d.get("d"):
        item["deadline_date"] = d["d"]
    for key, field in (("es", "event_start"), ("ee", "event_end"), ("ab", "abstract_date")):
        if d.get(key):
            item[field] = d[key]
    item.setdefault("deadline_date", "")
    if item.get("rolling") and not item["deadline_date"]:
        item["deadline"] = "Open (no fixed closing date)"
    if item["deadline_date"]:
        item["deadline"] = "Closes " + datetime.fromisoformat(item["deadline_date"]).strftime("%d %b %Y").lstrip("0")
    # shown until its last date (event end, event start, abstracts, registration / closing) has passed
    dates = [item.get(k) for k in ("event_end", "event_start", "abstract_date", "deadline_date") if item.get(k)]
    return not dates or max(dates) >= today


def needs_review(item):
    return item.get("source") == "Latest call" and not item.get("checked")


def write_notice(latest, previous_latest):
    """Markdown list of calls that are new today and not yet reviewed in the admin app (used for
    the daily GitHub notification). Written to the file named in OPP_NOTICE_FILE, if set."""
    target = os.environ.get("OPP_NOTICE_FILE")
    if not target:
        return
    before = {x.get("title") for x in previous_latest or []}
    new = [x for x in latest if needs_review(x) and x["title"] not in before]
    lines = [f"- [{x['title']}]({x['url']}) ({x['org']})" for x in new]
    Path(target).write_text("\n".join(lines), encoding="utf-8")
    print(f"{len(new)} new calls to review")


def classify(title, default_type, region_hint, org=""):
    typ = next((t for t, rx in TYPE_RULES if rx.search(title)), default_type)
    areas = opp_fields.areas_of(title)
    place, opened = opp_fields.place_of(title, org), opp_fields.open_to(title)
    region = opp_fields.region_of(place, opened, "India" if re.search(r"NITI|state govt|rupees|₹|\bRs\b", title, re.I) else region_hint)
    if typ == "Conference / webinar":
        if re.search(r"webinar|online|virtual|web series", title, re.I):
            typ = "Webinar / online event"
        else:
            typ = "National conference (India)" if region == "India" else "International conference"
    return typ, areas, region, opp_fields.audience_of(title), place, opened


def refresh_fields(item):
    """Work out place, eligibility and areas again (older lists do not have them)."""
    typ, item["areas"], item["region"], item["audience"], item["place"], item["open_to"] = classify(item["title"], item["type"], item.get("region", ""), item.get("org", ""))
    if item["type"] in ("National conference (India)", "International conference"):
        item["type"] = "National conference (India)" if item["region"] == "India" else "International conference"
    item["supports"], item["govt_college"] = opp_fields.supports_of(item["title"], item["type"]), opp_fields.govt_college(item["title"])


def collect():
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=KEEP_DAYS)
    seen, items = set(), []
    for k, (query, default_type, region_hint, days) in enumerate(SEARCHES):
        if k:
            time.sleep(3)  # be gentle; Google News rate-limits bursts
        try:
            root = ET.fromstring(fetch(gsearch(query, days)))
        except Exception as e:  # one failing search must not stop the rest
            print(f"skip search {k + 1}: {e}")
            continue
        for it in root.iter("item"):
            raw = clean(text(it, "title"))
            source = clean(text(it, "source"))
            title = fix_text(re.sub(r"\s+-\s+fundsforNGOs$", "", re.sub(r"\s+-\s+[^-]{2,60}$", "", raw).strip() if source else raw))
            link = text(it, "link")
            date = parse_date(text(it, "pubDate"))
            if not title or not link or (date and date < cutoff):
                continue
            if SKIP.search(title) or not RELEVANT.search(title) or not ACTION.search(title):
                continue
            key = re.sub(r"[^a-z0-9]", "", title.lower())[:40]
            if key in seen:
                continue
            seen.add(key)
            typ, areas, region, who, place, opened = classify(title, default_type, region_hint, source)
            items.append({
                "title": title, "org": source or "News", "type": typ, "areas": areas, "region": region,
                "place": place, "open_to": opened,
                "supports": opp_fields.supports_of(title, typ), "govt_college": opp_fields.govt_college(title),
                "audience": who, "url": link, "date": date.isoformat() if date else "",
                "deadline": "Not stated in the headline", "source": "Latest call",
                "deadline_date": parse_deadline(title, date),
            })
    items.sort(key=lambda x: x["date"], reverse=True)
    return items[:MAX_LATEST]


WATCHED = ("deadline_date", "event_start", "event_end", "abstract_date", "open_to", "open_countries")


def carry_over(items, before, today):
    """Compare with yesterday: keep the first date seen and the title a decision belongs to, and note
    changed dates or eligibility, so that a kept card comes back for review. The same page with a much
    later date is a new round of the scheme: a new card."""
    by_link = {dedupe.telling_address(x.get("url")): x for x in before if x.get("direct") or x.get("original")}
    by_id = {dedupe.oid(x): x for x in before}
    shared = [dedupe.telling_address(x.get("url")) for x in items]
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    for x in items:
        link = dedupe.telling_address(x.get("url"))
        old = by_id.get(dedupe.oid(x)) or (by_link.get(link) if link and shared.count(link) == 1 else None)
        if not old:
            continue
        due, was = x.get("deadline_date") or x.get("event_start") or "", old.get("deadline_date") or old.get("event_start") or ""
        gap = dedupe.days_apart(due, was) if due and was else None
        if gap and due > was and (was < today and gap > 30 or gap > 90):
            month = datetime.fromisoformat(due).strftime("%B %Y")
            if dedupe.oid(x) == dedupe.oid(old):
                x["title"] = f"{x['title']} ({month} round)"
            continue
        x["title"], x["date"] = old["title"], old.get("date") or x.get("date", "")
        what = {k: [old.get(k, ""), x.get(k, "")] for k in WATCHED if x.get(k) and x.get(k) != old.get(k, "")}
        if what and (x.get("direct") or x.get("original")) and (old.get("direct") or old.get("original")):
            x["changed"] = {"at": now, "what": what}
        elif old.get("changed"):
            x["changed"] = old["changed"]
    return items


def main(apply_only=False, more=()):
    standing = json.loads(CURATED.read_text(encoding="utf-8"))
    sheet = decisions.sheet_lists().get("standing") or []        # the Standing calls tab: it wins for the same title
    if sheet:
        by = {x["title"].strip().lower(): x for x in standing}
        for x in sheet:
            t = str(x.get("title", "")).strip().lower()
            if not t:
                continue
            if x.pop("on", True) is False:
                by.pop(t, None)
            else:
                by[t] = {k: v for k, v in x.items() if v not in ("", [])}
        standing = list(by.values())
    previous = {}
    if OUT_FILES[0].exists():
        try:
            previous = json.loads(OUT_FILES[0].read_text(encoding="utf-8"))
        except ValueError:
            previous = {}
    today = datetime.now(timezone.utc).date().isoformat()
    D, added = decisions.load(), decisions.load_added()
    before = dedupe.split(previous.get("latest", []))              # the single calls, before merging
    status, waiting = previous.get("sources", []), None
    old_news = [dict(x) for x in before if not x.get("direct") and dedupe.oid(x) not in added]
    if apply_only:                # re-apply what was saved on the admin page, without reading any page again
        calls, news = [dict(x) for x in before if x.get("direct")], old_news
        have = {dedupe.oid(x) for x in calls}
        calls += [x for x in more if dedupe.oid(x) not in have]           # found by a look-up a moment ago
        known = json.loads(originals.FILE.read_text(encoding="utf-8")) if originals.FILE.exists() else {}
        for x in news:
            refresh_fields(x)
            x["deadline_date"] = parse_deadline(x["title"], datetime.fromisoformat(x["date"]) if x.get("date") else None)
            x["deadline"] = "Not stated in the headline"
            x["url"] = x.pop("news_url", x["url"])
            for k in ("original", "unconfirmed", "why", "event_start", "event_end", "abstract_date"):
                x.pop(k, None)
            originals.apply(x, known.get(dedupe.oid(x)) or {})
    else:
        try:                      # pages of look-ups that still wait for the laptop's AI stay on the list
            looks = [p for p in json.loads(OUT_FILES[0].with_name("ai_waiting.json").read_text(encoding="utf-8")).get("pages", []) if p.get("look")]
        except (OSError, ValueError):
            looks = []
        calls, status, waiting = fetch_sources.run(decisions.load_extra("sources"), decisions.load_extra("ai"), decisions.load_extra("jobs") in ("team", "live"))
        waiting += looks
        news = collect()
        if not news:
            news = old_news       # keep yesterday's list if every search failed
            print("no new headlines; keeping the previous ones")
        else:
            news = originals.resolve(news)
        items = carry_over(calls + news, before, today)
        calls, news = items[:len(calls)], items[len(calls):]
    typed = []
    for id_, x in added.items():  # typed in or imported by the team in the admin app
        if not isinstance(x, dict) or x.get("k") != "opportunity" or not x.get("title"):
            continue
        if x.get("hold") and (D.get(id_) or {}).get("s") not in ("approved", "pinned"):
            continue              # an imported call waits in Firebase until a reviewer keeps it
        typed.append({"title": x["title"], "org": x.get("org", ""), "type": x.get("type", "Funding / call for proposals"),
                      "areas": opp_fields.upgrade_areas(x.get("areas")), "region": x.get("region", "India"),
                      "place": x.get("place", ""), "open_to": x.get("open_to", ""), "open_countries": x.get("open_countries", ""),
                      "audience": opp_fields.upgrade_audience(x.get("audience")), "supports": x.get("supports") or [],
                      "govt_college": x.get("govt_college", ""), "quals": x.get("quals") or [], "url": x.get("url", ""), "date": x.get("date", ""), "original": True,
                      "note": x.get("summary", ""), "amount": x.get("amount", ""), "listed": bool(x.get("hold")), "deadline": "Not stated",
                      "deadline_date": x.get("d", ""), "source": "Latest call"})
    latest, ask = dedupe.run(typed + calls + news, decisions.load_extra("pairs"), D)
    latest = [x for x in latest if apply_deadline(x, D, today)]
    here = {dedupe.oid(x) for x in latest}
    ask = [p for p in ask if all(i in here for i in p.split("_"))]
    for x in standing:
        x.setdefault("deadline_date", "")
        apply_deadline(x, {}, today)
    if not apply_only:
        write_notice(latest, previous.get("latest"))
    data = {"updated": previous.get("updated", "") if apply_only else datetime.now(timezone.utc).isoformat(timespec="minutes"),
            "standing": standing, "latest": latest, "ask": ask, "sources": status}
    for f in OUT_FILES:
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        if waiting is not None:   # funders' pages that the AI has not read yet
            (f.parent / "ai_waiting.json").write_text(json.dumps({"pages": waiting}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"standing {len(standing)}, latest {len(latest)} ({sum(bool(x.get('direct')) for x in latest)} from funders' own pages, "
          f"{sum(bool(x.get('unconfirmed')) for x in latest)} without a confirmed source), {len(ask)} possible repeats to ask about")
    for x in status:
        if x["state"] not in ("ok", "look", "off"):
            print(f"::warning::{x['name']}: {x['state']} {x.get('note', '')}")


if __name__ == "__main__":
    main(apply_only="--apply-only" in sys.argv)
