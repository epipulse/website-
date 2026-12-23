"""Where an opportunity is, who may apply and its areas of interest, read from the headline.

The lists of labels are the same as in opp-fields.js (scripts/test_opp_fields.py checks this).
A headline often does not say who may apply. The robot then leaves the field empty and the
reviewer fills it in from the announcement: it never guesses eligibility from the host country.
"""

import re

# country: (part of the world, pattern for the country, its cities and well-known institutions)
COUNTRIES = {
    "India": ("India", r"India(?! Alliance)|New Delhi|Mumbai|Pune|Chennai|Hyderabad|Bengaluru|Bangalore|Kolkata|Gujarat|Kerala|Telangana|ICMR|AIIMS|NIMHANS|BIRAC|ANRF|India Alliance"),
    "Botswana": ("Africa", r"Botswana"), "Cameroon": ("Africa", r"Cameroon"), "DR Congo": ("Africa", r"Congo|Kinshasa"),
    "Egypt": ("Africa", r"Egypt|Cairo"), "Ethiopia": ("Africa", r"Ethiopia|Addis Ababa"), "Gambia": ("Africa", r"Gambia"),
    "Ghana": ("Africa", r"Ghana|Accra"), "Ivory Coast": ("Africa", r"Ivory Coast|C[oô]te d['’]Ivoire|Abidjan"),
    "Kenya": ("Africa", r"Kenya|Nairobi|KEMRI"), "Malawi": ("Africa", r"Malawi|Blantyre"), "Mali": ("Africa", r"Mali"),
    "Morocco": ("Africa", r"Morocco|Marrakech|Rabat"), "Mozambique": ("Africa", r"Mozambique|Maputo"), "Namibia": ("Africa", r"Namibia"),
    "Nigeria": ("Africa", r"Nigeria|Lagos|Abuja|Ibadan"), "Rwanda": ("Africa", r"Rwanda|Kigali|AHAIC 2027"), "Senegal": ("Africa", r"Senegal|Dakar"),
    "Sierra Leone": ("Africa", r"Sierra Leone"), "South Africa": ("Africa", r"South Africa|Cape Town|Johannesburg|Durban|Stellenbosch|Witwatersrand"),
    "Sudan": ("Africa", r"Sudan"), "Tanzania": ("Africa", r"Tanzania|Dar es Salaam"), "Tunisia": ("Africa", r"Tunisia"),
    "Uganda": ("Africa", r"Uganda|Kampala|Makerere"), "Zambia": ("Africa", r"Zambia|Lusaka"), "Zimbabwe": ("Africa", r"Zimbabwe|Harare"),
    "Bangladesh": ("Asia", r"Bangladesh|Dhaka|icddr"), "Bhutan": ("Asia", r"Bhutan"), "Cambodia": ("Asia", r"Cambodia"),
    "China": ("Asia", r"China|Beijing|Shanghai"), "Hong Kong": ("Asia", r"Hong Kong"), "Indonesia": ("Asia", r"Indonesia|Jakarta"),
    "Iran": ("Asia", r"Iran"), "Israel": ("Asia", r"Israel"), "Japan": ("Asia", r"Japan|Tokyo|Kyoto|JSPS|Nagasaki"), "Laos": ("Asia", r"Laos"),
    "Malaysia": ("Asia", r"Malaysia|Kuala Lumpur"), "Maldives": ("Asia", r"Maldives"), "Myanmar": ("Asia", r"Myanmar"),
    "Nepal": ("Asia", r"Nepal|Kathmandu"), "Pakistan": ("Asia", r"Pakistan|Karachi|Lahore"), "Philippines": ("Asia", r"Philippines|Manila"),
    "Qatar": ("Asia", r"Qatar|Doha"), "Saudi Arabia": ("Asia", r"Saudi Arabia|Riyadh"), "Singapore": ("Asia", r"Singapore"),
    "South Korea": ("Asia", r"South Korea|Seoul"), "Sri Lanka": ("Asia", r"Sri Lanka|Colombo"), "Taiwan": ("Asia", r"Taiwan"),
    "Thailand": ("Asia", r"Thailand|Bangkok|Mahidol"), "Turkey": ("Asia", r"Turkey|T[uü]rkiye|Istanbul"),
    "United Arab Emirates": ("Asia", r"UAE|United Arab Emirates|Dubai|Abu Dhabi"), "Vietnam": ("Asia", r"Vietnam|Hanoi"),
    "Austria": ("Europe", r"Austria|Vienna"), "Belgium": ("Europe", r"Belgium|Brussels|Antwerp"), "Denmark": ("Europe", r"Denmark|Copenhagen"),
    "Finland": ("Europe", r"Finland|Helsinki"), "France": ("Europe", r"France|Paris|Institut Pasteur"),
    "Germany": ("Europe", r"Germany|Berlin|Heidelberg|DAAD|Munich"), "Greece": ("Europe", r"Greece|Athens"), "Hungary": ("Europe", r"Hungary|Budapest"),
    "Ireland": ("Europe", r"Ireland|Dublin"), "Italy": ("Europe", r"Italy|Rome|Milan"), "Netherlands": ("Europe", r"Netherlands|Amsterdam|Rotterdam"),
    "Norway": ("Europe", r"Norway|Oslo"), "Poland": ("Europe", r"Poland|Warsaw"), "Portugal": ("Europe", r"Portugal|Lisbon"),
    "Spain": ("Europe", r"Spain|Barcelona|Madrid|ISGlobal"), "Sweden": ("Europe", r"Sweden|Stockholm|Karolinska"),
    "Switzerland": ("Europe", r"Switzerland|Geneva|Basel|Swiss TPH"),
    "United Kingdom": ("Europe", r"UK|U\.K\.|United Kingdom|England|Scotland|London|LSHTM|Oxford|Cambridge|Liverpool|University of York|Edinburgh|Commonwealth Scholarship|Chevening"),
    "Canada": ("North America", r"Canada|Toronto|Montreal|Vancouver|McGill"),
    "United States": ("North America", r"USA|U\.S\.|United States|Harvard|Stanford|Johns Hopkins|Fred Hutch|Duke|Emory|UNC|University of Utah|Yale|Fulbright|Fairfax County|SHEA"),
    "Argentina": ("Latin America", r"Argentina|Buenos Aires"), "Brazil": ("Latin America", r"Brazil|Fiocruz"), "Chile": ("Latin America", r"Chile"),
    "Colombia": ("Latin America", r"Colombia|Bogot[aá]"), "Mexico": ("Latin America", r"Mexico"), "Peru": ("Latin America", r"Peru|Lima"),
    "Australia": ("Oceania", r"Australia|Sydney|Melbourne|Burnet Institute"), "New Zealand": ("Oceania", r"New Zealand|Auckland"),
}
_PLACE = {c: re.compile(r"(?<![\w-])(?:" + rx + r")(?![\w])") for c, (_, rx) in COUNTRIES.items()}
OTHER_PLACES = ["Online", "Several countries"]
_ONLINE = re.compile(r"webinar|\bonline\b|virtual|web series|e-learning", re.I)

