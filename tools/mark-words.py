"""Marks place names in cities.csv that are also everyday words or first names ("Essen", "Reading", "Anna").
Spur asks for more evidence before it believes one of them.

Needs de_50k.txt and en_50k.txt from github.com/hermitdave/FrequencyWords (content/2018), passed as a folder:
    python3 tools/mark-words.py path/to/lists
"""
import re, sys, unicodedata

# Everyday words too, but in a sentence about being somewhere they almost always mean the city.
CITY = set("""paris rome london washington chicago berlin tokyo miami boston houston manhattan brooklyn seattle florence vienna
milan venice naples lisbon prague warsaw athens geneva beijing sydney melbourne moscow istanbul dubai shanghai seoul jerusalem
hamburg amsterdam brussels bangkok stockholm munich cologne marseille barcelona toronto montreal vancouver cairo copenhagen
cambridge oxford nashville memphis lyon zurich brighton edinburgh bologna bristol glasgow sheffield dublin budapest hiroshima
kyoto osaka nottingham leeds liverpool manchester birmingham wellington belgrade bucharest havana lima santiago honolulu palermo
casablanca singapur singapore dresden leipzig erlangen dusseldorf hannover helsinki oslo turin cannes monaco malmo verona
sarajevo genoa ferrara valencia beirut damascus tehran mumbai delhi chennai hyderabad denver dallas atlanta philadelphia detroit
pittsburgh sacramento portland oakland adelaide nagasaki yokohama kobe manila taipei bordeaux versailles dover belfast odessa
baltimore milwaukee cincinnati cleveland minneapolis okinawa edinburgh salzburg koln bremen madrid sevilla porto""".split())
RARE = 22000  # words beyond this rank are no everyday words any more ...
SMALL = 6000  # ... unless the place is so small that hardly anybody means it. Cities are sorted by size.


def norm(s):
    s = s.lower().replace("ß", "ss").replace("ø", "o")
    s = "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c))
    return re.sub(r"[^\w ]", " ", s).strip()


words, rare = set(), set()
for lang in ("de", "en"):
    with open(f"{sys.argv[1]}/{lang}.txt", encoding="utf8") as f:
        for i, line in enumerate(f):
            (words if i < RARE else rare).add(norm(line.split()[0]))
with open("cities.csv", encoding="utf8") as f:
    rows = [line.split(",")[:4] for line in f.read().split("\n")[1:] if line]
marked = 0
with open("cities.csv", "w", encoding="utf8") as f:
    f.write("name,land,lat,lon,word\n")
    for i, r in enumerate(rows):
        key = norm(r[0])
        word = " " not in key and (key in words or (i > SMALL and key in rare)) and key not in CITY
        marked += word
        f.write(",".join(r) + (",1" if word else "") + "\n")
print(marked, "of", len(rows), "marked")
