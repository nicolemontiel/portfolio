"""Profile the raw extract and run every data-quality check.

Writes results/profile_raw.json (field profile + check counts) and results/dq_detections.json
(which raw rows each check flagged). Does not read the ground-truth file.
"""
from __future__ import annotations

import json

import dq
from common import RESULTS, rel, RAW_FILE


def field_profile(df):
    out = []
    for col in [c for c in df.columns if not c.startswith("_")]:
        s = df[col].str.strip()
        nonblank = int((s != "").sum())
        vc = df[col].value_counts()
        out.append({
            "field": col,
            "rows": int(len(df)),
            "non_blank": nonblank,
            "completeness": round(nonblank / len(df), 6),
            "distinct_values": int(df[col].nunique()),
            "top_values": [[str(k), int(v)] for k, v in vc.head(6).items()] if df[col].nunique() <= 60 else [],
        })
    return out


def main():
    raw = dq.load_raw()
    p = dq.parse(raw)
    det = dq.detect(p)
    fmt_counts = {f: {k: int(v) for k, v in p["_" + f + "_fmt"].value_counts().sort_index().items()} for f in dq.TS_FIELDS}
    profile = {
        "source": rel(RAW_FILE),
        "rows": int(len(raw)),
        "distinct_appointment_ids": int(raw["appointment_id"].nunique()),
        "fields": field_profile(raw),
        "timestamp_formats": fmt_counts,
        "reminder_by_month": dq.reminder_by_month(p),
        "checks": [{"check": k, "field": v[0], "dimension": v[1], "description": v[2], "rows_flagged": len(det[k])}
                   for k, v in dq.CHECKS.items()],
    }
    RESULTS.mkdir(parents=True, exist_ok=True)
    (RESULTS / "profile_raw.json").write_text(json.dumps(profile, indent=2) + "\n", encoding="utf-8", newline="\n")
    (RESULTS / "dq_detections.json").write_text(json.dumps(det, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    flagged = sum(1 for c in profile["checks"] if c["rows_flagged"])
    print(f"profile_data: {len(raw)} raw rows, {flagged} of {len(dq.CHECKS)} checks found problems")


if __name__ == "__main__":
    main()
