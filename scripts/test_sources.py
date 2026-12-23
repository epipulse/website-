"""Checks for dedupe.py, fetch_sources.py and carry_over(). Run: python scripts/test_sources.py (no internet needed)"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import dedupe as d  # noqa: E402
import fetch_opportunities as fo  # noqa: E402
import fetch_sources as fs  # noqa: E402

bad = []


def ok(c, what):
    if not c:
        bad.append(what)


def call(title, url="", due="", org="A Funder", **k):
    return {"title": title, "url": url, "deadline_date": due, "org": org, **k}


# same call or not
a = call("ICMR Small Extramural Grants 2027", "https://f.org/small.pdf", "2027-01-20", direct=True)
ok(d.compare(a, call("Apply now: ICMR small extramural grant", "https://f.org/small.pdf?utm_source=x", "", "News")) == "same", "same link")
ok(d.compare(a, call("ICMR Intermediate Extramural Grants 2027", "https://f.org/mid.pdf", "2027-01-20", direct=True)) == "", "two calls of one funder")
ok(d.compare(call("Leprosy Flagship Grant Zeta", "", "2026-01-15"), call("Leprosy Flagship Grant Zeta", "", "2027-01-15")) == "", "a new round")
ok(d.compare(call("World Leprosy Congress 2026"), call("World Leprosy Congress 2027")) == "", "another year")
ok(d.compare(call("CATCH 2.0 AI cancer grants", org="X"), call("Government launches CATCH 2.0 for cancer", org="Y")) == "maybe", "doubtful is asked")
ok(d.compare(call("Dengue vaccine study grant"), call("Silicosis screening award")) == "", "different calls")
x, y = call("CATCH 2.0 AI cancer grants", "https://n.example/1", org="X"), call("Government launches CATCH 2.0 for cancer", "https://n.example/2", org="Y")
cards, ask = d.run([x, y], {}, {})
ok(len(cards) == 2 and len(ask) == 1, "asks once")
cards, ask = d.run([x, y], {ask[0]: {"a": "same"}}, {})
ok(len(cards) == 1 and not ask and len(cards[0]["merged"]) == 1, "yes merges")
ok(len(d.split(cards)) == 2, "undo gives both back")
ok(d.run([x, y], {d.pair(d.oid(x), d.oid(y)): {"a": "different"}}, {}) == ([x, y], []), "no is remembered")
direct = call("CATCH 2.0 AI Cancer Grants Programme", "https://org.gov/catch", "2027-02-01", "The Mission", direct=True, original=True)
m = d.merge(x, direct, {d.oid(x): {"s": "approved", "at": "1"}})
ok(m["title"] == x["title"] and m["url"] == "https://org.gov/catch" and m["deadline_date"] == "2027-02-01", "a kept card stays, with the funder's link and date")

# what the AI says is checked against the page
src = {"id": "x", "name": "Funder X", "url": "https://funder.org/calls", "kind": "calls"}
page = "Seed Grants for Dengue Research 2030 [1] Last date: 31-01-2030 Up to INR 5,00,000\nResult of the 2029 call [2]\nTravel awards for nurses [3] open all year"
links = ["https://funder.org/seed", "https://funder.org/result", "http://evil.example/x"]
good = {"title": "Seed Grants for Dengue Research 2030", "link": 1, "closing": "2030-01-31", "who": ["NGOs & non-profits", "Wizards"], "amount": "INR 5,00,000", "summary": "Small grants for dengue studies."}
c = fs.check_call(good, src, page, links, fs.dates_in(page))
ok(isinstance(c, dict) and c["url"] == links[0] and c["deadline_date"] == "2030-01-31" and c["audience"] == ["NGOs & non-profits"] and c["amount"] == "INR 5,00,000" and c["hold"], "a good answer")
c = fs.check_call({**good, "closing": "2031-05-05", "amount": "INR 9,99,999", "link": 99, "summary": "Go to https://evil.example now"}, src, page, links, fs.dates_in(page))
ok(c["deadline_date"] == "" and c["amount"] == "" and c["url"] == src["url"] and c["note"] == "", "invented facts are dropped")
ok(isinstance(fs.check_call({"title": "Free crypto for everyone today", "link": 1}, src, page, links, set()), str), "a title that is not on the page")
ok(isinstance(fs.check_call({"title": "Result of the 2029 call", "link": 2}, src, page, links, set()), str), "a result is not a call")
ok(fs.check_call({"title": "Travel awards for nurses", "link": 3, "always_open": True}, src, page, links, set())["url"] == src["url"], "an outside http link is not used")
ok(fs.dates_in("31st December, 2026; Jan. 20, 2027; 12-15 July 2027; 31-01-2027; February 30, 2027") == {"2026-12-31", "2027-01-20", "2027-07-12", "2027-07-15", "2027-01-31"}, "dates")

# yesterday and today
old = call("Seed Grants", "https://funder.org/seed", "2027-01-20", direct=True, date="2026-12-01")
n = fo.carry_over([call("Seed Grants (extended)", "https://funder.org/seed", "2027-02-10", direct=True)], [old], "2026-12-23")[0]
ok(n["title"] == "Seed Grants" and n["changed"]["what"]["deadline_date"] == ["2027-01-20", "2027-02-10"], "a new date on the same call comes back for review")
n = fo.carry_over([call("Seed Grants", "https://funder.org/seed", "2028-01-20", direct=True)], [old], "2027-11-23")[0]
ok(n["title"] == "Seed Grants (January 2028 round)" and "changed" not in n, "a new round is a new card")
print("\n".join(bad) or "all good")
sys.exit(bool(bad))
