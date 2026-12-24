"""Build jeaph/data/network.json for the JEAPH evidence network.

Reads the article files jeaph/articles/*.qmd (the `jeaph:` block in each front matter;
stages and threads come from jeaph/data/articles_source.json)
and enriches it with:
  * real reference records from OpenAlex (matched on title, or on DOI if given),
  * official MeSH descriptor IDs and tree branches from the NLM MeSH API,
  * for articles with a DOI: their references and the works citing them
    (OpenAlex), so the network grows as the journal is cited.

Standard library only. Lookups are cached in jeaph/data/lookup_cache.json, so
a re-run only queries new items. Run:  python scripts/build_journal_network.py
"""

import json
import re
import time
import urllib.parse
import urllib.request
from difflib import SequenceMatcher
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "jeaph" / "data"
SOURCE = DATA / "articles_source.json"
CACHE = DATA / "lookup_cache.json"
OUTPUTS = [DATA / "network.json", ROOT / "docs" / "jeaph" / "data" / "network.json"]
TOPIC_SOURCE = DATA / "topics_source.json"
TOPIC_OUTPUTS = [DATA / "topics.json", ROOT / "docs" / "jeaph" / "data" / "topics.json"]
UA = "JEAPH-evidence-network/0.1"
MATCH_THRESHOLD = 0.88
MAX_CITING = 25

cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}


def get_json(url):
    if url in cache:
        return cache[url]
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=40) as r:
        data = json.load(r)
    cache[url] = data
    time.sleep(0.15)  # stay polite to the free APIs
    return data


def norm(s):
    return re.sub(r"[^a-z0-9 ]", "", (s or "").lower().replace("–", "-")).strip()


def short_work(w):
    loc = (w.get("primary_location") or {}).get("source") or {}
    auths = w.get("authorships") or []
    first = auths[0]["author"]["display_name"] if auths else ""
    return {
        "id": w["id"].rsplit("/", 1)[-1],
        "title": w.get("title") or w.get("display_name"),
        "doi": w.get("doi"),
        "year": w.get("publication_year"),
        "venue": loc.get("display_name"),
        "first_author": first,
        "cited_by_count": w.get("cited_by_count", 0),
    }


SELECT = "id,doi,title,display_name,publication_year,cited_by_count,primary_location,authorships"


def find_reference(ref):
    if ref.get("doi"):
        doi = ref["doi"].replace("https://doi.org/", "")
        w = get_json(f"https://api.openalex.org/works/doi:{urllib.parse.quote(doi)}?select={SELECT}")
        return short_work(w)
    q = urllib.parse.quote(ref["title"])
    res = get_json(f"https://api.openalex.org/works?search={q}&per_page=5&select={SELECT}")["results"]
    best, score = None, 0.0
    for w in res:
        s = SequenceMatcher(None, norm(ref["title"]), norm(w.get("title"))).ratio()
        if s > score:
            best, score = w, s
    # Very short titles (e.g. "Silicosis") need the hint to pick the right paper
    if best and len(ref["title"]) < 25 and ref.get("hint"):
        q2 = urllib.parse.quote(ref["title"] + " " + ref["hint"])
        res2 = get_json(f"https://api.openalex.org/works?search={q2}&per_page=5&select={SELECT}")["results"]
        exact = [w for w in res2 if norm(w.get("title")) == norm(ref["title"])]
        best, score = (max(exact, key=lambda w: w.get("cited_by_count", 0)), 1.0) if exact else (None, 0)
    if best is None or score < MATCH_THRESHOLD:
        return None
    return short_work(best)


SPARQL = "https://id.nlm.nih.gov/mesh/sparql"


def branch_name(code):
    """Name of a MeSH tree branch such as C08 -> Respiratory Tract Diseases."""
    query = (
        "PREFIX meshv: <http://id.nlm.nih.gov/mesh/vocab#> "
        "PREFIX mesh: <http://id.nlm.nih.gov/mesh/> "
        "PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> "
        f"SELECT ?label WHERE {{ ?d meshv:treeNumber mesh:{code} . ?d rdfs:label ?label }}"
    )
    url = f"{SPARQL}?query={urllib.parse.quote(query)}&format=JSON&inference=false"
    try:
        rows = get_json(url)["results"]["bindings"]
        return rows[0]["label"]["value"] if rows else code
    except Exception:
        return code


