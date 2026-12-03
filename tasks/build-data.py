"""Rebuild the story's data from the project workbook (sheet "Predictions").

    python3 tasks/build-data.py "<path to the workbook .xlsx>"

Needs openpyxl. Opens the workbook read-only and never writes to it. Safe to rerun.

Writes, in src/data/:
  matches.json  every prediction that came true at least in part (outcome_sort_group 1-3):
                a (air date), b (came-true date: month-only -> 15th, year-only -> July 1, first date if
                several are listed), br (first listed date as recorded), m (e exact / c close / p partial),
                who, q, p, cat (topic_category), s (short popup summary), level (Exact / Close /
                Partially correct), src (outcome source URLs; cells may hold several, tab-separated),
                why (outcome_explanation).
                Order: predictions already in matches.json keep their order; new ones are appended,
                sorted by air date. Predictions no longer matched are dropped.
  quiz.json     rebuilt from scratch: every question (same air date + same question_exact, ignoring case and
                punctuation, so "...Prime Day?" and "...Prime Day -" are one question) with at least
                one matching prediction and at least two panelists answering. Answers keep workbook order;
                m is e (exact OR close: Quiz.svelte scores "e" as 2 points), p (partial) or n; matching
                answers also get b (= br) and out (= outcome_explanation). The id is the air date; a second
                question on the same date gets "<date>-2", and so on. A question that already had the bare
                date id keeps it.
  summary.json  exact (= Exact or close) / partial / none counts from match_level_simplified.

Summaries (s) are not in the workbook. They come from, in order:
  1. the current src/data/matches.json (edit an existing summary there),
  2. tasks/summaries_new.json, a list of {a, who, p, s} for predictions added in the 2026-12-02 recheck.
A summary is found by (air date, predictor, prediction text): first exactly, then after normalizing
case, punctuation and accents, then through tasks/prediction_text_map.json if it exists (old text -> new
text, either {"old": "new"} or [{"old": ..., "new": ...}]), then by (air date, prediction) ignoring the
predictor. The build fails loudly if any match has no summary, rather than writing partial data.

Rows whose outcome date is missing are skipped with a warning only if listed in NO_DATE_OK below;
any other missing date fails the build.
"""
import json, sys, os, re, unicodedata
from collections import defaultdict, Counter
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "src", "data")
xlsx = sys.argv[1]

# Known matches with no recorded outcome date (can't be placed on the charts): (air date, predictor)
NO_DATE_OK = set()

wb = openpyxl.load_workbook(xlsx, read_only=True)
rows = list(wb["Predictions"].iter_rows(values_only=True))
wb.close()
I = {h: i for i, h in enumerate(rows[0])}
rows = rows[1:]
col = lambda r, name: r[I[name]] if name in I else None
txt = lambda v: "" if v is None else str(v).strip()

M = {"Exact core outcome": ("e", "Exact"), "Close": ("c", "Close"), "Fuzzy": ("p", "Partially correct")}
QUIZ_M = {"e": "e", "c": "e", "p": "p"}


def norm(s):
    s = unicodedata.normalize("NFKD", txt(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "", s)


def first_date(v):
    """First date in the cell, at the precision recorded: YYYY-MM-DD, YYYY-MM or YYYY."""
    if v is None:
        return None
    if hasattr(v, "strftime"):
        return v.strftime("%Y-%m-%d")
    m = re.search(r"\d{4}(?:-\d{2}(?:-\d{2})?)?", str(v))
    return m.group(0) if m else None


def day(s):
    return s if len(s) == 10 else s + "-15" if len(s) == 7 else s + "-07-01"


# ---- summaries ---------------------------------------------------------------
def load(path, default):
    return json.load(open(path)) if os.path.exists(path) else default


old = load(os.path.join(DATA, "matches.json"), [])
new_s = load(os.path.join(HERE, "summaries_new.json"), [])
tmap = load(os.path.join(HERE, "prediction_text_map.json"), {})
if isinstance(tmap, list):
    tmap = {x["old"]: x["new"] for x in tmap}
tmap_n = {norm(k): norm(v) for k, v in tmap.items()}

exact, by_norm, by_ap = {}, {}, defaultdict(list)
order = {}  # normalized key -> position in the current matches.json
for src_list, is_old in ((old, True), (new_s, False)):
    for d in src_list:
        keys_p = {norm(d["p"])}
        if norm(d["p"]) in tmap_n:
            keys_p.add(tmap_n[norm(d["p"])])
        exact.setdefault((d["a"], d["who"], d["p"]), d["s"])
        for kp in keys_p:
            by_norm.setdefault((d["a"], norm(d["who"]), kp), d["s"])
            by_ap[(d["a"], kp)].append(d["s"])
            if is_old:
                order.setdefault((d["a"], norm(d["who"]), kp), len(order))


def summary(a, who, p):
    if (a, who, p) in exact:
        return exact[(a, who, p)]
    if (a, norm(who), norm(p)) in by_norm:
        return by_norm[(a, norm(who), norm(p))]
    hits = set(by_ap.get((a, norm(p)), []))
    if len(hits) == 1:
        return hits.pop()
    return None


# ---- matches.json ------------------------------------------------------------
matches, missing, skipped = [], [], []
for r in rows:
    if col(r, "outcome_sort_group") not in (1, 2, 3):
        continue
    a = first_date(col(r, "episode_date"))
    who, p = txt(col(r, "predictor")), txt(col(r, "prediction_exact"))
    br = first_date(col(r, "outcome_date"))
    if br is None:
        if (a, who) in NO_DATE_OK:
            skipped.append(f"{a} {who}: {p[:60]}")
            continue
        sys.exit(f"no outcome date for {a} {who}: {p[:80]}\n(add it to the workbook, or to NO_DATE_OK to skip it)")
    s = summary(a, who, p)
    if s is None:
        missing.append((a, who, p))
        continue
    m, level = M[col(r, "match_level")]
    src = [u for u in (col(r, "outcome_source_url_1"), col(r, "outcome_source_url_2"), col(r, "outcome_source_url_3")) if u]
    src = [u.strip() for s_ in src for u in str(s_).split("\t") if u.strip()]
    matches.append({
        "a": a, "b": day(br), "br": br, "m": m, "who": who, "q": txt(col(r, "question_exact")), "p": p,
        "cat": txt(col(r, "topic_category")), "s": s, "level": level, "src": src,
        "why": txt(col(r, "outcome_explanation")),
    })
if missing:
    sys.exit("no summary for these matches; add them to tasks/summaries_new.json first:\n" +
             "\n".join(f"  {a} | {w} | {p}" for a, w, p in missing))
for x in skipped:
    print(f"skipped (no outcome date): {x}")


def pos(x):
    k = (x["a"], norm(x["who"]), norm(x["p"]))
    return (0, order[k], "") if k in order else (1, 0, x["a"])


matches.sort(key=pos)  # stable: new ones keep workbook order within an air date
with open(os.path.join(DATA, "matches.json"), "w") as f:
    f.write("[" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in matches) + "]\n")