OPEN_TO = ["Any country", "India", "Asia", "Africa", "Low- and middle-income countries", "Europe", "North America", "Latin America", "Oceania"]
_WHO = r"(?:\w+[\s,&-]+){0,2}?(?:researchers?|scholars?|students?|scientists?|journalists?|nationals|citizens|applicants?|candidates|graduates|women|youth|professionals|academics|fellows|investigators|institutions|organi[sz]ations|NGOs|innovators|leaders|doctors|clinicians|nurses)"
_OPEN_RULES = [
    ("Africa", re.compile(r"\bAfrican\s+" + _WHO + r"|\bAfricans\b|\bfor (?:sub-Saharan )?Africa\b", re.I)),
    ("India", re.compile(r"\bIndian\s+(?!Council|Institute|Public|Association|Express)" + _WHO + r"|\bIndians\b|Indian (?:institutions|startups|nationals)", re.I)),
    ("Asia", re.compile(r"\b(?:South |Southeast |South-East )?Asian\s+" + _WHO + r"|Asia-Pacific\s+" + _WHO, re.I)),
    ("Low- and middle-income countries", re.compile(r"\bLMICs?\b|low-?\s*(?:and|to)\s*middle[- ]income|developing countr|\bglobal south (?!opportunit)", re.I)),
    ("Any country", re.compile(r"\binternational (?:\w+\s)?(?:students?|scholars?|applicants?|researchers?|candidates|scientists)|all nationalities|any nationality|anywhere in the world|worldwide applicants", re.I)),
]
# Indian government and national schemes are for applicants in India
_INDIAN_FUNDER = re.compile(r"\bICMR\b|\bDHR\b|\bANRF\b|\bBIRAC\b|\bDBT\b|\bDST\b|IndiaAI|National Cancer Grid|\bCATCH 2\.0|Prime Minister|\bCSR\b|Kasturirangan|NGO Implementing Partners in India", re.I)

