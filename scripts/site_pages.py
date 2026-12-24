"""Manage the website's pages from the admin app (admin.html > Website).

The owner's changes wait in Firebase, in the document site/pages (field "changes"), which the
Firestore rules must let only the owner write. Before every run the robot looks at the live rules
(site_rules.py) and makes no change unless they do. This robot (.github/workflows/site-pages.yml)
reads them, checks each one, changes the page's own .qmd file, rebuilds the pages and writes down
what it did, so that it can be undone. Nothing from the database is ever used as code: text is
written out again from a small set of marks (see to_source), everything else becomes plain letters.

  python scripts/site_pages.py fetch FILE    read the waiting changes into FILE (needs FIREBASE_SERVICE_ACCOUNT)
  python scripts/site_pages.py run FILE      make them and rebuild the pages
  python scripts/site_pages.py finish        after any page build: notes for hidden pages, the menu on the R page, the lists for the admin app

Files: _menu.yml (the menu at the top), data/pages.json and data/page-text/*.json (what the admin
app shows), data/site_changes.json (what was done, with the old text for Undo).

One change: {t: "text" | "add" | "title" | "hide" | "show" | "menu" | "new" | "undo", at: ISO time, ...}
"""

import hashlib
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
from datetime import datetime, timezone
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent))
import site_rules  # noqa: E402

ROOT = Path(os.environ.get("SITE_ROOT") or Path(__file__).resolve().parent.parent)
MENU = ROOT / "_menu.yml"
LOG = ROOT / "data" / "site_changes.json"
NEVER_HIDE = {"index.qmd": "the home page", "admin.qmd": "this admin page"}
NOT_LISTED = {"public_health_data_analaysis.qmd", "public_health_data_analysis.qmd", "ai_with_r.qmd", "systematic_reviews.qmd"}   # old addresses that only point to the new page
NOT_BUILT_HERE = {"ai_with_r.qmd"}                            # needs R, which the robot doesn't have
TOOLS = {"public_health_news.qmd", "opportunities.qmd", "public_health_calendar.qmd", "growth_calculator.qmd",
         "ses_calculator.qmd", "book_appointment.qmd", "appointments.qmd", "admin.qmd"}
OTHER = {"jeaph/index.html": "Journal (JEAPH)"}               # in the menu, but made by the journal's own system
KEEP = 150                                                    # how many finished changes stay in the list


class No(ValueError):
    """A change that can't be made; the text is shown to the owner."""


# ---------- text: from a page's file to what the owner edits, and back ----------
VAR = re.compile(r"\{\{<\s*var\s+([\w.]+)\s*>\}\}")
LINK = re.compile(r"(?<!!)\[([^\[\]\n]+)\]\(([^()\s]+)\)")
DROP = dict.fromkeys([*range(0, 9), 11, 12, *range(14, 32), 127, *range(0x200B, 0x2010), *range(0x202A, 0x202F), *range(0x2060, 0x206A), 0xFEFF])


def variables():
    f, out = ROOT / "_variables.yml", {}

    def walk(d, p):
        for k, v in (d or {}).items():
            walk(v, f"{p}{k}.") if isinstance(v, dict) else out.__setitem__(p + k, str(v))
    if f.exists():
        walk(yaml.safe_load(f.read_text(encoding="utf-8")), "")
    return out


def clean(t, most=8000):
    t = str(t or "").replace("\r\n", "\n").replace("\r", "\n").replace("\u2028", "\n").replace("\u2029", "\n").translate(DROP)
    if len(t) > most:
        raise No(f"The text is too long ({len(t)} letters; the most is {most}).")
    return "\n".join(re.sub(r"[ \t\u00a0]+", " ", x).strip() for x in t.split("\n")).strip()


def one_line(t, most=200):
    return re.sub(r"\s+", " ", clean(t, most)).strip()


def enc(t):
    """Plain letters for a page: every sign that Markdown, HTML, Quarto or R could act on is written as its number."""
    t = re.sub(r"&(?=#?\w+;)", "&#38;", t)
    t = re.sub(r"(?i)\b(javascript|vbscript|data|file)(\s*):", lambda m: m[1] + m[2] + "&#58;", t)
    t = re.sub(r"(?<!\w)@", "&#64;", t)
    return re.sub(r"[`<>{}$\\^~|*_\[\]#]", lambda m: m[0] if m[0] == "#" and m.start() and t[m.start() - 1] == "&" else f"&#{ord(m[0])};", t)


def safe_url(u):
    if re.fullmatch(r"https?://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:\d+)?([/?#][^\s<>\"'`{}\\\[\]()*$^|]*)?", u):
        return u
    if re.fullmatch(r"mailto:[\w.+-]+@[\w-]+(\.[\w-]+)+", u) or re.fullmatch(r"tel:\+?[\d-]{5,16}", u) or re.fullmatch(r"#[\w-]+", u):
        return u
    m = re.fullmatch(r"(?:\.\./|\./|/)?((?:[\w-]+/)?[\w-]+)\.(qmd|html)(#[\w-]+)?", u)
    return u if m else None


def link_url(u, page):
    ok = safe_url(u)
    if not ok:
        raise No(f"This link can't be used: {u[:80]}. Give a full address starting with https://, or a page of the website such as contact.html.")
    m = re.fullmatch(r"(\.\./|\./|/)?((?:[\w-]+/)?[\w-]+)\.(qmd|html)(#[\w-]+)?", ok)
    if not m or re.match(r"https?:", ok):
        return ok
    here = (ROOT / page).parent
    base = {"/": ROOT, "../": here.parent}.get(m[1], here)
    for b in (base, ROOT):                                      # "contact.html" typed on a page in a folder means the main contact page
        f = b / (m[2] + ".qmd")
        if f.is_file() and ROOT in f.resolve().parents:
            return os.path.relpath(f, here).replace(os.sep, "/") + (m[4] or "")
        if (ROOT / "docs" / (b / (m[2] + ".html")).relative_to(ROOT)).is_file():
            return os.path.relpath(b / (m[2] + ".html"), here).replace(os.sep, "/") + (m[4] or "")
    raise No(f"There is no page called {u[:80]} on the website.")


