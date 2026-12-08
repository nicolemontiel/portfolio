"""Run every KPI query in sql/NN_*.sql against data/clean/clinic.db and write results/kpis.json."""
from __future__ import annotations

import sqlite3

from common import DB_FILE, RESULTS, SQL_DIR, write_json


def clean_value(v):
    return round(v, 10) if isinstance(v, float) else v


def main():
    con = sqlite3.connect(DB_FILE)
    con.row_factory = sqlite3.Row
    out = {}
    files = sorted(p for p in SQL_DIR.glob("[0-9][0-9]_*.sql"))
    for f in files:
        rows = con.execute(f.read_text(encoding="utf-8")).fetchall()
        out[f.stem] = [{k: clean_value(r[k]) for k in r.keys()} for r in rows]
    con.close()
    write_json(RESULTS / "kpis.json", {"engine": "SQLite", "source": "data/clean/clinic.db", "queries": out})
    o = out["01_overall"][0]
    print(f"run_sql: {len(files)} queries; no-show rate {o['no_show_rate']:.1%}, fill rate {o['fill_rate']:.1%}")


if __name__ == "__main__":
    main()
