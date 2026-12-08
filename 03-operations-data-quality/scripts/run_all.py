"""Regenerate everything from scratch: data, profiling, cleaning, SQL, pandas cross-check, simulation,
Excel workbook, generated docs and dashboard. Usage (from the project folder): python scripts/run_all.py

The dashboard screenshot is a separate, optional step (node scripts/screenshot.mjs), because it needs
Playwright from Project 01.
"""
from __future__ import annotations

import hashlib
import re
import shutil
import subprocess
import sys

from common import CLEAN, DOCS, RESULTS, ROOT, TRUTH, RAW, write_json

STEPS = ["generate_data", "profile_data", "clean_data", "check_detection", "load_sqlite", "run_sql",
         "analysis_pandas", "simulate", "build_excel", "build_reports", "build_dashboard"]
GENERATED_DOCS = ["planted-issues.md", "data-quality-assessment.md", "kpi-results.md", "simulation.md"]
# Things that must never appear in a published output: absolute Windows or home-folder paths.
LEAK = re.compile(r"[A-Za-z]:[\\/](Users|Documents)|/home/|/Users/|\\Users\\")


def main():
    for d in [RAW, TRUTH, CLEAN, RESULTS, ROOT / "excel"]:
        shutil.rmtree(d, ignore_errors=True)
    for f in GENERATED_DOCS:
        (DOCS / f).unlink(missing_ok=True)
    (ROOT / "dashboard" / "index.html").unlink(missing_ok=True)

    for s in STEPS:
        r = subprocess.run([sys.executable, str(ROOT / "scripts" / f"{s}.py")], cwd=ROOT)
        if r.returncode:
            sys.exit(f"run_all: step {s} failed")

    outputs = sorted(p for d in ["data", "results", "excel", "dashboard"] for p in (ROOT / d).rglob("*") if p.is_file() and p.suffix != ".db")
    outputs += [DOCS / f for f in GENERATED_DOCS]
    leaks = []
    for p in outputs:
        if p.suffix in (".csv", ".json", ".md", ".html"):
            if LEAK.search(p.read_text(encoding="utf-8")):
                leaks.append(p.relative_to(ROOT).as_posix())
    hashes = {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()[:16] for p in outputs}
    write_json(RESULTS / "run_manifest.json", {"note": "SHA-256 (first 16 hex) of every generated file; two runs should match.",
                                               "files": hashes})
    if leaks:
        sys.exit(f"run_all: absolute paths found in {leaks}")
    print(f"run_all: done. {len(hashes)} generated files; no absolute paths found. Open dashboard/index.html")


if __name__ == "__main__":
    main()
