"""Build the Epinava public health calendar for one year.

Writes data/calendar-<year>.json (for the website),
data/epinava-health-calendar-<year>.ics (to import or subscribe to in
Google Calendar, Outlook or Apple Calendar) and the list of dates and colours
inside day-colour.js, which gives the whole site the colour of the day. Days defined by a rule such as
"second Thursday of March" are calculated for the year. Standard library only.

Usage: python scripts/build_calendar.py 2027
"""
import calendar
import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
YEAR = int(sys.argv[1]) if len(sys.argv) > 1 else dt.date.today().year + 1


def nth_weekday(month, weekday, n):
    """n-th weekday (0=Mon) of month; n=-1 for the last one."""
    days = [d for d in calendar.Calendar().itermonthdates(YEAR, month) if d.month == month and d.weekday() == weekday]
    return days[n if n < 0 else n - 1]


def D(m, d):
    return dt.date(YEAR, m, d)


MON, TUE, WED, THU, FRI, SAT, SUN = range(7)
G, I = "Global", "India"

# (title, start, end or None, scope, theme, organiser)
EVENTS = [
    ("National Youth Day", D(1, 12), None, I, "Youth and adolescent health", "Government of India"),
    ("National Girl Child Day", D(1, 24), None, I, "Maternal and child health", "Ministry of Women and Child Development"),
    ("Anti-Leprosy Day (Sparsh Leprosy Awareness Campaign begins)", D(1, 30), None, I, "Communicable diseases", "MoHFW, National Leprosy Eradication Programme"),
    ("World Neglected Tropical Diseases Day", D(1, 30), None, G, "Communicable diseases", "WHO"),
    ("World Leprosy Day", nth_weekday(1, SUN, -1), None, G, "Communicable diseases", "Observed on the last Sunday of January"),
    ("World Cancer Day", D(2, 4), None, G, "Non-communicable diseases", "Union for International Cancer Control"),
    ("International Day of Zero Tolerance for Female Genital Mutilation", D(2, 6), None, G, "Gender and health", "United Nations"),
    ("International Epilepsy Day", nth_weekday(2, MON, 2), None, G, "Non-communicable diseases", "Observed on the second Monday of February"),
    ("National Deworming Day (round 1)", D(2, 10), None, I, "Maternal and child health", "MoHFW"),
    ("International Day of Women and Girls in Science", D(2, 11), None, G, "Gender and health", "United Nations"),
    ("Rare Disease Day", D(2, calendar.monthrange(YEAR, 2)[1]), None, G, "Non-communicable diseases", "Observed on the last day of February"),
    ("National Science Day", D(2, 28), None, I, "Science and research", "Government of India"),
    ("World Hearing Day", D(3, 3), None, G, "Non-communicable diseases", "WHO"),
    ("International Women's Day", D(3, 8), None, G, "Gender and health", "United Nations"),
    ("World Kidney Day", nth_weekday(3, THU, 2), None, G, "Non-communicable diseases", "Observed on the second Thursday of March"),
    ("National Vaccination Day", D(3, 16), None, I, "Immunisation", "MoHFW"),
    ("World Oral Health Day", D(3, 20), None, G, "Non-communicable diseases", "FDI World Dental Federation"),
    ("World Down Syndrome Day", D(3, 21), None, G, "Disability and inclusion", "United Nations"),
    ("World Water Day", D(3, 22), None, G, "Environmental health", "United Nations"),
    ("World Tuberculosis Day", D(3, 24), None, G, "Communicable diseases", "WHO"),
    ("World Autism Awareness Day", D(4, 2), None, G, "Disability and inclusion", "United Nations"),
    ("World Health Day", D(4, 7), None, G, "Health systems", "WHO"),
    ("National Safe Motherhood Day", D(4, 11), None, I, "Maternal and child health", "White Ribbon Alliance India"),
    ("World Chagas Disease Day", D(4, 14), None, G, "Communicable diseases", "WHO"),
    ("World Haemophilia Day", D(4, 17), None, G, "Non-communicable diseases", "World Federation of Hemophilia"),
    ("World Immunization Week", D(4, 24), D(4, 30), G, "Immunisation", "WHO"),
    ("World Malaria Day", D(4, 25), None, G, "Communicable diseases", "WHO"),
    ("World Asthma Day", nth_weekday(5, TUE, 1), None, G, "Non-communicable diseases", "Observed on the first Tuesday of May (GINA)"),
    ("World Hand Hygiene Day", D(5, 5), None, G, "Infection prevention", "WHO"),
    ("World Thalassaemia Day", D(5, 8), None, G, "Non-communicable diseases", "Thalassaemia International Federation"),
    ("International Nurses Day", D(5, 12), None, G, "Health workforce", "International Council of Nurses"),
    ("National Dengue Day", D(5, 16), None, I, "Communicable diseases", "MoHFW, NCVBDC"),
    ("World Hypertension Day", D(5, 17), None, G, "Non-communicable diseases", "World Hypertension League"),
    ("Menstrual Hygiene Day", D(5, 28), None, G, "Gender and health", "Menstrual Hygiene Day initiative"),
    ("World No Tobacco Day", D(5, 31), None, G, "Non-communicable diseases", "WHO"),
    ("World Environment Day", D(6, 5), None, G, "Environmental health", "UN Environment Programme"),
    ("World Food Safety Day", D(6, 7), None, G, "Nutrition and food safety", "WHO and FAO"),
    ("World Blood Donor Day", D(6, 14), None, G, "Health systems", "WHO"),
    ("World Elder Abuse Awareness Day", D(6, 15), None, G, "Healthy ageing", "United Nations"),
    ("World Sickle Cell Day", D(6, 19), None, G, "Non-communicable diseases", "United Nations"),
    ("International Day of Yoga", D(6, 21), None, G, "Healthy lifestyles", "United Nations"),
    ("International Day against Drug Abuse and Illicit Trafficking", D(6, 26), None, G, "Mental health and substance use", "UNODC"),
    ("National Doctors' Day", D(7, 1), None, I, "Health workforce", "India"),
    ("World Zoonoses Day", D(7, 6), None, G, "One Health", "Observed globally"),
    ("World Population Day", D(7, 11), None, G, "Population and family planning", "UNFPA"),
    ("World Drowning Prevention Day", D(7, 25), None, G, "Injury prevention", "WHO"),
    ("World Hepatitis Day", D(7, 28), None, G, "Communicable diseases", "WHO"),
    ("ORS Day", D(7, 29), None, I, "Maternal and child health", "India"),
    ("World Breastfeeding Week", D(8, 1), D(8, 7), G, "Maternal and child health", "WABA, WHO and UNICEF"),
    ("National Deworming Day (round 2)", D(8, 10), None, I, "Maternal and child health", "MoHFW"),
    ("National Eye Donation Fortnight", D(8, 25), D(9, 8), I, "Non-communicable diseases", "MoHFW, NPCBVI"),
    ("National Sports Day", D(8, 29), None, I, "Healthy lifestyles", "Government of India"),
    ("Rashtriya Poshan Maah (National Nutrition Month)", D(9, 1), D(9, 30), I, "Nutrition and food safety", "Ministry of Women and Child Development"),
    ("National Nutrition Week", D(9, 1), D(9, 7), I, "Nutrition and food safety", "India"),
    ("World Suicide Prevention Day", D(9, 10), None, G, "Mental health and substance use", "IASP and WHO"),
    ("World First Aid Day", nth_weekday(9, SAT, 2), None, G, "Injury prevention", "Observed on the second Saturday of September (IFRC)"),
    ("World Patient Safety Day", D(9, 17), None, G, "Health systems", "WHO"),
    ("World Alzheimer's Day", D(9, 21), None, G, "Healthy ageing", "Alzheimer's Disease International"),
    ("World Contraception Day", D(9, 26), None, G, "Population and family planning", "Observed globally"),
    ("World Rabies Day", D(9, 28), None, G, "One Health", "Global Alliance for Rabies Control"),
    ("World Heart Day", D(9, 29), None, G, "Non-communicable diseases", "World Heart Federation"),
    ("International Day of Older Persons", D(10, 1), None, G, "Healthy ageing", "United Nations"),
    ("Breast Cancer Awareness Month", D(10, 1), D(10, 31), G, "Non-communicable diseases", "Observed globally in October"),
    ("World Mental Health Day", D(10, 10), None, G, "Mental health and substance use", "World Federation for Mental Health"),
    ("World Sight Day", nth_weekday(10, THU, 2), None, G, "Non-communicable diseases", "Observed on the second Thursday of October (IAPB)"),
    ("Global Handwashing Day", D(10, 15), None, G, "Infection prevention", "Global Handwashing Partnership"),
    ("World Food Day", D(10, 16), None, G, "Nutrition and food safety", "FAO"),
    ("Global Iodine Deficiency Disorders Prevention Day", D(10, 21), None, G, "Nutrition and food safety", "Observed globally"),
    ("World Polio Day", D(10, 24), None, G, "Immunisation", "Rotary International"),
    ("World Stroke Day", D(10, 29), None, G, "Non-communicable diseases", "World Stroke Organization"),
    ("World Pneumonia Day", D(11, 12), None, G, "Communicable diseases", "Stop Pneumonia"),
    ("World Diabetes Day", D(11, 14), None, G, "Non-communicable diseases", "International Diabetes Federation and WHO"),
    ("National Newborn Week", D(11, 15), D(11, 21), I, "Maternal and child health", "MoHFW"),
    ("World COPD Day", nth_weekday(11, WED, 3), None, G, "Non-communicable diseases", "Observed on the third Wednesday of November (GOLD)"),
    ("World AMR Awareness Week", D(11, 18), D(11, 24), G, "Infection prevention", "WHO, FAO, UNEP and WOAH"),
    ("World Toilet Day", D(11, 19), None, G, "Environmental health", "United Nations"),
    ("World AIDS Day", D(12, 1), None, G, "Communicable diseases", "UNAIDS"),
    ("International Day of Persons with Disabilities", D(12, 3), None, G, "Disability and inclusion", "United Nations"),
    ("Universal Health Coverage Day", D(12, 12), None, G, "Health systems", "United Nations"),
]

