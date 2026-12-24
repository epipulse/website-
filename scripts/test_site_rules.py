"""Tests for site_rules.py and the guard in site_pages.py. python scripts/test_site_rules.py"""
import json
import os
import shutil
import sys
import tempfile
import urllib.error
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
TMP = Path(tempfile.mkdtemp()); (TMP / "data").mkdir(); (TMP / "docs/data").mkdir(parents=True)
os.environ["SITE_ROOT"] = str(TMP)
sys.path.insert(0, str(HERE / "scripts"))
import site_pages as S  # noqa: E402
import site_rules as R  # noqa: E402

NEW = """    match /site/{doc} {
      allow read, write: if request.auth != null
        && request.auth.token.email == 'me@example.org'
        && request.auth.token.email_verified == true;
    }
"""
REST = """    // the rest { of the site
    function owner() { return request.auth != null && request.auth.token.email in ['me@example.org']; }
    function helper() { return owner() || get(/databases/$(database)/documents/people/$(request.auth.uid)).data.role == 'volunteer'; }
    match /public/{doc} { allow read: if true; allow write: if helper(); }
    match /people/{uid} { allow list: if owner(); allow get, create: if request.auth.uid == uid; allow update: if owner(); }
    match /reports/{id} { allow create: if request.resource.data.keys().size() < 9; allow read, update: if helper(); }
"""
wrap = lambda x, v="2": f"rules_version = '{v}';\nservice cloud.firestore {{\n  match /databases/{{database}}/documents {{\n{x}  }}\n}}\n"
good = wrap(NEW + REST)
n = 0


def ok(what, cond, extra=""):
    global n
    if not cond:
        sys.exit(f"FAILED: {what} {extra}")
    n += 1


ok("the owner's rule beside the others", R.only_owner(good) == (True, ""), R.only_owner(good))
ok("a closed catch-all is fine", R.only_owner(wrap(NEW + REST + "    match /{document=**} { allow read, write: if false; }\n"))[0])
ok("others may read, not write", R.only_owner(wrap(NEW + "    match /{document=**} { allow read: if true; }\n"))[0])
ok("double quotes and other spacing", R.only_owner(good.replace("'me@example.org'\n", '"me@example.org"   \n'))[0])
WIDE = {
    "test mode": "    match /{document=**} { allow read, write: if request.time < timestamp.date(2027, 1, 20); }\n",
    "open to all": "    match /{document=**} { allow read, write: if true; }\n", "open, no condition": "    match /{document=**} { allow write; }\n",
    "any signed-in person": "    match /{document=**} {\n      allow read, write: if request.auth != null;\n    }\n",
    "volunteers": "    match /{path=**} { allow update: if helper(); }\n", "one step": "    match /{c}/{d} { allow create: if request.auth != null; }\n",
    "two rules for site": "    match /site/{x} { allow write: if request.auth != null; }\n", "one document": "    match /site/pages { allow update: if helper(); }\n",
    "inside another": "    match /{a} { match /{b} { allow delete: if helper(); } }\n", "deeper": "    match /site/{x=**} { allow write: if helper(); }\n",
    "deeper only": "    match /{x=**}/{y} { allow write: if helper(); }\n", "behind a comment": "    /* match */ match /{document=**} { /* no */ allow /* x */ write: if /* false */ true; }\n",
}
for k, x in WIDE.items():
    for t in (wrap(NEW + REST + x), wrap(x + NEW + REST), wrap(NEW + REST + x, "1")):
        ok(f"wider: {k}", R.only_owner(t) == (False, "wider"), R.only_owner(t))