def inline(t, page):
    """The owner's marks: **bold**, *italic*, [words](address) and [[contact.email]]. All else is plain text."""
    names, out, i = variables(), [], 0
    rx = re.compile(r"\[\[([\w.]+)\]\]|\[([^\[\]\n]+)\]\(([^()\s]+)\)|\*\*(?=\S)(.+?)(?<=\S)\*\*|\*(?=[^\s*])([^*]+?)(?<=\S)\*")
    for m in rx.finditer(t):
        plain = enc(t[i:m.start()])
        if m[2] and plain.endswith("!"):
            plain = plain[:-1] + "&#33;"
        out.append(plain)
        if m[1]:
            out.append("{{< var %s >}}" % m[1] if m[1] in names else enc(m[0]))
        elif m[2]:
            out.append(f"[{inline(m[2], page)}]({link_url(m[3], page)})")
        elif m[4]:
            out.append(f"**{inline(m[4], page)}**")
        else:
            out.append(f"*{inline(m[5], page)}*")
        i = m.end()
    return "".join(out) + enc(t[i:])


def guard_start(s):
    """A line of plain text must not turn into a list, a table or a title by how it starts."""
    m = re.match(r"\(?[A-Za-z0-9#]{1,6}([.)])(?=\s|$)", s)
    if m:
        return s[:m.start(1)] + f"&#{ord(m[1])};" + s[m.end(1):]
    return f"&#{ord(s[0])};" + s[1:] if s and s[0] in "-+:=%•" else s


BUL, NUM, HEAD = re.compile(r"[-•*]\s+(?=\S)"), re.compile(r"(\d{1,3})[.)]\s+(?=\S)"), re.compile(r"(#{2,4})\s+(?=\S)")


def to_source(t, page, start=1):
    """The owner's text as Markdown: paragraphs, "- " and "1. " lists, "## " headings."""
    out = []
    for part in re.split(r"\n\s*\n", clean(t, 20000)):
        run, kind = [], ""

        def flush():
            if not run:
                return
            if kind == "p":
                out.append("\\\n".join(guard_start(inline(x, page)) for x in run))
            elif kind == "b":
                out.append("\n".join("- " + guard_start(inline(x, page)) for x in run))
            else:
                out.append("\n".join(f"{n}. " + guard_start(inline(x, page)) for n, x in enumerate(run, int(kind))))
            run.clear()
        for line in filter(None, part.split("\n")):
            h, b, n = HEAD.match(line), BUL.match(line), NUM.match(line)
            if h:
                flush(); out.append(f"{h[1]} {inline(line[h.end():], page)}"); kind = ""
                continue
            k = "b" if b else "n" if n else "p"
            if k != ("n" if kind.isdigit() else kind):
                flush(); kind = (str(start if start != 1 and not out else int(n[1]))) if n else k
            run.append(line[(b or n).end():] if b or n else line)
        flush()
    return "\n\n".join(out)


def from_source(s):
    """A piece of a page's file as the owner sees it, or None when it holds something the editor would spoil."""
    names, keep = variables(), []

    def hold(x):
        keep.append(x)
        return f"\x01{len(keep) - 1}\x02"
    s = VAR.sub(lambda m: hold(f"[[{m[1]}]]") if m[1] in names else "`", s)
    s = LINK.sub(lambda m: hold(f"[{m[1]}]({m[2]})") + ("{" if s[m.end():m.end() + 1] == "{" else "") if safe_url(m[2]) else "`", s)
    s = re.sub(r"\\([!-/:-@\[-`{-~])", lambda m: hold(m[1]), s)
    if re.search(r"[`{}^]|<[A-Za-z/!]|!\[|\]\(|\$[^$\n]+\$|~|__", s):
        return None
    s = re.sub(r"(?<!\w)_(?=\S)([^_\n]+?)(?<=\S)_(?!\w)", r"*\1*", s)
    s = html.unescape(s)
    while "\x01" in s:
        s = re.sub("\x01(\\d+)\x02", lambda m: keep[int(m[1])], s)
    return s.strip(" ")


