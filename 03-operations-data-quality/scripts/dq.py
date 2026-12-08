"""Data-quality checks and cleaning rules, shared by profile_data.py and clean_data.py.

The checks are generic (they would run on any extract with these columns). They never read the
ground-truth file in data/truth/.
"""
from __future__ import annotations

import re
from datetime import datetime

import pandas as pd

from common import (APPT_TYPES, CLOSE_AT, EXTRACT_AT, HOLIDAYS, LAST_NAME, LOCAL_TZ, OPEN_AT, PROVIDER_NAME,
                    RAW_FILE, STATUSES, UTC)

RE_LOCAL = re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$")
RE_UTC = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
RE_US = re.compile(r"^\d{2}/\d{2}/\d{4} \d{2}:\d{2} (AM|PM)$")
TS_FIELDS = ["booked_at", "appt_start", "appt_end"]

STATUS_MAP = {  # key: lower case, letters only
    "completed": "Completed", "compelted": "Completed",
    "noshow": "No-show",
    "cancelled": "Cancelled", "canceled": "Cancelled",
    "latecancel": "Late cancel", "latecancellation": "Late cancel",
    "scheduled": "Scheduled",
}
TITLE_TOKENS = {"dr", "md", "do", "np", "pa"}

# Check ID -> (field, dimension, description). Order is the report order.
CHECKS = {
    "C-UNIQ-ROW": ("whole row", "Uniqueness", "Row is an exact copy of an earlier row"),
    "C-UNIQ-APPT": ("appointment", "Uniqueness", "Same patient, provider, start and booking time as another row, but a different appointment_id"),
    "C-COMP-CHANNEL": ("booking_channel", "Completeness", "Booking channel is blank"),
    "C-COMP-BOOKED": ("booked_at", "Completeness", "Booked-at timestamp is blank"),
    "C-COMP-STATUS": ("status", "Completeness", "Status is blank"),
    "C-CONS-PROVIDER": ("provider_name", "Consistency", "Provider name does not exactly match the provider roster"),
    "C-VAL-PROVIDER": ("provider_name", "Validity", "Provider name cannot be matched to anyone on the roster"),
    "C-VAL-TYPE": ("appointment_type", "Validity", "Appointment type is not one of the 5 allowed types"),
    "C-VAL-END": ("appt_end", "Validity", "End time is before start time"),
    "C-VAL-HOURS": ("appt_start", "Validity", "Visit falls outside clinic hours (Mon-Fri 08:00-17:00)"),
    "C-VAL-DAY": ("appt_start", "Validity", "Visit is on a weekend or clinic holiday"),
    "C-VAL-BOOKED": ("booked_at", "Validity", "Booked after the visit started"),
    "C-VAL-STATUS": ("status", "Validity", "Status is not one of the allowed values (typo or variant)"),
    "C-VAL-REMINDER": ("reminder_sent", "Validity", "Reminder flag is not Y or N"),
    "C-CONS-FORMAT": ("booked_at, appt_start, appt_end", "Consistency", "Timestamp is not in the standard local format YYYY-MM-DD HH:MM (UTC or US format)"),
    "C-TIME-REMINDER": ("reminder_sent", "Timeliness", "Month where the recorded reminder rate drops more than 25 points below the yearly median (flag not recorded in time)"),
    "C-TIME-STATUS": ("status", "Timeliness", "Visit happened before the extract but status is still 'Scheduled'"),
}


def load_raw() -> pd.DataFrame:
    return pd.read_csv(RAW_FILE, dtype=str, keep_default_na=False)


def parse_ts(s: str):
    """Return (local naive datetime or None, format name)."""
    if s == "":
        return None, "blank"
    if RE_LOCAL.match(s):
        return datetime.strptime(s, "%Y-%m-%d %H:%M"), "local"
    if RE_UTC.match(s):
        dt = datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC).astimezone(LOCAL_TZ)
        return dt.replace(tzinfo=None), "utc"
    if RE_US.match(s):
        return datetime.strptime(s, "%m/%d/%Y %I:%M %p"), "us"
    return None, "unreadable"


def provider_id(text: str):
    tokens = [t for t in re.split(r"[^a-z]+", text.lower()) if t and t not in TITLE_TOKENS]
    hits = sorted({LAST_NAME[t] for t in tokens if t in LAST_NAME})
    return hits[0] if len(hits) == 1 else None


def status_clean(text: str) -> str:
    if text.strip() == "":
        return "Unknown"
    return STATUS_MAP.get(re.sub(r"[^a-z]", "", text.lower()), "Unknown")


