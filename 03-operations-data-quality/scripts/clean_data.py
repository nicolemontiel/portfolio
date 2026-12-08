"""Apply the cleaning rules (docs/cleaning-rules.md) to the raw extract.

Writes data/clean/appointments_clean.csv, results/cleaning_log.json and results/profile_clean.json.
Rule IDs (R01-R12) match docs/cleaning-rules.md.
"""
from __future__ import annotations

import json
import re
from datetime import timedelta

import pandas as pd

import dq
from common import (APPT_TYPES, CLEAN_FILE, CLOSE_AT, EXTRACT_AT, HOLIDAYS, OPEN_AT, PROVIDER_NAME, RESULTS, lead_band, rel)

FMT = "%Y-%m-%d %H:%M"
CLEAN_STATUSES = ["Completed", "No-show", "Cancelled", "Late cancel", "Unknown"]


def main():
    raw = dq.load_raw()
    p = dq.parse(raw)
    det = dq.detect(p)
    log = []

    def note(rule, text, n, action):
        log.append({"rule": rule, "what": text, "rows": int(n), "action": action})

    drop_exact, drop_reimp = set(det["C-UNIQ-ROW"]), set(det["C-UNIQ-APPT"])
    note("R01", "Exact duplicate rows", len(drop_exact), "Removed (first copy kept)")
    note("R02", "Same appointment re-imported under a new ID", len(drop_reimp), "Removed (lowest appointment_id kept)")
    c = p.drop(index=sorted(drop_exact | drop_reimp)).copy()

    # R03 provider names -> roster
    c["provider_id"] = c["_provider_id"]
    c["provider_name_clean"] = c["provider_id"].map(PROVIDER_NAME)
    note("R03", "Provider name variants mapped to the roster", len(set(det["C-CONS-PROVIDER"]) & set(c.index)), "Standardized to roster name and provider_id")
    unmatched = int(c["provider_id"].isna().sum())
    note("R03b", "Provider names that could not be matched", unmatched, "Kept as 'Unknown provider'" if unmatched else "None found")

    # R04 timestamps -> one local format
    note("R04", "Rows with UTC or US-format timestamps", len(set(det["C-CONS-FORMAT"]) & set(c.index)), "Converted to clinic local time, YYYY-MM-DD HH:MM")

    # R05 end before start -> standard length for the appointment type
    bad_end = [i for i in c.index if c.at[i, "_appt_end"] < c.at[i, "_appt_start"]]
    for i in bad_end:
        c.at[i, "_appt_end"] = c.at[i, "_appt_start"] + timedelta(minutes=APPT_TYPES[c.at[i, "appointment_type"]])
    note("R05", "End time before start time", len(bad_end), "End reset to start + standard length for the type")

    # R06 outside clinic hours -> keep, flag, exclude from fill rate
    def in_hours(i):
        s, e = c.at[i, "_appt_start"], c.at[i, "_appt_end"]
        return s.time() >= OPEN_AT and e.time() <= CLOSE_AT and e.date() == s.date()
    c["start_in_clinic_hours"] = [1 if in_hours(i) else 0 for i in c.index]
    note("R06", "Visit outside clinic hours", int((c["start_in_clinic_hours"] == 0).sum()),
         "Kept and flagged; excluded from fill-rate minutes only")

    # R07 status mapping; R08 blank status; R09 stale 'Scheduled'
    status = c["_status"].copy()
    status_note = pd.Series("", index=c.index, dtype=object)
    blank = c["status"].str.strip() == ""
    status_note[blank] = "blank in source"
    stale = (status == "Scheduled") & c["_appt_start"].map(lambda s: s < EXTRACT_AT)
    status[stale] = "Unknown"
    status_note[stale] = "still Scheduled after the visit date"
    unrecognized = (status == "Unknown") & ~blank & ~stale
    status_note[unrecognized] = "unrecognized value"
    note("R07", "Status typos and variants", len(set(det["C-VAL-STATUS"]) & set(c.index)), "Mapped to 5 standard values")
    note("R08", "Blank status", int(blank.sum()), "Set to Unknown; excluded from rate KPIs")
    note("R09", "Visit date passed but status still Scheduled", int(stale.sum()), "Set to Unknown; excluded from rate KPIs")
    if int(unrecognized.sum()):
        note("R07b", "Status values that could not be mapped", int(unrecognized.sum()), "Set to Unknown")
    c["status_clean"] = status
    c["status_note"] = status_note

    # R10 blank channel: portal rows can only be online bookings; others stay Unknown
    blank_ch = c["booking_channel"].str.strip() == ""
    imputed = blank_ch & (c["source_system"] == "PORTAL")
    c["channel_clean"] = c["booking_channel"].where(~blank_ch, "Unknown")
    c.loc[imputed, "channel_clean"] = "Online"
    c["channel_imputed"] = imputed.astype(int)
    note("R10", "Blank booking channel", int(blank_ch.sum()),
         f"{int(imputed.sum())} set to Online (portal source); {int((blank_ch & ~imputed).sum())} left as Unknown")

    # R11 blank booked_at -> lead time unknown
    note("R11", "Blank booked-at timestamp", int(c["_booked_at"].isna().sum()), "Kept; lead time Unknown; excluded from lead-time KPIs")

    # R12 reminder flag in months that failed the timeliness check -> Unknown
    bad_month_rows = set(det["C-TIME-REMINDER"]) & set(c.index)
    c["reminder_clean"] = c["reminder_sent"]
    c.loc[sorted(bad_month_rows), "reminder_clean"] = "Unknown"
    months = sorted({int(c.at[i, "_month"]) for i in bad_month_rows})
    note("R12", f"Reminder flag in month(s) {months} not trustworthy", len(bad_month_rows), "Set to Unknown; excluded from reminder KPIs")

    lead = c["_lead"]
    out = pd.DataFrame({
        "appointment_id": c["appointment_id"],
        "raw_row": c.index.astype(int),
        "patient_id": c["patient_id"],
        "provider_id": c["provider_id"].fillna("UNKNOWN"),
        "provider_name": c["provider_name_clean"].fillna("Unknown provider"),
        "appointment_type": c["appointment_type"],
        "booking_channel": c["channel_clean"],
        "channel_imputed": c["channel_imputed"],
        "source_system": c["source_system"],
        "booked_at": c["_booked_at"].map(lambda d: d.strftime(FMT) if d else ""),
        "appt_start": c["_appt_start"].map(lambda d: d.strftime(FMT)),
        "appt_end": c["_appt_end"].map(lambda d: d.strftime(FMT)),
        "appt_date": c["_appt_start"].map(lambda d: d.strftime("%Y-%m-%d")),
        "appt_month": c["_appt_start"].map(lambda d: d.strftime("%Y-%m")),
        "day_of_week": c["_appt_start"].map(lambda d: d.strftime("%a")),
        "start_in_clinic_hours": c["start_in_clinic_hours"],
        "duration_min": [int((e - s).total_seconds() // 60) for s, e in zip(c["_appt_start"], c["_appt_end"])],
        "lead_time_days": lead.map(lambda x: "" if x is None else int(x)),
        "lead_time_band": lead.map(lambda x: "Unknown" if x is None else lead_band(int(x))),
        "reminder_sent": c["reminder_clean"],
        "reminder_eligible": lead.map(lambda x: 1 if (x is not None and x >= 2) else 0),
        "status": c["status_clean"],
        "status_note": c["status_note"],
    })
    flags = {i: [] for i in c.index}
    for chk, rows in det.items():
        for i in rows:
            if i in flags:
                flags[i].append(chk)
    out["dq_flags"] = [";".join(flags[i]) for i in c.index]
    out = out.sort_values(["appt_start", "provider_id", "appointment_id"]).reset_index(drop=True)
    CLEAN_FILE.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(CLEAN_FILE, index=False, lineterminator="\n")

    after = clean_checks(out)
    profile = {"source": rel(CLEAN_FILE), "rows": int(len(out)), "raw_rows": int(len(raw)),
               "rows_removed": int(len(raw) - len(out)), "checks_after": after,
               "status_counts": {s: int((out["status"] == s).sum()) for s in CLEAN_STATUSES},
               "channel_by_source_raw": {f"{s}|{ch or '(blank)'}": int(n) for (s, ch), n in
                                         raw.groupby(["source_system", "booking_channel"]).size().sort_index().items()}}
    RESULTS.mkdir(parents=True, exist_ok=True)
    (RESULTS / "cleaning_log.json").write_text(json.dumps(log, indent=2) + "\n", encoding="utf-8", newline="\n")
    (RESULTS / "profile_clean.json").write_text(json.dumps(profile, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"clean_data: {len(raw)} raw rows -> {len(out)} clean rows ({len(raw) - len(out)} removed)")


def reminder_month_rows(df: pd.DataFrame) -> int:
    """Same timeliness rule as the raw check, on rows whose flag is still Y or N."""
    known = df[df["reminder_sent"].isin(["Y", "N"]) & (df["reminder_eligible"] == 1)]
    rates = known.groupby("appt_month")["reminder_sent"].apply(lambda s: (s == "Y").mean())
    if rates.empty:
        return 0
    median = sorted(rates)[len(rates) // 2]
    bad = [m for m, r in rates.items() if r < median - 0.25]
    return int((df["appt_month"].isin(bad) & df["reminder_sent"].isin(["Y", "N"])).sum())


def clean_checks(df: pd.DataFrame) -> dict:
    """Re-run the equivalent of each check on the cleaned file: how many rows still have the problem."""
    loc = re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$")
    key = df[["patient_id", "provider_id", "appt_start", "booked_at", "appointment_type"]].astype(str).agg("|".join, axis=1)
    ts_bad = ~(df["appt_start"].str.match(loc) & df["appt_end"].str.match(loc) & (df["booked_at"].eq("") | df["booked_at"].str.match(loc)))
    roster = set(PROVIDER_NAME.values())
    return {
        "C-UNIQ-ROW": int(df.duplicated(subset=[c for c in df.columns if c != "raw_row"]).sum()),
        "C-UNIQ-APPT": int(key.duplicated().sum()),
        "C-COMP-CHANNEL": int((df["booking_channel"] == "Unknown").sum()),
        "C-COMP-BOOKED": int((df["booked_at"] == "").sum()),
        "C-COMP-STATUS": int((df["status_note"] == "blank in source").sum()),
        "C-CONS-PROVIDER": int((~df["provider_name"].isin(roster)).sum()),
        "C-VAL-PROVIDER": int((df["provider_id"] == "UNKNOWN").sum()),
        "C-VAL-TYPE": int((~df["appointment_type"].isin(list(APPT_TYPES))).sum()),
        "C-VAL-END": int((df["appt_end"] < df["appt_start"]).sum()),
        "C-VAL-HOURS": int((df["start_in_clinic_hours"] == 0).sum()),
        "C-VAL-DAY": int((df["day_of_week"].isin(["Sat", "Sun"]) | df["appt_date"].isin([d.isoformat() for d in HOLIDAYS])).sum()),
        "C-VAL-BOOKED": int(((df["booked_at"] != "") & (df["booked_at"] > df["appt_start"])).sum()),
        "C-VAL-STATUS": int((~df["status"].isin(CLEAN_STATUSES)).sum()),
        "C-VAL-REMINDER": int((~df["reminder_sent"].isin(["Y", "N", "Unknown"])).sum()),
        "C-CONS-FORMAT": int(ts_bad.sum()),
        "C-TIME-REMINDER": reminder_month_rows(df),
        "C-TIME-STATUS": int((df["status"] == "Scheduled").sum()),
    }


if __name__ == "__main__":
    main()
