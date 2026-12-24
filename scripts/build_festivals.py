"""Build the calendar of Indian festivals and national holidays for one year.

Writes data/festivals-<year>.json (for the calendar page) and
data/epinava-festivals-<year>.ics (a separate subscription, so people who only
want health days do not get festivals). Standard library only.

Every date is copied from a government list, never worked out here. For a new
year, replace FESTIVALS with the dates of that year's lists.
What is in: religious, new year, harvest and tribal festivals, and the three
national holidays. Birthdays of public figures are left out.

Usage: python scripts/build_festivals.py 2027
"""
import datetime as dt
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
YEAR = int(sys.argv[1]) if len(sys.argv) > 1 else 2027

SOURCES = {
    "C": "Government of India, Department of Personnel and Training, holidays for 2027, order 12/2/2023-JCA of 16 July 2026",
    "AR": "Arunachal Pradesh, order GA-10/2015 of 6 October 2026",
    "GJ": "Gujarat, order GS/34/2026/GAD of 4 November 2026",
    "JH": "Jharkhand, order 7024 of 25 November 2026",
    "KL": "Kerala, order G.O.(P) 22/2026/GAD of 1 October 2026",
    "MN": "Manipur, order LIB-101/1/2022-GAD of 22 October 2026",
    "ML": "Meghalaya, order GAA.87/2026/18 of 15 October 2026",
    "NL": "Nagaland, order GAB/GEN/16/2010 of 1 October 2026",
    "OD": "Odisha, order 44019 of 30 October 2026",
    "PB": "Punjab, order 06/03/2026-2PP3/551 of 15 October 2026",
    "SK": "Sikkim, order 107/Home/2026 of October 2026",
    "TG": "Telangana, order G.O.Rt. 1743 of 28 November 2026",
    "TR": "Tripura, order F.17(1)-GA(SA)/2026 of 1 December 2026",
}
SHORT = {"C": "central government list", "AR": "Arunachal Pradesh", "GJ": "Gujarat", "JH": "Jharkhand", "KL": "Kerala",
         "MN": "Manipur", "ML": "Meghalaya", "NL": "Nagaland", "OD": "Odisha", "PB": "Punjab", "SK": "Sikkim",
         "TG": "Telangana", "TR": "Tripura"}

HI, MU, CH, SI, JA, BU, PA = "Hindu", "Muslim", "Christian", "Sikh", "Jain", "Buddhist", "Parsi"
NEW, TRI, NAT = "Harvest and new year", "Tribal and regional", "National holiday"
MOON = "Depends on the sighting of the moon, so the date may move by a day."

