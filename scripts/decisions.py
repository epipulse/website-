"""Read the admin decisions saved by the swipe app (admin.html) in Firebase.

All decisions live in one Firestore document, public/decisions, field "items":
  { "<id>": {"k": "news" | "opportunity", "s": "approved" | "hidden" | "pinned",
             "d": "YYYY-MM-DD" (closing date, optional), "r": true (open / rolling), "t": "title"} }
The id comes from the item's title (see key_id), computed the same way in site-decisions.js.
Reading needs only the public web settings in firebase-config.json; writing is limited
to the admin accounts by the Firestore rules.
"""

import json
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "firebase-config.json"


def key_id(kind, title):
    """Same as keyId() in site-decisions.js: djb2 hash of the simplified title."""
    s = re.sub(r"[^a-z0-9]", "", title.lower())[:80]
    h = 5381
    for ch in s:
        h = ((h << 5) + h + ord(ch)) & 0xFFFFFFFF
    return kind[0] + format(h, "x")


def _value(v):
    if "stringValue" in v:
        return v["stringValue"]
    if "booleanValue" in v:
        return v["booleanValue"]
    if "integerValue" in v:
        return int(v["integerValue"])
    if "doubleValue" in v:
        return v["doubleValue"]
    if "timestampValue" in v:
        return v["timestampValue"]
    if "arrayValue" in v:
        return [_value(x) for x in v["arrayValue"].get("values", [])]
    if "mapValue" in v:
        return {k: _value(x) for k, x in v["mapValue"].get("fields", {}).items()}
    return None


SHEET = ROOT / "data" / "sheet.json"     # {"site_api": "<Epinava Site web app /exec address>"}; empty: Firebase only


def _when(d):
    """A decision's time as an ISO string (Firebase gives a timestamp string, the Sheet an ISO string)."""
    return str((d or {}).get("at") or "")


def _sheet(what):
    try:
        url = json.loads(SHEET.read_text(encoding="utf-8")).get("site_api", "")
    except (OSError, ValueError):
        return {}
    if not url.startswith("https://script.google.com/"):
        return {}
    try:
        with urllib.request.urlopen(f"{url}?a={what}", timeout=60) as r:
            out = json.loads(r.read())
        return out if out.get("ok") else {}
    except Exception as e:  # the Sheet is a second copy: carry on with Firebase alone
        print(f"sheet {what} not loaded: {e}")
        return {}


_merged = None


def load():
    """Return {id: decision}: Firebase (recent) and the Sheet (the record, which keeps older ones after the
    website has cleared them). For the same card the newer decision wins, so an owner change in the Sheet counts."""
    global _merged
    if _merged is None:
        fire, sheet = _load_doc("decisions"), (_sheet("decisions").get("items") or {})
        _merged = dict(sheet)
        for id_, d in fire.items():
            if id_ not in _merged or _when(d) >= _when(_merged[id_]):
                _merged[id_] = d
    return _merged


def sheet_lists():
    """The Sources and Standing calls tabs of the Sheet: {"sources": {id: {...}}, "standing": [...]}."""
    return _sheet("lists")


def load_added():
    """Items added by hand in the admin app: {id: {k, title, url, org, type, ...}}."""
    return _load_doc("added")


def load_extra(field):
    """Other lists kept beside the added items: "pairs" (same call or not), "sources" (pages to check), "ai" (answers from the laptop).
    For "sources" the Sheet's Sources tab comes first, then changes made in the admin app."""
    got = _load_doc("added", field)
    if field == "ai":         # answers from the laptop's program (local-ai/check_cards.py), pushed as data/laptop_checks.json
        try:
            laptop = json.loads((ROOT / "data" / "laptop_checks.json").read_text(encoding="utf-8")).get("answers") or {}
        except (OSError, ValueError):
            laptop = {}
        return {**laptop, **(got or {})}
    if field == "sources":
        sheet = (sheet_lists().get("sources") or {})
        return {**sheet, **(got or {})}
    return got


def bake(paths):
    """Write data/decisions.json: the decisions for the cards in today's files, so the website still knows them
    after they leave Firebase (it keeps only recent ones; the Sheet keeps all)."""
    D, keep = load(), {}
    try:      # if Firebase or the Sheet could not be reached today, yesterday's copy still counts
        before = json.loads((ROOT / "data" / "decisions.json").read_text(encoding="utf-8")).get("items", {})
    except (OSError, ValueError):
        before = {}
    D = {**before, **D}
    for p in paths:
        try:
            items = json.loads((ROOT / p).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        items = items.get("items", []) if isinstance(items, dict) else items
        for x in items:
            if not isinstance(x, dict) or not x.get("title"):
                continue
            for kind in ("news", "opportunity"):
                id_ = key_id(kind, x["title"])
                if id_ in D:
                    keep[id_] = {k: v for k, v in D[id_].items() if k not in ("by",)}
    for id_, x in load_added().items():
        if id_ in D:
            keep[id_] = {k: v for k, v in D[id_].items() if k not in ("by",)}
    body = json.dumps({"items": keep}, ensure_ascii=False, separators=(",", ":"))
    for out in ("data/decisions.json", "docs/data/decisions.json"):
        (ROOT / out).parent.mkdir(parents=True, exist_ok=True)
        (ROOT / out).write_text(body, encoding="utf-8")
    return len(keep)



def _load_doc(name, field="items"):
    try:
        cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    if not cfg.get("projectId") or not cfg.get("apiKey"):
        return {}
    url = (f"https://firestore.googleapis.com/v1/projects/{cfg['projectId']}"
           f"/databases/(default)/documents/public/{name}?key={cfg['apiKey']}")
    try:
        with urllib.request.urlopen(urllib.request.Request(url), timeout=30) as r:
            doc = json.loads(r.read())
    except Exception as e:  # not created yet (404) or offline: carry on without decisions
        print(f"admin {name} not loaded: {e}")
        return {}
    return _value(doc.get("fields", {}).get(field, {})) or {}


def bake_awards():
    """data/awards.json: the award limits from the certificates Sheet (Levels tab), the only place they are set."""
    try:
        url = json.loads(SHEET.read_text(encoding="utf-8")).get("certificates_api", "")
    except (OSError, ValueError):
        url = ""
    if not url.startswith("https://script.google.com/"):
        return False
    try:
        with urllib.request.urlopen(f"{url}?a=levels", timeout=60) as r:
            got = json.loads(r.read())
        aw = got.get("awards") or {}
        ok = isinstance(aw.get("min"), int) and all(isinstance(aw.get(k), list) and len(aw[k]) == 3 for k in ("days", "streaks"))
    except Exception as e:
        print(f"award limits not loaded: {e}")
        return False
    if not ok:
        return False
    body = json.dumps({"min": aw["min"], "days": aw["days"], "streaks": aw["streaks"]})
    for out in ("data/awards.json", "docs/data/awards.json"):
        (ROOT / out).write_text(body, encoding="utf-8")
    return True


if __name__ == "__main__":
    print(bake(["data/news.json", "data/opportunities.json"]), "decisions baked")
    print("award limits copied" if bake_awards() else "award limits kept as they were")
