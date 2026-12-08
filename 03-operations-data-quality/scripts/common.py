"""Shared constants and helpers for the Maple Ridge no-show case study.

Everything here is fictional. Maple Ridge Family Clinic does not exist.
Paths are always relative to the project folder, so no output contains a machine path.
"""
from __future__ import annotations

import json
from datetime import date, datetime, time
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
REF = ROOT / "data" / "reference"
TRUTH = ROOT / "data" / "truth"
CLEAN = ROOT / "data" / "clean"
RESULTS = ROOT / "results"
DOCS = ROOT / "docs"
SQL_DIR = ROOT / "sql"

RAW_FILE = RAW / "appointments_raw.csv"
CLEAN_FILE = CLEAN / "appointments_clean.csv"
DB_FILE = CLEAN / "clinic.db"

SEED = 20250101
YEAR = 2025
LOCAL_TZ = ZoneInfo("America/Chicago")  # the clinic's local time (fictional clinic, real time zone rules)
UTC = ZoneInfo("UTC")
# The extract was pulled on this date and time (local). Anything that happened before it should be final.
EXTRACT_AT = datetime(2026, 1, 2, 8, 0)

# Clinic hours, Monday to Friday. Lunch 12:00-13:00 is not bookable.
SESSIONS = [(time(8, 0), time(12, 0)), (time(13, 0), time(17, 0))]
OPEN_AT, CLOSE_AT = time(8, 0), time(17, 0)

HOLIDAYS = [date(2025, 1, 1), date(2025, 5, 26), date(2025, 7, 4), date(2025, 9, 1),
            date(2025, 11, 27), date(2025, 11, 28), date(2025, 12, 25), date(2025, 12, 26)]

# provider_id, canonical name, role, working weekdays (Mon=1 .. Fri=5)
PROVIDERS = [
    ("PR01", "Dr. Amara Okafor", "MD", [1, 2, 3, 4]),
    ("PR02", "Dr. Daniel Reyes", "MD", [1, 2, 3, 5]),
    ("PR03", "Dr. Helen Brooks", "DO", [2, 3, 4, 5]),
    ("PR04", "Marcus Lee, NP", "NP", [1, 3, 5]),
    ("PR05", "Sofia Alvarez, PA", "PA", [2, 4, 5]),
]
PROVIDER_IDS = [p[0] for p in PROVIDERS]
PROVIDER_NAME = {p[0]: p[1] for p in PROVIDERS}
LAST_NAME = {"okafor": "PR01", "reyes": "PR02", "brooks": "PR03", "lee": "PR04", "alvarez": "PR05"}

APPT_TYPES = {  # standard length in minutes
    "Annual Physical": 40,
    "New Patient": 40,
    "Follow-up": 20,
    "Same-day Sick": 20,
    "Telehealth": 20,
}
CHANNELS = ["Phone", "Online", "In person"]
STATUSES = ["Completed", "No-Show", "Cancelled", "Late Cancel", "Scheduled"]  # canonical raw values

# Clean status labels used for KPIs
CLEAN_STATUS = {"Completed": "Completed", "No-Show": "No-show", "Cancelled": "Cancelled",
                "Late Cancel": "Late cancel", "Scheduled": "Scheduled"}

LEAD_BANDS = [("0-1 days", 0, 1), ("2-7 days", 2, 7), ("8-14 days", 8, 14), ("15-30 days", 15, 30), ("31+ days", 31, 10_000)]


def lead_band(days):
    if days is None:
        return None
    for name, lo, hi in LEAD_BANDS:
        if lo <= days <= hi:
            return name
    return None


def write_json(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2, sort_keys=False, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def rel(path: Path) -> str:
    """Project-relative path with forward slashes, for anything written into outputs."""
    return path.resolve().relative_to(ROOT).as_posix()


def r6(x):
    return None if x is None else round(float(x), 6)