# (name, first day, last day or None, group, where, source[, note[, kind]]); days as (month, day).
# kind "observance" is for days of mourning or prayer that are not celebrations.
FESTIVALS = [
    ("Sohrai", (1, 12), (1, 13), TRI, "Jharkhand", "JH"),
    ("Lohri", (1, 13), None, NEW, "Punjab and north India", "PB"),
    ("Makar Sankranti and Magha Bihu", (1, 14), None, NEW, "Across India; Magha Bihu in Assam", "C"),
    ("Pongal", (1, 15), None, NEW, "Tamil Nadu", "C"),
    ("Guru Gobind Singh's birthday", (1, 15), None, SI, "Across India", "C"),
    ("Gaan-Ngai", (1, 20), None, TRI, "Zeliangrong community, Manipur", "MN"),
    ("Republic Day", (1, 26), None, NAT, "All of India", "C"),
    ("Losar and Sonam Lochhar", (2, 7), None, BU, "Sikkim", "SK", "Ladakh and Arunachal Pradesh set their own dates."),
    ("Basant Panchami (Sri Panchami)", (2, 11), None, HI, "North and east India", "C"),
    ("Lui-Ngai-Ni", (2, 15), None, TRI, "Naga communities, Manipur", "MN"),
    ("Guru Ravidas's birthday", (2, 20), None, HI, "North India", "C"),
    ("Sekrenyi", (2, 25), None, TRI, "Angami community, Nagaland", "NL"),
    ("Nyokum Yullo", (2, 26), None, TRI, "Nyishi community, Arunachal Pradesh", "AR"),
    ("Jamat-ul-Vida", (3, 5), None, MU, "Across India", "C", MOON, "observance"),
    ("Maha Shivaratri", (3, 6), None, HI, "Across India", "C"),
    ("Id-ul-Fitr", (3, 10), None, MU, "Across India", "C", MOON),
    ("Holika Dahan and Dol Yatra", (3, 22), None, HI, "Across India; Dol Yatra in Bengal, Odisha and Assam", "C"),
    ("Yaoshang", (3, 22), (3, 23), TRI, "Manipur", "MN"),
    ("Holi", (3, 23), None, HI, "Across India", "C"),
    ("Good Friday", (3, 26), None, CH, "Across India", "C", "", "observance"),
    ("Easter Sunday", (3, 28), None, CH, "Across India", "C"),
    ("Aoleang", (4, 1), (4, 2), TRI, "Konyak community, Nagaland", "NL"),
    ("Mopin", (4, 5), None, TRI, "Galo community, Arunachal Pradesh", "AR"),
    ("Ugadi, Gudi Padwa and Cheti Chand", (4, 7), None, NEW, "Andhra Pradesh, Telangana, Karnataka, Maharashtra and Sindhi communities", "C"),
    ("Sajibu Cheiraoba", (4, 7), None, NEW, "Manipur", "MN"),
    ("Sarhul", (4, 9), None, TRI, "Jharkhand", "JH"),
    ("Vaisakhi", (4, 14), None, NEW, "Punjab and north India", "C"),
    ("Tamil New Year (Mesadi)", (4, 14), None, NEW, "Tamil Nadu", "C"),
    ("Sangken", (4, 14), None, BU, "Arunachal Pradesh", "AR"),
    ("Biju and Buisu", (4, 14), None, TRI, "Tripura", "TR"),
    ("Vishu", (4, 15), None, NEW, "Kerala", "KL", "Kerala's own list says 15 April. The central list says 14 April."),
    ("Bengali New Year and Bohag Bihu", (4, 15), None, NEW, "West Bengal, Tripura and Assam", "C"),
    ("Ram Navami", (4, 15), None, HI, "Across India", "C"),
    ("Mahavir Jayanti", (4, 19), None, JA, "Across India", "C"),
    ("Garia Puja", (4, 21), None, TRI, "Tripura", "TR"),
    ("Moatsu", (5, 2), None, TRI, "Ao community, Nagaland", "NL"),
    ("Id-ul-Zuha (Bakrid)", (5, 17), None, MU, "Across India", "C", MOON),
    ("Buddha Purnima", (5, 20), None, BU, "Across India", "C"),
    ("Raja Sankranti", (6, 15), None, NEW, "Odisha", "OD"),
    ("Muharram (Ashura)", (6, 16), None, MU, "Across India", "C", MOON, "observance"),
    ("Saga Dawa", (6, 18), None, BU, "Sikkim", "SK"),
    ("Rath Yatra and Kang", (7, 5), None, HI, "Odisha and across India; Kang in Manipur", "C"),
    ("Dree", (7, 5), None, TRI, "Apatani community, Arunachal Pradesh", "AR"),
    ("Tuluni", (7, 8), None, TRI, "Sumi community, Nagaland", "NL"),
    ("Kharchi Puja", (7, 11), None, TRI, "Tripura", "TR"),
    ("Behdienkhlam", (7, 12), None, TRI, "Pnar community, Meghalaya", "ML"),
    ("Ker Puja", (7, 27), None, TRI, "Tripura", "TR"),
    ("Tsungremmong", (8, 1), (8, 2), TRI, "Ao community, Nagaland", "NL"),
    ("Bonalu", (8, 2), None, HI, "Telangana", "TG"),
    ("Tendong Lho Rum Faat", (8, 8), None, TRI, "Lepcha community, Sikkim", "SK"),
    ("Independence Day", (8, 15), None, NAT, "All of India", "C"),
    ("Milad-un-Nabi (Id-e-Milad)", (8, 15), None, MU, "Across India", "C", MOON),
    ("Parsi New Year (Navroz)", (8, 15), None, PA, "Parsi communities, mainly Maharashtra and Gujarat", "C"),
    ("Raksha Bandhan", (8, 17), None, HI, "Across India", "C"),
    ("Janmashtami", (8, 25), None, HI, "Across India", "C", "This is the Vaishnav date in the central list."),
    ("Solung", (9, 1), None, TRI, "Adi community, Arunachal Pradesh", "AR"),
    ("Ganesh Chaturthi", (9, 4), None, HI, "Across India", "C"),
    ("Samvatsari (last day of Paryushan)", (9, 4), None, JA, "Across India", "GJ", "Gujarat and Punjab say 4 September. Rajasthan says 5 September."),
    ("Nuakhai", (9, 5), None, NEW, "Western Odisha", "OD"),
    ("Karma Puja", (9, 11), None, TRI, "Jharkhand", "JH"),
    ("Onam (Thiruvonam)", (9, 12), None, NEW, "Kerala", "C"),
    ("Pang Lhabsol", (9, 15), None, BU, "Sikkim", "SK"),
    ("Gandhi Jayanti", (10, 2), None, NAT, "All of India", "C"),
    ("Durga Puja (Saptami to Navami)", (10, 6), (10, 8), HI, "Across India, mainly the east", "C"),
    ("Saddula Bathukamma", (10, 7), None, HI, "Telangana", "TG"),
    ("Dussehra (Vijaya Dashami)", (10, 9), None, HI, "Across India", "C"),
    ("Maharishi Valmiki's birthday", (10, 15), None, HI, "North India", "C"),
    ("Karwa Chauth", (10, 18), None, HI, "North India", "C"),
    ("Naraka Chaturdashi", (10, 28), None, HI, "Mainly south India", "C"),
    ("Diwali (Deepavali)", (10, 29), None, HI, "Across India", "C", "Some states celebrate it a day earlier, on Naraka Chaturdashi."),
    ("Govardhan Puja", (10, 30), None, HI, "North India", "C"),
    ("Bhai Duj", (10, 31), None, HI, "North and west India", "C"),
    ("Ningol Chakkouba", (10, 31), None, TRI, "Manipur", "MN", "Manipur's own list says 31 October. Nagaland's says 5 November."),
    ("Kut", (11, 1), None, TRI, "Kuki-Chin-Mizo communities, Manipur", "MN"),
    ("Chhath Puja", (11, 4), None, HI, "Bihar, Jharkhand and eastern Uttar Pradesh", "C"),
    ("Tokhu Emong", (11, 6), (11, 7), TRI, "Lotha community, Nagaland", "NL"),
    ("Wangala", (11, 12), None, TRI, "Garo community, Meghalaya", "ML", "Meghalaya's own list says 12 November. Nagaland's says 21 November."),
    ("Guru Nanak's birthday", (11, 14), None, SI, "Across India", "C"),
    ("Lhabab Duechen", (11, 20), None, BU, "Sikkim", "SK"),
    ("Seng Kut Snem", (11, 23), None, TRI, "Khasi community, Meghalaya", "ML"),
    ("Guru Tegh Bahadur's martyrdom day", (11, 24), None, SI, "Across India", "C", "", "observance"),
    ("Hazrat Ali's birthday", (12, 12), None, MU, "Across India", "C", MOON),
    ("Christmas", (12, 25), None, CH, "Across India", "C"),
    ("Losoong (Namsoong)", (12, 28), (12, 31), TRI, "Bhutia and Lepcha communities, Sikkim", "SK", "Sikkim's list also gives 1 January 2028."),
]


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower().replace("'", "")).strip("-")[:50]


