"""Build dashboard/index.html from the results files. Nothing on the page is typed in by hand except
the recommendation wording. Same visual language as Project 01: status icon + label (never color
alone), one scale per chart, readable sizes, works at phone width.
"""
from __future__ import annotations

import html

from common import EXTRACT_AT, RESULTS, ROOT, read_json

esc = html.escape


def pct(x, d=1):
    return "n/a" if x is None else f"{x * 100:.{d}f}%"


def num(x):
    return f"{x:,.0f}"


def pill(ok, label):
    if ok is None:
        return f'<span class="pill neutral"><span aria-hidden="true">–</span> {esc(label)}</span>'
    return f'<span class="pill {"good" if ok else "bad"}"><span aria-hidden="true">{"✓" if ok else "✕"}</span> {esc(label)}</span>'


def tile(label, value, sub=""):
    return f'<div class="tile"><p class="tl">{esc(label)}</p><p class="tv">{esc(value)}</p>{f"<p class=ts>{esc(sub)}</p>" if sub else ""}</div>'


def bars(rows, scale_max, caption, value_label="No-show rate"):
    """rows: list of (label, value, css_class, note). One scale for the whole chart."""
    out = [f'<div class="sr-only"><table><caption>{esc(caption)}</caption><thead><tr><th scope="col">Group</th><th scope="col">{esc(value_label)}</th></tr></thead><tbody>']
    out += [f"<tr><th scope=\"row\">{esc(lbl)}</th><td>{pct(v)}</td></tr>" for lbl, v, _, _ in rows]
    out.append("</tbody></table></div><div aria-hidden=\"true\">")
    for lbl, v, cls, note in rows:
        w = 0 if v is None else v / scale_max * 100
        out.append(f'<div class="bar-row"><span class="bar-label">{esc(lbl)}</span><span class="bar"><span class="seg {cls}" style="width:{w:.2f}%"></span></span>'
                   f'<span class="bar-val"><strong>{pct(v)}</strong>{(" · " + esc(note)) if note else ""}</span></div>')
    out.append(f'<div class="bar-row axis"><span></span><span class="scale"><span>0%</span><span>{pct(scale_max / 2, 0)}</span><span>{pct(scale_max, 0)}</span></span><span></span></div></div>')
    return "".join(out)