def blocks(src, page):
    """The parts of a page in order: {k, a, b, ...} with a:b their place in the file. k: h, p, l (list), i (one line of a nested list), x (words inside ready-made HTML), - (can't be edited here)."""
    out, lines, pos = [], [], 0
    for x in src.splitlines(keepends=True):
        lines.append((pos, x)); pos += len(x)
    n, i = len(lines), 0
    if lines and lines[0][1].strip() == "---":
        i = next((j for j in range(1, n) if lines[j][1].strip() in ("---", "...")), 0) + 1

    def end(j):
        return lines[j][0] + len(lines[j][1].rstrip("\n"))

    def add(k, i0, i1, **more):
        out.append(dict(k=k, a=lines[i0][0], b=end(i1), **more))
    mark = re.compile(r"(\s*)([-*+]|\d{1,3}[.)])\s+(\S.*)$")
    while i < n:
        x = lines[i][1].rstrip("\n"); s = x.strip()
        if not s or re.fullmatch(r":{3,}.*", s) or re.fullmatch(r"([-*_]\s*){3,}", s):
            i += 1; continue
        f = re.match(r"(`{3,}|~{3,})(.*)", s)
        if f:
            j = next((j for j in range(i + 1, n) if re.fullmatch(re.escape(f[1][0]) + "{%d,}" % len(f[1]), lines[j][1].strip())), n - 1)
            if f[2].strip() == "{=html}":
                a = lines[i + 1][0] if i + 1 < n else lines[i][0]
                out += html_words(src, a, lines[j][0])
            else:
                add("-", i, j, lab="Code")
            i = j + 1; continue
        if s.startswith("<"):
            tag = re.match(r"<(script|style)\b", s)
            j = i
            while j < n and (tag and f"</{tag[1]}>" not in lines[j][1] or not tag and j + 1 < n and lines[j + 1][1].strip()):
                j += 1
            add("-", i, min(j, n - 1), lab="Ready-made part"); i = min(j, n - 1) + 1; continue
        h = re.fullmatch(r"(#{1,6})\s+(.*?)(\s*\{[^{}]*\})?\s*#*", s)
        if h:
            t = from_source(h[2])
            add("h" if t is not None else "-", i, i, lv=len(h[1]), t=t, attr=(h[3] or "").strip(), lab="Heading"); i += 1; continue
        j = i
        while j + 1 < n and lines[j + 1][1].strip() and not re.match(r"\s*(:{3,}|`{3,}|~{3,})", lines[j + 1][1]):
            if bool(mark.match(lines[j + 1][1].rstrip("\n"))) and not mark.match(x):
                break
            j += 1
        chunk = [lines[k][1].rstrip("\n") for k in range(i, j + 1)]
        if mark.match(x):
            ms = [mark.match(c) for c in chunk]
            if all(ms) and len({m[1] for m in ms}) == 1 and len({m[2][-1] if m[2][0].isdigit() else m[2] for m in ms}) == 1 and not ms[0][1]:
                ts = [from_source(m[3]) for m in ms]
                num = ms[0][2][:-1] if ms[0][2][0].isdigit() else ""
                if all(t is not None for t in ts):
                    add("l", i, j, t="\n".join(f"{int(num) + q}. {t}" if num else f"- {t}" for q, t in enumerate(ts)), num=int(num or 1), lab="List")
                else:
                    for q, (m, t) in enumerate(zip(ms, ts)):
                        add("i" if t is not None else "-", i + q, i + q, t=t, pre=chunk[q][:m.start(3)], lab="List line")
            elif all(ms):
                for q, m in enumerate(ms):
                    t = from_source(m[3])
                    add("i" if t is not None else "-", i + q, i + q, t=t, pre=chunk[q][:m.start(3)], lab="List line")
            else:
                add("-", i, j, lab="List with extra formatting")
        elif s.startswith("|") or any(re.fullmatch(r"[\s|:+-]*-{3,}[\s|:+-]*", c) for c in chunk):
            add("-", i, j, lab="Table")
        elif s.startswith("!["):
            add("-", i, j, lab="Picture")
        elif re.match(r"\s{4,}", x) or s.startswith(">") or s.startswith("[^"):
            add("-", i, j, lab="Text with extra formatting")
        else:
            br = "\x03"
            t = from_source("\n".join(c + br if re.search(r"(  +|\\)$", c) and k < len(chunk) - 1 else c for k, c in enumerate(re.sub(r"\\$", "  ", c) for c in chunk)))
            if t is not None:
                t = re.sub(r" *\n", " ", re.sub(r" *\x03\n", "\x03", t)).replace("\x03", "\n").strip()
            add("p" if t is not None else "-", i, j, t=t, lab="Text")
        i = j + 1
    for b in out:
        if b["k"] == "-":
            b.pop("t", None); b["say"] = re.sub(r"\s+", " ", re.sub(r"<[^>]*>|[`#*|]|\{[^}]*\}", " ", src[b["a"]:b["b"]])).strip()[:90]
    return out


TAGS = {"h1": "Heading", "h2": "Heading", "h3": "Heading", "h4": "Heading", "p": "Text", "a": "Link or button", "li": "List line"}


def html_words(src, a, b):
    """Words in ready-made HTML (the home page): only the plain words between two tags can change, never the tags."""
    part = re.sub(r"(?is)<(script|style|textarea|select|svg|template)\b.*?</\1\s*>|<!--.*?-->", lambda m: " " * len(m[0]), src[a:b])
    out = []
    for m in re.finditer(r"<(h[1-6]|p|li|a|b|strong|span|div|td|th|summary|legend)\b([^<>]*)>([^<>]*[A-Za-z][^<>]*)</\1>", part):
        if re.search(r"Loading|\$\{|\{\{", m[3]) or "hidden" in m[2]:
            continue
        out.append(dict(k="x", a=a + m.start(3), b=a + m.end(3), t=re.sub(r"\s+", " ", html.unescape(m[3])).strip(), lab=TAGS.get(m[1], "Short text")))
    return out


# ---------- the top of a page's file: title, description, hidden ----------
def split(src):
    m = re.match(r"---\n(.*?\n)(---|\.\.\.)[ \t]*(\n|$)", src, re.S)
    if not m:
        raise No("This page has no title lines, so it can't be changed here.")
    return m[1], src[m.end():]


def join(head, body):
    return f"---\n{head}---\n{body}"


def head(src):
    try:
        return yaml.safe_load(split(src)[0]) or {}
    except (No, yaml.YAMLError):
        return {}


def plain(t, most):
    """A title or description: letters only, since these also go into places where marks would show."""
    t = re.sub(r"[`<>{}$\\^~|*_\[\]#]", "", one_line(t, most))
    t = re.sub(r"&(?=#?\w+;)", "and ", t)
    t = re.sub(r"(?i)\b(javascript|vbscript|data)\s*:", r"\1 ", re.sub(r"^[@%!:?-]+\s*", "", t))
    return re.sub(r"\s+", " ", t).strip()