AREA_RULES = [(a, re.compile(p, re.I)) for a, p in [
    ("Epidemiology", r"epidemiolog|disease surveillance|outbreak investigation|surveillance workshop|burden of"),
    ("Research methods & biostatistics", r"biostatist|research method|systematic review|meta-analys|data analys|statistic|implementation research|evidence synthesis|clinical trial"),
    ("Infectious diseases", r"tubercul|\bTB\b|malaria|dengue|\bHIV|hepatitis|vaccin|immuni[sz]|infectious|outbreak|neglected tropical|\bNTDs?\b|leprosy|cholera|influenza|schistosom|filaria|leishman|\bRSV\b|ebola|nipah|mpox"),
    ("NCDs", r"cancer|oncolog|diabet|hypertens|cardio|heart|stroke|non-?communicable|\bNCDs?\b|tobacco|obesity|kidney|chronic disease|\bEACR\b"),
    ("Occupational health", r"occupational|workplace|silicosis|pneumoconios|ergonomic|industrial hygien|miners\b|factory|workers['’] health|worker safety|cotton sector"),
    ("Travel medicine", r"travel(?:l?er['’]?s?)? (?:medicine|health)|travell?ers?\b|migrant health|port health|points of entry|expedition medicine|yellow fever"),
    ("Environmental health & climate", r"climate|environment|pollution|air quality|\bheat\b|\bWASH\b|water|sanitation|earth grant"),
    ("Maternal & child health", r"maternal|child|newborn|neonat|infant|adolescent|reproductive|women['’]s health|girls|anaemi|anemi|pregnan"),
    ("Nutrition", r"nutrition|malnutrition|stunting|food security|\bdiet|anaemi|anemi"),
    ("Mental health", r"mental health|depress|suicid|psychiatr|wellbeing|well-being|substance"),
    ("Health systems & policy", r"health system|policy|primary care|primary health|universal health|financing|governance|workforce|insurance|health services|health economics|\bCHE Research"),
    ("Digital health & AI", r"digital|\bAI\b|artificial intelligence|machine learning|data science|telemedicine|mHealth|technology|innovation"),
    ("One Health & AMR", r"one health|antimicrobial|\bAMR\b|zoono|animal health|veterinar"),
    ("Equity & gender", r"equity|gender|women|girls|disabilit|tribal|marginali|inclusion|human rights"),
]]
# ---------- jobs and postdocs ----------
JOB_TYPES = ["Job / post", "Postdoctoral fellowship"]
# what an advert asks for; the same names are in opp-fields.js
QUAL_RULES = [(a, re.compile(p, re.I)) for a, p in [
    ("MD Community Medicine / PSM", r"community medicine|(?:preventive|social) (?:and|&) (?:social|preventive) medicine|\bP\.?S\.?M\.?(?=\W|$)|\bS\.?P\.?M\.?\)"),
    ("MPH or public health degree", r"\bM\.?P\.?H\b|(?:master|degree|m\.? ?sc\.?|diploma|post[- ]?graduat\w+)[^.;\n]{0,40}(?:public health|epidemiology)|\bMAE\b"),
    ("PhD / postdoctoral", r"\bph\.? ?d\b|post-?doc|doctoral|doctorate"),
    ("MBBS or medical degree", r"\bM\.?B\.?B\.?S\b|medical (?:degree|graduate)|degree in medicine"),
    ("Other degree", r"\b(?:B|M)\.? ?(?:Sc|A|Tech|Com|BA|SW)\b|graduat(?:e|ion)|bachelor|diploma|12th|10th|matric"),
]]
QUALS = [a for a, _ in QUAL_RULES]


def quals_of(text):
    found = [a for a, rx in QUAL_RULES if rx.search(text or "")]
    return [a for a in found if a != "Other degree" or len(found) == 1]


# ---------- who can apply, and what it pays for ----------
# The standard names. opp-fields.js holds the same two lists for the website, the review page and the Team ticks;
# test_opp_fields.py fails if they differ. Only what the headline says is ticked: nothing found = "Not stated".
AUDIENCE_RULES = [(a, re.compile(p, re.I)) for a, p in [
    ("Students (UG, PG)", r"\bstudents?\b|master['’]?s\b|undergraduate|postgraduate|\binterns?(?:hips?)?\b|studentship|\byouth\b"),
    ("PhD & early career", r"\bph\.?d\b|(?:pre|post)-?doctoral|early[- ]career|\byoung (?:research|scien|scholar|investigat|profession)"),
    ("Medical college faculty", r"\bfaculty\b|medical colleges?\b|medical teachers?|professors?\b|medical educat"),
    ("Researchers & scientists", r"\bresearch (?:grants?|proposals?|fund)|(?<!young )\bresearchers?\b|scientists?\b|investigators?\b|call for abstracts|abstract submission|\bscholars\b|grant for [\w\s-]*research|^(?!.*(?:doctoral|ph\.?d|master)).*research fellowships?"),
    ("Health workers & clinicians", r"\bnurs(?:e|es|ing)\b|health[- ]?workers?\b|healthcare professionals|\bASHAs?\b|\bdoctors?\b|clinicians?\b|physicians?\b|frontline|midwi"),
    ("NGOs & non-profits", r"\bNGOs?\b|civil society|\bCSR\b|non-?profits?\b|\bCSOs?\b|voluntary organi"),
    ("Government & institutions", r"(?:for|to|from|by) (?:\w+ )?(?:institutions|universities|state governments?|medical colleges|hospitals)\b|host institutions?"),
    ("Start-ups & innovators", r"start-?ups?\b|innovators?\b|entrepreneurs?\b"),
    ("Other (such as journalists)", r"journalists?\b|\bartists?\b|\bteachers\b"),
]]
AUDIENCES = [a for a, _ in AUDIENCE_RULES]
GOVT_COLLEGE = "Government medical colleges only"
_GOVT = re.compile(r"(?:government|govt\.?) medical colleges?", re.I)
OLD_AUDIENCES = {"Researchers": ["Researchers & scientists"], "Students & early career": ["Students (UG, PG)", "PhD & early career"],
                 "Health workers": ["Health workers & clinicians"], "NGOs": ["NGOs & non-profits"]}

