"""Cohort Lens 2. Reproduce a local audit with Python 3.10+."""
import argparse
import csv
import json
import math
import re
import statistics as st
from collections import Counter
from pathlib import Path

HEADER = "record_id,score,cycling,linked,complete".split(",")
RULES = "id duplicate missing score cycling linked complete".split()


def read(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f, strict=True)
        if [x.strip() for x in next(reader, [])] != HEADER:
            raise ValueError("Invalid header")
        rows = [[x.strip() for x in row] for row in reader]
    if not 1 <= len(rows) <= 100000 or any(len(r) != 5 or any(len(x) > 128 for x in r) for r in rows):
        raise ValueError("Invalid record count, field count or field length")
    return rows


def stats(values):
    return dict(n=len(values), mean=st.mean(values) if values else None,
                v=st.variance(values) if len(values) > 1 else None)


def fit(rows, cut, fill=None):
    groups = [[], []]
    for _, score, cycling, _, _ in rows:
        groups[int(cycling) >= cut].append(int(score) if score else fill)
    a, b = map(stats, groups)
    sizes = [a["n"], b["n"]]
    if min(sizes) < 2:
        return dict(sizes=sizes, beta=None)
    beta = b["mean"] - a["mean"]
    se = math.sqrt(a["v"] / a["n"] + b["v"] / b["n"])
    return dict(sizes=sizes, beta=beta, se=se, low=beta-1.96*se, high=beta+1.96*se)


def audit(rows, strict=True, link=True, cut=1):
    if type(cut) is not int or not 1 <= cut <= 6 or type(strict) is not bool or type(link) is not bool:
        raise ValueError("Invalid settings")
    ids = Counter(r[0] for r in rows)
    primary, kept, removed, missing, issues = [], [], [], [], []
    patterns = Counter()
    counts = dict.fromkeys(RULES, 0)
    for i, row in enumerate(rows, 2):
        key, score, x, linked, complete = row
        if linked not in ("", "0", "1") or complete not in ("", "0", "1"):
            raise ValueError(f"Invalid flag in record {i}")
        patterns["".join("0" if v else "1" for v in row)] += 1
        if not key:
            reason = "id"
        elif ids[key] > 1:
            reason = "duplicate"
        elif not score:
            reason = "missing"
            if x in list("0123456") and (not link or linked == "1") and (not strict or complete == "1"):
                missing.append(row)
        elif not re.fullmatch("[0-9]{1,3}", score) or int(score) > 100:
            reason = "score"
        elif x not in list("0123456"):
            reason = "cycling"
        elif link and linked != "1":
            reason = "linked"
        else:
            primary.append(row)
            if strict and complete != "1":
                removed.append(row)
                reason = "complete"
            else:
                kept.append(row)
                continue
        counts[reason] += 1
        issues.append([i, reason])
    balance = []
    for j in (1, 2):
        a, b = (stats([int(r[j]) for r in group]) for group in (kept, removed))
        sd = math.sqrt((a["v"]+b["v"])/2) if min(a["n"], b["n"]) > 1 else 0
        balance.append(dict(kept=a, removed=b, smd=(a["mean"]-b["mean"])/sd if sd else None))
    imputed = fit(kept+missing, cut, st.mean(int(r[1]) for r in kept)) if kept else None
    if imputed:
        imputed = dict(beta=imputed['beta'],sizes=imputed['sizes'])
    report = dict(total=len(rows), primary=len(primary), selected=len(kept), counts=counts,
                  issues=issues, blanks=[sum(not r[i] for r in rows) for i in range(5)],
                  patterns=patterns.most_common(), balance=balance,
                  models=dict(primary=fit(primary, cut), selected=fit(kept, cut), imputed=imputed),
                  imputed_count=len(missing) if kept else 0)
    return kept, report


def compare(a, b):
    A, B = ({r[0]: r for r in data} for data in (a, b))
    return dict(left=[k for k in A if k not in B], entered=[k for k in B if k not in A],
                shared=len(A.keys() & B.keys()), changed=[k for k in A if k in B and A[k] != B[k]])


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("a")
    p.add_argument("b", nargs="?")
    p.add_argument("--settings")
    args = p.parse_args()
    settings = json.loads(Path(args.settings).read_text(encoding="utf-8-sig")) if args.settings else dict(strict=True, link=True, cut=1)
    ka, ra = audit(read(args.a), **settings)
    kb, rb = audit(read(args.b), **settings) if args.b else ([], None)
    print(json.dumps(dict(settings=settings, A=ra, B=rb, comparison=compare(ka,kb) if args.b else None), indent=2))