def set_head(src, key, value):
    h, body = split(src)
    line = "" if value is None else f"{key}: {'true' if value is True else json.dumps(value, ensure_ascii=False)}\n"
    rx = re.compile(rf"^{key}:.*\n(?:[ \t]+.*\n)*", re.M)
    if rx.search(h):
        h = rx.sub(lambda m: line, h, count=1)
    else:
        t = re.search(r"^title:.*\n", h, re.M)
        h = h[:t.end()] + line + h[t.end():] if t else line + h
    return join(h, body)


hidden = lambda src: head(src).get("draft") is True


# ---------- pages and the menu ----------
def files():
    return sorted([p.name for p in ROOT.glob("*.qmd")] + [f"community_medicine/{p.name}" for p in (ROOT / "community_medicine").glob("*.qmd")])


def page_file(f):
    if f not in files() or f in NOT_LISTED:
        raise No("There is no such page on the website any more.")
    return ROOT / f


read = lambda f: (ROOT / f).read_text(encoding="utf-8")
write = lambda f, t: (ROOT / f).write_text(t, encoding="utf-8")


def load_menu():
    nav = yaml.safe_load(MENU.read_text(encoding="utf-8"))["website"]["navbar"]
    item = lambda x: {"line": 1} if str(x.get("text", "")).startswith("---") and "href" not in x else {"f": x["href"], "text": str(x.get("text", ""))}
    side = lambda l: [{"text": str(x["text"]), "items": [item(y) for y in x["menu"]]} if "menu" in x else item(x) for x in l or []]
    return {"left": side(nav.get("left")), "right": side(nav.get("right"))}


def save_menu(m):
    old = MENU.read_text(encoding="utf-8")
    q = lambda t: json.dumps(t, ensure_ascii=False)
    out = []
    for side in ("left", "right"):
        out.append(f"    {side}:")
        for x in m[side]:
            if "items" in x:
                out += [f"      - text: {q(x['text'])}", "        menu:"]
                for y in x["items"]:
                    out += ["          - text: \"---\""] if y.get("line") else [f"          - href: {y['f']}", f"            text: {q(y['text'])}"]
            else:
                out += [f"      - href: {x['f']}", f"        text: {q(x['text'])}"]
    cut = re.search(r"^    left:", old, re.M)
    MENU.write_text(old[:cut.start()] + "\n".join(out) + "\n", encoding="utf-8")


def tidy(items):
    """No dividing line at the start, at the end or twice in a row."""
    out = []
    for x in items:
        if x.get("line") and (not out or out[-1].get("line")):
            continue
        out.append(x)
    while out and out[-1].get("line"):
        out.pop()
    return out


def check_menu(m, before):
    known = {x["f"] for g in before["left"] + before["right"] for x in g.get("items", [g]) if "f" in x} | set(files()) | set(OTHER)
    seen = set()

    def item(x):
        if not isinstance(x, dict):
            raise No("The menu could not be read.")
        if x.get("line"):
            return {"line": 1}
        f, t = str(x.get("f", "")), plain(x.get("text", ""), 60)
        if f not in known or f == "admin.qmd":
            raise No(f"The menu points to a page that isn't on the website: {f[:60]}")
        if f in files() and hidden(read(f)):
            raise No(f"“{t}” is hidden, so it can't be in the menu. Show the page first.")
        if not t:
            raise No("Every line of the menu needs a name.")
        if f in seen:
            raise No(f"“{t}” is in the menu twice.")
        seen.add(f)
        return {"f": f, "text": t}

    def group(x):
        if not isinstance(x, dict) or "items" not in x:
            return item(x)
        t, it = plain(x.get("text", ""), 40), tidy([item(y) for y in (x.get("items") or [])[:25]])
        if it and not t:
            raise No("Every menu needs a name.")
        return {"text": t, "items": it}
    left = [g for g in (group(x) for x in (m or [])[:12]) if g.get("items", 1) and not g.get("line")]
    if len(left) < 2:
        raise No("The menu would be almost empty, so nothing was changed.")
    return left


def merge(want, base, now):
    """The owner's menu, plus what happened since they opened it: pages hidden or added meanwhile stay hidden or added."""
    at = lambda m: {x["f"]: g.get("text") for g in m if isinstance(g, dict) for x in (g.get("items") if isinstance(g.get("items"), list) else [g]) if isinstance(x, dict) and "f" in x}
    b, n, m = at(base), at(now), {"left": json.loads(json.dumps(want)), "right": []}
    if not all(isinstance(g, dict) and isinstance(g.get("items", []), list) and all(isinstance(x, dict) for x in g.get("items", [])) for g in m["left"]):
        raise No("The menu could not be read.")
    for f in set(b) - set(n):
        drop_from_menu(m, f)
    for f in [f for f in n if f not in b and f not in at(want)]:
        g = next(g for g in now if g.get("f") == f or any(x.get("f") == f for x in g.get("items", [])))
        x = next((x for x in g.get("items", []) if x.get("f") == f), g)
        put_in_menu(m, f, dict(side="left", at=99, text=x["text"], **({"group": g["text"]} if "items" in g else {})))
    return m["left"]


def drop_from_menu(m, f):
    """Take a page out of the menu; returns where it was."""
    for side in ("left", "right"):
        for gi, g in enumerate(m[side]):
            if g.get("f") == f:
                m[side].pop(gi)
                return {"side": side, "at": gi, "text": g["text"]}
            for i, x in enumerate(g.get("items", [])):
                if x.get("f") == f:
                    g["items"].pop(i)
                    was = {"side": side, "group": g["text"], "at": i, "text": x["text"]}
                    g["items"] = tidy(g["items"])
                    if not g["items"]:
                        m[side].pop(gi); was["gone"] = gi
                    return was
    return None


