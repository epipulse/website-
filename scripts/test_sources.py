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

# jobs
jsrc = {"id": "j", "name": "Institute J", "url": "https://inst.org/posts", "kind": "jobs", "place": "India"}
jpage = "Recruitment of Scientist B (Epidemiology) [1] Last date: Jan. 4, 2030\nPostdoctoral fellow in public health [2]\nShortlisted candidates for Scientist C [3]\nDriver on contract [4]"
jl = ["https://inst.org/a.pdf", "https://inst.org/pd", "https://inst.org/r", "https://inst.org/d"]
rows = {"calls": [{"title": "Recruitment of Scientist B (Epidemiology)", "link": 1, "closing": "2030-01-04"}, {"title": "Postdoctoral fellow in public health", "link": 2},
                  {"title": "Shortlisted candidates for Scientist C", "link": 3}, {"title": "Driver on contract", "link": 4}]}
import json  # noqa: E402
jobs, left = fs.read_reply(json.dumps(rows), jsrc, jpage, jl)
ok([c["type"] for c in jobs] == ["Job / post", "Postdoctoral fellowship"] and left == 2 and jobs[0]["deadline_date"] == "2030-01-04", "jobs are read, results and support staff left out")
import pages  # noqa: E402
real = pages.advert
pages.advert = lambda u: "Essential qualification: MBBS with MD in Community Medicine from a recognised university. " * 5 if u.endswith(".pdf") else 1 / 0
fs.read_adverts(jobs)
ok(jobs[0]["advert"] == "read" and jobs[0]["quals"] == ["MD Community Medicine / PSM", "MBBS or medical degree"] and "advert" not in jobs[1], "the advert's own words give the degree")
fs.read_adverts(jobs), fs.read_adverts(jobs)
ok(jobs[1]["advert"] == "failed", "an advert that does not open is given up after three days")
pages.advert = real

# "Look up with AI"
import ai  # noqa: E402
get, ask = pages.get, ai.ask
pages.get = lambda u: ("<p>" + "Our grants for health research. " * 20 + "</p><p><a href='https://inst.org/g'>Seed Grants for Health Research 2030</a> Last date: 31-01-2030</p>", u)
ai.ask = lambda p: json.dumps({"calls": [{"title": "Seed Grants for Health Research 2030", "link": 1, "closing": "2030-01-31"}]})
state, req = {}, {"id": "abc", "name": "Institute grants", "org": "Institute", "url": "https://inst.org/x", "kind": "calls"}
r = fs.look(req, state, "2029-12-01T00:00+00:00")
ok(r["s"] == "ok" and r["n"] == 1 and r["new"] == 1 and fs.look_calls(state, False, "2029-12-02")[0]["hold"], "a look-up makes a card that waits for review")
ok(fs.look(req, state, "x")["new"] == 0 and fs.look_calls(state, False, "2030-02-01") == [], "asked twice: nothing new; a closed call goes")
def busy(p):  # noqa: E302
    raise ai.Waiting("quota")
ai.ask = busy
ok(fs.look(req, state, "x")["s"] == "later" and state["look:abc"]["calls"], "no AI: tried again, nothing lost")
pages.get = lambda u: ("<p>Please verify you are human</p>" + "wait " * 100, u)
ok(fs.look(req, state, "x")["s"] == "closed", "a human check is left alone")
def no(u):  # noqa: E302
    raise pages.NotAllowed("no")
pages.get = no
ok("does not allow" in fs.look(req, state, "x")["note"], "robots.txt is respected")
pages.get, ai.ask = get, ask

# only what was asked for is read
import look_now as ln  # noqa: E402
ln.decisions.load_extra = lambda f: {"looks": {"dhrthesis": {"ask": "t2"}, "icgebcrp": {"ask": "t1"}, "telemedicon": {"ask": "t1"}, "whojobs": {"ask": "t1"}}}.get(f, {})
ok([x["id"] for x in ln.asked({"icgebcrp": {"ask": "t1", "s": "ok"}}, {})[0]] == ["dhrthesis"], "only a new request is read; not one without a link, answered before, or for jobs while these are off")

# policy headlines that a person kept
import tempfile  # noqa: E402
import fetch_news as fn  # noqa: E402
from datetime import datetime, timedelta, timezone  # noqa: E402
tmp = Path(tempfile.mkdtemp())
fn.OUT_FILES = [tmp / "news.json"]
ago = lambda n: (datetime.now(timezone.utc) - timedelta(days=n)).isoformat()
nid = lambda t: fn.decisions.key_id("news", t)
it = lambda t, n, **k: {"title": t, "link": "https://x.org", "source": "S", "date": ago(n), "category": "India", **k}
D = {nid("Kept policy"): {"s": "approved"}, nid("Tagged policy"): {"s": "approved", "tg": ["Policy", "NCDs"]}, nid("Kept news"): {"s": "approved"}}
fn.keep_policy([it("Kept policy", 1, category="India: Policy", checked=True), it("Tagged policy", 2, checked=True), it("Kept news", 1, checked=True), it("Not reviewed", 1, category="India: Policy")], D)
got = lambda: [x["title"] for x in json.loads((tmp / "policy.json").read_text())["items"]]
ok(got() == ["Kept policy", "Tagged policy"], "only kept policy headlines are stored")
fn.keep_policy([], {**D, nid("Kept policy"): {"s": "hidden"}})
ok(got() == ["Tagged policy"], "removed on the admin page: gone here too")
fn.keep_policy([], {})
ok(got() == ["Tagged policy"], "nothing is lost when the decisions cannot be read")

# yesterday and today
old = call("Seed Grants", "https://funder.org/seed", "2027-01-20", direct=True, date="2026-12-01")
n = fo.carry_over([call("Seed Grants (extended)", "https://funder.org/seed", "2027-02-10", direct=True)], [old], "2026-12-23")[0]
ok(n["title"] == "Seed Grants" and n["changed"]["what"]["deadline_date"] == ["2027-01-20", "2027-02-10"], "a new date on the same call comes back for review")
n = fo.carry_over([call("Seed Grants", "https://funder.org/seed", "2028-01-20", direct=True)], [old], "2027-11-23")[0]
ok(n["title"] == "Seed Grants (January 2028 round)" and "changed" not in n, "a new round is a new card")
print("\n".join(bad) or "all good")
sys.exit(bool(bad))