ok("wider, outside the documents line", not R.only_owner(good.replace("  match /databases", "  match /{all=**} { allow write: if true; }\n  match /databases", 1))[0])
ok("wider, a second service part", not R.only_owner(good + "service cloud.firestore { match /{x=**} { allow write; } }")[0])
ok("not there yet", R.only_owner(wrap(REST)) == (False, "missing")); ok("empty", not R.only_owner("")[0])
ok("only in a comment", R.only_owner(wrap("/*" + NEW + "*/" + REST)) == (False, "missing"))
for a, b in (("&& request.auth.token.email == 'me@example.org'", ""), ("== 'me@example.org'", "!= 'me@example.org'"), ("== true;", "== true || true;"), ("&& request.auth.token.email_verified == true", ""),
             ("if request.auth != null", "if true || request.auth != null"), ("== 'me@example.org'", "in ['me@example.org', 'you@example.org']"), ("/site/{doc}", "/{site}/{doc}"), ("/site/{doc}", "/site/{doc=**}")):
    ok(f"changed rule: {b}", not R.only_owner(good.replace(a, b, 1))[0], (a, b))
for t in (good[:-4], good + "}", good.replace("if helper()", "if 'a;b'", 1), good + "\nallow everything", good.replace("allow read:", "allow frobnicate:", 1), good.replace("/public/{doc}", "/public/$(x)", 1), "/* " + good):
    ok("unclear counts as no", not R.only_owner(t)[0], t[-60:])


def api(text, at="2026-12-24T01:00:00.5Z", name="r1", code=0, more=()):
    def f(token, method, url, body=None):
        if code:
            raise urllib.error.HTTPError(url, code, "x", {}, None)
        if "/releases" in url:
            return {"releases": [{"name": "projects/p/releases/firebase.storage/b", "rulesetName": "s"}, {"name": "projects/p/releases/cloud.firestore", "rulesetName": "projects/p/rulesets/" + name, "updateTime": at}, *more]}
        return {"source": {"files": [{"name": "firestore.rules", "content": text}]}}
    return f


slept = []
g = lambda a: S.guard(a, "t", "p", slept.append)
ok("good live rules", g(api(good))[0] and not slept); ok("wide live rules", g(api(wrap(NEW + WIDE["open to all"])))[:2] == (False, "wider"))
for c in (401, 403, 404, 500):
    ok(f"rules can't be read ({c}): off", not g(api(good, code=c))[0])
ok("two databases: off", not g(api(good, more=[{"name": "projects/p/releases/cloud.firestore/second", "rulesetName": "x", "updateTime": "x"}]))[0]); ok("an odd answer: off", not g(lambda *a: {})[0])
now = S.datetime.now(S.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"); ok("fresh rules get time to settle", g(api(good, now))[0] and 100 < slept[0] <= 120)
ok("every publish has its own mark", len({g(api(good, name=a, at=b))[2] for a in ("r1", "r2") for b in ("2026-12-24T01:00:00Z", "2026-12-24T02:00:00Z")}) == 4)

one = {"aaaaaa1": {"t": "hide", "p": "about.qmd", "at": "2026-12-24T01:00:00Z"}}
ok("off: nothing is made", S.ready(one, False, "m1") == ("off", 1) and not S.load_log())
ok("first good check, nothing waiting", S.ready({}, True, "m1") == ("note", 0) and S.load_log("rules") == "m1"); ok("next time quiet", S.ready({}, True, "m1") == ("", 0)); ok("then changes are made", S.ready(one, True, "m1") == ("run", 1))
many = {f"bbbbb{i:03d}": dict(one["aaaaaa1"]) for i in range(100)}
ok("saved under other rules: refused, all of them", S.ready(many, True, "m2") == ("note", 60) and len(S.load_log()) == 100 and all(x["s"] == "no" for x in S.load_log().values()) and S.ready(many, True, "m2") == ("", 0))
log = {f"c{i:05d}x": {"at": f"2026-12-24T01:{i // 60:02d}:{i % 60:02d}Z", "s": "done"} for i in range(400)}
S.save_log(log, {"c00001x": {}}); ok("a change that is still in the database stays on the list", "c00001x" in S.load_log() and len(S.load_log()) == S.KEEP + 1 and S.load_log("rules") == "m2")
shutil.rmtree(TMP)
print(n, "checks passed")
