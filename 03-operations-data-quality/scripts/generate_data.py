"""Generate one synthetic year (2025) of appointments for the fictional Maple Ridge Family Clinic.

Deterministic: a fixed seed and the Python standard library only, so the same file comes out every run.

TWO THINGS ARE DESIGNED IN ON PURPOSE (and disclosed in docs/planted-issues.md):
1. Behaviour patterns. No-shows are more likely when the booking is made far ahead, when no reminder
   was sent, for new patients, in summer and December, and on Mondays. Online bookings get fewer
   reminders because the (fictional) portal does not capture text-message consent as often.
   These are assumptions written into this file, so any "finding" about them demonstrates method,
   not a real-world discovery.
2. Data-quality problems (PI-01 to PI-12), added after the clean records are generated. The ground
   truth (which raw rows carry which problem) is written to data/truth/planted_issues_truth.json.
   The profiling script never reads that file; check_detection.py compares against it afterwards.
"""
from __future__ import annotations

import csv
import json
import math
import random
from datetime import date, datetime, timedelta

from common import (APPT_TYPES, EXTRACT_AT, HOLIDAYS, LOCAL_TZ, PROVIDERS, RAW_FILE, REF, SEED, SESSIONS,
                    TRUTH, UTC, YEAR, lead_band)

rng = random.Random(SEED)

# ---------------- designed-in behaviour (assumptions, not findings) ----------------
TYPE_MIX = {  # share of each provider's bookings by appointment type
    "PR01": {"Annual Physical": .22, "New Patient": .14, "Follow-up": .38, "Same-day Sick": .14, "Telehealth": .12},
    "PR02": {"Annual Physical": .18, "New Patient": .14, "Follow-up": .40, "Same-day Sick": .16, "Telehealth": .12},
    "PR03": {"Annual Physical": .40, "New Patient": .12, "Follow-up": .30, "Same-day Sick": .10, "Telehealth": .08},
    "PR04": {"Annual Physical": .06, "New Patient": .08, "Follow-up": .28, "Same-day Sick": .40, "Telehealth": .18},
    "PR05": {"Annual Physical": .12, "New Patient": .12, "Follow-up": .36, "Same-day Sick": .26, "Telehealth": .14},
}
CHANNEL_MIX = {
    "Annual Physical": {"Online": .45, "Phone": .45, "In person": .10},
    "New Patient": {"Online": .45, "Phone": .50, "In person": .05},
    "Follow-up": {"Online": .30, "Phone": .35, "In person": .35},
    "Same-day Sick": {"Online": .20, "Phone": .75, "In person": .05},
    "Telehealth": {"Online": .55, "Phone": .45, "In person": .0},
}
SMS_CONSENT = {"Phone": .88, "In person": .90, "Online": .55}  # portal rarely asks for text consent
BASE_NO_SHOW = {"0-1 days": .04, "2-7 days": .06, "8-14 days": .08, "15-30 days": .11, "31+ days": .16}  # with a reminder
NO_REMINDER_ODDS = 2.2
TYPE_ODDS = {"New Patient": 1.2, "Telehealth": 0.8}
MONTH_ODDS = {7: 1.1, 8: 1.1, 12: 1.15}
WEEKDAY_ODDS = {1: 1.1, 5: 1.05}
P_BOOK_STEP = 0.80       # chance a free point on the day grid gets booked
P_CANCELLED_RECORD = 0.10  # chance a grid point also carries an earlier, cancelled booking


def pick(weights: dict):
    r, acc = rng.random(), 0.0
    for k, w in weights.items():
        acc += w
        if r < acc:
            return k
    return list(weights)[-1]


def lead_days_for(appt_type: str) -> int:
    if appt_type == "Same-day Sick":
        return 0 if rng.random() < .7 else 1
    if appt_type == "Telehealth":
        return rng.randint(0, 10)
    if appt_type == "Annual Physical":
        return min(120, int(rng.triangular(10, 100, 35)))
    if appt_type == "New Patient":
        return int(rng.triangular(3, 50, 14))
    return int(rng.triangular(2, 40, 12))  # Follow-up


def logit(p):
    return math.log(p / (1 - p))


def inv_logit(x):
    return 1 / (1 + math.exp(-x))


# ---------------- calendar and reference data ----------------
days = [date(YEAR, 1, 1) + timedelta(d) for d in range(365)]
workdays = [d for d in days if d.isoweekday() <= 5 and d not in HOLIDAYS]
time_off = {}
for pid, *_ in PROVIDERS:
    mondays = sorted(rng.sample([d for d in days if d.isoweekday() == 1 and d.month not in (1, 12)], 3))
    time_off[pid] = sorted({m + timedelta(i) for m in mondays for i in range(5)})

