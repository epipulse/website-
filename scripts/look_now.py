"""The AI reads a look-up page only when someone presses "Look up with AI" in the admin app
(admin.html > Look-ups), the same day, and a page at most once a day.

  python scripts/look_now.py --check   says whether anything is asked (GitHub output "todo=true")
  python scripts/look_now.py           reads the pages, adds what it finds as cards waiting for review,
                                       and writes data/look_results.json for the admin app

A request is looks.<id>.ask (time) in Firebase; it is done when data/look_results.json holds the same time.
Nothing found here is shown to readers before a person keeps the card.
"""

import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import decisions  # noqa: E402
import fetch_sources  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RESULTS = [ROOT / "data" / "look_results.json", ROOT / "docs" / "data" / "look_results.json"]
MOST = 12                     # look-ups in one run
RETRY = 3                     # when the AI is not available


def load(path, empty):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return empty


def asked(results, answers):
    rows = {x["id"]: x for x in load(ROOT / "data" / "lookups.json", [])}
    for i, x in (decisions.load_extra("looks") or {}).items():
        if isinstance(x, dict):
            rows[i] = {**rows.get(i, {}), **x, "id": i}
    jobs = decisions.load_extra("jobs") in ("team", "live")

    def waiting(x):
        r = results.get(x["id"], {})
        return x.get("ask") and not x.get("gone") and str(x.get("url", "")).startswith("https://") and (jobs or x.get("kind") != "jobs") \
            and (r.get("ask") != x["ask"] or r.get("s") == "later" and (r.get("tries", 1) < RETRY or r.get("mark") in answers))
    return [x for x in rows.values() if waiting(x)], jobs


def main(check=False):
    results = load(RESULTS[0], {})
    answers = decisions.load_extra("ai") or {}
    todo, jobs = asked(results, answers)
    print(f"{len(todo)} look-ups asked for")
    todo = todo[:MOST]
    print("today:", ", ".join(x["name"] for x in todo) or "nothing")
    if check:
        if os.environ.get("GITHUB_OUTPUT"):
            with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
                f.write(f"todo={'true' if todo else 'false'}\n")
        return
    if not todo:
        return
    state = load(fetch_sources.STATE, {})
    now = datetime.now(timezone.utc).isoformat(timespec="minutes")
    waiting = load(ROOT / "data" / "ai_waiting.json", {}).get("pages", [])
    for x in todo:
        old = results.get(x["id"], {})
        r = fetch_sources.look(x, state, now, answers)
        waiting = [p for p in waiting if p.get("look") != x["id"]]
        if r.get("wait"):                              # left for the laptop (laptop-ai.js)
            waiting.append(r["wait"])
            r["mark"] = r.pop("wait")["id"]
        results[x["id"]] = {**r, "ask": x.get("ask", ""), "at": now, "tries": old.get("tries", 0) + 1 if old.get("ask") == x.get("ask") and old.get("s") == "later" else 1}
        print(x["name"], r.get("s"), r.get("n", ""), r.get("note", ""))
    fetch_sources.STATE.write_text(json.dumps(state, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    import fetch_opportunities
    fetch_opportunities.main(apply_only=True, more=fetch_sources.look_calls(state, jobs, datetime.now(timezone.utc).date().isoformat()))
    for f in RESULTS:
        f.with_name("ai_waiting.json").write_text(json.dumps({"pages": waiting}, ensure_ascii=False, indent=1), encoding="utf-8")
        f.write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main("--check" in sys.argv)