events = []
for name, first, last, group, where, source, *rest in sorted(FESTIVALS, key=lambda f: f[1]):
    note = rest[0] if rest else ""
    kind = rest[1] if len(rest) > 1 else ("national" if group == NAT else "festival")
    start = dt.date(YEAR, *first)
    events.append({"id": f"{start.isoformat()}-{slug(name)}", "title": name, "start": start.isoformat(),
                   "end": dt.date(YEAR, *last).isoformat() if last else None, "kind": kind, "group": group,
                   "where": where, "source": SHORT[source], "moon": note == MOON, "note": note})
assert len({e["id"] for e in events}) == len(events)

used = [SOURCES[k] for k in SOURCES if any(f[5] == k for f in FESTIVALS)]
(ROOT / "data" / f"festivals-{YEAR}.json").write_text(
    json.dumps({"year": YEAR, "sources": used, "events": events}, ensure_ascii=False, indent=1), encoding="utf-8")


def ics_text(s):
    return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def fold(line):
    """Calendar files allow 75 bytes a line; the rest goes on a next line that starts with a space."""
    out, b = [], line.encode("utf-8")
    while len(b) > 74:
        cut = 74
        while (b[cut] & 0xC0) == 0x80:
            cut -= 1
        out.append(b[:cut].decode("utf-8"))
        b = b" " + b[cut:]
    return out + [b.decode("utf-8")]


stamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Epinava//Indian Festivals//EN", "CALSCALE:GREGORIAN",
         "METHOD:PUBLISH", f"X-WR-CALNAME:Indian Festivals {YEAR} (Epinava)", "X-WR-TIMEZONE:Asia/Kolkata",
         "X-WR-CALDESC:Festivals and national holidays of India\\, from government holiday lists"]
for e in events:
    s = dt.date.fromisoformat(e["start"])
    last = dt.date.fromisoformat(e["end"] or e["start"])
    text = f"{e['group']} · {e['where']}" + (f"\n{e['note']}" if e["note"] else "") + f"\nDate from: {e['source']}"
    lines += ["BEGIN:VEVENT", f"UID:{e['id']}@epinava-festivals", f"DTSTAMP:{stamp}",
              f"DTSTART;VALUE=DATE:{s:%Y%m%d}", f"DTEND;VALUE=DATE:{last + dt.timedelta(days=1):%Y%m%d}",
              *fold(f"SUMMARY:{ics_text(e['title'])}"), *fold(f"DESCRIPTION:{ics_text(text)}"),
              f"CATEGORIES:{ics_text(e['group'])}", "TRANSP:TRANSPARENT", "END:VEVENT"]
lines.append("END:VCALENDAR")
(ROOT / "data" / f"epinava-festivals-{YEAR}.ics").write_text("\r\n".join(lines) + "\r\n", encoding="utf-8", newline="")
print(f"{len(events)} festivals and holidays for {YEAR}")
