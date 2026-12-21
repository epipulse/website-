"""Build the Epinava public health calendar for one year.

Writes data/calendar-<year>.json (for the website) and
data/epinava-health-calendar-<year>.ics (to import or subscribe to in
Google Calendar, Outlook or Apple Calendar). Days defined by a rule such as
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


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60]


events = []
for title, start, end, scope, theme, org in sorted(EVENTS, key=lambda e: e[1]):
    events.append({"id": f"{start.isoformat()}-{slug(title)}", "title": title, "start": start.isoformat(),
                   "end": end.isoformat() if end else None, "scope": scope, "theme": theme, "organiser": org})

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