# The site's colour on each day: title -> (colour, its name, where it comes from[, how]).
#   "campaign": the organiser, WHO or the UN uses this colour for the day
#   "linked":   widely used for the topic, but not confirmed by the day's organiser
#   "epinava":  no recognised colour was found, so Epinava picked one
# "quiet" gives muted colours, for days of mourning or violence. "first" settles a tie:
# when two events of the same length start on the same day, this one gives the colour.
CAMPAIGN, LINKED, OWN = "campaign", "linked", "epinava"
COLOURS = {
    "National Youth Day": ("#E07A00", "saffron", OWN),
    "National Girl Child Day": ("#D6458B", "pink", OWN),
    "Anti-Leprosy Day (Sparsh Leprosy Awareness Campaign begins)": ("#3F5E8C", "slate blue", OWN, "quiet", "first"),
    "World Neglected Tropical Diseases Day": ("#E8730C", "orange", LINKED),
    "World Leprosy Day": ("#2F6DB5", "blue", OWN),
    "World Cancer Day": ("#FF7342", "orange", CAMPAIGN),
    "International Day of Zero Tolerance for Female Genital Mutilation": ("#6B5B8C", "muted violet", OWN, "quiet"),
    "International Epilepsy Day": ("#7B3FA0", "purple", CAMPAIGN),
    "National Deworming Day (round 1)": ("#4C8C2B", "leaf green", OWN),
    "International Day of Women and Girls in Science": ("#5B4BB7", "indigo", OWN),
    "Rare Disease Day": ("#D6177A", "pink", CAMPAIGN, "first"),
    "National Science Day": ("#2563B8", "blue", OWN),
    "World Hearing Day": ("#0077B6", "blue", OWN),
    "International Women's Day": ("#7B2D8E", "purple", CAMPAIGN),
    "World Kidney Day": ("#C8501E", "burnt orange", OWN),
    "National Vaccination Day": ("#1F6FB2", "blue", OWN),
    "World Oral Health Day": ("#0086A8", "aqua", OWN),
    "World Down Syndrome Day": ("#1D5FBF", "blue", CAMPAIGN),
    "World Water Day": ("#0A7EC2", "water blue", OWN),
    "World Tuberculosis Day": ("#C8102E", "red", CAMPAIGN),
    "World Autism Awareness Day": ("#C99700", "gold", LINKED),
    "World Health Day": ("#0093D5", "WHO blue", OWN),
    "National Safe Motherhood Day": ("#C2476F", "rose", OWN),
    "World Chagas Disease Day": ("#8A5A2B", "earth brown", OWN),
    "World Haemophilia Day": ("#C8102E", "red", CAMPAIGN),
    "World Immunization Week": ("#1F6FB2", "blue", OWN),
    "World Malaria Day": ("#C65A11", "burnt orange", OWN),
    "World Asthma Day": ("#3C7DB0", "sky blue", OWN),
    "World Hand Hygiene Day": ("#008C95", "turquoise", OWN),
    "World Thalassaemia Day": ("#C8102E", "red", CAMPAIGN),
    "International Nurses Day": ("#2B6CB0", "blue", OWN),
    "National Dengue Day": ("#8F3B1B", "rust", OWN),
    "World Hypertension Day": ("#B5273A", "red", OWN),
    "Menstrual Hygiene Day": ("#C92A3B", "red", LINKED),
    "World No Tobacco Day": ("#6B675F", "ash grey", OWN),
    "World Environment Day": ("#2E8B2E", "leaf green", OWN),
    "World Food Safety Day": ("#B7791F", "amber", OWN),
    "World Blood Donor Day": ("#C8102E", "red", LINKED),
    "World Elder Abuse Awareness Day": ("#7A4B9A", "purple", CAMPAIGN, "quiet"),
    "World Sickle Cell Day": ("#8E1B3A", "burgundy", LINKED),
    "International Day of Yoga": ("#E2711D", "saffron", OWN),
    "International Day against Drug Abuse and Illicit Trafficking": ("#34507A", "slate blue", OWN),
    "National Doctors' Day": ("#1E6091", "blue", OWN),
    "World Zoonoses Day": ("#6B7A1E", "olive", OWN),
    "World Population Day": ("#E07B00", "orange", OWN),
    "World Drowning Prevention Day": ("#0077C8", "blue", CAMPAIGN),
    "World Hepatitis Day": ("#3E9B35", "green", LINKED),
    "ORS Day": ("#E07B39", "orange", OWN),
    "World Breastfeeding Week": ("#D4A017", "gold", CAMPAIGN),
    "National Deworming Day (round 2)": ("#4C8C2B", "leaf green", OWN),
    "National Eye Donation Fortnight": ("#2A6F97", "deep blue", OWN),
    "National Sports Day": ("#1D4ED8", "blue", OWN),
    "Rashtriya Poshan Maah (National Nutrition Month)": ("#6A8F1B", "harvest green", OWN),
    "National Nutrition Week": ("#C05E14", "carrot orange", OWN),
    "World Suicide Prevention Day": ("#E8A317", "muted yellow", CAMPAIGN, "quiet"),
    "World First Aid Day": ("#D12A2A", "red", OWN),
    "World Patient Safety Day": ("#F28C00", "orange", CAMPAIGN),
    "World Alzheimer's Day": ("#6F3FA0", "purple", CAMPAIGN),
    "World Contraception Day": ("#C23B7A", "magenta", OWN),
    "World Rabies Day": ("#B23A2E", "brick red", OWN),
    "World Heart Day": ("#D0021B", "red", CAMPAIGN),
    "International Day of Older Persons": ("#874B78", "plum", OWN),
    "Breast Cancer Awareness Month": ("#E0559A", "pink", LINKED),
    "World Mental Health Day": ("#3A9D45", "green", LINKED),
    "World Sight Day": ("#1E73BE", "blue", OWN),
    "Global Handwashing Day": ("#0096B4", "aqua", OWN),
    "World Food Day": ("#D08A12", "wheat gold", OWN),
    "Global Iodine Deficiency Disorders Prevention Day": ("#5A4FA3", "iodine violet", OWN),
    "World Polio Day": ("#D32011", "red", LINKED),
    "World Stroke Day": ("#A83262", "crimson", OWN),
    "World Pneumonia Day": ("#0072CE", "blue", CAMPAIGN),
    "World Diabetes Day": ("#1F74C4", "blue", CAMPAIGN),
    "National Newborn Week": ("#B85C8E", "soft pink", OWN),
    "World COPD Day": ("#E77A12", "orange", LINKED),
    "World AMR Awareness Week": ("#2E9BD6", "light blue", CAMPAIGN),
    "World Toilet Day": ("#1E88A8", "teal blue", OWN),
    "World AIDS Day": ("#C8102E", "red", CAMPAIGN),
    "International Day of Persons with Disabilities": ("#6D3FA9", "purple", LINKED),
    "Universal Health Coverage Day": ("#0E7FB8", "blue", OWN),
}


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60]


