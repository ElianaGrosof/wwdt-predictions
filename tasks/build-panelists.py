"""Each panelist's overall prediction record, for "Who predicted it?" in the details box.

    python3 tasks/build-panelists.py "<path to WWDT Predictions - Current.xlsx>"

Writes src/data/panelists.json: { "<predictor>": { "exact": n, "partial": n, "total": n } }
using match_level_simplified, counted the same way as summary.json:
total = Exact or close + Partially correct + No match found (excludes not yet assessable,
not a prediction, prediction unavailable).
"""
import json, sys, os
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "src", "data")
wb = openpyxl.load_workbook(sys.argv[1], read_only=True)
rows = list(wb["Predictions"].iter_rows(values_only=True))
I = {h: i for i, h in enumerate(rows[0])}
KEY = {"Exact or close": "exact", "Partially correct": "partial", "No match found in this pass": None}
out = {}
for r in rows[1:]:
    lvl = r[I["match_level_simplified"]]
    if lvl not in KEY:
        continue
    who = str(r[I["predictor"]] or "").strip()
    if not who:
        continue
    p = out.setdefault(who, {"exact": 0, "partial": 0, "total": 0})
    p["total"] += 1
    if KEY[lvl]:
        p[KEY[lvl]] += 1
# every panelist in matches.json must have a record
missing = {d["who"] for d in json.load(open(os.path.join(DATA, "matches.json")))} - set(out)
if missing:
    sys.exit(f"no record for: {sorted(missing)}")
out = dict(sorted(out.items(), key=lambda kv: (-kv[1]["total"], kv[0])))
with open(os.path.join(DATA, "panelists.json"), "w") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
    f.write("\n")
print(f"wrote {len(out)} panelists; {sum(p['total'] for p in out.values())} predictions")
