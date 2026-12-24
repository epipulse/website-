"""Create jeaph/articles/<id>.qmd from the GitHub Actions form (INPUTS env, JSON)."""
import json
import os
import re
from pathlib import Path

import yaml

LEVEL_TAG = {"signal": ["Level 1: Detection and diagnosis"], "measure": ["Level 2: Descriptive"], "understand": ["Level 3: Discovery"], "solution": ["Level 4: Development"], "test": ["Level 4: Development"], "implement": ["Level 5: Delivery"], "policy": ["Level 5: Delivery"]}

ROOT = Path(__file__).resolve().parents[1]
i = json.loads(os.environ["INPUTS"])
aid = i["article_id"].strip().lower()
if not re.fullmatch(r"[a-z0-9][a-z0-9-]{2,60}", aid):
    raise SystemExit("article_id must be lower-case letters, digits and hyphens")
out = ROOT / "jeaph" / "articles" / f"{aid}.qmd"
if out.exists():
    raise SystemExit(f"{out.name} already exists")

authors = []
for part in [p.strip() for p in i["authors"].split(";") if p.strip()]:
    name, *rest = [x.strip() for x in part.split("|")]
    a = {"name": name}
    if rest and rest[0]:
        a["affiliation"] = rest[0]
    if len(rest) > 1 and rest[1]:
        a["orcid"] = rest[1]
    authors.append(a)
mesh = [m.strip() for m in i["mesh"].split(";") if m.strip()]

fm = {
    "title": i["title"].strip(),
    "author": authors,
    "date": i["published"].strip(),
    "categories": [i["article_type"]] + LEVEL_TAG.get(i["stage"], []),
    "abstract": "PASTE THE ABSTRACT HERE.",
    "keywords": mesh,
    "bibliography": f"{aid}.bib",
    "citation": {"page": i["elocator"].strip(), **({"doi": i["doi"].strip()} if i.get("doi") else {})},
    "jeaph": {
        "id": aid, "demo": False, "thread": i["thread"].strip(), "stage": i["stage"],
        "article_type": i["article_type"],
        "problem": "", "contribution": "", "measure": "", "action": "",
        "implementation": "", "next_questions": "",
        "actionable": False, "policy": None, "mesh": mesh,
        "cites_internal": [], "references": [],
    },
}


class Dumper(yaml.SafeDumper):
    def ignore_aliases(self, data):
        return True


body = """
{{< include ../_article-top.qmd >}}

## Introduction

PASTE THE ARTICLE TEXT HERE. See jeaph/_templates/jeaph-2027-0001.qmd for tables, figures and citations (convert the accepted Word file with:
quarto pandoc accepted.docx -t markdown -o body.md).

## Methods

## Results

## Discussion

## Conclusion

## Declarations

**Ethics approval:** · **Funding:** · **Competing interests:** · **Author contributions (CRediT):** · **Data availability:**

{{< include ../_article-map.qmd >}}
"""
bib = out.with_suffix(".bib")
if not bib.exists():
    bib.write_text("@misc{replace_me,\n  title = {Replace with the article's references (BibTeX)},\n  year = {2027}\n}\n", encoding="utf-8")
out.write_text("---\n" + yaml.dump(fm, Dumper=Dumper, sort_keys=False, allow_unicode=True, width=1000) + "---\n" + body, encoding="utf-8")
print("created", out)
