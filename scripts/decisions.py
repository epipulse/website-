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


def load():
    """Return {id: decision}. Empty if Firebase is not set up or cannot be reached."""
    return _load_doc("decisions")


def load_added():
    """Items added by hand in the admin app: {id: {k, title, url, org, type, ...}}."""
    return _load_doc("added")


def load_extra(field):
    """Other lists kept beside the added items: "pairs" (same call or not), "sources" (pages to check), "ai" (answers from the laptop)."""
    return _load_doc("added", field)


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
