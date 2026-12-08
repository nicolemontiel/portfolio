"""Load the cleaned data, the raw extract and the reference tables into SQLite (data/clean/clinic.db).

Uses only the standard library (csv + sqlite3), so the SQL numbers do not depend on pandas.
"""
from __future__ import annotations

import csv
import sqlite3

from common import CLEAN_FILE, DB_FILE, RAW_FILE, REF, SQL_DIR

INT_COLS = {"raw_row", "channel_imputed", "start_in_clinic_hours", "duration_min", "lead_time_days", "reminder_eligible",
            "weekday", "standard_minutes"}


def rows_of(path, extra_index=False):
    with open(path, newline="", encoding="utf-8") as f:
        r = csv.DictReader(f)
        cols = r.fieldnames
        data = []
        for i, row in enumerate(r):
            vals = []
            for c in cols:
                v = row[c]
                if c in INT_COLS:
                    v = int(v) if v != "" else None
                elif c == "booked_at" and v == "" and not extra_index:
                    v = None
                vals.append(v)
            data.append(([i] + vals) if extra_index else vals)
    return (["raw_row"] + cols) if extra_index else cols, data


def main():
    DB_FILE.parent.mkdir(parents=True, exist_ok=True)
    if DB_FILE.exists():
        DB_FILE.unlink()
    con = sqlite3.connect(DB_FILE)
    con.executescript((SQL_DIR / "schema.sql").read_text(encoding="utf-8"))
    loads = [("appointments", CLEAN_FILE, False), ("appointments_raw", RAW_FILE, True),
             ("providers", REF / "providers.csv", False), ("provider_schedule", REF / "provider_schedule.csv", False),
             ("clinic_closures", REF / "clinic_closures.csv", False), ("provider_time_off", REF / "provider_time_off.csv", False),
             ("appointment_types", REF / "appointment_types.csv", False)]
    counts = {}
    for table, path, idx in loads:
        cols, data = rows_of(path, extra_index=idx)
        con.executemany(f"INSERT INTO {table} ({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})", data)
        counts[table] = len(data)
    con.commit()
    con.close()
    print("load_sqlite: " + ", ".join(f"{t}={n}" for t, n in counts.items()))


if __name__ == "__main__":
    main()