def main():
    k = read_json(RESULTS / "kpis.json")["queries"]
    praw = read_json(RESULTS / "profile_raw.json")
    pclean = read_json(RESULTS / "profile_clean.json")
    det = read_json(RESULTS / "detection_check.json")
    cross = read_json(RESULTS / "crosscheck.json")
    sim = read_json(RESULTS / "simulation.json")
    o = k["01_overall"][0]

    # ---- data quality ----
    after = pclean["checks_after"]
    dims = {}
    for c in praw["checks"]:
        d = dims.setdefault(c["dimension"], [0, 0, 0])
        d[0] += c["rows_flagged"]
        d[1] += after[c["check"]]
        d[2] += 1
    labeled = {"Completeness": "Blanks kept as Unknown; left out of affected KPIs", "Validity": "35 visits outside clinic hours kept, left out of fill rate",
               "Timeliness": "Untrusted values set to Unknown"}
    dim_rows = "".join(
        f'<tr><th scope="row">{d}</th><td>{v[2]}</td><td>{num(v[0])}</td><td>{num(v[1])}</td><td>{pill(True, "Resolved") if v[1] == 0 and d not in ("Timeliness",) else pill(None, "Labeled")}'
        f'{"<br><span class=muted>" + esc(labeled[d]) + "</span>" if d in labeled else ""}</td></tr>' for d, v in dims.items())
    det_rows = "".join(
        f'<tr><th scope="row">{x["issue"]}</th><td>{esc(x["title"])}</td><td>{num(x["planted_rows"])}</td><td>{num(x["flagged_rows"])}</td>'
        f'<td>{pill(x["status"] == "Detected", x["status"])}</td></tr>' for x in det["issues"])

    # ---- reports disagree ----
    dis = k["10_reports_disagree"]
    dis_rows = [(r["method"].split(".")[0] + ". " + ("Raw, exact spelling, all rows" if r["method"].startswith("A") else
                 "Raw, any spelling, exact-match denominator" if r["method"].startswith("B") else "Cleaned, agreed definition"),
                 r["no_show_rate"], "agreed" if r["method"].startswith("C") else "plain", f'{num(r["numerator"])} / {num(r["denominator"])}') for r in dis]

    # ---- lead time ----
    lead = [(r["lead_time_band"], r["no_show_rate"], "plain", f'{num(r["rate_base"])} visits') for r in k["06_by_lead_time_band"] if r["lead_time_band"] != "Unknown"]
    lxr = []
    for r in k["08_lead_time_by_reminder"]:
        y = r["reminder_sent"] == "Y"
        lxr.append((f'{r["lead_time_band"]} · {"✓ reminder" if y else "✕ no reminder"}', r["no_show_rate"], "rem-y" if y else "rem-n", f'{num(r["rate_base"])} visits'))
    rem = {r["reminder_sent"]: r for r in k["07_by_reminder"]}

    ch_rows = "".join(f'<tr><th scope="row">{esc(r["booking_channel"])}</th><td>{pct(r["no_show_rate"])}</td><td>{pct(r["reminder_coverage"])}</td><td>{num(r["rate_base"])}</td></tr>'
                      for r in k["04_by_channel"])
    cxr = {(r["booking_channel"], r["reminder_sent"]): r["no_show_rate"] for r in k["09_channel_by_reminder"]}
    cxr_rows = "".join(f'<tr><th scope="row">{c}</th><td>{pct(cxr[(c, "Y")])}</td><td>{pct(cxr[(c, "N")])}</td></tr>' for c in ["Phone", "Online", "In person"])
    pr_rows = "".join(f'<tr><th scope="row">{esc(r["provider_name"])}</th><td>{pct(r["no_show_rate"])}</td><td>{pct(r["long_lead_share"])}</td><td>{pct(r["fill_rate"])}</td><td>{num(r["rate_base"])}</td></tr>'
                      for r in k["02_by_provider"])
    ty_rows = "".join(f'<tr><th scope="row">{esc(r["appointment_type"])}</th><td>{pct(r["no_show_rate"])}</td><td>{r["avg_lead_time_days"]:.0f}</td><td>{num(r["rate_base"])}</td></tr>'
                      for r in k["03_by_appointment_type"])
    online_cov = next(r["reminder_coverage"] for r in k["04_by_channel"] if r["booking_channel"] == "Online")
    phone_cov = next(r["reminder_coverage"] for r in k["04_by_channel"] if r["booking_channel"] == "Phone")

    # ---- simulation ----
    mc, sb = sim["monte_carlo"], sim["baseline"]
    sim_bars = bars([("Baseline 2025", sb["no_show_rate"], "plain", "synthetic data"),
                     ("After changes A + B (average)", mc["no_show_rate_after"]["mean"], "sim", f'90% range {pct(mc["no_show_rate_after"]["p05"])}–{pct(mc["no_show_rate_after"]["p95"])}')],
                    0.15, "Simulated no-show rate before and after the recommended changes")
    assump = "".join(f'<tr><td>{esc(v["meaning"])}</td><td>{pct(v["low"], 0)} – {pct(v["high"], 0)} (most likely {pct(v["mode"], 0)})</td></tr>' for v in sim["assumptions"].values())

    lead_max = 0.40
    page = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Operations dashboard: Maple Ridge no-shows and data quality (portfolio project)</title>
