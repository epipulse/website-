"""Add a short AI summary to each news card, written from the article's own text.

Runs after fetch_news.py every morning. For each headline without a summary it
  1. turns a Google News link into the publisher's real address,
  2. reads the article page and keeps its paragraphs,
  3. asks Gemini (10 articles per request) for a bulletin of 3-4 short points from that text only
     (what happened; where and who; the key numbers and dates; what is being done or what comes next),
  4. asks Gemini once which headlines report the same story, so each story shows as one card (news_dupes.py).
Summaries are remembered in data/summary_cache.json so an article is summarised once.
Cards whose page cannot be read (paywall, robot block) stay title-only.
If Gemini or a page fails, the article is tried again on the next days (3 times at most).
The news cards are already saved by then, so a failure here never holds them back.
Makes no new summaries if the GEMINI_API_KEY secret is not set.
"""

import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gemini  # noqa: E402
import news_dupes  # noqa: E402
from decisions import key_id  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
NEWS = [ROOT / "data" / "news.json", ROOT / "docs" / "data" / "news.json"]
CACHE = ROOT / "data" / "summary_cache.json"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
MAX_NEW = 90          # new articles read per day (keeps the run short and polite)
BATCH = 10
MAX_TRIES = 3         # an article that fails is tried again on the next days, at most this often
STYLE = 2             # summaries made before the bulletin style (2 sentences) are redone while nobody has reviewed the card
LIMIT = 400           # characters, like the admin page's summary box
PAUSE = 1.5


def get(url, data=None, headers=None, timeout=20):
    h = {"User-Agent": UA, "Accept-Language": "en-IN,en;q=0.9"}
    h.update(headers or {})
    req = urllib.request.Request(url, data=data, headers=h)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(2_000_000).decode("utf-8", "ignore"), r.geturl()


def real_url(link):
    """Publisher address behind a news.google.com/rss/articles/... link (None if it cannot be found)."""
    if "news.google.com" not in link:
        return link
    gid = link.split("/articles/")[1].split("?")[0]
    page, _ = get(f"https://news.google.com/rss/articles/{gid}")
    sg = re.search(r'data-n-a-sg="([^"]+)"', page)
    ts = re.search(r'data-n-a-ts="([^"]+)"', page)
    if not sg or not ts:
        return None
    inner = ('["garturlreq",[["X","X",["X","X"],null,null,1,1,"US:en",null,1,null,null,null,null,null,0,1],'
             f'"X","X",1,[1,1,1],1,1,null,0,0,null,0],"{gid}",{ts.group(1)},"{sg.group(1)}"]')
    body = "f.req=" + urllib.parse.quote(json.dumps([[["Fbv4je", inner]]]))
    out, _ = get("https://news.google.com/_/DotsSplashUi/data/batchexecute", data=body.encode(),
                 headers={"Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"})
    return json.loads(json.loads(out.split("\n\n")[1])[0][2])[1]


def article_text(url):
    page, _ = get(url)
    page = re.sub(r"(?is)<(script|style|noscript|figure|aside|nav|footer|header)\b.*?</\1>", " ", page)
    paras = []
    for p in re.findall(r"(?is)<p\b[^>]*>(.*?)</p>", page):
        t = html.unescape(re.sub(r"<[^>]+>", " ", p))
        t = re.sub(r"\s+", " ", t).strip()
        if len(t) > 60 and not re.search(r"cookie|subscribe|sign up|newsletter|all rights reserved|©", t, re.I):
            paras.append(t)
    body = " ".join(paras)
    return body[:4000] if len(body) > 400 else ""


