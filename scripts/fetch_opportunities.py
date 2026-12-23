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
    for k in ("rolling", "checked", "added_by", "event_start", "event_end", "abstract_date", "open_countries"):
        item.pop(k, None)
    d = D.get(decisions.key_id("opportunity", item["title"])) or {}
    if d.get("s") == "hidden":
        return False
    if d.get("s") == "unsure":       # a volunteer asked the admin to decide: show as found
        d = {}
    if d:
        item["checked"] = True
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
        if "gm" in d:
            item["govt_college"] = "only" if d["gm"] else ""
    if d.get("r"):
        item["deadline_date"], item["rolling"], item["deadline"] = "", True, "Open (no fixed closing date)"
        return True
    if d.get("d"):
        item["deadline_date"] = d["d"]
    for key, field in (("es", "event_start"), ("ee", "event_end"), ("ab", "abstract_date")):
        if d.get(key):
            item[field] = d[key]
    item.setdefault("deadline_date", "")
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


def main(apply_only=False):
    standing = json.loads(CURATED.read_text(encoding="utf-8"))
    previous = {}
    if OUT_FILES[0].exists():
        try:
            previous = json.loads(OUT_FILES[0].read_text(encoding="utf-8"))
        except ValueError:
            previous = {}
    # --apply-only: re-apply dates saved on the admin page without searching again
    latest = [dict(x) for x in previous.get("latest", [])] if apply_only else collect()
    if apply_only:
        for x in latest:
            refresh_fields(x)
            x["deadline_date"] = parse_deadline(x["title"], datetime.fromisoformat(x["date"]) if x.get("date") else None)
            x["deadline"] = "Not stated in the headline"
    if not latest and previous.get("latest"):
        latest = [dict(x) for x in previous["latest"]]  # keep yesterday's list if every search failed
        print("no new items; keeping the previous list")
    today = datetime.now(timezone.utc).date().isoformat()
    D = decisions.load()
    added = decisions.load_added()
    if apply_only:   # the copy from Firebase below has the details typed in by the team
        latest = [x for x in latest if decisions.key_id("opportunity", x["title"]) not in added]
    have = {decisions.key_id("opportunity", x["title"]) for x in latest}
    for id_, x in added.items():   # added by hand in the admin app
        # calls from an imported list (hold) stay off the website until a reviewer keeps them
        if isinstance(x, dict) and x.get("hold") and (D.get(id_) or {}).get("s") not in ("approved", "pinned"):
            latest = [y for y in latest if decisions.key_id("opportunity", y["title"]) != id_]
            continue
        if isinstance(x, dict) and x.get("k") == "opportunity" and id_ not in have and x.get("title"):
            latest.insert(0, {"title": x["title"], "org": x.get("org", ""), "type": x.get("type", "Funding / call for proposals"),
                              "areas": opp_fields.upgrade_areas(x.get("areas")), "region": x.get("region", "India"),
                              "place": x.get("place", ""), "open_to": x.get("open_to", ""),
                              "audience": opp_fields.upgrade_audience(x.get("audience")), "supports": x.get("supports") or [],
                              "govt_college": x.get("govt_college", ""), "url": x.get("url", ""), "date": x.get("date", ""),
                              "note": x.get("summary", ""), "amount": x.get("amount", ""), "listed": bool(x.get("hold")), "deadline": "Not stated", "deadline_date": "", "source": "Latest call"})
    latest = [x for x in latest if apply_deadline(x, D, today)]
    for x in standing:
        x.setdefault("deadline_date", "")
        apply_deadline(x, {}, today)
    if not apply_only:
        write_notice(latest, previous.get("latest"))
    data = {"updated": previous.get("updated", "") if apply_only else datetime.now(timezone.utc).isoformat(timespec="minutes"),
            "standing": standing, "latest": latest}
    for f in OUT_FILES:
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"standing {len(standing)}, latest {len(latest)}")


if __name__ == "__main__":
    main(apply_only="--apply-only" in sys.argv)
