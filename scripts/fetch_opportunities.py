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
]

TYPE_RULES = [
    ("Fellowship / scholarship", re.compile(r"fellowship|scholarship|studentship|fellows\b|internship", re.I)),
    ("Workshop / training / course", re.compile(r"workshop|training|course|bootcamp|summer school|winter school|certificate programme", re.I)),
    ("Conference / webinar", re.compile(r"conference|congress|symposium|summit|webinar|call for abstracts|abstract submission", re.I)),
    ("CSR / NGO grant", re.compile(r"\bCSR\b|\bNGOs?\b|civil society|non-?profit|empanelment", re.I)),
    ("Funding / call for proposals", re.compile(r"call for proposals|request for proposals|\bRFP\b|grant|funding|award|prize|challenge|invites proposals", re.I)),
]

AREA_RULES = [
    ("Research methods & epidemiology", r"epidemiolog|biostatist|research method|systematic review|meta-analys|data analys|statistic|implementation research"),
    ("Infectious diseases", r"tubercul|\bTB\b|malaria|dengue|HIV|hepatitis|vaccin|immuni[sz]|infectious|outbreak|neglected tropical|leprosy|cholera|influenza"),
    ("NCDs", r"cancer|diabet|hypertens|cardio|heart|stroke|non-?communicable|\bNCDs?\b|tobacco|obesity|kidney"),
    ("Maternal & child health", r"maternal|child|newborn|neonat|infant|adolescent|reproductive|women's health|anaemi|anemi|pregnan"),
    ("Nutrition", r"nutrition|malnutrition|stunting|food security|diet|anaemi|anemi"),
    ("Environmental & occupational health", r"climate|environment|pollution|air quality|heat|\bWASH\b|water|sanitation|occupational|cotton sector"),
    ("Health systems & policy", r"health system|policy|primary care|primary health|universal health|financing|governance|workforce|insurance|health services"),
    ("Digital health & AI", r"digital|\bAI\b|artificial intelligence|machine learning|data science|telemedicine|mHealth|technology|innovation"),
    ("Mental health", r"mental health|depress|suicid|psychiatr|wellbeing|well-being|substance"),
    ("One Health & AMR", r"one health|antimicrobial|\bAMR\b|zoono|animal health|veterinar"),
    ("Equity & gender", r"equity|gender|women|disabilit|tribal|marginali|inclusion|safety"),
]
AREA_RULES = [(a, re.compile(p, re.I)) for a, p in AREA_RULES]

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


def classify(title, default_type, region_hint):
    typ = next((t for t, rx in TYPE_RULES if rx.search(title)), default_type)
    areas = [a for a, rx in AREA_RULES if rx.search(title)] or ["All areas"]
    region = "India" if re.search(r"india|indian|\bICMR\b|\bDBT\b|\bDST\b|\bANRF\b|\bBIRAC\b|NITI|\bCSR\b|state govt|rupees|₹|\bRs\b", title, re.I) else (region_hint or "Global")
    who = []
    if re.search(r"\bNGOs?\b|civil society|CSR|non-?profit|organisations|organizations", title, re.I):
        who.append("NGOs")
    if re.search(r"student|early.career|young|doctoral|phd|postdoc|master|scholar", title, re.I):
        who.append("Students & early career")
    if re.search(r"nurs|health worker|ASHA|doctor|clinician|frontline|practitioner", title, re.I):
        who.append("Health workers")
    if not who or re.search(r"research|scientist|investigator|grant", title, re.I):
        who.append("Researchers")
    return typ, areas, region, sorted(set(who))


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
            typ, areas, region, who = classify(title, default_type, region_hint)
            items.append({
                "title": title, "org": source or "News", "type": typ, "areas": areas, "region": region,
                "audience": who, "url": link, "date": date.isoformat() if date else "",
                "deadline": "See the announcement", "source": "Latest call",
            })
    items.sort(key=lambda x: x["date"], reverse=True)
    return items[:MAX_LATEST]


def main():
    standing = json.loads(CURATED.read_text(encoding="utf-8"))
    latest = collect()
    previous = {}
    if OUT_FILES[0].exists():
        try:
            previous = json.loads(OUT_FILES[0].read_text(encoding="utf-8"))
        except ValueError:
            previous = {}
    if not latest and previous.get("latest"):
        latest = previous["latest"]  # keep yesterday's list if every search failed
        print("no new items; keeping the previous list")
    data = {"updated": datetime.now(timezone.utc).isoformat(timespec="minutes"),
            "standing": standing, "latest": latest}
    for f in OUT_FILES:
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"standing {len(standing)}, latest {len(latest)}")


if __name__ == "__main__":
    main()
