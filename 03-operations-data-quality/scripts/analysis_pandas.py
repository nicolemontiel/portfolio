"""The same KPIs as sql/NN_*.sql, computed independently with pandas from the CSV files.

Writes results/kpis_pandas.json, then compares every value with results/kpis.json (SQLite) and
writes results/crosscheck.json. Any mismatch makes the script exit with an error.
"""
from __future__ import annotations

import sys

import pandas as pd

from common import CLEAN_FILE, RAW_FILE, REF, RESULTS, read_json, write_json

BAND_ORDER = ["0-1 days", "2-7 days", "8-14 days", "15-30 days", "31+ days", "Unknown"]
KEPT = ["Completed", "No-show"]


def load():
    a = pd.read_csv(CLEAN_FILE, dtype={"booked_at": str}, keep_default_na=False, na_values={"lead_time_days": [""]})
    a["lead_time_days"] = a["lead_time_days"].astype("Float64")
    raw = pd.read_csv(RAW_FILE, dtype=str, keep_default_na=False)
    sched = pd.read_csv(REF / "provider_schedule.csv")
    closures = pd.read_csv(REF / "clinic_closures.csv")
    off = pd.read_csv(REF / "provider_time_off.csv")
    return a, raw, sched, closures, off


def capacity(sched, closures, off):
    days = pd.DataFrame({"day": pd.date_range("2025-01-01", "2025-12-31", freq="D")})
    days["weekday"] = days["day"].dt.day_of_week + 1  # Monday = 1
    days = days[~days["day"].dt.strftime("%Y-%m-%d").isin(closures["closure_date"])]
    s = sched.copy()
    s["minutes"] = (pd.to_datetime(s["session_end"], format="%H:%M") - pd.to_datetime(s["session_start"], format="%H:%M")).dt.seconds // 60
    cap = days.merge(s, on="weekday")
    cap["day_s"] = cap["day"].dt.strftime("%Y-%m-%d")
    offkey = set(zip(off["provider_id"], off["off_date"]))
    cap = cap[[k not in offkey for k in zip(cap["provider_id"], cap["day_s"])]]
    cap["appt_month"] = cap["day"].dt.strftime("%Y-%m")
    return cap


def rate(df):
    base = df["status"].isin(KEPT).sum()
    ns = (df["status"] == "No-show").sum()
    return int(base), int(ns), (ns / base if base else None)


def sched_minutes(df):
    m = df["status"].isin(KEPT + ["Late cancel"]) & (df["start_in_clinic_hours"] == 1)
    return int(df.loc[m, "duration_min"].sum())


def rnd(v):
    if v is None or (isinstance(v, float) and pd.isna(v)):
        return None
    return round(float(v), 10)


def reminder_cov(df):
    k = df[df["status"].isin(KEPT) & (df["reminder_eligible"] == 1) & df["reminder_sent"].isin(["Y", "N"])]
    return (k["reminder_sent"] == "Y").mean() if len(k) else None


