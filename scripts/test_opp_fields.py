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
for title, typ, who, pays in [
    ("ISEF 2027: South Korea invites Indian scholars for international research fellowship", "Fellowship / scholarship", ["Researchers & scientists"], ["Fellowship or degree"]),
    ("Seed grants for faculty of government medical colleges to conduct clinical trials", "Funding / call for proposals", ["Medical college faculty"], ["Research project", "Clinical trial"]),
    ("AHAIC 2027 Media Scholarship in Rwanda for African Health Journalists", "Fellowship / scholarship", ["Other (such as journalists)"], ["Travel & conference"]),
    ("Travel grants for young researchers", "Funding / call for proposals", ["PhD & early career"], ["Travel & conference"]),
    ("ICMR invites applications for assistive technology research centres", "Funding / call for proposals", [], ["Centre or equipment"]),
    ("Implementation research grants for NGOs", "Funding / call for proposals", ["Researchers & scientists", "NGOs & non-profits"], ["Research project", "Implementation & programmes"]),
    ("Call for Applications: The Aranyani Earth Grant (India)", "Funding / call for proposals", [], []),
    ("Hospital preparedness training workshop", "Workshop / training / course", [], []),
]:
    if (f.audience_of(title), f.supports_of(title, typ)) != (who, pays):
        bad.append((title, f.audience_of(title), f.supports_of(title, typ)))
if f.govt_college("Seed grants for government medical colleges") != "only" or f.upgrade_audience(["NGOs", "Students & early career"]) != f.AUDIENCES[:2] + ["NGOs & non-profits"]:
    bad.append("government medical college mark or old names")
js = (Path(__file__).resolve().parent.parent / "opp-fields.js").read_text(encoding="utf-8")
for label in [a for a, _ in f.AREA_RULES] + list(f.COUNTRIES) + f.OPEN_TO + f.OTHER_PLACES + f.AUDIENCES + f.SUPPORTS + f.QUALS + f.JOB_TYPES + [f.GOVT_COLLEGE] + list(f.OLD_AUDIENCES):
    if not re.search(r"'" + re.escape(label) + r"'", js):
        bad.append(f"missing in opp-fields.js: {label}")
for a, rx in f.AREA_RULES:
    if f"String.raw`{rx.pattern}`" not in js:
        bad.append(f"the domain rule differs in opp-fields.js: {a}")
for text, quals in [
    ("MD (Community Medicine) or MPH with two years' experience", f.QUALS[:2]), ("Essential: MD/DNB in Preventive and Social Medicine", f.QUALS[:1]),
    ("Master's degree in public health or epidemiology", f.QUALS[1:2]), ("Ph.D. in microbiology", f.QUALS[2:3]), ("MBBS from a recognised institution", f.QUALS[3:4]),
    ("Graduation in any discipline and typing", f.QUALS[4:]), ("Scientist B, 11 posts", []),
]:
    if f.quals_of(text) != quals:
        bad.append((text, f.quals_of(text)))
print("\n".join(map(str, bad)) or "all good")
sys.exit(bool(bad))