SUPPORT_RULES = [(a, re.compile(p, re.I)) for a, p in [
    ("Research project", r"\bresearch (?:grants?|proposals?|projects?|fund)|seed grant|(?:grant|fund\w*) for [\w\s-]*research\b"),
    ("Clinical trial", r"clinical trials?|\bRCTs?\b|randomi[sz]ed|\btrials? (?:funding|grants?|network)"),
    ("Implementation & programmes", r"implementation|implementing partner|scale-?up|scaling|pilot (?:project|programme)"),
    ("Fellowship or degree", r"fellowships?\b|\bph\.?d\b|master['’]?s\b|studentship|^(?!.*(?:conference|media|travel)).*scholarships?\b"),
    ("Workshop & training", r"training (?:grants?|awards?)|(?:to|for) (?:hold|holding|organi[sz]\w+|conduct\w*) [\w\s]*(?:workshop|seminar|training)|capacity[- ]building|internships?\b|summer school"),
    ("Travel & conference", r"travel (?:grants?|awards?|bursar|fund|support|scholarship|fellowship)|conference (?:scholarship|registration|grants?|bursar)|media (?:scholarship|fellowship)|(?:hold|holding|organi[sz]\w+) [\w\s]*conference"),
    ("Innovation & product", r"innovations?\b|prototype|product development|start-?ups?\b|\bAI[ -](?:grants?|powered)"),
    ("Centre or equipment", r"(?:research|excellence|advanced) (?:centres?|centers?)\b|(?:centres?|centers?) (?:of|for) (?:excellence|advanced)|equipment|infrastructure"),
]]
SUPPORTS = [a for a, _ in SUPPORT_RULES]
EVENT = re.compile(r"conference|webinar|workshop|training|course", re.I)     # same as EVENT_RX in admin.qmd


def audience_of(title):
    return [a for a, rx in AUDIENCE_RULES if rx.search(title)]


def upgrade_audience(names):
    """Old "For" names to the standard ones, in the standard order."""
    new = {n for a in names or [] for n in OLD_AUDIENCES.get(a, [a])}
    return [a for a in AUDIENCES if a in new]


def govt_college(title):
    return "only" if _GOVT.search(title) else ""


def supports_of(title, typ=""):
    """What a call pays for. A workshop or conference is something to attend: only a travel award counts."""
    found = [a for a, rx in SUPPORT_RULES if rx.search(title)]
    return [a for a in found if a == "Travel & conference"] if EVENT.search(typ) else found


OLD_AREAS = {
    "Research methods & epidemiology": ["Epidemiology", "Research methods & biostatistics"],
    "Environmental & occupational health": ["Environmental health & climate", "Occupational health"],
}


def upgrade_areas(areas):
    out = []
    for a in areas or ["All areas"]:
        out += [b for b in OLD_AREAS.get(a, [a]) if b not in out]
    return out


def areas_of(title):
    return [a for a, rx in AREA_RULES if rx.search(title)] or ["All areas"]


def place_of(title, org=""):
    """Country where the host is or the event is held, 'Online', 'Several countries' or ''."""
    found = [c for c, rx in _PLACE.items() if rx.search(title)]
    if len(found) == 1:
        return found[0]
    if len(found) > 1:
        return "Several countries"
    if _ONLINE.search(title):
        return "Online"
    if re.search(r"universit|school of|institute|county|\(\.gov\)|\.edu", org, re.I):   # the host itself, not a newspaper
        return next((c for c, rx in _PLACE.items() if rx.search(org)), "")
    return "India" if _INDIAN_FUNDER.search(title) else ""


def open_to(title):
    """Who may apply, only when the headline says so (or it is a national scheme); otherwise ''."""
    for label, rx in _OPEN_RULES:
        if rx.search(title):
            return label
    return "India" if _INDIAN_FUNDER.search(title) else ""


def region_of(place, opened, hint=""):
    """The older India / Global label, still used in shared messages."""
    if place == "India" or opened == "India":
        return "India"
    return "Global" if place or opened else (hint or "Global")
