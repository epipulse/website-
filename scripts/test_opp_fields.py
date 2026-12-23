"""Checks for scripts/opp_fields.py and opp-fields.js. Run: python scripts/test_opp_fields.py"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import opp_fields as f  # noqa: E402

CASES = [  # headline, publisher, place, who may apply
    ("ISEF 2027: South Korea invites Indian scholars for international research fellowship", "The Indian Express", "South Korea", "India"),
    ("Apply Now for the 2027 Thriving Girls Fellowship: $5,000 Research Grant for African Women Researchers", "Global South Opportunities", "", "Africa"),
    ("CHE Research Fellowships: Call for applications", "University of York", "United Kingdom", ""),
    ("Makerere University Opens Applications for 4 Master's Research Fellowships in Schistosomiasis", "Global South Opportunities", "Uganda", ""),
    ("ICMR invites applications for assistive technology research centres", "Medical Buyer", "India", "India"),
    ("UNU-JSPS Postdoctoral Fellowship 2027 in Japan: Opportunity for International Scholars", "Global South Opportunities", "Japan", "Any country"),
    ("Applications Open for LRI Flagship Grant for Leprosy Research", "fundsforNGOs", "", ""),
    ("Fred Hutch Infectious Disease Sciences Summer Internship 2027", "Global South Opportunities", "United States", ""),
]
bad = [(t, f.place_of(t, o), f.open_to(t)) for t, o, p, w in CASES if (f.place_of(t, o), f.open_to(t)) != (p, w)]
for title, area in [("Diploma in travel medicine: apply now", "Travel medicine"), ("Silicosis screening grant", "Occupational health"),
                    ("Hypertension research grant", "NCDs"), ("Field epidemiology course", "Epidemiology")]:
    if area not in f.areas_of(title):
        bad.append((title, f.areas_of(title)))
if f.areas_of("Scholarships for health workers in primary care") != ["Health systems & policy"]:
    bad.append("health workers must not count as occupational health")
js = (Path(__file__).resolve().parent.parent / "opp-fields.js").read_text(encoding="utf-8")
for label in [a for a, _ in f.AREA_RULES] + list(f.COUNTRIES) + f.OPEN_TO + f.OTHER_PLACES:
    if not re.search(r"'" + re.escape(label) + r"'", js):
        bad.append(f"missing in opp-fields.js: {label}")
print("\n".join(map(str, bad)) or "all good")
sys.exit(bool(bad))
