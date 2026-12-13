#!/usr/bin/env python3
"""Construit data/rues.json à partir de l'export JSON du jeu de données
« denominations-emprises-voies-actuelles » (Paris Open Data, ODbL).

Téléchargement :
  curl -o tools/raw_denominations.json \
    'https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/denominations-emprises-voies-actuelles/exports/json'
"""
import json, re, collections, datetime, os

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw_denominations.json")
OUT = os.path.join(HERE, "..", "data", "rues.json")

CODE_RE = re.compile(r"\b[A-Z]{1,3}/\d+\b")  # voies provisoires « voie AA/13 » : le numéro donne l'arrondissement
KNOWN_TYPES = {"avenue", "boulevard", "grande avenue", "quai"}
KNOWN_MIN_LEN = 1000

def cap(s):
    return s[:1].upper() + s[1:]

rows = json.load(open(RAW, encoding="utf-8"))
stats = collections.Counter(total=len(rows))
merged = {}
for r in rows:
    name = (r.get("typo_min") or "").strip()
    arrs = []
    for a in r.get("arrdt") or []:
        m = re.fullmatch(r"(\d{2})e", a)
        if m and 1 <= int(m.group(1)) <= 20:
            arrs.append(int(m.group(1)))
    if not name:
        stats["sans_nom"] += 1; continue
    if CODE_RE.search(name):
        stats["codes_provisoires"] += 1; continue
    if not arrs:
        stats["hors_paris"] += 1; continue
    key = name.casefold()
    e = merged.setdefault(key, {"n": cap(name), "a": set(), "t": r.get("typvoie"), "l": 0})
    if e["a"]:
        stats["homonymes_fusionnes"] += 1
    e["a"].update(arrs)
    e["l"] = max(e["l"], r.get("longueur") or 0)

streets = []
for e in merged.values():
    known = (e["t"] in KNOWN_TYPES) or e["l"] >= KNOWN_MIN_LEN
    item = {"n": e["n"], "a": sorted(e["a"])}
    if e["t"]:
        item["t"] = e["t"]
    if known:
        item["k"] = 1
    streets.append(item)
streets.sort(key=lambda s: s["n"].casefold())

out = {
    "source": "Paris Open Data – « Dénominations des emprises des voies actuelles » (denominations-emprises-voies-actuelles)",
    "source_url": "https://opendata.paris.fr/explore/dataset/denominations-emprises-voies-actuelles/",
    "licence": "Open Database License (ODbL)",
    "licence_url": "https://opendatacommons.org/licenses/odbl/1-0/",
    "generated": datetime.date.today().isoformat(),
    "count": len(streets),
    "known_count": sum(1 for s in streets if s.get("k")),
    "fields": {"n": "nom de la voie", "a": "arrondissement(s)", "t": "type de voie", "k": "1 = voie connue (avenue, boulevard, quai ou longueur >= 1000 m)"},
    "streets": streets,
}
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
print(dict(stats), "streets:", len(streets), "known:", out["known_count"])
print("multi-arr:", sum(1 for s in streets if len(s["a"]) > 1))
print(os.path.getsize(OUT), "bytes")
