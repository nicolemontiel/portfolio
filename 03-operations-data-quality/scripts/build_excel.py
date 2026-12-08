"""Build excel/maple_ridge_no_shows.xlsx with openpyxl.

Sheets: About, Clean data, KPI summary (values from the SQL run), Pivot summary (live COUNTIFS
formulas, with the Python value next to each for checking), Data quality, Simulation (synthetic).
The file is re-zipped with fixed timestamps so repeated runs produce identical bytes.
"""
from __future__ import annotations

import csv
import io
import re
import zipfile

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from common import CLEAN_FILE, PROVIDER_NAME, RESULTS, ROOT, read_json

OUT = ROOT / "excel" / "maple_ridge_no_shows.xlsx"
BOLD = Font(bold=True)
TITLE = Font(bold=True, size=14)
HEAD_FILL = PatternFill("solid", fgColor="DDE7EA")
NOTE = Font(italic=True, color="5A6873")
PCT = "0.0%"


def header(ws, row, values):
    for i, v in enumerate(values, 1):
        c = ws.cell(row=row, column=i, value=v)
        c.font = BOLD
        c.fill = HEAD_FILL
        c.alignment = Alignment(wrap_text=True, vertical="top")


def widths(ws, w):
    for i, x in enumerate(w, 1):
        ws.column_dimensions[get_column_letter(i)].width = x


