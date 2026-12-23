"""Find the organiser's own page behind a news headline.

Google News is only a hint. For each headline the article is opened, its links to other sites are
followed (at most four), and a page is accepted only if its own title and headings are about the same
call: most of the telling words, the same year, and not a news or listing site. An address is never guessed.
Found pages are remembered in data/original_links.json (also filled in by hand). Headlines with no
confirmed page are marked "unconfirmed": only the admin sees them, with a box for the right link.
"""

import json
import re
import time
from datetime import date
from pathlib import Path

import pages
from decisions import key_id
from dedupe import words, years

ROOT = Path(__file__).resolve().parent.parent
FILE = ROOT / "data" / "original_links.json"
MAX_TRIES = 3
NEWS = re.compile(r"(news|times|express|herald|tribune|today|daily|post|media|journalist|blog|substack|medium|wikipedia|google|bing|yahoo|facebook|twitter|linkedin|instagram|youtube|whatsapp|telegram|"
                  r"fundsforngos|globalsouthopportunities|opportunit|scholarship|careers360|ndtv|livemint|youthop|afterschool|devex|csrbox|doubleclick|adservice|wordpress\.org|gravatar)", re.I)
OFFICIAL = re.compile(r"(\.gov|\.edu|\.int|\.mil)$|\.(gov|ac|edu|nic|res)\.[a-z]{2}$|\.nih\.gov$", re.I)


def about_same(title, page_title):
    """Is this page about that headline? (name and year; the organiser's address was checked before)"""
    t, p = words(title), words(page_title)
    both = t & p
    ys, yp = years(title), years(page_title)
    if ys and yp and not ys & yp:
        return False
    return len(both) >= 2 and len(both) / max(1, min(len(t), 6)) >= 0.5


def find(item, real_url):
    """(address, evidence) or ("", reason)."""
    article = real_url(item["url"]) or ""
    if not article:
        return "", "the news link could not be opened"
    page, final = pages.get(article)
    if OFFICIAL.search(pages.host(final)) and about_same(item["title"], pages.title_text(page)):
        return final.split("#")[0], "published by the organiser"
    _, links = pages.readable(page, final)
    tried = []
    for url in links:
        h = pages.host(url)
        if pages.site(url) == pages.site(final) or NEWS.search(h) or not url.startswith("https://") or re.search(r"\.(pdf|docx?|jpe?g|png)(\?|$)", url, re.I) or url in tried:
            continue
        if len(tried) == 4:
            break
        tried.append(url)
        try:
            target, at = pages.get(url)
        except Exception:
            continue
        if at.startswith("https://") and about_same(item["title"], pages.title_text(target)):
            return at.split("#")[0], "linked from the article; the page has the same name"
    return "", "no page of the organiser was confirmed" if tried else "the article has no link to the organiser"


def resolve(items, minutes=5, real_url=None):
    """Replace news links by the organiser's page, or mark the item unconfirmed."""
    if real_url is None:
        from summarise_news import real_url
    known = json.loads(FILE.read_text(encoding="utf-8")) if FILE.exists() else {}
    stop = time.time() + 60 * minutes
    today = date.today().isoformat()
    for it in items:
        id_ = key_id("opportunity", it["title"])
        k = known.get(id_) or {}
        if not k.get("url") and k.get("tries", 0) < MAX_TRIES and k.get("last") != today and time.time() < stop:
            try:
                url, why = find(it, real_url)
            except Exception as e:
                url, why = "", f"the page could not be read ({type(e).__name__})"
            k = {"title": it["title"][:120], "url": url, "why": why, "tries": k.get("tries", 0) + 1, "last": today}
            known[id_] = k
        apply(it, k)
    seen = {key_id("opportunity", x["title"]) for x in items}
    for id_ in [i for i, k in known.items() if i not in seen and str(k.get("last", "")) and (date.today() - date.fromisoformat(k["last"])).days > 90]:
        known.pop(id_)
    FILE.write_text(json.dumps(known, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return items


def apply(it, k):
    if k.get("url"):
        it["news_url"], it["url"], it["original"] = it["url"], k["url"], True
        for f, name in (("org", "org"), ("closing", "deadline_date"), ("event_start", "event_start"), ("event_end", "event_end"), ("abstracts", "abstract_date"), ("amount", "amount"),
                        ("open_to", "open_to"), ("open_countries", "open_countries"), ("place", "place")):
            if k.get(f):
                it[name] = k[f]
    else:
        it["unconfirmed"], it["why"] = True, k.get("why", "not looked up yet")
    it["hold"] = True