def parse(df: pd.DataFrame) -> pd.DataFrame:
    """Add parsed helper columns (prefixed with _) to a copy of the raw frame."""
    p = df.copy()
    for f in TS_FIELDS:
        parsed = [parse_ts(s) for s in p[f]]
        p["_" + f] = pd.Series([x[0] for x in parsed], index=p.index, dtype=object)
        p["_" + f + "_fmt"] = [x[1] for x in parsed]
    p["_provider_id"] = pd.Series([provider_id(s) for s in p["provider_name"]], index=p.index, dtype=object)
    p["_status"] = [status_clean(s) for s in p["status"]]
    p["_month"] = pd.Series([d.month if d else None for d in p["_appt_start"]], index=p.index, dtype=object)
    p["_lead"] = pd.Series([(s.date() - b.date()).days if (s and b) else None for s, b in zip(p["_appt_start"], p["_booked_at"])],
                           index=p.index, dtype=object)
    return p


def detect(p: pd.DataFrame) -> dict:
    """Run every check. Returns {check_id: sorted list of 0-based raw row numbers}."""
    raw_cols = [c for c in p.columns if not c.startswith("_")]
    out = {}
    exact = p.duplicated(subset=raw_cols, keep="first")
    out["C-UNIQ-ROW"] = list(p.index[exact])
    # Re-imports: among rows that are not exact copies, same appointment content under another ID.
    rest = p[~exact].copy()
    rest["_key"] = list(zip(rest["patient_id"], rest["_provider_id"].fillna("?"), rest["_appt_start"].astype(str),
                            rest["_booked_at"].astype(str), rest["appointment_type"]))
    rest = rest.sort_values("appointment_id")
    reimp = rest.duplicated(subset=["_key"], keep="first")
    out["C-UNIQ-APPT"] = sorted(rest.index[reimp])
    out["C-COMP-CHANNEL"] = list(p.index[p["booking_channel"].str.strip() == ""])
    out["C-COMP-BOOKED"] = list(p.index[p["booked_at"].str.strip() == ""])
    out["C-COMP-STATUS"] = list(p.index[p["status"].str.strip() == ""])
    canon = set(PROVIDER_NAME.values())
    out["C-CONS-PROVIDER"] = list(p.index[~p["provider_name"].isin(canon)])
    out["C-VAL-PROVIDER"] = list(p.index[p["_provider_id"].isna()])
    out["C-VAL-TYPE"] = list(p.index[~p["appointment_type"].isin(list(APPT_TYPES))])
    s, e, b = p["_appt_start"], p["_appt_end"], p["_booked_at"]
    out["C-VAL-END"] = [i for i in p.index if s[i] and e[i] and e[i] < s[i]]

    def outside(i):
        st = s[i]
        if not st:
            return False
        end = e[i] if (e[i] and e[i] >= st) else None
        return st.time() < OPEN_AT or st.time() >= CLOSE_AT or (end is not None and end.time() > CLOSE_AT and end.date() == st.date())
    out["C-VAL-HOURS"] = [i for i in p.index if outside(i)]
    out["C-VAL-DAY"] = [i for i in p.index if s[i] and (s[i].isoweekday() > 5 or s[i].date() in HOLIDAYS)]
    out["C-VAL-BOOKED"] = [i for i in p.index if s[i] and b[i] and b[i] > s[i]]
    allowed = set(STATUSES)
    out["C-VAL-STATUS"] = list(p.index[(p["status"].str.strip() != "") & (~p["status"].isin(allowed))])
    out["C-VAL-REMINDER"] = list(p.index[~p["reminder_sent"].isin(["Y", "N"])])
    fmt_bad = (p["_booked_at_fmt"].isin(["utc", "us", "unreadable"]) | p["_appt_start_fmt"].isin(["utc", "us", "unreadable"])
               | p["_appt_end_fmt"].isin(["utc", "us", "unreadable"]))
    out["C-CONS-FORMAT"] = list(p.index[fmt_bad])
    months = reminder_by_month(p)
    median = sorted(m["recorded_rate"] for m in months)[len(months) // 2]
    bad_months = [m["month"] for m in months if m["recorded_rate"] < median - 0.25]
    out["C-TIME-REMINDER"] = list(p.index[p["_month"].isin(bad_months)])
    out["C-TIME-STATUS"] = [i for i in p.index if p.at[i, "_status"] == "Scheduled" and s[i] and s[i] < EXTRACT_AT]
    return {k: [int(x) for x in sorted(v)] for k, v in out.items()}


def reminder_by_month(p: pd.DataFrame) -> list:
    """Recorded reminder rate among reminder-eligible bookings (made 2+ days ahead), plus the no-show rate, by month."""
    rows = []
    for m in range(1, 13):
        sub = p[(p["_month"] == m) & p["_lead"].map(lambda x: x is not None and x >= 2)]
        kept = p[(p["_month"] == m) & (p["_status"].isin(["Completed", "No-show"]))]
        rows.append({
            "month": m,
            "eligible_bookings": int(len(sub)),
            "recorded_rate": round(float((sub["reminder_sent"] == "Y").mean()), 6),
            "no_show_rate": round(float((kept["_status"] == "No-show").mean()), 6),
        })
    return rows