def main():
    k = read_json(RESULTS / "kpis.json")["queries"]
    log = read_json(RESULTS / "cleaning_log.json")
    det = read_json(RESULTS / "detection_check.json")
    sim = read_json(RESULTS / "simulation.json")
    with open(CLEAN_FILE, newline="", encoding="utf-8") as f:
        rows = list(csv.reader(f))
    head, data = rows[0], rows[1:]
    n = len(data)

    wb = Workbook()
    ws = wb.active
    ws.title = "About"
    lines = [
        ("Maple Ridge Family Clinic: no-show analysis (2025)", TITLE),
        ("Independent portfolio project by Nicole Montiel. Fictional clinic, synthetic data. No real patients or results.", None),
        ("Data-quality problems were planted on purpose, and the no-show patterns were designed into the data generator.", None),
        ("", None),
        ("Sheets", BOLD),
        ("Clean data: the cleaned appointment file (one row per appointment, after removing duplicates and fixing formats).", None),
        ("KPI summary: headline numbers from the SQL run (results/kpis.json).", None),
        ("Pivot summary: live COUNTIFS formulas on the Clean data sheet. The 'Python value' column shows what the formula should return.", None),
        ("Data quality: cleaning rules applied and how many rows each touched; planted-issue detection check.", None),
        ("Simulation (synthetic): assumptions and estimated effect of the recommended change. Not a real result.", None),
        ("", None),
        ("Note: the formulas are written by script. Excel calculates them when the file opens. On 2026-12-08 the builder recalculated a copy in Excel: all 25 rate formulas matched the Python values.", NOTE),
        ("Rebuild: python scripts/run_all.py", NOTE),
    ]
    for i, (t, font) in enumerate(lines, 1):
        c = ws.cell(row=i, column=1, value=t)
        if font:
            c.font = font
    ws.column_dimensions["A"].width = 120

    # ---- Clean data ----
    ds = wb.create_sheet("Clean data")
    header(ds, 1, head)
    int_cols = {"raw_row", "channel_imputed", "start_in_clinic_hours", "duration_min", "lead_time_days", "reminder_eligible"}
    for r, row in enumerate(data, 2):
        for c, (name, v) in enumerate(zip(head, row), 1):
            ds.cell(row=r, column=c, value=(int(v) if (name in int_cols and v != "") else (v if v != "" else None)))
    ds.freeze_panes = "B2"
    ds.auto_filter.ref = f"A1:{get_column_letter(len(head))}{n + 1}"
    widths(ds, [11, 8, 11, 9, 19, 16, 13, 8, 9, 17, 17, 17, 11, 9, 7, 8, 8, 8, 11, 9, 9, 12, 22, 30])
    col = {name: get_column_letter(i) for i, name in enumerate(head, 1)}

    def rng_of(name):
        return f"'Clean data'!${col[name]}$2:${col[name]}${n + 1}"

    # ---- KPI summary ----
    ks = wb.create_sheet("KPI summary")
    ks.cell(row=1, column=1, value="KPI summary, 2025 (synthetic data). Values from the SQL run; definitions in docs/kpi-definitions.md").font = TITLE
    header(ks, 3, ["KPI", "Value", "How it is calculated"])
    o = k["01_overall"][0]
    kpis = [
        ("No-show rate", o["no_show_rate"], PCT, "No-shows / (Completed + No-shows)"),
        ("Late-cancel rate", o["late_cancel_rate"], PCT, "Late cancels / (Completed + No-shows + Late cancels)"),
        ("Cancellation rate (all)", o["cancellation_rate"], PCT, "(Cancelled + Late cancel) / appointments with a known status"),
        ("Fill rate", o["fill_rate"], PCT, "Minutes still booked on the day (Completed, No-show, Late cancel) / available provider minutes"),
        ("Utilization", o["utilization_rate"], PCT, "Completed minutes / available provider minutes"),
        ("Median lead time (days)", o["median_lead_time_days"], "0", "Days between booking and visit; known status and known booking date"),
        ("Provider hours lost to no-shows and late cancels", o["lost_provider_hours"], "#,##0", "Minutes of No-show + Late cancel appointments / 60"),
        ("Appointments in clean data", o["clean_rows"], "#,##0", "After removing 210 duplicate rows"),
        ("Status unknown (excluded from rates)", o["unknown_status"], "#,##0", "Blank status, or still 'Scheduled' after the visit date"),
    ]
    for i, (name, v, fmt, how) in enumerate(kpis, 4):
        ks.cell(row=i, column=1, value=name)
        c = ks.cell(row=i, column=2, value=v)
        c.number_format = fmt
        ks.cell(row=i, column=3, value=how)
    r0 = 4 + len(kpis) + 1
    ks.cell(row=r0, column=1, value="No-show rate by provider").font = BOLD
    header(ks, r0 + 1, ["Provider", "No-show rate", "Share booked 15+ days ahead", "Fill rate", "Kept or missed visits"])
    for i, p in enumerate(k["02_by_provider"], r0 + 2):
        ks.cell(row=i, column=1, value=p["provider_name"])
        for j, (key, fmt) in enumerate([("no_show_rate", PCT), ("long_lead_share", PCT), ("fill_rate", PCT), ("rate_base", "#,##0")], 2):
            c = ks.cell(row=i, column=j, value=p[key])
            c.number_format = fmt
    widths(ks, [46, 14, 70, 12, 14])

    # ---- Pivot summary (live formulas) ----
    ps = wb.create_sheet("Pivot summary")
    ps.cell(row=1, column=1, value="Pivot-style summary with live formulas (COUNTIFS on the Clean data sheet)").font = TITLE
    ps.cell(row=2, column=1, value="No-show rate = No-shows / (Completed + No-shows). Python value = the same number from results/kpis.json, for checking.").font = NOTE
    st, band, rem, elig, prov = rng_of("status"), rng_of("lead_time_band"), rng_of("reminder_sent"), rng_of("reminder_eligible"), rng_of("provider_name")

    def ns_formula(crit):
        ns = f'COUNTIFS({st},"No-show"{crit})'
        cp = f'COUNTIFS({st},"Completed"{crit})'
        return f"=IFERROR({ns}/({ns}+{cp}),\"\")"

    ps.cell(row=4, column=1, value="A. Lead time x reminder (bookings made 2+ days ahead, reminder flag Y or N)").font = BOLD
    header(ps, 5, ["Lead time band", "Reminder = Y", "Python value", "Reminder = N", "Python value"])
    lxr = {(r["lead_time_band"], r["reminder_sent"]): r["no_show_rate"] for r in k["08_lead_time_by_reminder"]}
    for i, b in enumerate(["2-7 days", "8-14 days", "15-30 days", "31+ days"], 6):
        ps.cell(row=i, column=1, value=b)
        for j, rv in [(2, "Y"), (4, "N")]:
            c = ps.cell(row=i, column=j, value=ns_formula(f',{band},$A{i},{rem},"{rv}",{elig},1'))
            c.number_format = PCT
            c2 = ps.cell(row=i, column=j + 1, value=lxr[(b, rv)])
            c2.number_format = PCT
            c2.font = NOTE
    ps.cell(row=11, column=1, value="B. Provider x appointment type").font = BOLD
    types = [r["appointment_type"] for r in k["03_by_appointment_type"]]
    header(ps, 12, ["Provider"] + types + ["All types", "Python value (all)"])
    typ = rng_of("appointment_type")
    for i, (pid, pname) in enumerate(PROVIDER_NAME.items(), 13):
        ps.cell(row=i, column=1, value=pname)
        for j, t in enumerate(types, 2):
            c = ps.cell(row=i, column=j, value=ns_formula(f',{prov},$A{i},{typ},"{t}"'))
            c.number_format = PCT
        c = ps.cell(row=i, column=len(types) + 2, value=ns_formula(f",{prov},$A{i}"))
        c.number_format = PCT
        pv = next(p["no_show_rate"] for p in k["02_by_provider"] if p["provider_id"] == pid)
        c2 = ps.cell(row=i, column=len(types) + 3, value=pv)
        c2.number_format = PCT
        c2.font = NOTE
    ps.cell(row=19, column=1, value="C. Month").font = BOLD
    header(ps, 20, ["Month", "No-show rate", "Python value", "Visits kept or missed"])
    mon = rng_of("appt_month")
    for i, m in enumerate(k["05_by_month"], 21):
        ps.cell(row=i, column=1, value=m["appt_month"])
        c = ps.cell(row=i, column=2, value=ns_formula(f",{mon},$A{i}"))
        c.number_format = PCT
        c2 = ps.cell(row=i, column=3, value=m["no_show_rate"])
        c2.number_format = PCT
        c2.font = NOTE
        ps.cell(row=i, column=4, value=f'=COUNTIFS({mon},$A{i},{st},"Completed")+COUNTIFS({mon},$A{i},{st},"No-show")')
    widths(ps, [24, 16, 16, 16, 16, 16, 14, 16])

    # ---- Data quality ----
    qs = wb.create_sheet("Data quality")
    qs.cell(row=1, column=1, value="Cleaning rules applied (docs/cleaning-rules.md) and planted-issue detection").font = TITLE
    header(qs, 3, ["Rule", "Problem", "Rows", "Action"])
    for i, x in enumerate(log, 4):
        for j, key in enumerate(["rule", "what", "rows", "action"], 1):
            qs.cell(row=i, column=j, value=x[key])
    r0 = 4 + len(log) + 1
    qs.cell(row=r0, column=1, value=f"Planted issues detected: {det['detected']} of {det['planted_issues']}").font = BOLD
    header(qs, r0 + 1, ["Issue", "Planted problem", "Planted rows", "Flagged rows", "Missed", "Result"])
    for i, x in enumerate(det["issues"], r0 + 2):
        for j, key in enumerate(["issue", "title", "planted_rows", "flagged_rows", "missed", "status"], 1):
            qs.cell(row=i, column=j, value=x[key])
    widths(qs, [8, 58, 12, 60, 10, 12])

    # ---- Simulation ----
    ss = wb.create_sheet("Simulation (synthetic)")
    ss.cell(row=1, column=1, value="SIMULATION ON SYNTHETIC DATA: not a measured or real-world result").font = Font(bold=True, size=14, color="A4262C")
    ss.cell(row=2, column=1, value=sim["circularity_note"]).font = NOTE
    header(ss, 4, ["Assumption", "Low", "Most likely", "High", "Meaning"])
    for i, (name, a) in enumerate(sim["assumptions"].items(), 5):
        ss.cell(row=i, column=1, value=name)
        for j, key in enumerate(["low", "mode", "high"], 2):
            c = ss.cell(row=i, column=j, value=a[key])
            c.number_format = "0%"
        ss.cell(row=i, column=5, value=a["meaning"])
    header(ss, 10, ["Estimate (5,000 draws)", "Average", "5th percentile", "95th percentile", "Baseline 2025 (synthetic)"])
    mc = sim["monte_carlo"]
    rows_ = [("No-show rate after change", "no_show_rate_after", PCT, sim["baseline"]["no_show_rate"]),
             ("No-shows prevented per year", "prevented_no_shows", "#,##0", None),
             ("Visits recovered per year", "visits_recovered", "#,##0", None),
             ("Provider hours recovered per year", "provider_hours_recovered", "#,##0", None)]
    for i, (label, key, fmt, b) in enumerate(rows_, 11):
        ss.cell(row=i, column=1, value=label)
        for j, s in enumerate(["mean", "p05", "p95"], 2):
            c = ss.cell(row=i, column=j, value=mc[key][s])
            c.number_format = fmt
        if b is not None:
            c = ss.cell(row=i, column=5, value=b)
            c.number_format = fmt
    widths(ss, [36, 12, 14, 14, 90])

    for w_ in wb.worksheets:
        w_.sheet_view.zoomScale = 100
    buf = io.BytesIO()
    wb.save(buf)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    deterministic_zip(buf.getvalue(), OUT)
    print(f"build_excel: excel/{OUT.name} ({n} data rows, 6 sheets)")


def deterministic_zip(data: bytes, out):
    """Rewrite the .xlsx with fixed entry dates and fixed document dates so the bytes repeat."""
    src = zipfile.ZipFile(io.BytesIO(data))
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as dst:
        for info in src.infolist():
            body = src.read(info.filename)
            if info.filename == "docProps/core.xml":
                text = body.decode("utf-8")
                text = re.sub(r"(<dcterms:created[^>]*>)[^<]*(</dcterms:created>)", r"\g<1>2026-01-02T08:00:00Z\g<2>", text)
                text = re.sub(r"(<dcterms:modified[^>]*>)[^<]*(</dcterms:modified>)", r"\g<1>2026-01-02T08:00:00Z\g<2>", text)
                body = text.encode("utf-8")
            zi = zipfile.ZipInfo(info.filename, date_time=(2026, 1, 2, 8, 0, 0))
            zi.compress_type = zipfile.ZIP_DEFLATED
            dst.writestr(zi, body)


if __name__ == "__main__":
    main()
