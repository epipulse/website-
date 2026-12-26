"""Read web pages politely: robots.txt is respected, one page at a time, with a pause per site."""

import html
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser

BOT = "EpinavaBot"
UA = f"Mozilla/5.0 (compatible; {BOT}/1.0; +https://epinava.org)"
_robots, _last = {}, {}


class NotAllowed(Exception):
    pass


def host(url):
    return re.sub(r"^www\.", "", (urllib.parse.urlsplit(url).hostname or "").lower())


def site(url):
    """example.org for www.sub.example.org; icmr.gov.in for main.icmr.gov.in"""
    p = host(url).split(".")
    n = 3 if len(p) > 2 and (len(p[-1]) == 2 and p[-2] in ("gov", "ac", "co", "org", "nic", "res", "edu", "net", "com", "gob", "go")) else 2
    return ".".join(p[-n:])


def fetch(url, timeout=25):
    """(text, final address). Raises on errors."""
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en-IN,en;q=0.9"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        kind = r.headers.get("Content-Type", "")
        if not re.search(r"html|xml|text|json", kind or "html"):
            raise ValueError("not a web page: " + kind.split(";")[0])
        return r.read(3_000_000).decode(r.headers.get_content_charset() or "utf-8", "ignore"), r.geturl()


def allowed(url):
    """What the site's robots.txt says; also returns the pause it asks for."""
    u = urllib.parse.urlsplit(url)
    base = f"{u.scheme}://{u.netloc}"
    if base not in _robots:
        rp = urllib.robotparser.RobotFileParser()
        try:
            text, _ = fetch(base + "/robots.txt", timeout=15)
            rp.parse([] if re.match(r"\s*<", text) else text.splitlines())       # some sites answer with a web page
        except urllib.error.HTTPError as e:
            rp.parse(["User-agent: *", "Disallow: /"] if e.code in (401, 403) else [])
        except Exception:
            rp.parse([])
        _robots[base] = rp
    rp = _robots[base]
    return rp.can_fetch(BOT, url), min(float(rp.crawl_delay(BOT) or 2), 15)


def get(url):
    if not url.startswith("https://") and not url.startswith("http://"):
        raise ValueError("not a web address")
    ok, pause = allowed(url)
    if not ok:
        raise NotAllowed("the site's robots.txt does not allow this page")
    h = host(url)
    wait = _last.get(h, 0) + pause - time.time()
    if wait > 0:
        time.sleep(wait)
    try:
        return fetch(url)
    finally:
        _last[h] = time.time()


def _launch(p):
    """Playwright's own Chromium (the workflow installs it); on the laptop, the Edge or Chrome already installed there.
    Always hidden and with a new empty profile, so nobody's sign-ins or cookies are used."""
    try:
        return p.chromium.launch()
    except Exception as first:  # noqa: BLE001  (its own browser was not downloaded)
        for channel in ("msedge", "chrome"):
            try:
                return p.chromium.launch(channel=channel, headless=True)
            except Exception:  # noqa: BLE001
                continue
        raise first


def rendered(url):
    """The page after its scripts have run, for pages that are empty without them. Needs Playwright (installed only in
    the workflow look-now.yml). robots.txt is respected; a page that refuses us or asks for a human stays closed."""
    ok, pause = allowed(url)
    if not ok:
        raise NotAllowed("the site's robots.txt does not allow this page")
    from playwright.sync_api import sync_playwright
    time.sleep(pause)
    with sync_playwright() as p:
        b = _launch(p)
        try:
            page = b.new_page(user_agent=UA)
            r = page.goto(url, timeout=40000, wait_until="domcontentloaded")
            if r and r.status >= 400:
                raise ValueError(f"the site answered {r.status}")
            page.wait_for_timeout(6000)
            return page.content(), page.url
        finally:
            b.close()


def advert(url, limit=12000):
    """Text of a job advert: a web page, or a PDF (needs pypdf). '' when a PDF is only a scanned picture."""
    if not re.search(r"\.pdf(?:$|[?#])", url, re.I):
        page, final = get(url)
        return readable(page, final, limit)[0]
    import io
    from pypdf import PdfReader
    if not url.startswith("https://") or not allowed(url)[0]:
        raise NotAllowed("not an https page, or the site does not allow robots")
    time.sleep(2)
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=25) as r:
        data = r.read(6_000_001)
    if len(data) > 6_000_000 or not data.startswith(b"%PDF"):
        raise ValueError("not a PDF, or too large")
    text = " ".join((p.extract_text() or "") for p in PdfReader(io.BytesIO(data)).pages[:12])
    return re.sub(r"\s+", " ", text)[:limit * 4]


_DROP = re.compile(r"(?is)<(script|style|noscript|svg|template|nav|footer|iframe)\b.*?</\1\s*>|<!--.*?-->")


def readable(page, base, limit=14000):
    """The page as plain text with numbered links: 'Call for proposals [3]'. Returns (text, [address, ...])."""
    page = _DROP.sub(" ", page)
    links, seen = [], {}

    def link(m):
        href = html.unescape(re.sub(r"\s+", "", m.group(2)))
        words = re.sub(r"<[^>]+>", " ", m.group(3))
        url = urllib.parse.urljoin(base, href)
        if not url.startswith("http") or not words.strip() and not re.search(r"\.pdf", url, re.I):
            return " " + words + " "
        if url not in seen:
            seen[url] = len(links) + 1
            links.append(url)
        return f" {words} [{seen[url]}] "

    page = re.sub(r"""(?is)<a\b[^>]*?href\s*=\s*(["'])(.*?)\1[^>]*>(.*?)</a\s*>""", link, page)
    page = re.sub(r"(?i)<(?:br|/p|/div|/li|/tr|/h[1-6]|/section|/article|/option)\b[^>]*>", "\n", page)
    page = re.sub(r"(?i)</t[dh]\s*>", " | ", page)
    text = html.unescape(re.sub(r"<[^>]+>", " ", page))
    text = re.sub(r"[ \t\xa0\u200b]+", " ", text)
    lines = [x.strip(" |") for x in text.split("\n")]
    out, last = [], None
    for x in lines:
        if x and x != last:
            out.append(x)
            last = x
    return "\n".join(out)[:limit], links


def title_text(page):
    """Page title and headings, used to confirm what a page is about."""
    found = re.findall(r"(?is)<(?:title|h1|h2)\b[^>]*>(.*?)</(?:title|h1|h2)\s*>", _DROP.sub(" ", page))
    found += re.findall(r"""(?i)<meta[^>]+(?:og:title|name=["']title)[^>]*content=["']([^"']+)""", page)
    return html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", " | ".join(found[:12]))))
