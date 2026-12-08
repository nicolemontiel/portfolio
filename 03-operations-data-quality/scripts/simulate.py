"""SIMULATION ON SYNTHETIC DATA: estimate what the recommended reminder changes might do.

This is not a measured result. It applies stated assumptions to the 2025 synthetic baseline.
Because the generator was built so that reminders reduce no-shows, the simulation will find that
reminders help: that part is circular by design. What it shows is the method (baseline, assumptions,
ranges, sensitivity), not a prediction for any real clinic.

Change A: capture text-message consent in the online portal, so more online bookings get the
          existing 24-hour reminder.
Change B: for bookings made 15+ days ahead, add a 7-day and a 48-hour reminder with a one-tap
          confirm/cancel link, and offer released times to a waitlist.

Writes results/simulation.json.
"""
from __future__ import annotations

import random
import statistics

import pandas as pd

from common import CLEAN_FILE, RESULTS, read_json, write_json

SEED = 4242
DRAWS = 5000
# Assumptions as triangular(low, most likely, high). These are judgment calls, not evidence.
ASSUMPTIONS = {
    "online_consent_target": {"low": 0.75, "mode": 0.85, "high": 0.90,
                              "meaning": "Share of online bookings with text consent after the portal asks for it (phone bookings are about 0.89 today)"},
    "extra_reminder_effect": {"low": 0.10, "mode": 0.25, "high": 0.40,
                              "meaning": "Share of remaining no-shows on 15+ day bookings prevented by the 7-day + 48-hour reminders"},
    "prevented_become_cancellations": {"low": 0.30, "mode": 0.50, "high": 0.70,
                                       "meaning": "Share of prevented no-shows that cancel early instead of attending"},
    "waitlist_refill": {"low": 0.20, "mode": 0.40, "high": 0.60,
                        "meaning": "Share of early-cancelled times that are re-booked from a waitlist"},
}
LONG_BANDS = ["15-30 days", "31+ days"]


def baseline():
    k = read_json(RESULTS / "kpis.json")["queries"]
    a = pd.read_csv(CLEAN_FILE, keep_default_na=False)
    kept = a[a["status"].isin(["Completed", "No-show"])]
    ov = k["01_overall"][0]
    rates = {(r["lead_time_band"], r["reminder_sent"]): r["no_show_rate"] for r in k["08_lead_time_by_reminder"]}
    online_cov = next(r["reminder_coverage"] for r in k["04_by_channel"] if r["booking_channel"] == "Online")
    short_rate = next(r["no_show_rate"] for r in k["06_by_lead_time_band"] if r["lead_time_band"] == "0-1 days")
    # Group A: online, eligible, recorded "no reminder"
    ga = kept[(kept["booking_channel"] == "Online") & (kept["reminder_eligible"] == 1) & (kept["reminder_sent"] == "N")]
    group_a = {b: {"n": int((ga["lead_time_band"] == b).sum()), "no_shows": int(((ga["lead_time_band"] == b) & (ga["status"] == "No-show")).sum())}
               for b in ["2-7 days", "8-14 days", "15-30 days", "31+ days"]}
    gb = kept[kept["lead_time_band"].isin(LONG_BANDS)]
    return {
        "rate_base": ov["completed"] + ov["no_shows"], "no_shows": ov["no_shows"], "no_show_rate": ov["no_show_rate"],
        "online_reminder_coverage": online_cov, "rates_by_band_and_reminder": {f"{b}|{r}": v for (b, r), v in rates.items()},
        "short_notice_no_show_rate": short_rate, "group_a": group_a,
        "group_b": {"n": int(len(gb)), "no_shows": int((gb["status"] == "No-show").sum())},
        "avg_minutes_long_lead_no_show": float(a.loc[(a["status"] == "No-show") & a["lead_time_band"].isin(LONG_BANDS), "duration_min"].mean()),
    }