def summarise(batch):
    """batch: [(id, title, text)] -> {id: summary}"""
    blocks = "\n\n".join(f"### ARTICLE {i}\nHeadline: {t}\nText: {x}" for i, (_, t, x) in enumerate(batch))
    prompt = (
        "You write news bulletins for a public health news page in India, read by health professionals and "
        "students. For each article below, give 3 or 4 bullet points that together cover the vital facts:\n"
        "1. what happened or was announced;\n2. where, and who is affected or responsible;\n"
        "3. the key numbers, dates and names (cases, deaths, amounts, targets), exactly as the text gives them;\n"
        "4. what is being done, or what happens next (only if the text says).\n"
        "Each point is one plain sentence of at most 18 words, with no bullet symbol. All points together stay "
        "under 330 characters. Use ONLY facts stated in that article's text; no opinions, no advice, no facts "
        "from elsewhere, nothing repeated from another point. If the text is not really about the headline "
        "(e.g. a cookie notice or another story), return an empty list.\n"
        'Reply as JSON: [{"n": <article number>, "points": ["...", "..."]}]\n\n' + blocks)
    out = gemini.text(prompt, as_json=True, temperature=0.2)
    res = {}
    for o in out if isinstance(out, list) else []:
        try:
            pts = o.get("points")
            pts = [pts] if isinstance(pts, str) else pts if isinstance(pts, list) else []
            s = bulletin([str(p) for p in pts])
            if s:
                res[batch[int(o["n"])][0]] = s
        except (KeyError, ValueError, IndexError, AttributeError):
            pass
    return res


def bulletin(points):
    """Points -> '• one\n• two' within LIMIT characters (whole points only)."""
    out = ""
    for p in points:
        p = re.sub(r"^\s*(?:[•\-*–]|\d{1,2}[.)](?!\d))\s*", "", re.sub(r"\s+", " ", p)).strip()
        if not p:
            continue
        line = ("\n" if out else "") + "• " + p
        if len(out) + len(line) > LIMIT:
            break
        out += line
    return out


def same_stories(items, cache):
    """One Gemini request a day: which headlines report the same event? Answers go to data/news_same.json."""
    said = news_dupes.load_same()
    key = "|".join(sorted(key_id("news", it["title"]) for it in items))
    if cache.get("_same_for") == key or len(items) < 2:
        return said
    rows = "\n".join(f"{i}. {it['title']} ({it.get('source', '')}, {str(it.get('date', ''))[:10]})" for i, it in enumerate(items))
    prompt = (
        "These are public health headlines from the last few days. Group the headlines that report the SAME "
        "specific event, announcement, report or study (for example, the same outbreak report from one place, "
        "the same scheme launch, the same WHO report). Headlines on the same topic but about different events, "
        "places or dates are NOT the same. Leave out headlines that have no twin.\n"
        'Reply as JSON: [[<number>, <number>, ...], ...] with only groups of 2 or more.\n\n' + rows)
    try:
        out = gemini.text(prompt, as_json=True, temperature=0)
    except Exception as e:
        print(f"::warning::Gemini could not group the same stories: {str(e)[:200]}")
        return said
    ids = [key_id("news", it["title"]) for it in items]
    for g in out if isinstance(out, list) else []:
        try:
            g = sorted({int(n) for n in g if 0 <= int(n) < len(items)})
        except (TypeError, ValueError):
            continue
        for a in range(len(g)):
            for b in range(a + 1, len(g)):
                said[news_dupes.pair(ids[g[a]], ids[g[b]])] = True
    cache["_same_for"] = key
    news_dupes.save_same(said, items)
    return said


def save(payload, cache, items):
    """Write everything done so far (also called after each batch, in case the run is stopped)."""
    keep = {key_id("news", it["title"]) for it in items}
    old = [k for k in cache if k not in keep and not k.startswith("_")]
    for k in old[:-450] if len(old) > 450 else []:      # keep the cache small: the last ~600 headlines
        cache.pop(k, None)
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0), encoding="utf-8")
    for out in NEWS:
        out.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")


def finished(c):
    """Done, or given up after MAX_TRIES days. Entries without "tries" are done."""
    return not c.get("tries") or c["tries"] >= MAX_TRIES


