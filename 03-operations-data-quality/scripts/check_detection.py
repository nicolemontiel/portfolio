"""Compare what the profiler flagged with the ground truth the generator wrote.

This is the only script that reads data/truth/. Writes results/detection_check.json.
A planted issue counts as detected only if every planted row was flagged. Extra rows (flagged but
not planted) are reported too, because they would be false alarms.
"""
from __future__ import annotations

from common import RESULTS, TRUTH, read_json, write_json

ISSUE_TO_CHECK = {
    "PI-01": "C-COMP-CHANNEL", "PI-02": "C-COMP-BOOKED", "PI-03": "C-COMP-STATUS", "PI-04": "C-UNIQ-ROW",
    "PI-05": "C-UNIQ-APPT", "PI-06": "C-CONS-PROVIDER", "PI-07": "C-VAL-END", "PI-08": "C-VAL-HOURS",
    "PI-09": "C-VAL-STATUS", "PI-10": "C-CONS-FORMAT", "PI-11": "C-TIME-REMINDER", "PI-12": "C-TIME-STATUS",
}


def main():
    truth = read_json(TRUTH / "planted_issues_truth.json")
    det = read_json(RESULTS / "dq_detections.json")
    rows = []
    for pi, chk in ISSUE_TO_CHECK.items():
        planted = set(truth["issues"][pi]["rows"])
        found = set(det[chk])
        hit = len(planted & found)
        missed = len(planted - found)
        extra = len(found - planted)
        status = "Detected" if missed == 0 and hit > 0 else ("Partly detected" if hit else "Not detected")
        rows.append({"issue": pi, "title": truth["issues"][pi]["title"], "check": chk, "planted_rows": len(planted),
                     "flagged_rows": len(found), "planted_and_flagged": hit, "missed": missed, "extra_flagged": extra,
                     "status": status})
    unplanted = {k: len(v) for k, v in det.items() if k not in ISSUE_TO_CHECK.values() and v}
    out = {
        "planted_issues": len(rows),
        "detected": sum(r["status"] == "Detected" for r in rows),
        "issues": rows,
        "other_checks_with_findings": unplanted,
        "caveat": "The same builder planted the issues and wrote the checks, so full detection is expected. "
                  "It shows the checks work, not that they would find unknown problems in real data.",
    }
    write_json(RESULTS / "detection_check.json", out)
    print(f"check_detection: {out['detected']} of {out['planted_issues']} planted issues detected; "
          f"false alarms: {sum(r['extra_flagged'] for r in rows)} rows")


if __name__ == "__main__":
    main()