def run(base, consent, effect, cancel_share, refill):
    rates = base["rates_by_band_and_reminder"]
    f = max(0.0, (consent - base["online_reminder_coverage"]) / (1 - base["online_reminder_coverage"]))
    prevented_a, prevented_a_long = 0.0, 0.0
    for b, g in base["group_a"].items():
        p = f * (g["no_shows"] - g["n"] * rates[f"{b}|Y"])
        prevented_a += max(0.0, p)
        if b in LONG_BANDS:
            prevented_a_long += max(0.0, p)
    prevented_b = effect * (base["group_b"]["no_shows"] - prevented_a_long)
    prevented = prevented_a + prevented_b
    cancelled = prevented * cancel_share
    refilled = cancelled * refill
    no_shows_after = base["no_shows"] - prevented + refilled * base["short_notice_no_show_rate"]
    base_after = base["rate_base"] - cancelled + refilled
    visits = prevented * (1 - cancel_share) + refilled * (1 - base["short_notice_no_show_rate"])
    return {"prevented_no_shows": prevented, "from_change_a": prevented_a, "from_change_b": prevented_b,
            "no_show_rate_after": no_shows_after / base_after, "visits_recovered": visits,
            "provider_hours_recovered": visits * base["avg_minutes_long_lead_no_show"] / 60}


def summarize(values):
    s = sorted(values)
    return {"mean": round(statistics.fmean(s), 6), "p05": round(s[int(0.05 * len(s))], 6), "p95": round(s[int(0.95 * len(s)) - 1], 6)}


def main():
    base = baseline()
    rng = random.Random(SEED)
    draws = []
    for _ in range(DRAWS):
        p = {k: rng.triangular(v["low"], v["high"], v["mode"]) for k, v in ASSUMPTIONS.items()}
        draws.append(run(base, p["online_consent_target"], p["extra_reminder_effect"], p["prevented_become_cancellations"], p["waitlist_refill"]))
    mode = {k: v["mode"] for k, v in ASSUMPTIONS.items()}
    most_likely = run(base, *mode.values())
    sens = []
    for k, v in ASSUMPTIONS.items():
        lo = run(base, *{**mode, k: v["low"]}.values())
        hi = run(base, *{**mode, k: v["high"]}.values())
        sens.append({"assumption": k, "low_value": v["low"], "high_value": v["high"],
                     "no_show_rate_at_low": round(lo["no_show_rate_after"], 6), "no_show_rate_at_high": round(hi["no_show_rate_after"], 6),
                     "visits_at_low": round(lo["visits_recovered"], 1), "visits_at_high": round(hi["visits_recovered"], 1)})
    out = {
        "label": "SIMULATION ON SYNTHETIC DATA. Not a measured or real-world result.",
        "circularity_note": "The data generator was built so that reminders reduce no-shows. A simulation on that data will "
                            "find reminders help. It demonstrates the method, not the size of a real effect.",
        "method": f"{DRAWS:,} Monte Carlo draws of the four assumptions (triangular distributions, seed {SEED}), applied to the 2025 "
                  "synthetic baseline. Ranges reflect assumption uncertainty only.",
        "assumptions": ASSUMPTIONS,
        "baseline": {k: (round(v, 6) if isinstance(v, float) else v) for k, v in base.items()},
        "most_likely": {k: round(v, 6) for k, v in most_likely.items()},
        "monte_carlo": {k: summarize([d[k] for d in draws]) for k in draws[0]},
        "sensitivity": sens,
        "not_modeled": ["Cost of the reminder service or staff time", "Patients annoyed by more messages (opt-outs)",
                        "Whether the waitlist has enough demand", "Effects on cancellations made 15+ days out", "Real-world variation between clinics"],
    }
    write_json(RESULTS / "simulation.json", out)
    mc = out["monte_carlo"]
    print(f"simulate (synthetic): no-show rate {base['no_show_rate']:.1%} -> {mc['no_show_rate_after']['mean']:.1%} "
          f"(90% range {mc['no_show_rate_after']['p05']:.1%}-{mc['no_show_rate_after']['p95']:.1%}); "
          f"~{mc['visits_recovered']['mean']:.0f} visits/year recovered")


if __name__ == "__main__":
    main()