events = []
for title, start, end, scope, theme, org in sorted(EVENTS, key=lambda e: e[1]):
    events.append({"id": f"{start.isoformat()}-{slug(title)}", "title": title, "start": start.isoformat(),
                   "end": end.isoformat() if end else None, "scope": scope, "theme": theme, "organiser": org})
    hexcode, name, basis, *how = COLOURS[title]        # a new event needs a colour too
    events[-1]["colour"] = {"hex": hexcode, "name": name, "basis": basis, **{h: True for h in how}}

out = {"year": YEAR, "generated": dt.date.today().isoformat(),
       "note": "Dates set by a rule (for example 'second Thursday of March') are calculated. Check the organiser's announcement for theme and any change of date.",
       "events": events}
(ROOT / "data").mkdir(exist_ok=True)
(ROOT / "data" / f"calendar-{YEAR}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")


def ics_text(s):
    return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Epinava//Public Health Calendar//EN", "CALSCALE:GREGORIAN",
         "METHOD:PUBLISH", f"X-WR-CALNAME:Epinava Public Health Calendar {YEAR}", "X-WR-TIMEZONE:Asia/Kolkata",
         "X-WR-CALDESC:Global and Indian health days and campaigns, compiled by Epinava"]
for e in events:
    s = dt.date.fromisoformat(e["start"])
    last = dt.date.fromisoformat(e["end"]) if e["end"] else s
    lines += ["BEGIN:VEVENT", f"UID:{e['id']}@epinava-health-calendar", f"DTSTAMP:{stamp}",
              f"DTSTART;VALUE=DATE:{s:%Y%m%d}", f"DTEND;VALUE=DATE:{last + dt.timedelta(days=1):%Y%m%d}",
              f"SUMMARY:{ics_text(e['title'])}",
              f"DESCRIPTION:{ics_text(e['scope'] + ' · ' + e['theme'] + ' · ' + e['organiser'])}",
              f"CATEGORIES:{ics_text(e['theme'])}", "TRANSP:TRANSPARENT", "END:VEVENT"]
lines.append("END:VCALENDAR")
(ROOT / "data" / f"epinava-health-calendar-{YEAR}.ics").write_text("\r\n".join(lines) + "\r\n", encoding="utf-8", newline="")
print(f"{len(events)} events for {YEAR}")

# The dates and colours inside day-colour.js, from every year's calendar.
days = []
for f in sorted((ROOT / "data").glob("calendar-*.json")):
    for e in json.loads(f.read_text(encoding="utf-8"))["events"]:
        c = e.get("colour")
        if c:
            days.append([e["id"], e["title"], e["start"], e["end"] or e["start"], c["hex"], c["name"],
                         ("q" if c.get("quiet") else "") + ("f" if c.get("first") else "")])
js = ROOT / "day-colour.js"
block = "/*DAYS*/[\n" + ",\n".join("    " + json.dumps(d, ensure_ascii=False) for d in days) + "\n  ]/*END*/"
js.write_text(re.sub(r"/\*DAYS\*/.*?/\*END\*/", lambda m: block, js.read_text(encoding="utf-8"), flags=re.S), encoding="utf-8")