# ---- quiz.json ---------------------------------------------------------------
by = {(x["a"], x["who"], x["p"]): x for x in matches}
groups = defaultdict(list)
for r in rows:
    a, q = first_date(col(r, "episode_date")), txt(col(r, "question_exact"))
    if not q or not txt(col(r, "prediction_exact")) or not txt(col(r, "predictor")):
        continue
    if col(r, "match_level_simplified") == "Prediction unavailable":
        continue
    groups[(a, norm(q))].append(r)

prev_quiz = load(os.path.join(DATA, "quiz.json"), [])
prev_id = {(x["a"], norm(x["q"])): x["id"] for x in prev_quiz}
prev_extra = {(x["a"], norm(x["q"])): {k: v for k, v in x.items() if k not in ("id", "a", "q", "answers")} for x in prev_quiz}

quiz = []
for (a, _), rs in groups.items():
    q = txt(col(rs[0], "question_exact"))
    answers = []
    for r in rs:
        who, p = txt(col(r, "predictor")), txt(col(r, "prediction_exact"))
        ans = {"who": who, "p": p, "m": "n"}
        if col(r, "outcome_sort_group") in (1, 2, 3):
            x = by.get((a, who, p))
            if x is None:
                continue  # a match with no outcome date (NO_DATE_OK): leave it out of the quiz
            ans.update(m=QUIZ_M[x["m"]], b=x["br"], out=x["why"])
        answers.append(ans)
    if len(answers) >= 2 and any(x["m"] != "n" for x in answers):
        quiz.append({"a": a, "q": q, "answers": answers})

quiz.sort(key=lambda x: x["a"])  # stable: same-date questions keep workbook order
taken = set()
for x in quiz:  # questions that had the bare date id keep it
    pid = prev_id.get((x["a"], norm(x["q"])))
    if pid == x["a"]:
        x["id"] = pid
        taken.add(pid)
for x in quiz:
    if "id" not in x:
        i, cand = 1, x["a"]
        while cand in taken:
            i += 1
            cand = f"{x['a']}-{i}"
        x["id"] = cand
        taken.add(cand)
quiz = [{"id": x["id"], "a": x["a"], "q": x["q"], **prev_extra.get((x["a"], norm(x["q"])), {}), "answers": x["answers"]} for x in quiz]
assert len({x["id"] for x in quiz}) == len(quiz)
with open(os.path.join(DATA, "quiz.json"), "w") as f:
    json.dump(quiz, f, ensure_ascii=False, indent=1)
    f.write("\n")

# ---- summary.json ------------------------------------------------------------
c = Counter(col(r, "match_level_simplified") for r in rows)
summ = {
    "exact": c["Exact or close"], "partial": c["Partially correct"], "none": c["No match found in this pass"],
    "note": f"Counts from {os.path.basename(xlsx)} (match_level_simplified). Exact or close / Partially correct / "
            "No match found; excludes not yet assessable, not a prediction, prediction unavailable.",
}
with open(os.path.join(DATA, "summary.json"), "w") as f:
    json.dump(summ, f, ensure_ascii=False, separators=(",", ":"))

n_ans = sum(1 for x in quiz for a in x["answers"] if a["m"] != "n")
print(f"wrote {len(matches)} matches ({Counter(x['m'] for x in matches)}), "
      f"{len(quiz)} quiz questions ({n_ans} matching answers), summary {summ['exact']}/{summ['partial']}/{summ['none']}")