REF.mkdir(parents=True, exist_ok=True)
with open(REF / "providers.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["provider_id", "provider_name", "role", "working_weekdays"])
    for pid, name, role, wd in PROVIDERS:
        w.writerow([pid, name, role, " ".join(str(x) for x in wd)])
with open(REF / "provider_schedule.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["provider_id", "weekday", "session_start", "session_end"])
    for pid, _, _, wd in PROVIDERS:
        for d in wd:
            for s, e in SESSIONS:
                w.writerow([pid, d, s.strftime("%H:%M"), e.strftime("%H:%M")])
with open(REF / "clinic_closures.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["closure_date", "reason"])
    for d in HOLIDAYS:
        w.writerow([d.isoformat(), "Clinic holiday"])
with open(REF / "provider_time_off.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["provider_id", "off_date"])
    for pid in sorted(time_off):
        for d in time_off[pid]:
            w.writerow([pid, d.isoformat()])
with open(REF / "appointment_types.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["appointment_type", "standard_minutes"])
    for t, m in APPT_TYPES.items():
        w.writerow([t, m])

# ---------------- patients ----------------
N_PATIENTS = 4200
patients = [f"MR{100000 + i}" for i in range(N_PATIENTS)]
patient_effect = {p: rng.gauss(0, 0.5) for p in patients}
patient_weight = [1 / (i + 30) ** 0.6 for i in range(N_PATIENTS)]  # some patients visit often
rng.shuffle(patient_weight)


def booked_time(start: datetime, lead: int, channel: str) -> datetime:
    if lead == 0:
        latest = start - timedelta(minutes=30)
        earliest = start.replace(hour=7, minute=0)
        span = max(0, int((latest - earliest).total_seconds() // 60))
        return earliest + timedelta(minutes=rng.randint(0, span))
    day = (start - timedelta(days=lead)).replace(hour=0, minute=0)
    if channel == "Online":
        mins = rng.randint(6 * 60, 23 * 60)
    else:
        mins = rng.randint(8 * 60, 17 * 60 - 5)
    return day + timedelta(minutes=mins)


def make_booking(pid: str, start: datetime, appt_type: str, lead: int) -> dict:
    channel = pick(CHANNEL_MIX[appt_type])
    consent = rng.random() < SMS_CONSENT[channel]
    reminder = consent and lead >= 2  # the 24-hour text needs a booking made at least 2 days ahead
    return {
        "provider_id": pid, "start": start, "type": appt_type, "lead": lead, "channel": channel,
        "booked_at": booked_time(start, lead, channel), "reminder": reminder,
        "patient": rng.choices(patients, patient_weight)[0],
    }


def final_status(b: dict) -> str:
    p_late = min(0.08, 0.02 + 0.0006 * b["lead"])
    if rng.random() < p_late:
        return "Late Cancel"
    x = logit(BASE_NO_SHOW[lead_band(b["lead"])])
    if not b["reminder"] and b["lead"] >= 2:  # same/next-day bookings: no reminder needed
        x += math.log(NO_REMINDER_ODDS)
    x += math.log(TYPE_ODDS.get(b["type"], 1.0))
    x += math.log(MONTH_ODDS.get(b["start"].month, 1.0))
    x += math.log(WEEKDAY_ODDS.get(b["start"].isoweekday(), 1.0))
    x += patient_effect[b["patient"]]
    return "No-Show" if rng.random() < inv_logit(x) else "Completed"


# ---------------- clean ("true") records ----------------
records = []
for d in workdays:
    for pid, _, _, wd in PROVIDERS:
        if d.isoweekday() not in wd or d in time_off[pid]:
            continue
        for s, e in SESSIONS:
            cur = datetime.combine(d, s)
            end = datetime.combine(d, e)
            while cur < end:
                t = pick(TYPE_MIX[pid])
                dur = APPT_TYPES[t]
                if rng.random() < P_CANCELLED_RECORD:  # an earlier booking for this time that was cancelled in time
                    ct = pick(TYPE_MIX[pid])
                    if cur + timedelta(minutes=APPT_TYPES[ct]) > end:
                        ct = "Follow-up"
                    lead = max(3, lead_days_for(ct) + rng.randint(3, 20))
                    c = make_booking(pid, cur, ct, lead)
                    c["status"] = "Cancelled"
                    records.append(c)
                if cur + timedelta(minutes=dur) <= end and rng.random() < P_BOOK_STEP:
                    b = make_booking(pid, cur, t, lead_days_for(t))
                    b["status"] = final_status(b)
                    records.append(b)
                    cur += timedelta(minutes=dur)
                else:
                    cur += timedelta(minutes=20)

records.sort(key=lambda r: (r["start"], r["provider_id"], r["booked_at"]))
for i, r in enumerate(records):
    r["id"] = f"A{100001 + i}"
    r["end"] = r["start"] + timedelta(minutes=APPT_TYPES[r["type"]])
    r["source"] = "PORTAL" if r["channel"] == "Online" else "EHR"
    r["tags"] = set()
    r["reminder_flag"] = "Y" if r["reminder"] else "N"
    r["provider_text"] = dict((p[0], p[1]) for p in PROVIDERS)[r["provider_id"]]
    r["status_text"] = r["status"]
    r["channel_text"] = r["channel"]
    r["booked_text_missing"] = False

# ---------------- planted data-quality problems ----------------
VARIANTS = {
    "PR01": ["dr. amara okafor", "OKAFOR, AMARA", "Okafor, Amara MD", "Dr Okafor", "Amara Okafor ", "A. Okafor"],
    "PR02": ["dr. daniel reyes", "REYES, DANIEL", "Reyes, Daniel MD", "Dr Reyes", "Daniel  Reyes", "D. Reyes"],
    "PR03": ["dr. helen brooks", "BROOKS, HELEN", "Brooks, Helen DO", "Dr Brooks", "Helen Brooks", "H. Brooks"],
    "PR04": ["marcus lee np", "LEE, MARCUS", "Lee, Marcus NP", "Marcus Lee", "M. Lee, N.P.", "marcus lee"],
    "PR05": ["sofia alvarez pa", "ALVAREZ, SOFIA", "Alvarez, Sofia PA", "Sofia Alvarez", "S. Alvarez, P.A.", "sofia alvarez"],
}
STATUS_TYPOS = {
    "Completed": ["completed", "Compelted", "COMPLETED", "Completed "],
    "No-Show": ["No Show", "noshow", "NO-SHOW", "No-show", "no show"],
    "Cancelled": ["Canceled", "cancelled", "CANCELLED", "Cancelled "],
    "Late Cancel": ["Late cancellation", "LateCancel", "late cancel"],
}

n = len(records)
idx = list(range(n))


def sample(pool, k):
    return sorted(rng.sample(pool, k))


# PI-01 missing booking channel
for i in sample(idx, round(n * 0.03)):
    records[i]["channel_text"] = ""
    records[i]["tags"].add("PI-01")
# PI-02 missing booked_at
for i in sample(idx, round(n * 0.012)):
    records[i]["booked_text_missing"] = True
    records[i]["tags"].add("PI-02")
# PI-06 provider name variants
for i in sample(idx, round(n * 0.09)):
    records[i]["provider_text"] = rng.choice(VARIANTS[records[i]["provider_id"]])
    records[i]["tags"].add("PI-06")
# Status problems use separate, non-overlapping rows.
late_dec = [i for i in idx if records[i]["start"].date() >= date(2025, 12, 29) and records[i]["status"] in ("Completed", "No-Show")]
stale = sample(late_dec, round(len(late_dec) * 0.7))  # PI-12 not reconciled before the extract
for i in stale:
    records[i]["status_text"] = "Scheduled"
    records[i]["tags"].add("PI-12")
free = sorted(set(idx) - set(stale))
missing_status = sample(free, round(n * 0.006))  # PI-03
for i in missing_status:
    records[i]["status_text"] = ""
    records[i]["tags"].add("PI-03")
free = sorted(set(free) - set(missing_status))
for i in sample(free, round(n * 0.04)):  # PI-09 typos and variants
    records[i]["status_text"] = rng.choice(STATUS_TYPOS[records[i]["status"]])
    records[i]["tags"].add("PI-09")
# PI-07 end before start
for i in sample(idx, 45):
    r = records[i]
    r["end"] = r["end"] - timedelta(hours=12) if r["end"].hour >= 13 else r["start"] - timedelta(minutes=APPT_TYPES[r["type"]])
    r["tags"].add("PI-07")
# PI-08 start outside clinic hours (data-entry errors; times that cannot be right)
odd_times = [(5, 40), (6, 10), (6, 50), (7, 20), (18, 10), (19, 30), (20, 45), (21, 15)]
pool = [i for i in idx if "PI-07" not in records[i]["tags"]]
for i in sample(pool, 35):
    r = records[i]
    h, m = rng.choice(odd_times)
    r["start"] = r["start"].replace(hour=h, minute=m)
    r["end"] = r["start"] + timedelta(minutes=APPT_TYPES[r["type"]])
    if r["booked_at"] >= r["start"]:
        r["booked_at"] = r["start"] - timedelta(hours=2)
    r["tags"].add("PI-08")
# PI-11 reminder flag not recorded in July (a vendor sync failure defaulted it to N). True reminders still happened.
for r in records:
    if r["start"].month == 7:
        r["reminder_flag"] = "N" if rng.random() < 0.96 else "Y"
        r["tags"].add("PI-11")


# PI-10 mixed formats and time zones: portal rows are exported in UTC; January-February EHR rows came
# from the old system in US month/day/year format. Everything else is local "YYYY-MM-DD HH:MM".
def fmt(dt: datetime, r: dict) -> str:
    if r["source"] == "PORTAL":
        return dt.replace(tzinfo=LOCAL_TZ).astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    if r["start"].month <= 2:
        return dt.strftime("%m/%d/%Y %I:%M %p")
    return dt.strftime("%Y-%m-%d %H:%M")


for r in records:
    if r["source"] == "PORTAL" or r["start"].month <= 2:
        r["tags"].add("PI-10")


def to_row(r: dict, appt_id: str) -> list:
    return [appt_id, r["patient"], r["provider_text"], r["type"], r["channel_text"], r["source"],
            "" if r["booked_text_missing"] else fmt(r["booked_at"], r), fmt(r["start"], r), fmt(r["end"], r),
            r["status_text"], r["reminder_flag"]]


rows = [(to_row(r, r["id"]), set(r["tags"])) for r in records]
# PI-05 the same appointment re-imported under a new ID (copy placed next to the original)
reimport = sample(range(len(rows)), 60)
for k, i in enumerate(sorted(reimport, reverse=True)):
    row, tags = rows[i]
    copy = list(row)
    copy[0] = f"A{900001 + len(reimport) - 1 - k}"
    rows.insert(i + 1, (copy, tags | {"PI-05"}))
# PI-04 exact duplicate rows (a file appended twice in part), placed at random later positions
dups = sample(range(len(rows)), 150)
inserts = []
for i in dups:
    row, tags = rows[i]
    inserts.append((rng.randint(i + 1, len(rows)), (list(row), (tags - {"PI-05"}) | {"PI-04"})))
for pos, item in sorted(inserts, key=lambda x: x[0], reverse=True):
    rows.insert(pos, item)

RAW_FILE.parent.mkdir(parents=True, exist_ok=True)
header = ["appointment_id", "patient_id", "provider_name", "appointment_type", "booking_channel", "source_system",
          "booked_at", "appt_start", "appt_end", "status", "reminder_sent"]
with open(RAW_FILE, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(header)
    for row, _ in rows:
        w.writerow(row)

ISSUES = {
    "PI-01": "Missing booking channel",
    "PI-02": "Missing booked-at timestamp",
    "PI-03": "Missing status",
    "PI-04": "Exact duplicate rows",
    "PI-05": "Same appointment re-imported under a new ID",
    "PI-06": "Provider name variants (case, titles, Last, First)",
    "PI-07": "End time before start time",
    "PI-08": "Start time outside clinic hours",
    "PI-09": "Status typos and variants",
    "PI-10": "Mixed date formats and time zones",
    "PI-11": "Reminder flag unreliable for one month (July)",
    "PI-12": "Stale status: visits before the extract still 'Scheduled'",
}
truth = {
    "note": "Ground truth for planted problems. Row numbers are 0-based data rows of data/raw/appointments_raw.csv "
            "(row 0 is the first line after the header). Written by generate_data.py. The profiler does not read this file.",
    "seed": SEED,
    "extract_at_local": EXTRACT_AT.strftime("%Y-%m-%d %H:%M"),
    "raw_rows": len(rows),
    "true_unique_appointments": len(records),
    "issues": {k: {"title": v, "rows": [i for i, (_, t) in enumerate(rows) if k in t]} for k, v in ISSUES.items()},
}
for k in truth["issues"]:
    truth["issues"][k]["count"] = len(truth["issues"][k]["rows"])
TRUTH.mkdir(parents=True, exist_ok=True)
settings = {
    "note": "Behaviour patterns designed into the generator. These are assumptions, not findings.",
    "base_no_show_with_reminder_by_lead_band": BASE_NO_SHOW,
    "no_reminder_odds_multiplier_for_bookings_2plus_days_ahead": NO_REMINDER_ODDS,
    "appointment_type_odds_multiplier": TYPE_ODDS,
    "month_odds_multiplier": {str(k): v for k, v in MONTH_ODDS.items()},
    "weekday_odds_multiplier_mon1_fri5": {str(k): v for k, v in WEEKDAY_ODDS.items()},
    "patient_random_effect_sd_logit": 0.5,
    "text_consent_by_channel": SMS_CONSENT,
    "late_cancel_probability": "0.02 + 0.0006 x lead days, capped at 0.08",
    "booking_channel_effect": "none (channel affects no-shows only through reminder coverage)",
    "provider_effect": "none (providers differ only in appointment-type mix)",
}
(TRUTH / "generator_settings.json").write_text(json.dumps(settings, indent=2) + "\n", encoding="utf-8", newline="\n")
(TRUTH / "planted_issues_truth.json").write_text(json.dumps(truth, separators=(",", ":")) + "\n",
                                                 encoding="utf-8", newline="\n")
print(f"generate_data: {len(rows)} raw rows ({len(records)} true appointments) -> data/raw/appointments_raw.csv")