def main():
    payload = json.loads(NEWS[0].read_text(encoding="utf-8"))
    items = payload.get("items", [])
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    for it in items:                                     # summaries made on earlier days
        c = cache.get(key_id("news", it["title"])) or {}
        if c.get("summary") and c.get("v", 1) < STYLE and not it.get("checked") and not it.get("edited"):
            c["summary"], c["redo"] = "", True            # old 2-sentence style and not reviewed yet: write the bulletin
            c.pop("tries", None)
            if it.get("ai_summary"):
                it["summary"], it["ai_summary"] = "", False
        if c.get("summary") and not it.get("summary") and not it.get("edited"):      # a reviewer may have left it out
            it["summary"], it["ai_summary"] = c["summary"], True
        if c.get("url"):
            it["link"] = c["url"]
    save(payload, cache, items)
    if not gemini.key():
        print("::warning::GEMINI_API_KEY is not set: news cards have no summaries")
        return 0

    stop = time.time() + 60 * float(os.environ.get("SUMMARY_MINUTES") or 15)
    waiting = [it for it in items if not it.get("summary") and not it.get("edited") and not (key_id("news", it["title"]) in cache and finished(cache[key_id("news", it["title"])]) and not cache[key_id("news", it["title"])].get("redo"))]
    read = readable = made = failed = 0
    batch, by_key = [], {key_id("news", it["title"]): it for it in items}

    def flush():
        """Summarise the batch. Return False when Gemini cannot be used at all today."""
        nonlocal made, failed, batch
        now, batch = batch, []
        if not now:
            return True
        try:
            res = summarise(now)
        except Exception as e:
            failed += len(now)
            print(f"::warning::Gemini could not write summaries: {str(e)[:200]}")
            for k, _, _ in now:                          # not the article's fault: try again next time
                cache[k]["tries"] = max(1, cache[k]["tries"] - 1)
            save(payload, cache, items)
            return not re.match(r"Gemini 4(00|01|03|04|29)", str(e))
        for k, _, _ in now:
            cache[k].pop("redo", None)
            cache[k].pop("tries", None)                  # Gemini answered: done, with or without a summary
            if k in res:
                by_key[k]["summary"], by_key[k]["ai_summary"] = res[k], True
                cache[k]["summary"], cache[k]["v"] = res[k], STYLE
                made += 1
        save(payload, cache, items)
        return True

    usable = True
    for it in waiting[:MAX_NEW]:
        if time.time() > stop:
            print("time is up: the remaining articles wait for the next run")
            break
        k, read = key_id("news", it["title"]), read + 1
        c = cache.get(k) or {"url": "", "summary": "", "seen": payload.get("generated", "")}
        c["tries"] = c.get("tries", 0) + 1               # removed once this article is done
        cache[k] = c
        try:
            url = c["url"] or real_url(it["link"]) or ""
            c["url"] = url
            body = article_text(url) if url else ""
            if url and not body:
                c.pop("redo", None)
                c.pop("tries")                           # the page has no readable text: stays title-only
        except Exception as e:  # one bad page must not stop the rest
            print("skip:", it["title"][:60], type(e).__name__)
            body = ""
        if c["url"]:
            it["link"] = c["url"]
        if body:
            readable += 1
            batch.append((k, it["title"], body))
        if len(batch) == BATCH:
            usable = flush()
            if not usable:
                break
        time.sleep(PAUSE)
    if usable:
        flush()
    if usable and time.time() < stop + 120:
        said = same_stories(items, cache)
        said_not = {k for k in (payload.get("not_same") or [])}
        n = news_dupes.fold(items, said=said, said_not=said_not)
        print(f"{n} headlines folded into the same story as another card")
    save(payload, cache, items)
    print(f"Read {read} new articles, {readable} readable, {made} summarised, {failed} to try again")
    return 1 if failed and not made else 0


if __name__ == "__main__":
    sys.exit(main())
