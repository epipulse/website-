"""JEAPH DOIs from Zenodo (free, permanent DataCite DOIs: 10.5281/zenodo.<number>).

Two steps, run by the editorial office (from GitHub: Actions -> "JEAPH: Zenodo DOI" -> Run workflow):

  reserve  at acceptance. Makes a Zenodo draft and reserves its DOI. The DOI does not work yet.
           python scripts/zenodo_doi.py reserve jeaph-2027-0001 --title "Title of the article"
           If jeaph/articles/<id>.qmd already exists, its title and authors are used and the DOI is
           written into the file (citation -> doi). Otherwise put the printed DOI in the tracker and
           give it to the typesetter.

  publish  on publication day, after the article is merged and the journal has been rebuilt.
           python scripts/zenodo_doi.py publish jeaph-2027-0001
           Fills the Zenodo record from the article file, uploads the article PDF
           (docs/jeaph/articles/<id>.pdf) and publishes it. From then on the DOI works and leads to
           the Zenodo record, which links to the article page on epinava.org.

Needs the secret ZENODO_TOKEN (a Zenodo personal access token with the scopes deposit:write and
deposit:actions). Optional: ZENODO_COMMUNITY (e.g. "jeaph"), ZENODO_SANDBOX=1 to practise on
sandbox.zenodo.org with a sandbox token. Standard library plus PyYAML.
"""

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
ARTICLES = ROOT / "jeaph" / "articles"
PDFS = ROOT / "docs" / "jeaph" / "articles"
SITE = "https://epinava.org/jeaph/articles/"
JOURNAL = "Journal of Evidence and Action in Public Health"
SANDBOX = os.environ.get("ZENODO_SANDBOX", "").strip() in ("1", "true", "yes")
BASE = "https://sandbox.zenodo.org" if SANDBOX else "https://zenodo.org"
DOI_PREFIX = "10.5072/zenodo." if SANDBOX else "10.5281/zenodo."


def token():
    t = os.environ.get("ZENODO_TOKEN", "").strip()
    if not t:
        sys.exit("ZENODO_TOKEN is not set (GitHub: Settings -> Secrets and variables -> Actions).")
    return t