def resolve_mesh(term):
    url = f"https://id.nlm.nih.gov/mesh/lookup/descriptor?label={urllib.parse.quote(term)}&match=exact&limit=1"
    hits = get_json(url)
    if not hits:
        return {"term": term, "id": None, "trees": [], "branches": []}
    did = hits[0]["resource"].rsplit("/", 1)[-1]
    detail = get_json(f"https://id.nlm.nih.gov/mesh/{did}.json")
    trees = detail.get("treeNumber") or []
    trees = [t.rsplit("/", 1)[-1] for t in (trees if isinstance(trees, list) else [trees])]
    branches = sorted({t[:3] for t in trees})
    return {"term": hits[0]["label"], "id": did, "trees": trees,
            "branches": [{"code": b, "name": branch_name(b)} for b in branches]}


def openalex_count(filter_or_search):
    try:
        return get_json(f"https://api.openalex.org/works?{filter_or_search}&per_page=1&select=id")["meta"]["count"]
    except Exception:
        return None


def build_topics(articles):
    """Topic networks: seed works + real citation links + citing works + trends."""
    if not TOPIC_SOURCE.exists():
        return
    src = json.loads(TOPIC_SOURCE.read_text(encoding="utf-8"))
    tree = []
    for node in src["tree"]:
        m = resolve_mesh(node["mesh"])
        node = {**node, "mesh_id": m["id"], "mesh_term": m["term"]}
        if m["id"]:
            node["openalex_count"] = openalex_count(f"filter=mesh.descriptor_ui:{m['id']}")
        tree.append(node)

    topics = []
    for t in src["topics"]:
        works, links, unmatched = {}, [], []
        for seed in t["seeds"]:
            rec = None
            try:
                rec = find_reference(seed)
            except Exception:
                rec = None
            if rec is None:
                unmatched.append(seed["label"])
                rec = {"id": "unresolved:" + seed["label"], "title": seed["title"], "doi": ("https://doi.org/" + seed["doi"]) if seed.get("doi") else None,
                       "year": int(re.search(r"20\d\d", seed["title"]).group()) if re.search(r"20\d\d", seed["title"]) else None,
                       "venue": None, "first_author": "", "cited_by_count": 0}
            rec.update(role=seed["role"], label=seed["label"])
            if not rec["id"].startswith("unresolved"):
                try:
                    full = get_json(f"https://api.openalex.org/works/{rec['id']}?select=id,referenced_works")
                    rec["refs"] = [r.rsplit("/", 1)[-1] for r in full.get("referenced_works", [])]
                except Exception:
                    rec["refs"] = []
            else:
                rec["refs"] = []
            if seed.get("citing_from"):
                rec["citing_from"] = True
            works[rec["id"]] = rec

        # Real citation links among the seeds
        for a in works.values():
            for b in a["refs"]:
                if b in works:
                    links.append({"source": a["id"], "target": b, "kind": "cites"})

        # Work published after (and citing) the key policy document
        for anchor in [w for w in works.values() if w.get("citing_from") and not w["id"].startswith("unresolved")]:
            for extra, tag in (("", "after"), (",title_and_abstract.search:india", "after-india")):
                url = (f"https://api.openalex.org/works?filter=cites:{anchor['id']}{extra}"
                       f"&sort=cited_by_count:desc&per_page=8&select={SELECT}")
                try:
                    for c in get_json(url)["results"]:
                        rec = short_work(c)
                        if rec["id"] in works:
                            continue
                        rec.update(role="after", label=(rec["title"] or "")[:60], india=(tag == "after-india"))
                        works[rec["id"]] = rec
                        links.append({"source": rec["id"], "target": anchor["id"], "kind": "cites"})
                except Exception as exc:
                    print("  citing lookup failed:", exc)
            anchor["cited_by_total"] = anchor.get("cited_by_count")

        # JEAPH articles on this topic
        topic_terms = set(t["mesh"])
        gj = [a for a in articles if a["thread"] == t["id"] or topic_terms & set(a.get("mesh", []))]
        for a in gj:
            for rid in a.get("ref_ids", []):
                if rid in works:
                    links.append({"source": a["id"], "target": rid, "kind": "gjph-cites"})
            for other in a.get("cites_internal", []):
                if any(x["id"] == other for x in gj):
                    links.append({"source": a["id"], "target": other, "kind": "gjph-cites"})

        trends = []
        for q in t.get("trend_queries", []):
            try:
                g = get_json(f"https://api.openalex.org/works?search={urllib.parse.quote(q['search'])}&group_by=publication_year")["group_by"]
                series = sorted(((int(x["key"]), x["count"]) for x in g if x["key"].isdigit() and 2005 <= int(x["key"]) <= 2026))
                trends.append({"label": q["label"], "series": series})
            except Exception as exc:
                print("  trend failed:", exc)

        topics.append({**{k: v for k, v in t.items() if k != "seeds"},
                       "works": list(works.values()), "links": links,
                       "jeaph": [a["id"] for a in gj], "trends": trends, "unmatched": unmatched})
        print(f"topic {t['id']}: {len(works)} works, {len(links)} links, {len(gj)} JEAPH articles; unmatched: {unmatched or 'none'}")

    out = {"tree": tree, "topics": topics}
    for o in TOPIC_OUTPUTS:
        o.parent.mkdir(parents=True, exist_ok=True)
        o.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")