def put_in_menu(m, f, was):
    side = m[was["side"]]
    if "group" not in was:
        side.insert(min(was["at"], len(side)), {"f": f, "text": was["text"]}); return
    g = next((g for g in side if g.get("text") == was["group"] and "items" in g), None)
    if not g:
        g = {"text": was["group"], "items": []}; side.insert(min(was.get("gone", len(side)), len(side)), g)
    g["items"].insert(min(was["at"], len(g["items"])), {"f": f, "text": was["text"]})


# ---------- one change ----------
def slug(t):
    return re.sub(r"[^a-z0-9]+", "_", t.lower().replace("&", " and ")).strip("_")[:50].strip("_")


def find(src, f, was, i):
    same = [b for b in blocks(src, f) if b["k"] != "-" and b["t"] == was]
    if not same:
        raise No("This part of the page has changed since you opened it. Open the page again and repeat your change.")
    all_ = blocks(src, f)
    return min(same, key=lambda b: abs(next((n for n, x in enumerate(all_) if x["a"] == b["a"]), 0) - int(i or 0)))


def swap(src, a, b, new, own_lines=True):
    """Put new text at a:b. A piece of its own keeps an empty line before and after it."""
    pre, post = src[:a], src[b:]
    if own_lines and new:
        last = pre.rstrip("\n").rsplit("\n", 1)[-1].strip()
        if pre.endswith("\n") and not pre.endswith("\n\n") and last and not last.startswith(":::") and not last.startswith("#") and last != "---":
            pre += "\n"
        nxt = post[1:].split("\n", 1)[0].strip()
        if post.startswith("\n") and nxt and not nxt.startswith(":::"):
            post = "\n" + post
    elif own_lines:
        post = post.lstrip("\n") if pre.endswith("\n\n") or not pre else post
    return pre + new + post


def diff(f, a, b):
    """What changed from a to b, in whole lines, for Undo."""
    i = len(os.path.commonprefix([a, b])); i = a.rfind("\n", 0, i) + 1
    k, most = 0, min(len(a), len(b)) - i
    while k < most and a[-1 - k] == b[-1 - k]:
        k += 1
    while k and not (a[len(a) - k - 1] == "\n" and b[len(b) - k - 1] == "\n"):
        k -= 1
    return {"f": f, "at": i, "old": a[i:len(a) - k], "new": b[i:len(b) - k], "ctx": b[max(0, i - 60):i]}


def linked(f, anchor):
    """Does any page link to this heading of the page?"""
    name = re.escape(Path(f).stem)
    return any(re.search(rf"{name}\.(qmd|html)#{re.escape(anchor)}\b", read(p)) or p == f and f"(#{anchor})" in read(p) for p in files())


