"""Admin notifications for the swipe app (admin.html), posted as GitHub issue comments
(GitHub emails them to the repository owner and shows them in the GitHub mobile app).

  python scripts/admin_notify.py daily    page-wise summary of cards waiting for review
  python scripts/admin_notify.py reports  new reader reports ("Report a mistake"), sent hourly

Reader reports are private in Firebase; reading them needs the FIREBASE_SERVICE_ACCOUNT
secret (a service-account key in JSON). Without it, the daily summary still works but
leaves reports out. Report details and e-mail addresses are never posted to GitHub:
the comment only says which page, and links to the admin app.
Writes the comment text to the file in NOTICE_FILE; the workflow posts it.
"""

import json
import os
import re
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import decisions  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
JOB_TYPES = ("Job / post", "Postdoctoral fellowship")
EVENT_RX = re.compile(r"conference|webinar|workshop|training|course", re.I)


def admin_url():
    repo = os.environ.get("GITHUB_REPOSITORY", "epipulse/website-")
    owner, name = repo.split("/", 1)
    return f"https://{owner}.github.io/{name}/admin.html"


def firestore_token():
    raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT", "").strip()
    if not raw:
        return None, None
    from google.oauth2 import service_account  # installed by the workflow
    from google.auth.transport.requests import Request
    info = json.loads(raw)
    cred = service_account.Credentials.from_service_account_info(
        info, scopes=["https://www.googleapis.com/auth/datastore"])
    cred.refresh(Request())
    return cred.token, info["project_id"]


def api(token, method, url, body=None):
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"{}")


def new_reports(token, project, only_unnotified):
    base = f"https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents"
    where = {"fieldFilter": {"field": {"fieldPath": "status"}, "op": "EQUAL", "value": {"stringValue": "new"}}}
    rows = api(token, "POST", base + ":runQuery",
               {"structuredQuery": {"from": [{"collectionId": "reports"}], "where": where, "limit": 200}})
    out = []
    for row in rows:
        d = row.get("document")
        if not d:
            continue
        f = {k: decisions._value(v) for k, v in d.get("fields", {}).items()}
        if only_unnotified and f.get("notified"):
            continue
        out.append((d["name"], f))
    return out


def pending_people(token, project):
    """Volunteers who signed in and wait for the admin to assign them work."""
    base = f"https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents"
    where = {"fieldFilter": {"field": {"fieldPath": "role"}, "op": "EQUAL", "value": {"stringValue": "pending"}}}
    rows = api(token, "POST", base + ":runQuery",
               {"structuredQuery": {"from": [{"collectionId": "people"}], "where": where, "limit": 100}})
    return sum(1 for r in rows if r.get("document"))


def mark_notified(token, name):
    api(token, "PATCH", f"https://firestore.googleapis.com/v1/{name}?updateMask.fieldPaths=notified",
        {"fields": {"notified": {"booleanValue": True}}})


def lookups_due():
    """Pages that a person should look at today (data/lookups.json with the admin's changes)."""
    from datetime import datetime, timedelta, timezone
    today = (datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)).date().isoformat()
    rows = {x["id"]: x for x in json.loads((ROOT / "data" / "lookups.json").read_text(encoding="utf-8"))}
    for i, x in (decisions.load_extra("looks") or {}).items():
        if isinstance(x, dict):
            rows[i] = {**rows.get(i, {}), **x, "id": i}
    jobs = decisions.load_extra("jobs") in ("team", "live")
    try:
        read = json.loads((ROOT / "data" / "look_results.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        read = {}

    def by_ai(x):              # the AI could read the page after it became due (same rule as lookups.js)
        r = read.get(x.get("id")) or {}
        return r.get("s") == "ok" and not (x.get("known") and not x.get("last")) and str(r.get("at", ""))[:10] >= str(x.get("next") or "")
    return sum(1 for x in rows.values() if x.get("name") and not by_ai(x) and not x.get("gone") and (jobs or x.get("kind") != "jobs") and str(x.get("next") or "") <= today)


def pending_counts():
    D = decisions.load()
    news = json.loads((ROOT / "data" / "news.json").read_text(encoding="utf-8")).get("items", [])
    opp = json.loads((ROOT / "data" / "opportunities.json").read_text(encoding="utf-8")).get("latest", [])
    known = {decisions.key_id("opportunity", x["title"]) for x in opp}      # plus the calls from an imported list
    opp += [x for i, x in decisions.load_added().items() if isinstance(x, dict) and x.get("hold") and x.get("title") and i not in known]
    todo = lambda kind, xs: [x for x in xs if decisions.key_id(kind, x["title"]) not in D]
    unsure = sum(1 for d in D.values() if isinstance(d, dict) and d.get("s") == "unsure")
    return {
        "Not sure (volunteers asked you to decide)": unsure,
        "News": len(todo("news", news)),
        "Funding calls": len(todo("opportunity", [x for x in opp if not EVENT_RX.search(x.get("type", "")) and x.get("type") not in JOB_TYPES])),
        "Conferences & workshops": len(todo("opportunity", [x for x in opp if EVENT_RX.search(x.get("type", ""))])),
        "Jobs & postdocs": len(todo("opportunity", [x for x in opp if x.get("type") in JOB_TYPES])),
        "Pages to look up": lookups_due(),
    }, bool(D)


def main(mode):
    out = Path(os.environ.get("NOTICE_FILE", "notice.md"))
    try:
        token, project = firestore_token()
    except Exception as e:
        print(f"could not sign in with the service account: {e}")
        token = project = None
    lines = []
    if mode == "daily":
        counts, connected = pending_counts()
        waiting = {k: v for k, v in counts.items() if v}
        reports = len(new_reports(token, project, False)) if token else None
        requests = pending_people(token, project) if token else 0
        if waiting or reports or requests:
            lines.append(f"**Cards waiting for review today** ([open the admin app]({admin_url()})):\n")
            for page, n in counts.items():
                lines.append(f"- {page}: **{n}**")
            if reports is not None:
                lines.append(f"- Reader reports: **{reports}**")
            else:
                lines.append("- Reader reports: not checked (add the FIREBASE_SERVICE_ACCOUNT secret)")
            if requests:
                lines.append(f"- New volunteers waiting for you to assign work: **{requests}** (under People)")
    else:
        if not token:
            print("no service account: reader reports are not checked")
            out.write_text("", encoding="utf-8")
            return
        fresh = new_reports(token, project, True)
        if fresh:
            lines.append(f"**{len(fresh)} new reader report{'s' if len(fresh) > 1 else ''}** "
                         f"([read and act on them in the admin app]({admin_url()}#reports)):\n")
            for _, f in fresh:
                page = str(f.get("page", ""))[:200]
                lines.append(f"- {str(f.get('reason', 'Report'))[:60]} on `{page}`")
            for name, _ in fresh:
                mark_notified(token, name)
    out.write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines) or "nothing to report")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "daily")