def read_articles():
    """Each article is a QMD file; its front matter holds the journal metadata."""
    import yaml  # PyYAML
    arts = []
    for f in sorted((ROOT / "jeaph" / "articles").glob("*.qmd")):
        if f.name.startswith("_"):
            continue
        fm = yaml.safe_load(f.read_text(encoding="utf-8").split("---", 2)[1])
        j = dict(fm.get("jeaph") or {})
        j.setdefault("id", f.stem)
        j["title"] = fm["title"]
        j["authors"] = [a["name"] if isinstance(a, dict) else a for a in fm.get("author", [])]
        j["published"] = str(fm.get("date"))
        j["doi"] = (fm.get("citation") or {}).get("doi")
        j["url"] = f"articles/{f.stem}.html"
        arts.append(j)
    return arts


def main():
    src = json.loads(SOURCE.read_text(encoding="utf-8"))
    src["articles"] = read_articles()
    known = {t["id"] for t in src["threads"]}
    for a in src["articles"]:  # an article may start a new problem thread
        if a.get("thread") and a["thread"] not in known:
            src["threads"].append({"id": a["thread"], "title": a["title"], "problem": a.get("problem", "")})
            known.add(a["thread"])
    refs, mesh, links, unmatched, externals = {}, {}, [], [], {}

    for art in src["articles"]:
        art["mesh_ids"] = []
        for term in art.get("mesh", []):
            if term not in mesh:
                mesh[term] = resolve_mesh(term)
            m = mesh[term]
            key = m["id"] or term
            art["mesh_ids"].append(key)
            links.append({"source": art["id"], "target": "mesh:" + key, "kind": "mesh"})

        art["ref_ids"] = []
        for ref in art.get("references", []):
            rec = find_reference(ref)
            if rec is None:
                unmatched.append(ref["title"])
                continue
            refs[rec["id"]] = rec
            art["ref_ids"].append(rec["id"])
            links.append({"source": art["id"], "target": rec["id"], "kind": "cites-external"})

        for target in art.get("cites_internal", []):
            links.append({"source": art["id"], "target": target, "kind": "cites-gjph"})

        # Real published articles: add their OpenAlex references and citing works
        art["cited_by_external"] = []
        if art.get("doi"):
            doi = art["doi"].replace("https://doi.org/", "")
            try:
                w = get_json(f"https://api.openalex.org/works/doi:{urllib.parse.quote(doi)}")
                wid = w["id"].rsplit("/", 1)[-1]
                citing = get_json(f"https://api.openalex.org/works?filter=cites:{wid}&per_page={MAX_CITING}&select={SELECT}")
                for c in citing["results"]:
                    rec = short_work(c)
                    externals[rec["id"]] = rec
                    art["cited_by_external"].append(rec["id"])
                    links.append({"source": rec["id"], "target": art["id"], "kind": "cited-by"})
            except Exception as exc:
                print(f"  could not enrich {art['id']}: {exc}")

    payload = {
        "journal": "Journal of Evidence and Action in Public Health (JEAPH)",
        "levels": src.get("levels", []),
        "stages": src["stages"],
        "threads": src["threads"],
        "articles": src["articles"],
        "references": refs,
        "citing_works": externals,
        "mesh": {(m["id"] or t): m for t, m in mesh.items()},
        "links": links,
    }
    for out in OUTPUTS:
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    build_topics(src["articles"])
    CACHE.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
    print(f"{len(src['articles'])} articles, {len(refs)} references, {len(mesh)} MeSH terms, {len(links)} links")
    if unmatched:
        print("No confident match (left out):", *unmatched, sep="\n  - ")


if __name__ == "__main__":
    main()