def compute():
    a, raw, sched, closures, off = load()
    cap = capacity(sched, closures, off)
    q = {}

    known = a[a["status"] != "Unknown"]
    completed = int((a["status"] == "Completed").sum())
    ns = int((a["status"] == "No-show").sum())
    late = int((a["status"] == "Late cancel").sum())
    canc = int((a["status"] == "Cancelled").sum())
    avail = int(cap["minutes"].sum())
    schm = sched_minutes(a)
    compm = int(a.loc[(a["status"] == "Completed") & (a["start_in_clinic_hours"] == 1), "duration_min"].sum())
    lost = int(a.loc[a["status"].isin(["No-show", "Late cancel"]), "duration_min"].sum())
    leads = known["lead_time_days"].dropna()
    q["01_overall"] = [{
        "clean_rows": int(len(a)), "known_status": int(len(known)), "unknown_status": int((a["status"] == "Unknown").sum()),
        "completed": completed, "no_shows": ns, "late_cancels": late, "cancellations": canc,
        "no_show_rate": rnd(ns / (completed + ns)), "late_cancel_rate": rnd(late / (completed + ns + late)),
        "cancellation_rate": rnd((canc + late) / len(known)), "median_lead_time_days": rnd(leads.median()),
        "avg_lead_time_days": rnd(leads.mean()), "available_minutes": avail, "scheduled_minutes": schm,
        "completed_minutes": compm, "lost_minutes": lost, "fill_rate": rnd(schm / avail), "utilization_rate": rnd(compm / avail),
        "lost_provider_hours": rnd(lost / 60),
    }]

    capp = cap.groupby("provider_id")["minutes"].sum()
    rows = []
    for (pid, name), g in a.groupby(["provider_id", "provider_name"], sort=True):
        base, n, r = rate(g)
        kept_known = g[g["status"].isin(KEPT) & g["lead_time_days"].notna()]
        rows.append({"provider_id": pid, "provider_name": name, "rate_base": base, "no_shows": n, "no_show_rate": rnd(r),
                     "long_lead_share": rnd((kept_known["lead_time_days"] >= 15).mean()),
                     "fill_rate": rnd(sched_minutes(g) / capp[pid])})
    q["02_by_provider"] = rows

    rows = []
    for t, g in a.groupby("appointment_type", sort=True):
        base, n, r = rate(g)
        rows.append({"appointment_type": t, "rate_base": base, "no_shows": n, "no_show_rate": rnd(r),
                     "avg_lead_time_days": rnd(g.loc[g["status"].isin(KEPT), "lead_time_days"].dropna().mean())})
    q["03_by_appointment_type"] = rows

    rows = []
    for ch, g in a.groupby("booking_channel", sort=True):
        base, n, r = rate(g)
        rows.append({"booking_channel": ch, "rate_base": base, "no_shows": n, "no_show_rate": rnd(r), "reminder_coverage": rnd(reminder_cov(g))})
    q["04_by_channel"] = rows

    capm = cap.groupby("appt_month")["minutes"].sum()
    rows = []
    for m, g in a.groupby("appt_month", sort=True):
        base, n, r = rate(g)
        rows.append({"appt_month": m, "rate_base": base, "no_shows": n, "no_show_rate": rnd(r),
                     "reminder_coverage": rnd(reminder_cov(g)), "fill_rate": rnd(sched_minutes(g) / capm[m])})
    q["05_by_month"] = rows

    rows = []
    for b in BAND_ORDER:
        g = a[a["lead_time_band"] == b]
        if len(g):
            base, n, r = rate(g)
            rows.append({"lead_time_band": b, "rate_base": base, "no_shows": n, "no_show_rate": rnd(r)})
    q["06_by_lead_time_band"] = rows

    el = a[(a["reminder_eligible"] == 1) & a["reminder_sent"].isin(["Y", "N"])]
    q["07_by_reminder"] = []
    for rem in ["Y", "N"]:
        base, n, r = rate(el[el["reminder_sent"] == rem])
        q["07_by_reminder"].append({"reminder_sent": rem, "rate_base": base, "no_shows": n, "no_show_rate": rnd(r)})

    rows = []
    for b in BAND_ORDER:
        for rem in ["Y", "N"]:
            g = el[(el["lead_time_band"] == b) & (el["reminder_sent"] == rem)]
            if len(g):
                base, n, r = rate(g)
                rows.append({"lead_time_band": b, "reminder_sent": rem, "rate_base": base, "no_shows": n, "no_show_rate": rnd(r)})
    q["08_lead_time_by_reminder"] = rows

    rows = []
    for ch in sorted(el.loc[el["booking_channel"] != "Unknown", "booking_channel"].unique()):
        for rem in ["Y", "N"]:
            g = el[(el["booking_channel"] == ch) & (el["reminder_sent"] == rem)]
            if len(g):
                base, n, r = rate(g)
                rows.append({"booking_channel": ch, "reminder_sent": rem, "rate_base": base, "no_shows": n, "no_show_rate": rnd(r)})
    q["09_channel_by_reminder"] = rows

    st = raw["status"]
    norm = st.str.strip().str.lower().str.replace("-", "", regex=False).str.replace(" ", "", regex=False)
    a_num, b_num = int((st == "No-Show").sum()), int((norm == "noshow").sum())
    b_den = int(st.isin(["Completed", "No-Show"]).sum())
    q["10_reports_disagree"] = [
        {"method": 'A. Raw rows, exact "No-Show" over all rows', "numerator": a_num, "denominator": int(len(raw)), "no_show_rate": rnd(a_num / len(raw))},
        {"method": 'B. Raw rows, any spelling of no-show over exact "Completed" + "No-Show"', "numerator": b_num, "denominator": b_den, "no_show_rate": rnd(b_num / b_den)},
        {"method": "C. Cleaned data, No-shows over Completed + No-shows (agreed definition)", "numerator": ns, "denominator": completed + ns, "no_show_rate": rnd(ns / (completed + ns))},
    ]
    return q


def compare(sql: dict, pdq: dict):
    mismatches, values = [], 0
    for name, srows in sql.items():
        prows = pdq.get(name)
        if prows is None or len(prows) != len(srows):
            mismatches.append({"query": name, "problem": f"row count SQL {len(srows)} vs pandas {0 if prows is None else len(prows)}"})
            continue
        for i, (s, p) in enumerate(zip(srows, prows)):
            for k, sv in s.items():
                pv = p.get(k, "<missing>")
                values += 1
                same = (sv == pv) or (isinstance(sv, (int, float)) and isinstance(pv, (int, float)) and abs(float(sv) - float(pv)) <= 1e-9)
                if not same:
                    mismatches.append({"query": name, "row": i, "field": k, "sql": sv, "pandas": pv})
    return values, mismatches


def main():
    pdq = compute()
    write_json(RESULTS / "kpis_pandas.json", {"engine": "pandas", "source": "data/clean/appointments_clean.csv", "queries": pdq})
    sql = read_json(RESULTS / "kpis.json")["queries"]
    values, mism = compare(sql, pdq)
    write_json(RESULTS / "crosscheck.json", {"queries_compared": len(sql), "values_compared": values, "mismatches": len(mism),
                                            "tolerance": 1e-9, "match": not mism, "details": mism[:50]})
    print(f"analysis_pandas: compared {values} values across {len(sql)} queries; mismatches: {len(mism)}")
    if mism:
        sys.exit("SQL and pandas results do not match. See results/crosscheck.json")


if __name__ == "__main__":
    main()