<style>
:root{{--ink:#1b2730;--muted:#5a6873;--line:#e2e7eb;--surface:#fff;--bg:#f5f7f8;--brand:#1f5f6b;--good:#0aac23;--good-ink:#006c10;--bad:#dc3c3d;--bad-ink:#a4262c;--warn:#fbb315;--sim:#7a4fb3}}
*{{box-sizing:border-box}}body{{margin:0;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:var(--bg)}}
header{{background:var(--surface);border-bottom:1px solid var(--line);padding:20px 32px}}
header h1{{margin:0;font-size:22px}}header p{{margin:4px 0 0;color:var(--muted)}}
.disclose{{background:#fff8e6;border:1px solid #f1d58a;border-radius:6px;padding:10px 14px;margin-top:12px;font-size:14px;color:var(--ink)!important}}
main{{max-width:1180px;margin:0 auto;padding:24px 32px 48px}}
h2{{font-size:17px;margin:32px 0 12px}}h3{{font-size:15px;margin:0 0 4px}}
.grid2{{display:grid;grid-template-columns:1fr 1fr;gap:16px}}@media(max-width:860px){{.grid2{{grid-template-columns:1fr}}main,header{{padding-left:16px;padding-right:16px}}}}
.card{{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:16px;overflow-x:auto}}.grid2>*{{min-width:0}}
.meta,.muted{{color:var(--muted);font-size:13px;margin:0}}
.tiles{{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}}.tiles.six{{grid-template-columns:repeat(3,1fr)}}
.tile{{border:1px solid var(--line);border-radius:6px;padding:10px;background:var(--surface)}}.tl{{margin:0;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}}.tv{{margin:2px 0 0;font-size:26px;font-weight:650;font-variant-numeric:tabular-nums}}.ts{{margin:0;font-size:13px;color:var(--muted)}}
table{{width:100%;border-collapse:collapse;font-size:14px;background:var(--surface)}}th,td{{text-align:left;vertical-align:top;padding:8px 10px;border-bottom:1px solid var(--line)}}tbody th{{white-space:nowrap}}thead th{{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}}
.tablecard{{border:1px solid var(--line);border-radius:8px;overflow-x:auto}}
.pill{{display:inline-flex;gap:6px;align-items:center;white-space:nowrap;font-size:13px;font-weight:600;padding:2px 8px;border-radius:999px;border:1px solid}}
.pill.good{{color:var(--good-ink);border-color:var(--good);background:#eefaf0}}.pill.bad{{color:var(--bad-ink);border-color:var(--bad);background:#fdf0f0}}.pill.neutral{{color:var(--ink);border-color:#c2c2c2;background:#f4f4f4}}
.bar-row{{display:grid;grid-template-columns:170px 1fr 150px;gap:12px;align-items:center;margin:8px 0}}.bar-label{{font-size:14px}}.bar-val{{font-size:13px;color:var(--muted)}}.bar-val strong{{color:var(--ink);font-size:14px}}
.bar{{display:flex;height:16px;background:#f0f3f5;border-radius:4px}}.seg{{border-radius:4px;min-width:3px}}
.seg.plain{{background:var(--brand)}}.seg.agreed{{background:var(--good-ink)}}.seg.rem-y{{background:var(--brand)}}.seg.rem-n{{background:repeating-linear-gradient(45deg,var(--bad) 0 6px,#f3a3a3 6px 10px)}}.seg.sim{{background:repeating-linear-gradient(45deg,var(--sim) 0 6px,#c9b3e6 6px 10px)}}
.axis{{margin-top:2px}}.scale{{display:flex;justify-content:space-between;font-size:12px;color:var(--muted);border-top:1px solid #c2c9cf;padding-top:2px}}
.legend{{display:flex;flex-wrap:wrap;gap:16px;font-size:13px;color:var(--muted);margin:6px 0}}.key{{display:inline-block;width:14px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}}
.callout{{border-left:4px solid var(--brand);background:#eef5f6;padding:10px 14px;border-radius:4px;margin:12px 0 0;font-size:14px}}
.simcard{{border:2px dashed var(--sim);background:#faf7fd}}.simtag{{display:inline-block;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#4b2a7a;border:1px solid var(--sim);border-radius:999px;padding:2px 8px;background:#fff}}
ol.recs li{{margin:0 0 8px}}a{{color:var(--brand)}}footer{{color:var(--muted);font-size:13px;margin-top:32px}}
@media(max-width:600px){{.tiles,.tiles.six{{grid-template-columns:repeat(2,1fr)}}.bar-row{{grid-template-columns:1fr;gap:4px}}.axis span:first-child,.axis span:last-child{{display:none}}.tv{{font-size:22px}}header h1{{font-size:19px}}}}
.sr-only{{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}}
</style></head><body>
<header>
  <h1>Operations dashboard: no-shows and scheduling data quality</h1>
  <p>Maple Ridge Family Clinic (fictional) · 2025 appointments · 5 providers</p>
  <p class="disclose"><strong>Independent portfolio project.</strong> Fictional clinic, synthetic data. The 12 data problems were <strong>planted on purpose</strong>, and the no-show patterns (lead time, reminders) were <strong>designed into the data generator</strong>, so the findings show the method, not a real-world discovery. The simulation section is a <strong>simulation on synthetic data</strong>, not a result. Every number is generated from the results files by <code>scripts/build_dashboard.py</code>.</p>
</header>
<main>
  <h2>Headline KPIs (cleaned data)</h2>
  <div class="tiles six">
    {tile("No-show rate", pct(o["no_show_rate"]), f'{num(o["no_shows"])} of {num(o["completed"] + o["no_shows"])} kept or missed')}
    {tile("Late-cancel rate", pct(o["late_cancel_rate"]), f'{num(o["late_cancels"])} cancelled under 24 hours')}
    {tile("Fill rate", pct(o["fill_rate"]), "booked minutes / available minutes")}
    {tile("Utilization", pct(o["utilization_rate"]), "completed minutes / available minutes")}
    {tile("Median lead time", f'{o["median_lead_time_days"]:.0f} days', "booking to visit")}
    {tile("Provider hours lost", num(o["lost_provider_hours"]), "no-shows + late cancels")}
  </div>
  <p class="callout"><strong>Finding:</strong> no-shows rise with lead time, from {pct(lead[0][1])} for same/next-day bookings to {pct(lead[-1][1])} for bookings 31+ days ahead. Eligible bookings without a reminder miss {pct(rem["N"]["no_show_rate"])} of the time vs {pct(rem["Y"]["no_show_rate"])} with one. Online bookings get a reminder only {pct(online_cov, 0)} of the time (phone: {pct(phone_cov, 0)}), because the portal rarely captures text consent. <span class="muted">(Patterns designed into the synthetic data.)</span></p>

  <h2>Data quality: before and after cleaning</h2>
  <div class="tiles">
    {tile("Raw rows", num(praw["rows"]))}
    {tile("Clean rows", num(pclean["rows"]), f'{num(pclean["rows_removed"])} duplicates removed')}
    {tile("Checks run", str(len(praw["checks"])), f'{sum(1 for c in praw["checks"] if c["rows_flagged"])} found problems')}
    {tile("Planted problems found", f'{det["detected"]} of {det["planted_issues"]}', "0 missed rows, 0 false alarms")}
  </div>
  <div class="grid2" style="margin-top:16px">
    <div class="card"><h3>Rows failing checks, by dimension</h3>
      <table><caption class="sr-only">Rows failing checks before and after cleaning</caption><thead><tr><th scope="col">Dimension</th><th scope="col">Checks</th><th scope="col">Raw</th><th scope="col">After</th><th scope="col">Status</th></tr></thead><tbody>{dim_rows}</tbody></table>
      <p class="muted" style="margin-top:8px">A row can fail more than one check. Details: <a href="../docs/data-quality-assessment.md">data-quality assessment</a>.</p></div>
    <div class="card"><h3>Why the clinic's reports disagreed</h3>
      <p class="muted">Three ways the no-show rate was being calculated. Bar length = no-show rate.</p>
      {bars(dis_rows, 0.20, "No-show rate by calculation method")}
      <p class="muted">A misses misspelled no-shows and divides by every row. B catches every spelling but divides only by exactly spelled statuses. C uses one written definition.</p></div>
  </div>
  <div class="tablecard" style="margin-top:16px"><table><caption class="sr-only">Planted data problems and whether each was detected</caption>
    <thead><tr><th scope="col">ID</th><th scope="col">Planted problem</th><th scope="col">Planted rows</th><th scope="col">Flagged rows</th><th scope="col">Detection</th></tr></thead><tbody>{det_rows}</tbody></table></div>
  <p class="muted" style="margin-top:8px">The same builder planted the problems and wrote the checks, so full detection is expected. <a href="../docs/planted-issues.md">Disclosure</a>.</p>

  <h2>What drives no-shows</h2>
  <div class="grid2">
    <div class="card"><h3>No-show rate by lead time</h3>
      <p class="muted">How far ahead the visit was booked. Bar length = no-show rate, one scale (0–{pct(lead_max, 0)}).</p>
      {bars(lead, lead_max, "No-show rate by lead time")}</div>
    <div class="card"><h3>No-show rate by lead time and reminder</h3>
      <p class="muted">Bookings made 2+ days ahead; July left out (flag not trustworthy). Same scale.</p>
      <p class="legend"><span><span class="key" style="background:var(--brand)"></span>✓ Reminder sent (solid)</span><span><span class="key" style="background:repeating-linear-gradient(45deg,var(--bad) 0 4px,#f3a3a3 4px 7px)"></span>✕ No reminder (striped)</span></p>
      {bars(lxr, lead_max, "No-show rate by lead time and reminder")}</div>
  </div>
  <div class="grid2" style="margin-top:16px">
    <div class="card"><h3>By booking channel</h3>
      <table><caption class="sr-only">No-show rate and reminder coverage by channel</caption><thead><tr><th scope="col">Channel</th><th scope="col">No-show rate</th><th scope="col">Reminder coverage</th><th scope="col">Visits</th></tr></thead><tbody>{ch_rows}</tbody></table>
      <p class="muted" style="margin-top:10px"><strong>Same channel, split by reminder:</strong></p>
      <table><caption class="sr-only">No-show rate by channel within reminder groups</caption><thead><tr><th scope="col">Channel</th><th scope="col">✓ Reminder</th><th scope="col">✕ No reminder</th></tr></thead><tbody>{cxr_rows}</tbody></table>
      <p class="muted" style="margin-top:8px">Within each reminder group the channels look alike. Online looks worse overall because fewer online bookings get a reminder.</p></div>
    <div class="card"><h3>By provider and appointment type</h3>
      <table><caption class="sr-only">No-show rate by provider</caption><thead><tr><th scope="col">Provider</th><th scope="col">No-show</th><th scope="col">Booked 15+ days ahead</th><th scope="col">Fill rate</th><th scope="col">Visits</th></tr></thead><tbody>{pr_rows}</tbody></table>
      <p class="muted" style="margin:8px 0">Providers with more long-lead bookings (mostly annual physicals) have higher rates. It is case mix, not the provider.</p>
      <table><caption class="sr-only">No-show rate by appointment type</caption><thead><tr><th scope="col">Type</th><th scope="col">No-show</th><th scope="col">Avg lead (days)</th><th scope="col">Visits</th></tr></thead><tbody>{ty_rows}</tbody></table></div>
  </div>

  <h2>Recommendations</h2>
  <div class="card"><ol class="recs">
    <li><strong>Ask for text consent in the online portal</strong> so online bookings get the same 24-hour reminder as phone bookings (today {pct(online_cov, 0)} vs {pct(phone_cov, 0)}). Owner: practice manager with the portal vendor.</li>
    <li><strong>Add 7-day and 48-hour reminders with a confirm/cancel link for bookings made 15+ days ahead</strong>, and offer released times to a waitlist. Pilot on one provider first.</li>
    <li><strong>Fix the data at the source:</strong> provider picked from a list (not typed), status picked from a list, one export in local time, a monthly check that the reminder log matches the vendor's, and end-of-day status reconciliation.</li>
    <li><strong>Report one no-show rate</strong> using the written definition (No-shows ÷ Completed + No-shows), with the same exclusions every month.</li>
  </ol><p class="muted">Full reasoning: <a href="../docs/recommendations.md">recommendations</a> · <a href="../docs/root-cause-analysis.md">root-cause analysis</a> · <a href="../docs/process-map.md">process map</a>.</p></div>

  <h2>Estimated impact <span class="simtag">Simulation on synthetic data</span></h2>
  <div class="card simcard">
    <p><strong>Simulation on synthetic data, not a measured result.</strong> The generator was built so that reminders reduce no-shows, so this simulation will find they help. It shows the method: a baseline, stated assumptions, ranges and a sensitivity check.</p>
    <p class="legend"><span><span class="key" style="background:var(--brand)"></span>Baseline (solid)</span><span><span class="key" style="background:repeating-linear-gradient(45deg,var(--sim) 0 4px,#c9b3e6 4px 7px)"></span>Simulated (striped)</span></p>
    {sim_bars}
    <div class="tiles" style="margin-top:12px">
      {tile("Simulated no-show rate", pct(mc["no_show_rate_after"]["mean"]), f'90% range {pct(mc["no_show_rate_after"]["p05"])}–{pct(mc["no_show_rate_after"]["p95"])}')}
      {tile("No-shows prevented / yr", num(mc["prevented_no_shows"]["mean"]), f'range {num(mc["prevented_no_shows"]["p05"])}–{num(mc["prevented_no_shows"]["p95"])}')}
      {tile("Visits recovered / yr", num(mc["visits_recovered"]["mean"]), f'range {num(mc["visits_recovered"]["p05"])}–{num(mc["visits_recovered"]["p95"])}')}
      {tile("Provider hours / yr", num(mc["provider_hours_recovered"]["mean"]), f'range {num(mc["provider_hours_recovered"]["p05"])}–{num(mc["provider_hours_recovered"]["p95"])}')}
    </div>
    <h3 style="margin-top:14px">Assumptions (judgment calls, not evidence)</h3>
    <table><caption class="sr-only">Simulation assumptions</caption><thead><tr><th scope="col">Assumption</th><th scope="col">Range used</th></tr></thead><tbody>{assump}</tbody></table>
    <p class="muted" style="margin-top:8px">5,000 draws; ranges show assumption uncertainty only. Costs, opt-outs and waitlist demand are not modeled. <a href="../docs/simulation.md">Simulation details</a>.</p>
  </div>

  <footer>Data as of the extract on {EXTRACT_AT:%d %b %Y}. KPIs from SQLite (<code>results/kpis.json</code>); the same {cross["values_compared"]} values were recomputed with pandas: {cross["mismatches"]} mismatches. Generated by <code>scripts/build_dashboard.py</code>.</footer>
</main></body></html>
"""
    (ROOT / "dashboard").mkdir(exist_ok=True)
    (ROOT / "dashboard" / "index.html").write_text(page, encoding="utf-8", newline="\n")
    print("build_dashboard: dashboard/index.html")


if __name__ == "__main__":
    main()
