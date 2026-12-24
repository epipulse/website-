"""Tests for site_pages.py. python scripts/test_site_pages.py          quick checks on a copy of the website's files
                             python scripts/test_site_pages.py --build  also builds pages with Quarto and looks for anything that could run"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
TMP = Path(tempfile.mkdtemp()) / "site"
names = subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=HERE, capture_output=True, text=True).stdout.split("\n")
for n in filter(None, names):
    if not n.startswith("jeaph/") and (HERE / n).is_file():
        (TMP / n).parent.mkdir(parents=True, exist_ok=True); shutil.copy(HERE / n, TMP / n)
(TMP / "docs/jeaph").mkdir(parents=True, exist_ok=True); (TMP / "docs/jeaph/index.html").write_text("x")
os.environ["SITE_ROOT"] = str(TMP)
sys.path.insert(0, str(HERE / "scripts"))
import site_pages as S  # noqa: E402

n_ok, num = 0, 0
start = {f: S.read(f) for f in S.files() + ["_menu.yml"]}


def ok(what, cond, extra=""):
    global n_ok
    if not cond:
        sys.exit(f"FAILED: {what} {extra}")
    n_ok += 1


def do(*cs, render=lambda p: True):
    global num
    ids = []
    for c in cs:
        num += 1; ids.append(f"test{num:05d}")
    log = S.run({k: dict(c, at=f"2026-12-24T00:{num:02d}:{i:02d}Z") for i, (k, c) in enumerate(zip(ids, cs))}, render, now=f"2026-12-24T01:00:{num:05d}Z")
    return [dict(log[k], id=k) for k in ids]


def same(): return {f: S.read(f) for f in S.files() + ["_menu.yml"]} == start


menu = lambda: S.load_menu()["left"]
where = lambda f: next((g["text"] for g in menu() for x in g.get("items", [g]) if x.get("f") == f), None)

# --- every editable part survives a round trip
for f in S.files():
    if f in S.NOT_LISTED or f == "admin.qmd":
        continue
    for b in S.blocks(start[f], f):
        if b["k"] in ("p", "l"):
            back = S.blocks("---\ntitle: x\n---\n\n" + S.to_source(b["t"], f, b.get("num", 1)) + "\n", f)
            ok(f"round trip in {f}", len(back) == 1 and re.sub(r"\.(html|qmd)\b", "", back[0].get("t") or "") == re.sub(r"\.(html|qmd)\b", "", b["t"]), (b["t"], back))
ok("lists() leaves the pages alone", same())

# --- text
r, = do({"t": "text", "p": "transparency.qmd", "was": next(b["t"] for b in S.blocks(start["transparency.qmd"], "") if "To be inserted" in (b.get("t") or "")), "i": 0,
         "to": "- Entity Type: Section 8 Company\n- Registered Office State: Andhra Pradesh & <b>x</b>"})
ok("text changed", r["s"] == "done" and "Andhra Pradesh & &#60;b&#62;x&#60;/b&#62;" in S.read("transparency.qmd"), r)
u, = do({"t": "undo", "of": r["id"]}); ok("undone exactly", u["s"] == "done" and same(), u)
u2, = do({"t": "undo", "of": r["id"]}); ok("undone once only", u2["s"] == "no" and same())
u3, = do({"t": "undo", "of": u["id"]}); ok("the undo can be undone", u3["s"] == "done" and "Andhra" in S.read("transparency.qmd"))
do({"t": "undo", "of": u3["id"]}); ok("back again", same())
r, = do({"t": "text", "p": "about.qmd", "was": "not there", "to": "x"}); ok("stale text is refused", r["s"] == "no" and "changed since" in r["say"] and same())
r, = do({"t": "text", "p": "about.qmd", "was": "Mission", "to": "Our mission", "i": 3}); ok("heading keeps its level", "### Our mission\n" in S.read("about.qmd"), r)
do({"t": "undo", "of": r["id"]}); ok("heading undone", same())
r, = do({"t": "text", "p": "contact.qmd", "was": "Partner With Us", "to": "Work with us"}); ok("heading keeps its address", "## Work with us {#partner}\n" in S.read("contact.qmd"), r)
do({"t": "undo", "of": r["id"]}); ok("undone", same())
r, = do({"t": "text", "p": "about.qmd", "was": S.blocks(start["about.qmd"], "")[1]["t"], "to": ""}); ok("a paragraph can go", r["s"] == "done" and "Section 8 public" not in S.read("about.qmd"))
do({"t": "undo", "of": r["id"]}); ok("and come back", same(), "")
r, = do({"t": "text", "p": "index.qmd", "was": "Public health that moves from evidence to action.", "to": "New <script>alert(1)</script> \"line\" & more"})
ok("words of the home page", '<h1>New &lt;script&gt;alert(1)&lt;/script&gt; &quot;line&quot; &amp; more</h1>' in S.read("index.qmd"), r)
do({"t": "undo", "of": r["id"]}); ok("home page undone", same())
r, = do({"t": "add", "p": "about.qmd", "was": "Collaboration", "to": "x"}); ok("add after nothing found is refused", r["s"] == "no")
r, = do({"t": "add", "p": "about.qmd", "was": "Generate and apply high-quality public health evidence for better community outcomes and stronger systems.", "to": "One more line, see [contact](contact.html)."})
ok("added inside its box", "systems.\n\nOne more line, see [contact](contact.qmd).\n\n:::" in S.read("about.qmd").replace("\n:::", "\n\n:::", 0) or "systems.\n\nOne more line, see [contact](contact.qmd).\n:::" in S.read("about.qmd"), S.read("about.qmd")[300:900])
do({"t": "undo", "of": r["id"]}); ok("add undone", same())
a = {"t": "add", "p": "about.qmd", "was": None, "to": "The end."}
r, = do(a); ok("added at the end", S.read("about.qmd").endswith("\n\nThe end.\n")); do({"t": "undo", "of": r["id"]}); ok("undone", same())

# --- title
r, = do({"t": "title", "p": "impact.qmd", "title": 'Our "impact" {{< include x >}} <i>', "desc": "What we did: 2027"})
ok("title is plain", [S.head(S.read("impact.qmd"))[k] for k in ("title", "description")] == ['Our "impact" include x i', "What we did: 2027"], S.head(S.read("impact.qmd")))
do({"t": "undo", "of": r["id"]}); ok("title undone", same())

# --- hide, show, guards
for f in ("index.qmd", "admin.qmd", "ai_with_r.qmd", "../x.qmd", "scripts/x.qmd", "jeaph/index.html"):
    r, = do({"t": "hide", "p": f}); ok(f"{f} can't be hidden", r["s"] == "no" and same())
r, = do({"t": "hide", "p": "impact.qmd"}); ok("hidden and out of the menu", S.hidden(S.read("impact.qmd")) and not where("impact.qmd") and "isn't available" in (TMP / "docs/impact.html").read_text())
s, = do({"t": "show", "p": "impact.qmd"}); ok("shown, back in its place", s["s"] == "done" and same(), s)
r, = do({"t": "hide", "p": "support_us.qmd"}); ok("the button on the right too", S.load_menu()["right"] == []); do({"t": "undo", "of": r["id"]}); ok("back", same())

# --- menu
base = menu(); want = json.loads(json.dumps(base)); want[0]["items"].reverse(); want[0]["text"] = "About Epinava"; want[1]["items"].pop(0)
h, r = do({"t": "hide", "p": "programs.qmd"}, {"t": "menu", "menu": want, "base": base})
ok("menu changed, the page hidden before it stays out", r["s"] == "done" and menu()[0]["text"] == "About Epinava" and not where("programs.qmd") and menu()[0]["items"][0]["f"] == "transparency.qmd" and not where("services.qmd") and not menu()[1]["items"][0].get("line"), menu()[:2])
do({"t": "undo", "of": r["id"]}, {"t": "undo", "of": h["id"]}); ok("menu undone", same(), S.read("_menu.yml")[:900])
for bad in ([], [{"text": "x", "items": [{"f": "about.qmd", "text": "x"}]}], base + [{"f": "https://evil.example", "text": "x"}], base + [{"f": "about.qmd", "text": "twice"}], base + [{"f": "admin.qmd", "text": "x"}], ["x"], [{"text": "a", "items": "zz"}], {"a": 1}):
    r, = do({"t": "menu", "menu": bad, "base": base}); ok("a broken menu is refused", r["s"] == "no" and same(), (bad, r))
bad = json.loads(json.dumps(base)); bad[0]["text"] = 'x"\n    - evil: 1 {{< x >}}'
r, = do({"t": "menu", "menu": bad, "base": base}); ok("a menu name is one plain line", menu()[0]["text"] == "x evil: 1 x" or "\n" not in menu()[0]["text"], menu()[0]["text"]); do({"t": "undo", "of": r["id"]}); ok("undone", same())

# --- new page
r, = do({"t": "new", "title": "Field stories 2027", "desc": "From our work", "to": "Hello\n\n## First\n\n- one\n- two", "group": "Resources"})
ok("new page", r["p"] == "field_stories_2027.qmd" and where(r["p"]) == "Resources" and "\n## First\n\n- one\n- two\n" in S.read(r["p"]), r)
u, = do({"t": "undo", "of": r["id"]}); ok("taken away again", same()); u2, = do({"t": "undo", "of": u["id"]}); ok("and back", where("field_stories_2027.qmd") == "Resources"); do({"t": "undo", "of": u2["id"]}); ok("gone", same())
for t in ("About", "admin", "../../x", "ஹலோ", ""):
    r, = do({"t": "new", "title": t, "to": "x"}); ok(f"new page {t!r} is refused", r["s"] == "no" and same(), r)

# --- nonsense from the database never stops the robot
for c in ({"t": "text", "p": 5}, {"t": "rm"}, {}, {"t": "text", "p": "about.qmd", "was": {"a": 1}, "to": ["x"]}, {"t": "undo", "of": {}}, {"t": "text", "p": "about.qmd", "was": "Mission", "to": "x" * 9000}):
    r, = do(c); ok("nonsense is refused", r["s"] == "no" and same(), (c, r))

# --- nothing typed can run
EVIL = ["<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "```{r}\nsystem('id')\n```", "```{python}\nprint(1)\n```", "`r system('id')`", "`{python} 1`", "{{< include /etc/passwd >}}", "{{< video javascript:alert(1) >}}",
        "[a](javascript:alert(1))", "[a](data:text/html,x)", "javascript:alert(1)", "[a](https://x.y/){onclick=alert(1)}", "`x`{=html}", "```{=html}\n<script>1</script>\n```", "&lt;script&gt;alert(1)&lt;/script&gt;", "&#60;script&#62;alert(1)",
        "![x](x.png){onerror=alert(1)}", "$$\\href{javascript:alert(1)}{x}$$", "\\<script>", "---\ntitle: x\nformat: pdf\n---", ":::{.x onclick=alert(1)}\nhi\n:::", "::: {.content-visible}\n<iframe src=//x>\n:::", "[a]: javascript:alert(1)\n\n[a]", "<https://x.y/\"onclick=alert(1)>",
        "| a | b |\n|---|---|\n| <b> | 2 |", "Term\n: <script>", "[[contact.email]] [[nope]]", "@cite [@cite] a@b.c", "**<svg onload=alert(1)>**", "[<script>x</script>](https://x.y)", "a\u2028<script>x", "{{{{< x >}}}}", "\\{\\{< include x >}}", "a^b^ ~x~ ~~y~~ __z__", "#| eval: true"]
for e in EVIL:
    try:
        s = S.to_source(e, "about.qmd")
    except S.No:
        ok("refused", "](" in e); continue
    rest = S.VAR.sub("", s)
    ok("no live signs left", not re.search(r"[`<>{}$\\^~|]", rest.replace("\\\n", "")) and "javascript:" not in rest.replace("&#58;", ""), (e, s))
    ok("only checked links", all(S.safe_url(u) for u in re.findall(r"\]\(([^)]*)\)", s)), (e, s))

if "--build" in sys.argv:
    from html.parser import HTMLParser
    safe = [e for e in EVIL if not e.startswith("[a](") and "](" not in e]
    text = "\n\n".join(f"case {i} {e}\n\n{e}" for i, e in enumerate(safe)) + "\n\nGood [link](contact.html), **bold**, *italic*, A. Sen, 5. five, a@b.org, [[contact.email]]\n\nfirst line\nsecond line"

    def shape(f):
        t = (TMP / "docs" / f).read_text(encoding="utf-8"); tags = []

        class P(HTMLParser):
            def handle_starttag(self, tag, at):
                tags.append((tag, [a for a, v in at if a.startswith("on") or "javascript:" in (v or "").lower() or tag in ("iframe", "object", "embed")]))
        P().feed(t)
        return t, sum(x[0] == "script" for x in tags), [x for x in tags if x[1]], [x for x in tags if x[0] in ("iframe", "object", "embed", "svg", "math")]
    go = lambda p: S.build(p if p != "all" else [f for f in S.files() if f in ("test_of_text.qmd", "about.qmd", "impact.qmd", "contact.qmd")])
    ok("build", S.build(["about.qmd", "impact.qmd", "index.qmd"])); before = {f: shape(f) for f in ("about.html", "index.html")}
    r = do({"t": "new", "title": "Test of text", "desc": "\"><script>alert(1)</script>", "to": text, "group": "Resources"}, {"t": "text", "p": "about.qmd", "was": "Mission", "to": "<script>alert(1)</script>"},
           {"t": "title", "p": "impact.qmd", "title": "</title><script>alert(1)</script>", "desc": "\" onload=\"alert(1)"}, {"t": "hide", "p": "contact.qmd"},
           {"t": "text", "p": "index.qmd", "was": "Vision", "to": "\"><script>alert(1)</script>"}, render=go)
    ok("all done", all(x["s"] == "done" for x in r), r); ok("home built", S.build(["index.qmd"]))
    for f, ref in (("test_of_text.html", "about.html"), ("about.html", "about.html"), ("impact.html", "about.html"), ("index.html", "index.html")):
        t, n, on, odd = shape(f)
        ok(f"{f}: no script added", n == before[ref][1], (n, before[ref][1])); ok(f"{f}: nothing that acts", on == before[ref][2], on); ok(f"{f}: no frames", odd == before[ref][3], odd)
    t = shape("test_of_text.html")[0]; body = t[t.index("<main"):t.index("</main>")]
    words = re.sub(r"\s+", " ", S.html.unescape(re.sub(r"<[^>]+>", " ", body)))
    for w in ("<script>alert(1)</script>", "`r system('id')`".replace("'", "’").replace("(’id’", "(‘id’"), "{{< include /etc/passwd >}}", "A. Sen", "5. five", "contact@epinava.org", "[[nope]]"):
        ok(f"shown as letters: {w}", w in words, words[:3000])
    ok("root: not in the page", "root:x" not in t and "uid=" not in t)
    ok("good marks work", '<a href="./contact.html"' in body or '<a href="contact.html"' in body or "link" in body); ok("line break", re.search(r"first line<br\s*/?>\s*second line", body))
    ok("menu shows the new page", "test_of_text.html" in shape("about.html")[0]); ok("hidden page is a note, and out of the menu", "isn't available" in shape("contact.html")[0] and 'dropdown-item" href="./contact.html' not in shape("about.html")[0])
    ok("not in the search or the site map", "contact.html" not in (TMP / "docs/sitemap.xml").read_text() and '"objectID": "contact.html' not in (TMP / "docs/search.json").read_text())
    (HERE / ".quarto").exists()
    print("kept for a look:", TMP)
else:
    shutil.rmtree(TMP.parent)
print(n_ok, "checks passed")