def make(c, log):
    """Make one change in the files. Returns {say, p, pages: [to rebuild] or "all", undo}."""
    t, f = c.get("t"), str(c.get("p") or "")
    if t in ("text", "add", "title", "hide", "show"):
        path = page_file(f); src = read(f); name = head(src).get("title") or f
    if t in ("text", "add", "title") and f in NOT_BUILT_HERE:
        raise No("The robot can't rebuild this page, so its text has to be changed on GitHub.")
    if t in ("text", "add") and f == "admin.qmd":
        raise No("The admin page's own text can't be changed here.")

    if t == "text":
        b = find(src, f, str(c.get("was", "")), c.get("i"))
        new = clean(c.get("to"), 8000)
        if new == b["t"]:
            raise No("Nothing was different.")
        if b["k"] == "x":
            if not new:
                raise No("These words are part of the page's design, so they can be changed but not removed.")
            out = html.escape(one_line(new, 1200), quote=True); src2 = swap(src, b["a"], b["b"], out, False)
        elif b["k"] == "i":
            out = b["pre"] + guard_start(inline(one_line(new, 2000), f)) if new else ""
            src2 = swap(src, b["a"], b["b"] + (0 if new else 1), out, False)
        elif b["k"] == "h":
            attr = b["attr"]
            a = re.sub(r"\s", "-", re.sub(r"[^\w\s.-]", "", b["t"].lower())).lstrip("0123456789-.")
            if new and not attr and linked(f, a):
                attr = "{#" + a + "}"                          # links to this heading keep working
            out = " ".join(filter(None, ["#" * b["lv"], inline(one_line(re.sub(r"^#+\s*", "", new), 300), f), attr])) if new else ""
            src2 = swap(src, b["a"], b["b"], out)
        else:
            src2 = swap(src, b["a"], b["b"], to_source(new, f, b.get("num", 1)) if new else "")
        write(f, src2)
        return {"p": f, "pages": [f], "say": f"{name}: " + (f"“{short(b['t'])}” now reads “{short(new)}”" if new else f"“{short(b['t'])}” was removed"),
                "undo": diff(f, src, src2)}

    if t == "add":
        text = to_source(c.get("to"), f)
        if not text:
            raise No("There was no text to add.")
        bs = blocks(src, f)
        if c.get("was") is None:
            at = len(src.rstrip("\n"))
        else:
            b = find(src, f, str(c["was"]), c.get("i"))
            if b["k"] == "x":
                raise No("Text can't be added inside the page's design. Add it on GitHub instead.")
            at = max(x["b"] for x in bs if x["a"] == b["a"])
        new = "\n\n" + text + ("\n" if src[at:at + 1] == "\n" and src[at + 1:at + 2] not in ("\n", "") else "")
        if not src[at:]:
            new += "\n"
        src2 = src[:at] + new + src[at:]
        write(f, src2)
        return {"p": f, "pages": [f], "say": f"{name}: added “{short(clean(c.get('to'), 20000))}”",
                "undo": diff(f, src, src2)}

    if t == "title":
        title, desc = plain(c.get("title"), 120), plain(c.get("desc"), 300)
        if len(title) < 2:
            raise No("The page needs a title.")
        src2 = set_head(src, "title", title) if title != head(src).get("title") else src
        src2 = set_head(src2, "description", desc or None) if desc != (head(src).get("description") or "") else src2
        if src2 == src:
            raise No("Nothing was different.")
        write(f, src2)
        return {"p": f, "pages": [f], "say": f"{name}: title or description changed" + (f" to “{short(title)}”" if title != name else ""),
                "undo": diff(f, src, src2)}

    if t == "hide":
        if f in NEVER_HIDE:
            raise No(f"This is {NEVER_HIDE[f]}, so it can't be hidden.")
        if f in NOT_BUILT_HERE:
            raise No("The robot can't rebuild this page, so it couldn't bring it back. You can take it out of the menu instead.")
        if hidden(src):
            raise No("This page is hidden already.")
        m = load_menu(); was = drop_from_menu(m, f)
        if was:
            save_menu(m)
        write(f, set_head(src, "draft", True))
        return {"p": f, "pages": "all", "say": f"{name}: hidden", "was": was, "undo": {"do": "show"}}

    if t == "show":
        if not hidden(src):
            raise No("This page is already on the website.")
        write(f, set_head(src, "draft", None))
        was = next((x.get("was") for x in reversed(list(log.values())) if x.get("p") == f and x.get("t") == "hide" and x["s"] == "done"), None)
        m = load_menu()
        if was and f not in json.dumps(m):
            put_in_menu(m, f, was); save_menu(m)
        return {"p": f, "pages": "all", "say": f"{name}: shown again" + (f", back in the menu under {was['group']}" if was and was.get("group") else ""), "undo": {"do": "hide"}}

    if t == "menu":
        before = load_menu()
        left = check_menu(merge(c.get("menu") or [], c.get("base") or [], before["left"]), before)
        if left == before["left"]:
            raise No("Nothing was different.")
        after = {"left": left, "right": before["right"]}
        save_menu(after)
        return {"p": "", "pages": "all", "say": "Menu changed", "undo": {"menu": before["left"], "base": left}}

    if t == "new":
        title, desc = plain(c.get("title"), 120), plain(c.get("desc"), 300)
        name = slug(title)
        if len(name) < 3:
            raise No("Give the page a title in English letters: its address is made from it.")
        taken = {Path(x).stem.lower() for x in files()} | {p.name.lower() for p in (ROOT / "docs").iterdir()} | {p.stem.lower() for p in (ROOT / "docs").glob("*.html")}
        if name in taken:
            raise No(f"There is already a page with the address {name}.html. Choose another title.")
        f = name + ".qmd"
        body = to_source(c.get("to"), f)
        if not body:
            raise No("The page has no text yet.")
        h = f"title: {json.dumps(title, ensure_ascii=False)}\n" + (f"description: {json.dumps(desc, ensure_ascii=False)}\n" if desc else "") + "toc: true\n"
        write(f, join(h, "\n" + body + "\n"))
        where = str(c.get("group") or "")
        if where:
            m = load_menu(); g = next((g for g in m["left"] if g.get("text") == where and "items" in g), None)
            if not g:
                (ROOT / f).unlink(); raise No("That menu no longer exists. Choose the menu again.")
            g["items"].append({"f": f, "text": title[:60]}); save_menu(m)
        return {"p": f, "pages": "all" if where else [f], "say": f"{title}: new page" + (f" in the menu under {where}" if where else ""), "undo": {"remove": f}}

    if t == "undo":
        return undo(c, log)
    raise No("The robot doesn't know this kind of change.")


def undo(c, log):
    e = log.get(str(c.get("of") or ""))
    if not e or e["s"] != "done" or not e.get("undo"):
        raise No("This change can't be undone any more.")
    if e.get("undone"):
        raise No("This change was undone already.")
    u, f = e["undo"], e.get("p", "")
    if "do" in u:
        r = make({"t": u["do"], "p": f}, log)
    elif "menu" in u:
        now = load_menu()
        left = check_menu(merge(u["menu"], u["base"], now["left"]), now)
        save_menu({"left": left, "right": now["right"]})
        r = {"p": "", "pages": "all", "undo": {"menu": now["left"], "base": left}}
    elif "remove" in u:
        path = page_file(f); src = read(f); m = load_menu(); was = drop_from_menu(m, f)
        if was:
            save_menu(m)
        path.unlink()
        for x in (ROOT / "docs" / (Path(f).stem + ".html"),):
            x.unlink(missing_ok=True)
        r = {"p": f, "pages": "all", "undo": {"back": src, "was": was}}
    elif "back" in u:
        if (ROOT / f).exists():
            raise No("There is a page with this address again.")
        write(f, u["back"])
        if u.get("was"):
            m = load_menu(); put_in_menu(m, f, u["was"]); save_menu(m)
        r = {"p": f, "pages": "all", "undo": {"remove": f}}
    else:
        page_file(f); src = read(f); new = u["new"]
        spots = [m.start() for m in re.finditer(re.escape(new), src)] if new else [m.end() for m in re.finditer(re.escape(u["ctx"]), src)] if u["ctx"].strip() else [u["at"]]
        if not spots:
            raise No("This part of the page has changed again since then, so the old text can't be put back by itself. The old text is shown with the change.")
        near = min(spots, key=lambda x: (not src[:x].endswith(u["ctx"]), abs(x - u["at"])))
        src2 = src[:near] + u["old"] + src[near + len(new):]
        write(f, src2)
        r = {"p": f, "pages": [f], "undo": diff(f, src, src2)}
    e["undone"] = 1
    return dict(r, say="Undone: " + re.sub(r"^Undone: ", "", e["say"]))


