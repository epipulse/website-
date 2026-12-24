"""Can only the owner save page changes? Reads the live Firestore rules and says yes only when it is certain.

Firestore rules only ever add access, so the owner's own rule for site/ is not enough: a wider line elsewhere,
such as match /{document=**}, would let others in too. So every block that covers site/ is looked at, and anything
this file doesn't understand counts as no. site_pages.py makes no page change without a yes.
"""

import re

OWNER_IF = re.compile(r"request\.auth!=null&&request\.auth\.token\.email==(['\"])[^'\"\s@]+@[^'\"\s@]+\1&&request\.auth\.token\.email_verified==true")
SEG = r"/(?:\{\s*\w+\s*(?:=\s*\*{1,2}\s*)?\}|[\w.%-]+)"
MATCH = re.compile(rf"match\s+((?:{SEG})+)\s*\{{")
ALLOW = re.compile(r"allow\s+([a-z]+(?:\s*,\s*[a-z]+)*)\s*(?::\s*if\s+([^;]+))?;")
WRITES = {"write", "create", "update", "delete"}
READS = {"read", "get", "list"}


class Unclear(ValueError):
    pass


def bare(text):
    """The rules without comments; quoted words are kept as they are."""
    out, i = [], 0
    while i < len(text):
        c, two = text[i], text[i:i + 2]
        if c in "'\"":
            j = i + 1
            while j < len(text) and text[j] != c:
                j += 2 if text[j] == "\\" else 1
            if j >= len(text) or re.search(r"[;{}\\\n]", text[i:j]):
                raise Unclear("quotes")
            out.append(text[i:j + 1]); i = j + 1
        elif two == "//":
            i = text.find("\n", i); i = len(text) if i < 0 else i
        elif two == "/*":
            j = text.find("*/", i + 2)
            if j < 0:
                raise Unclear("comment")
            out.append(" "); i = j + 2
        else:
            out.append(c); i += 1
    return "".join(out)


def close(t, i):
    """The place after the bracket that closes the one opened just before i."""
    n = 1
    while i < len(t):
        n += {"{": 1, "}": -1}.get(t[i], 0); i += 1
        if not n:
            return i
    raise Unclear("brackets")


def walk(t, path=()):
    """Every allow line with the full path it stands under."""
    i, found = 0, []
    while True:
        while i < len(t) and t[i].isspace():
            i += 1
        if i == len(t):
            return found
        if m := re.compile(r"rules_version\s*=\s*(['\"])\d\1\s*;?").match(t, i):
            i = m.end()
        elif m := re.compile(r"service\s+([\w.]+)\s*\{").match(t, i):
            i = close(t, m.end())
            if m[1] == "cloud.firestore":
                found += walk(t[m.end():i - 1], path)
        elif m := re.compile(r"function\s+\w+\s*\([^(){}]*\)\s*\{").match(t, i):
            i = close(t, m.end())
        elif m := MATCH.match(t, i):
            i = close(t, m.end())
            found += walk(t[m.end():i - 1], path + tuple(re.sub(r"\s", "", s) for s in re.findall(SEG, m[1])))
        elif m := ALLOW.match(t, i):
            how = {x.strip() for x in m[1].split(",")}
            if how - WRITES - READS:
                raise Unclear("allow")
            found.append((path, how, re.sub(r"\s", "", m[2] or "true"))); i = m.end()
        else:
            raise Unclear("line")


def covers(path, doc):
    """Can this path stand for this document? {x=**} stands for any number of steps."""
    if not path:
        return not doc
    p = path[0][1:]
    if re.fullmatch(r"\{\w+=\*\*\}", p):
        return any(covers(path[1:], doc[n:]) for n in range(len(doc) + 1))
    return bool(doc) and (p.startswith("{") or p == doc[0] or doc[0] is None) and covers(path[1:], doc[1:])


def only_owner(text):
    """(True, "") when nobody but one named address can write under site/. Otherwise (False, why)."""
    try:
        lines = walk(bare(text))
    except (Unclear, RecursionError):
        return False, "unclear"
    mine = 0
    for path, how, cond in lines:
        if not how & WRITES or cond == "false":
            continue
        # None: any name. Also what lies deeper than site/x, so that no wide line is missed.
        if not any(covers(path, ("databases", "(default)", "documents", "site", None) + deep) for deep in ((), (None, None))):
            continue
        if len(path) == 5 and path[-2] == "/site" and re.fullmatch(r"/\{\w+\}", path[-1]) and OWNER_IF.fullmatch(cond):
            mine += 1
        else:
            return False, "wider"
    return (True, "") if mine == 1 else (False, "missing" if not mine else "wider")


SAY = {
    "missing": "The new lines are not in your database rules yet. Paste them, press Publish there, and check again.",
    "wider": "Another line in your database rules also lets someone save page changes. Don't change it yourself: copy your rules to Claude.",
    "unclear": "The robot could not read your database rules with certainty. Copy your rules to Claude.",
    "closed": "The robot is not allowed to look at your database rules, so it can't tell who else could change your pages. Tell Claude.",
}


def live(api, token, project):
    """The rules in force now: (text, name, when they were published). Needs a token that may read Firebase."""
    base, page, got = f"https://firebaserules.googleapis.com/v1/projects/{project}/releases", "", []
    while True:
        r = api(token, "GET", base + "?pageSize=100" + (f"&pageToken={page}" if page else ""))
        got += r.get("releases", []); page = r.get("nextPageToken")
        if not page:
            break
    mine = [x for x in got if x["name"].split("/releases/")[-1].split("/")[0] == "cloud.firestore"]
    if len(mine) != 1:                                              # none, or rules for more than one database
        return None
    files = api(token, "GET", f"https://firebaserules.googleapis.com/v1/{mine[0]['rulesetName']}")["source"]["files"]
    return (files[0]["content"], mine[0]["rulesetName"], mine[0]["updateTime"]) if len(files) == 1 else None
