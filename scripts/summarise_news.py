"""Add a short AI summary to each news card, written from the article's own text.

Runs after fetch_news.py every morning. For each headline without a summary it
  1. turns a Google News link into the publisher's real address,
  2. reads the article page and keeps its paragraphs,
  3. asks Gemini (10 articles per request) for a 2-sentence summary of that text only.
Summaries are remembered in data/summary_cache.json so an article is summarised once.
Cards whose page cannot be read (paywall, robot block) stay title-only.
Does nothing if the GEMINI_API_KEY secret is not set.
"""

import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gemini  # noqa: E402
from decisions import key_id  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
NEWS = [ROOT / "data" / "news.json", ROOT / "docs" / "data" / "news.json"]
CACHE = ROOT / "data" / "summary_cache.json"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
MAX_NEW = 90          # new articles read per day (keeps the run short and polite)
BATCH = 10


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
        "You write summaries for a public health news page in India. For each article below, write a "
        "summary of at most 2 sentences (max 45 words) for health professionals and students. Use ONLY "
        "facts stated in that article's text; no opinions, no advice, no facts from elsewhere. If the text "
        "is not really about the headline (e.g. a cookie notice or another story), return an empty string.\n"
        'Reply as JSON: [{"n": <article number>, "summary": "..."}]\n\n' + blocks)
    out = gemini.text(prompt, as_json=True, temperature=0.2)
    res = {}
    for o in out if isinstance(out, list) else []:
        try:
            s = str(o.get("summary", "")).strip()
            if s:
                res[batch[int(o["n"])][0]] = s[:320]
        except (KeyError, ValueError, IndexError, AttributeError):
            pass
    return res


def main():
    if not gemini.key():
        print("GEMINI_API_KEY not set: summaries skipped")
        return
    payload = json.loads(NEWS[0].read_text(encoding="utf-8"))
    items = payload.get("items", [])
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    todo, tried = [], 0
    for it in items:
        k = key_id("news", it["title"])
        c = cache.get(k)
        if c:
            if c.get("summary") and not it.get("summary"):
                it["summary"], it["ai_summary"] = c["summary"], True
            if c.get("url"):
                it["link"] = c["url"]
            continue
        if it.get("summary") or tried >= MAX_NEW:
            continue
        tried += 1
        try:
            url = real_url(it["link"])
            body = article_text(url) if url else ""
        except Exception as e:  # one bad page must not stop the rest
            print("skip:", it["title"][:60], type(e).__name__)
            url, body = None, ""
        cache[k] = {"url": url or "", "summary": "", "seen": payload.get("generated", "")}
        if url:
            it["link"] = url
        if body:
            todo.append((k, it["title"], body))
        time.sleep(1.5)

    made = {}
    for i in range(0, len(todo), BATCH):
        try:
            made.update(summarise(todo[i:i + BATCH]))
        except Exception as e:
            print("Gemini batch failed:", e)
        time.sleep(5)
    for it in items:
        k = key_id("news", it["title"])
        if k in made:
            it["summary"], it["ai_summary"] = made[k], True
            cache[k]["summary"] = made[k]

    # keep the cache small: only entries for the last ~600 headlines
    keep = {key_id("news", it["title"]) for it in items}
    old = [k for k in cache if k not in keep]
    for k in old[:-450] if len(old) > 450 else []:
        cache.pop(k, None)
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0), encoding="utf-8")
    for out in NEWS:
        out.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Read {tried} new articles, {len(todo)} readable, {len(made)} summarised")


if __name__ == "__main__":
    main()