def short(t, n=60):
    t = re.sub(r"\s+", " ", re.sub(r"\]\([^)]*\)|[\[*#]", "", str(t))).strip()
    return t if len(t) <= n else t[:n - 1].rstrip() + "…"


# ---------- running ----------
def load_log(what="changes"):
    try:
        return json.loads(LOG.read_text(encoding="utf-8"))[what]
    except (OSError, ValueError, KeyError):
        return {}


def save_log(log, still=(), rules=None):
    """still: changes that are in the database yet. They stay in the list, or the robot would make them twice."""
    keys = sorted(log, key=lambda k: log[k]["at"])
    keys = [k for k in keys[:-KEEP] if k in still] + keys[-KEEP:]
    out = {k: dict(log[k]) for k in keys}
    for k in keys[:-60]:                                        # the older ones keep their line, not the old text
        out[k].pop("undo", None)
    put(LOG.relative_to(ROOT), {"changes": out, "rules": load_log("rules") if rules is None else rules})


def put(rel, data):
    for base in (ROOT, ROOT / "docs"):
        f = base / rel; f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def lists():
    """What the admin app shows: every page, the menu, and the words of each page."""
    menu, all_, info = load_menu(), files(), []
    srcs = {f: read(f) for f in all_}
    for d in (ROOT / "data" / "page-text", ROOT / "docs" / "data" / "page-text"):
        if d.exists():
            for x in d.glob("*.json"):
                if x.stem.replace("__", "/") + ".qmd" not in all_:
                    x.unlink()
    # which pages does each page link to?
    points = {g: {os.path.normpath(os.path.join(os.path.dirname(g), m[1])) + ".qmd" for m in re.finditer(r"[\"'(]((?:\.\./|\./)?[\w/-]+)\.(?:qmd|html)\b", srcs[g])} for g in all_}
    foot = re.findall(r"href: (\S+\.qmd)", (ROOT / "_quarto.yml").read_text(encoding="utf-8").split("page-footer:")[-1])
    for f in all_:
        if f in NOT_LISTED:
            continue
        src, h = srcs[f], head(srcs[f])
        by = [head(srcs[g]).get("title") or g for g in all_ if g != f and g not in NOT_LISTED and g != "admin.qmd" and f in points[g]]
        edit = f != "admin.qmd" and f not in NOT_BUILT_HERE
        bs = blocks(src, f) if edit else []
        info.append({"f": f, "u": f[:-4] + ".html", "t": h.get("title") or f, "d": h.get("description") or "", "hid": h.get("draft") is True,
                     "kind": "guide" if "/" in f else "tool" if f in TOOLS else "page", "n": sum(b["k"] != "-" for b in bs), "by": by, "foot": f in foot,
                     "keep": NEVER_HIDE.get(f, "") or ("a page the robot can't rebuild" if f in NOT_BUILT_HERE else ""), "edit": edit})
        if edit:
            put(f"data/page-text/{f[:-4].replace('/', '__')}.json", {"f": f, "blocks": [{k: b[k] for k in ("k", "lab", "lv", "t", "say") if b.get(k) not in (None, "")} for b in bs]})
    put("data/pages.json", {"pages": info, "menu": menu["left"], "right": menu["right"], "vars": variables(), "other": OTHER})