def api(method, url, body=None, raw=None, ctype="application/json"):
    if not url.startswith("http"):
        url = BASE + "/api" + url
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(url, data=data, method=method,
                                 headers={"Authorization": "Bearer " + token(), "Content-Type": ctype,
                                          "Accept": "application/json", "User-Agent": "JEAPH-zenodo/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            text = r.read().decode() or "{}"
            return json.loads(text)
    except urllib.error.HTTPError as e:
        sys.exit(f"Zenodo answered {e.code} for {method} {url.split('?')[0]}: {e.read().decode()[:600]}")


# ---------- the article file ----------
def article_path(aid):
    return ARTICLES / f"{aid.lower()}.qmd"


def front_matter(aid):
    p = article_path(aid)
    if not p.exists():
        return None, None
    text = p.read_text(encoding="utf-8")
    m = re.match(r"---\r?\n(.*?)\r?\n---", text, re.S)
    if not m:
        sys.exit(f"{p.name} has no front matter between --- lines.")
    return yaml.safe_load(m.group(1)) or {}, text


def creators(fm):
    out = []
    for a in fm.get("author") or []:
        a = a if isinstance(a, dict) else {"name": str(a)}
        name = str(a.get("name", "")).strip()
        if not name or name.startswith("["):
            continue
        parts = name.split()
        c = {"name": f"{parts[-1]}, {' '.join(parts[:-1])}" if len(parts) > 1 else name}
        if a.get("affiliation") and not str(a["affiliation"]).startswith("["):
            c["affiliation"] = str(a["affiliation"])
        orcid = str(a.get("orcid", "")).strip()
        if re.fullmatch(r"\d{4}-\d{4}-\d{4}-\d{3}[\dX]", orcid):
            c["orcid"] = orcid
        out.append(c)
    return out


def html_abstract(text):
    t = str(text or "").strip()
    t = t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    return "<p>" + "<br>".join(line.strip() for line in t.splitlines() if line.strip()) + "</p>"


def metadata(aid, fm, title=None):
    fm = fm or {}
    cit = fm.get("citation") or {}
    md = {
        "upload_type": "publication",
        "publication_type": "article",
        "title": title or fm.get("title") or aid,
        "creators": creators(fm) or [{"name": "JEAPH Editorial Office"}],
        "description": html_abstract(fm.get("abstract")) if fm.get("abstract") else f"Article {aid.upper()} in {JOURNAL}.",
        "access_right": "open",
        "license": "cc-by-4.0",
        "journal_title": JOURNAL,
        "journal_volume": str(cit.get("volume", 1)),
        "journal_issue": str(cit.get("issue", 1)),
        "imprint_publisher": "Epinava",
        "language": "eng",
        "related_identifiers": [{"identifier": SITE + aid.lower() + ".html", "relation": "isIdenticalTo",
                                 "resource_type": "publication-article"}],
    }
    if cit.get("page") and not str(cit["page"]).startswith("["):
        md["journal_pages"] = str(cit["page"])
    kws = [str(k) for k in fm.get("keywords") or [] if not str(k).startswith("[")]
    if kws:
        md["keywords"] = kws
    if fm.get("date") and re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(fm["date"])):
        md["publication_date"] = str(fm["date"])
    if os.environ.get("ZENODO_COMMUNITY", "").strip():
        md["communities"] = [{"identifier": os.environ["ZENODO_COMMUNITY"].strip()}]
    return md


def write_doi(aid, text, doi):
    """Put `doi: "<doi>"` under `citation:` in the article file (replacing a commented or old line)."""
    lines = text.splitlines(keepends=True)
    nl = "\r\n" if "\r\n" in text else "\n"
    for i, line in enumerate(lines):
        if re.match(r"citation:\s*$", line):
            j = i + 1
            while j < len(lines) and (lines[j].startswith("  ") or not lines[j].strip()):
                if re.match(r"\s+#?\s*doi:", lines[j]):
                    lines[j] = f'  doi: "{doi}"{nl}'
                    break
                j += 1
            else:
                lines.insert(i + 1, f'  doi: "{doi}"{nl}')
            article_path(aid).write_text("".join(lines), encoding="utf-8")
            return True
    return False


# ---------- the two steps ----------
def reserve(aid, title):
    fm, text = front_matter(aid)
    cur = str(((fm or {}).get("citation") or {}).get("doi", ""))
    if cur.startswith(DOI_PREFIX):
        print(f"{aid}: a DOI is already in the article file: {cur}")
        return
    if not fm and not title:
        sys.exit("The article file does not exist yet: give the title with --title.")
    md = metadata(aid, fm, title)
    md["prereserve_doi"] = True
    dep = api("POST", "/deposit/depositions", {"metadata": md})
    doi = dep["metadata"]["prereserve_doi"]["doi"]
    print(f"{aid}: DOI reserved: {doi}  (Zenodo draft {dep['id']}; it starts working on publication)")
    if text and write_doi(aid, text, doi):
        print(f"Written into {article_path(aid).relative_to(ROOT)}")
    out = os.environ.get("GITHUB_STEP_SUMMARY")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(f"### {aid.upper()}\n\nDOI reserved: **{doi}**\n\nPut it in the tracker and the acceptance letter, and give it to the typesetter.\n")


def publish(aid):
    fm, _ = front_matter(aid)
    if not fm:
        sys.exit(f"{article_path(aid).relative_to(ROOT)} does not exist. Merge the article first.")
    doi = str((fm.get("citation") or {}).get("doi", ""))
    if not doi.startswith(DOI_PREFIX):
        sys.exit(f"The article file has no Zenodo DOI under citation -> doi (found '{doi}'). Run reserve first.")
    dep_id = doi.rsplit(".", 1)[-1]
    pdf = PDFS / f"{aid.lower()}.pdf"
    if not pdf.exists():
        sys.exit(f"{pdf.relative_to(ROOT)} is missing: wait for 'JEAPH: build the journal site' to finish, then run again.")
    dep = api("GET", f"/deposit/depositions/{dep_id}")
    if dep.get("submitted"):
        print(f"{aid}: already published: https://doi.org/{doi}")
        return
    md = metadata(aid, fm)
    md["prereserve_doi"] = True
    api("PUT", f"/deposit/depositions/{dep_id}", {"metadata": md})
    for f in dep.get("files") or []:                       # a re-run replaces the PDF
        api("DELETE", f"/deposit/depositions/{dep_id}/files/{f['id']}")
    bucket = dep["links"]["bucket"]
    api("PUT", f"{bucket}/{urllib.parse.quote(pdf.name)}", raw=pdf.read_bytes(), ctype="application/octet-stream")
    done = api("POST", f"/deposit/depositions/{dep_id}/actions/publish")
    print(f"{aid}: published on Zenodo: {done.get('links', {}).get('html', '')}  DOI now works: https://doi.org/{doi}")
    out = os.environ.get("GITHUB_STEP_SUMMARY")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(f"### {aid.upper()}\n\nPublished. The DOI now works: https://doi.org/{doi}\n")


def main():
    ap = argparse.ArgumentParser(description="JEAPH DOIs from Zenodo")
    ap.add_argument("step", choices=["reserve", "publish"])
    ap.add_argument("article", help="article id, e.g. jeaph-2027-0001")
    ap.add_argument("--title", default="", help="for reserve, when the article file does not exist yet")
    a = ap.parse_args()
    aid = a.article.strip().lower()
    if not re.fullmatch(r"jeaph-\d{4}-\d{4}", aid):
        sys.exit("The article id looks like jeaph-2027-0001.")
    print(("SANDBOX " if SANDBOX else "") + f"Zenodo: {BASE}")
    reserve(aid, a.title.strip()) if a.step == "reserve" else publish(aid)


if __name__ == "__main__":
    main()