GONE = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Page not available | Epinava</title><link rel="icon" href="{up}images/epinava-mark.svg">
<style>body{{font:1.05rem/1.6 system-ui,sans-serif;color:#1c2624;background:#f3f7f5;margin:0;display:grid;min-height:100vh;place-items:center;text-align:center}}main{{padding:2rem;max-width:32rem}}img{{width:210px;max-width:70%}}h1{{font-size:1.5rem;color:#0b2f2a}}a{{color:#0e6b61;font-weight:600}}</style></head>
<body><main><img src="{up}images/epinava-logo.svg" alt="Epinava"><h1>This page isn't available right now</h1><p>It may come back later. You can go to the <a href="{up}index.html">home page</a> or <a href="{up}contact.html">contact us</a>.</p></main></body></html>
"""


def finish():
    docs = ROOT / "docs"
    for f in files():
        if hidden(read(f)):
            (docs / (f[:-4] + ".html")).write_text(GONE.format(up="../" if "/" in f else ""), encoding="utf-8")
    # the R page isn't rebuilt here: give it the same menu as the other pages
    r, about = docs / "ai_with_r.html", docs / "about.html"
    if r.exists() and about.exists() and not hidden(read("ai_with_r.qmd")):
        rx = re.compile(r'<nav class="navbar[^>]*>.*?</nav>', re.S)
        a, t = rx.search(about.read_text(encoding="utf-8")), r.read_text(encoding="utf-8")
        if a and rx.search(t):
            nav = re.sub(r' active"( aria-current="page")?', '"', a[0]).replace(' aria-current="page"', "")
            r.write_text(rx.sub(lambda m: nav, t, count=1), encoding="utf-8")
    if not LOG.exists():
        save_log({})
    lists()


def build(pages):
    names = [f for f in files() if f not in NOT_BUILT_HERE] if pages == "all" else [f for f in pages if (ROOT / f).exists() and f not in NOT_BUILT_HERE]
    for f in names:
        print("==", f, flush=True)
        if subprocess.run(["quarto", "render", f], cwd=ROOT, stdout=subprocess.DEVNULL if len(names) > 1 else None).returncode:
            return False
    return True


def waiting(changes, log, most=60):
    return sorted(((k, c) for k, c in (changes or {}).items() if isinstance(c, dict) and re.fullmatch(r"[a-z0-9]{6,30}", k) and k not in log), key=lambda x: str(x[1].get("at", "")))[:most]


def run(changes, render=build, now=None):
    log, pages = load_log(), []
    todo = waiting(changes, log)
    now = now or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    before = json.dumps(log)
    for k, c in todo:
        e = {"t": str(c.get("t", ""))[:10], "at": now, "asked": str(c.get("at", ""))[:30]}
        was = {f: read(f) for f in files() + ["_menu.yml"]}
        try:
            r = make(c, log)
            pages = "all" if "all" in (pages, r["pages"]) else pages + r["pages"]
            e.update(s="done", p=r["p"], say=r["say"], undo=r["undo"], **({"was": r["was"]} if r.get("was") else {}))
        except No as x:
            e.update(s="no", p=str(c.get("p") or "")[:80], say=str(x))
        except Exception as x:                                  # something unexpected: put everything back and say so
            print("::warning::", type(x).__name__, x)
            e.update(s="no", p=str(c.get("p") or "")[:80], say="This change could not be read, so nothing was changed.")
        if e["s"] == "no":
            for f in set(files()) - set(was):
                (ROOT / f).unlink()
            for f, t in was.items():
                if not (ROOT / f).exists() or read(f) != t:
                    write(f, t)
        log[k] = e
        print(e["s"], e["t"], e["p"], "|", e["say"])
    if pages and not render(pages):
        subprocess.run(["git", "checkout", "-q", "--", "."], cwd=ROOT); subprocess.run(["git", "clean", "-fdq", "--", "*.qmd", "docs"], cwd=ROOT)
        log = json.loads(before)
        for k, c in todo:
            log[k] = {"t": str(c.get("t", ""))[:10], "at": now, "asked": str(c.get("at", ""))[:30], "s": "no", "p": str(c.get("p") or "")[:80], "say": "The website could not be rebuilt with this change, so nothing was changed. Please ask Claude to look at it."}
    save_log(log, changes)
    finish()
    return log


def guard(api, token, project, sleep=time.sleep):
    """May page changes be made? (True, "", mark of the rules) only when the live rules let nobody but the owner save them."""
    try:
        got = site_rules.live(api, token, project)
    except urllib.error.HTTPError as e:
        return False, "closed" if e.code in (401, 403) else "unclear", ""
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        return False, "unclear", ""
    if not got:
        return False, "unclear", ""
    text, name, at = got
    ok, why = site_rules.only_owner(text)
    if ok:                                                      # new rules need up to a minute before they hold everywhere
        age = (datetime.now(timezone.utc) - datetime.strptime(at[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc)).total_seconds()
        if age < 120:
            sleep(120 - max(0, age))
    return ok, why, hashlib.sha256(f"{name} {at}".encode()).hexdigest()[:16]


def ready(changes, ok, rules, now=None):
    """What to do with the waiting changes: ("off" | "run" | "note" | "", how many wait). Changes that were saved under
    other rules than the ones checked are never made, because someone else may have saved them then."""
    log = load_log(); todo = waiting(changes, log)
    if not ok:
        return "off", len(todo)
    if rules == load_log("rules"):
        return ("run" if todo else ""), len(todo)
    now = now or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    for k, c in waiting(changes, log, None):
        log[k] = {"t": str(c.get("t", ""))[:10], "at": now, "asked": str(c.get("at", ""))[:30], "s": "no", "p": str(c.get("p") or "")[:80],
                  "say": "This was saved before the robot had checked your database rules. If you made this change, please save it again."}
    save_log(log, changes, rules)
    return "note", len(todo)


def fetch(target):
    """Check the rules, then read the waiting changes. Both need the service account."""
    import admin_notify
    import decisions
    raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT", "").strip()
    token, project = admin_notify.firestore_token()
    got, state, n = {}, "off", 0
    if not token:
        print("::warning::FIREBASE_SERVICE_ACCOUNT is not set, so page changes are off")
    else:
        from google.auth.transport.requests import Request
        from google.oauth2 import service_account
        cred = service_account.Credentials.from_service_account_info(json.loads(raw), scopes=["https://www.googleapis.com/auth/firebase.readonly"])
        cred.refresh(Request())
        ok, why, rules = guard(admin_notify.api, cred.token, project)
        base = f"https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents/site/"
        if ok:
            try:
                got = decisions._value(admin_notify.api(token, "GET", base + "pages").get("fields", {}).get("changes", {})) or {}
            except urllib.error.HTTPError as e:
                if e.code != 404:                               # 404: the owner has not made a change yet
                    raise
        state, n = ready(got, ok, rules)
        # the reason goes to the owner through the database: this log and the website are public
        admin_notify.api(token, "PATCH", base + "check", {"fields": {"ok": {"booleanValue": ok}, "say": {"stringValue": site_rules.SAY.get(why, "")},
                         "at": {"stringValue": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}}})
    Path(target).write_text(json.dumps(got if state == "run" else {}, ensure_ascii=False), encoding="utf-8")
    print("Page changes are off. The Website part of the admin page says why." if state == "off" else f"{n if state == 'run' else 0} page change(s) to make")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"state={state}\n")


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else ""
    if what == "fetch":
        fetch(sys.argv[2])
    elif what == "run":
        run(json.loads(Path(sys.argv[2]).read_text(encoding="utf-8")))
    elif what == "finish":
        finish()
    else:
        sys.exit(__doc__)
