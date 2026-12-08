// Builds dashboard/index.html from results/validation.json (real results of this run) and docs/project-plan.json
// (SIMULATED project plan, labeled as such). Also writes docs/milestone-plan.md, docs/risk-register.md and
// docs/decision-log.md from the plan so the documents can't drift from the dashboard.
// No timestamps are written, so the same inputs always give byte-identical output. Usage: node scripts/build-dashboard.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const v = JSON.parse(readFileSync(join(root, 'results/validation.json'), 'utf8'));
const plan = JSON.parse(readFileSync(join(root, 'docs/project-plan.json'), 'utf8'));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n = (x) => Number(x).toLocaleString('en-US');
const S = v.summary;
const mig = v.runs.migration.checks, naive = v.runs.naive.checks;
const byId = (list, id) => list.find((c) => c.id === id);

const pill = (ok, label) => ok === null
  ? `<span class="pill neutral"><span aria-hidden="true">–</span> ${esc(label)}</span>`
  : ok === 'warn'
    ? `<span class="pill warn"><span aria-hidden="true">!</span> ${esc(label)}</span>`
    : `<span class="pill ${ok ? 'good' : 'bad'}"><span aria-hidden="true">${ok ? '✓' : '✕'}</span> ${esc(label)}</span>`;

// ---------- go-live readiness: criteria written before the run (docs/success-criteria.md) ----------
const dataChecks = mig.filter((c) => c.status !== 'info' && !['V01', 'V16', 'V17'].includes(c.id));
const dataFails = dataChecks.filter((c) => c.status === 'fail');
const openDecisions = plan.decisions.filter((d) => d.status !== 'Agreed');
const criteria = [
  { c: 'Row counts reconcile for every entity (V01)', ok: byId(mig, 'V01').status === 'pass', d: S.reconciliation.map((r) => `${r.entity} ${r.source_rows} = ${r.loaded} + ${r.merged} + ${r.rejected}`).join(' · '), kind: 'auto' },
  { c: `All data-integrity checks pass (${dataChecks.map((x) => x.id).at(0)}–${dataChecks.map((x) => x.id).at(-1)}, excluding V16–V17)`, ok: dataFails.length === 0, d: dataFails.length ? `Failing: ${dataFails.map((x) => x.id).join(', ')}` : `${dataChecks.length} of ${dataChecks.length} pass`, kind: 'auto' },
  { c: 'Every planted problem caught; no false alarms (V16, V17)', ok: S.detection.caught === S.detection.planted && S.falseAlarms === 0, d: `${S.detection.caught} of ${S.detection.planted} caught · ${S.falseAlarms} false alarms. Test-only criterion: an answer key exists because the data is synthetic`, kind: 'auto' },
  { c: 'Exception work list cleared, or each item has an agreed workaround', ok: S.worklist.open === 0, d: `${S.worklist.open} items open (fixing them is role-played work that has not been done)`, kind: 'auto' },
  { c: 'Open project decisions closed', ok: openDecisions.length === 0, d: openDecisions.length ? `Open: ${openDecisions.map((x) => x.id).join(', ')} (simulated)` : 'None open', kind: 'plan' },
  { c: 'UAT signed off by the front desk lead', ok: null, d: 'Not yet executed (docs/uat-plan.md)', kind: 'manual' },
  { c: 'Front desk training complete', ok: null, d: 'Not yet executed (docs/training-guide.md)', kind: 'manual' },
  { c: 'Mock migration 2 and rollback rehearsal passed', ok: null, d: 'Not yet executed (docs/go-live-checklist.md)', kind: 'manual' },
];
const migrationReady = criteria.slice(0, 3).every((x) => x.ok === true);
const goLiveReady = criteria.every((x) => x.ok === true);
const verdict = goLiveReady ? 'Go' : migrationReady ? 'No-go for cutover today · migration logic ready for UAT and mock migration 2' : 'No-go: migration logic not ready';

// ---------- html pieces ----------
const totals = S.reconciliation.reduce((a, r) => ({ source: a.source + r.source_rows, loaded: a.loaded + r.loaded, merged: a.merged + r.merged, rejected: a.rejected + r.rejected }), { source: 0, loaded: 0, merged: 0, rejected: 0 });
const tiles = `<div class="tiles">
  <div class="tile"><p class="tl">Legacy records</p><p class="tv">${n(totals.source)}</p><p class="ts">3 CSV files</p></div>
  <div class="tile"><p class="tl">Loaded</p><p class="tv">${n(totals.loaded)}</p><p class="ts">${(totals.loaded / totals.source * 100).toFixed(1)}%</p></div>
  <div class="tile"><p class="tl">Merged duplicates</p><p class="tv">${n(totals.merged)}</p><p class="ts">patients and providers</p></div>
  <div class="tile"><p class="tl">Rejected (held)</p><p class="tv">${n(totals.rejected)}</p><p class="ts">on the work list</p></div>
</div>`;

const reconRows = S.reconciliation.map((r) => `<tr><th scope="row">${esc(r.entity)}</th><td class="num">${n(r.source_rows)}</td><td class="num">${n(r.staged)}</td><td class="num">${n(r.loaded)}</td><td class="num">${n(r.merged)}</td><td class="num">${n(r.rejected)}</td><td class="num">${n(r.in_new_system)}</td><td>${pill(Number(r.pass) === 1, Number(r.pass) === 1 ? 'Balances' : 'Does not balance')}</td></tr>`).join('');

const detRows = S.detection.byType.map((t) => `<tr><td>${esc(t.entity)}</td><td>${esc(t.type)}</td><td><code>${esc(t.expected_issue)}</code></td><td class="num">${t.planted}</td><td>${pill(t.caught === t.planted, `${t.caught} of ${t.planted} caught`)}</td></tr>`).join('');

const DISP = { rejected: ['bad', 'Rejected (not loaded)'], flagged: ['warn', 'Flagged (loaded, needs review)'], merged: ['brand', 'Merged (duplicate)'], corrected: ['good', 'Corrected (loaded after a logged fix)'] };
const excRows = byId(mig, 'V18').rows;
const maxExc = Math.max(...excRows.map((r) => r.records));
const excBars = excRows.map((r) => `<div class="bar-row"><span class="bar-label"><code>${esc(r.issue)}</code><span class="muted"> · ${esc(r.entity)}</span></span>
  <span class="bar"><span class="seg ${DISP[r.disposition][0]}" style="width:${(r.records / maxExc) * 100}%" title="${esc(r.issue)}: ${r.records} ${r.disposition}"></span></span>
  <span class="bar-val"><strong>${r.records}</strong> ${esc(r.disposition)}${r.issue === 'patient_not_loaded' ? ' (knock-on)' : ''}</span></div>`).join('');
const legend = Object.entries(DISP).map(([, [cls, label]]) => `<span><span class="key ${cls}"></span>${esc(label)}</span>`).join('');

const naiveFailing = naive.filter((c) => c.status === 'fail');
const naivePassing = naive.filter((c) => c.status === 'pass');
const checkRows = mig.map((c) => {
  const nv = byId(naive, c.id);
  const cell = (x) => x.status === 'info' ? pill(null, 'Info') : x.status === 'pass' ? pill(true, 'Pass') : pill(false, `Fail · ${n(x.problemRows)} problem row${x.problemRows === 1 ? '' : 's'}`);
  return `<tr><th scope="row"><a href="../${esc(c.file)}">${c.id}</a></th><td>${esc(c.title)}<br><span class="muted">${esc(c.why)}</span></td><td>${cell(c)}</td><td>${cell(nv)}</td></tr>`;
}).join('');

const owners = Object.entries(S.worklist.byOwner).map(([o, k]) => `<tr><th scope="row">${esc(o)}</th><td class="num">${k}</td><td>${pill(k === 0 ? true : 'warn', k === 0 ? 'Clear' : `${k} open`)}</td></tr>`).join('');

const msStatus = (m) => m.status === 'Done' ? pill(true, m.executed ? 'Done · executed in this repo' : 'Done (simulated)') : m.status === 'In progress' ? pill('warn', 'In progress') : pill(null, 'Not started');
const msRows = plan.milestones.map((m) => `<tr><th scope="row">${m.id}</th><td>${esc(m.name)}<br><span class="muted">Exit: ${esc(m.exit)}</span></td><td class="nowrap">${m.start === m.end ? m.start : `${m.start} → ${m.end}`}</td><td>${esc(m.owner)}</td><td>${msStatus(m)}</td></tr>`).join('');
const riskStatus = (s) => s === 'Mitigated' ? pill(true, 'Mitigated') : s === 'Escalated' ? pill('warn', 'Escalated') : pill(null, s);
const riskRows = plan.risks.map((r) => `<tr><th scope="row">${r.id}</th><td>${esc(r.risk)}<br><span class="muted">Mitigation: ${esc(r.mitigation)}</span></td><td>${r.likelihood}</td><td>${r.impact}</td><td>${esc(r.owner)}</td><td>${riskStatus(r.status)}</td></tr>`).join('');
const decRows = plan.decisions.map((d) => `<tr><th scope="row">${d.id}</th><td>${esc(d.decision)}${d.options ? `<br><span class="muted">Options: ${esc(d.options)}</span>` : ''}</td><td>${esc(d.by)}</td><td class="nowrap">${d.date}</td><td>${d.status === 'Agreed' ? pill(true, 'Agreed') : pill('warn', d.status)}</td></tr>`).join('');

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Migration dashboard: Maple Ridge scheduler implementation (portfolio project)</title>
<style>
:root{--ink:#1b2730;--muted:#5a6873;--line:#e2e7eb;--surface:#fff;--bg:#f5f7f8;--brand:#1f5f6b;--good:#0aac23;--good-ink:#006c10;--bad:#dc3c3d;--bad-ink:#a4262c;--warn:#fbb315;--warn-ink:#7a4f00}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:var(--bg)}
header{background:var(--surface);border-bottom:1px solid var(--line);padding:20px 32px}
header h1{margin:0;font-size:22px}header p{margin:4px 0 0;color:var(--muted)}
.disclose{background:#fff8e6;border:1px solid #f1d58a;border-radius:6px;padding:10px 14px;margin-top:12px;font-size:14px;color:var(--ink)!important}
.simulated{background:#eef3f5;border:1px dashed #8aa3ad;border-radius:6px;padding:10px 14px;font-size:14px;margin:0 0 12px}
main{max-width:1180px;margin:0 auto;padding:24px 32px 48px}
h2{font-size:17px;margin:32px 0 12px}h3{font-size:15px;margin:0 0 4px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media(max-width:860px){.grid2{grid-template-columns:1fr}main,header{padding-left:16px;padding-right:16px}}
.card{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:16px}
.meta,.muted{color:var(--muted);font-size:13px;margin:0}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}
.tile{border:1px solid var(--line);border-radius:6px;padding:10px;background:var(--surface)}.tl{margin:0;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}.tv{margin:2px 0 0;font-size:26px;font-weight:650;font-variant-numeric:tabular-nums}.ts{margin:0;font-size:12px;color:var(--muted)}
table{width:100%;border-collapse:collapse;font-size:14px;background:var(--surface)}th,td{text-align:left}tbody th{white-space:nowrap}th,td{vertical-align:top;padding:8px 10px;border-bottom:1px solid var(--line)}thead th{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
td.num{text-align:right;font-variant-numeric:tabular-nums}.nowrap{white-space:nowrap}
.tablecard{border:1px solid var(--line);border-radius:8px;overflow-x:auto}
.pill{display:inline-flex;gap:6px;align-items:center;white-space:nowrap;font-size:13px;font-weight:600;padding:2px 8px;border-radius:999px;border:1px solid}
.pill.good{color:var(--good-ink);border-color:var(--good);background:#eefaf0}.pill.bad{color:var(--bad-ink);border-color:var(--bad);background:#fdf0f0}.pill.neutral{color:var(--ink);border-color:#c2c2c2;background:#f4f4f4}.pill.warn{color:var(--warn-ink);border-color:var(--warn);background:#fff7e0}
.verdict{margin:8px 0 12px}.decision{border-left:4px solid var(--bad)}.decision.go{border-left-color:var(--good)}
.big{font-size:30px;font-weight:650;margin:4px 0 0;font-variant-numeric:tabular-nums}
.bar-row{display:grid;grid-template-columns:260px 1fr 170px;gap:12px;align-items:center;margin:8px 0}.bar-label{font-size:14px;overflow-wrap:anywhere}.bar-val{font-size:13px;color:var(--muted)}
.bar{display:flex;height:14px;background:#f0f3f5;border-radius:4px}.seg{border-radius:4px;min-width:4px}.seg.good,.key.good{background:var(--good)}.seg.bad,.key.bad{background:var(--bad)}.seg.warn,.key.warn{background:var(--warn)}.seg.brand,.key.brand{background:var(--brand)}
.legend{display:flex;flex-wrap:wrap;gap:16px;font-size:13px;color:var(--muted);margin:4px 0 8px}.key{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}
code{font-size:12.5px;background:#f0f3f5;padding:1px 4px;border-radius:3px;overflow-wrap:anywhere}
a{color:var(--brand)}footer{color:var(--muted);font-size:13px;margin-top:32px}
@media(max-width:600px){.verdict .pill{white-space:normal}.tiles{grid-template-columns:repeat(2,1fr)}.bar-row{grid-template-columns:1fr;gap:4px}.tv{font-size:22px}header h1{font-size:19px}}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
</style></head><body>
<header>
  <h1>Migration dashboard: moving to the new scheduler</h1>
  <p>Maple Ridge Family Clinic (fictional) · legacy export of patients, providers and future appointments → Project 01's scheduler · mock migration 1</p>
  <p class="disclose"><strong>Independent portfolio project.</strong> Fictional clinic, synthetic data. All ${S.detection.planted} data problems were <strong>planted on purpose</strong> and are listed in <a href="../docs/planted-issues.md">docs/planted-issues.md</a>. Migration and validation numbers are generated from real runs by <code>scripts/validate.mjs</code>. The implementation tracker at the bottom is a <strong>simulated project plan</strong>.</p>
</header>
<main>
  <h2>Go-live readiness</h2>
  <div class="card decision ${goLiveReady ? 'go' : ''}">
    <p class="verdict">${pill(goLiveReady ? true : false, verdict)}</p>
    <div class="tablecard"><table><caption class="sr-only">Go-live readiness criteria</caption><thead><tr><th scope="col">Criterion</th><th scope="col">Result</th><th scope="col">Detail</th></tr></thead>
    <tbody>${criteria.map((x) => `<tr><td>${esc(x.c)}</td><td>${x.ok === null ? pill(null, 'Not yet executed') : pill(x.ok, x.ok ? 'Met' : 'Not met')}</td><td>${esc(x.d)}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted" style="margin-top:8px">Criteria were written before the run (<a href="../docs/success-criteria.md">success criteria</a>). The first three come from the data. The rest are project work that has not been done.</p>
  </div>

  <h2>Migration reconciliation</h2>
  ${tiles}
  <div class="tablecard" style="margin-top:12px"><table><caption class="sr-only">Row counts by entity</caption>
    <thead><tr><th scope="col">Entity</th><th scope="col">Legacy CSV</th><th scope="col">Staged</th><th scope="col">Loaded</th><th scope="col">Merged</th><th scope="col">Rejected</th><th scope="col">In new system</th><th scope="col">Check V01</th></tr></thead>
    <tbody>${reconRows}</tbody></table></div>
  <p class="muted" style="margin-top:8px">Rule: legacy = staged = loaded + merged + rejected, and loaded = rows in the new system. Legacy counts are read straight from the CSV files by the validator, separately from the migration.</p>

  <h2>Planted problems: detection</h2>
  <div class="grid2">
    <div class="card"><h3>Caught</h3><p class="big">${S.detection.caught} of ${S.detection.planted}</p><p class="muted">Matched record by record against the answer key (V16). ${S.detection.missed.length ? `Missed: ${S.detection.missed.map((m) => m.id).join(', ')}` : 'None missed.'}</p></div>
    <div class="card"><h3>False alarms</h3><p class="big">${S.falseAlarms}</p><p class="muted">Exceptions on records with no planted problem (V17). Not counted: ${S.exceptions.knockOn} appointments held because their patient was rejected.</p></div>
  </div>
  <div class="tablecard" style="margin-top:12px"><table><caption class="sr-only">Detection by planted problem type</caption>
    <thead><tr><th scope="col">Entity</th><th scope="col">Planted problem</th><th scope="col">Expected handling</th><th scope="col">Planted</th><th scope="col">Result</th></tr></thead>
    <tbody>${detRows}</tbody></table></div>

  <h2>Exceptions by type</h2>
  <div class="card">
    <p class="legend">${legend}</p>
    ${excBars}
    <p class="muted" style="margin-top:8px">${S.exceptions.total} exceptions: ${S.exceptions.rejected} rejected, ${S.exceptions.flagged} flagged, ${S.exceptions.merged} merged, ${S.exceptions.corrected} corrected. Full list with owners: <a href="../results/exception-worklist.csv">results/exception-worklist.csv</a>.</p>
  </div>
  <div class="tablecard" style="margin-top:12px"><table><caption class="sr-only">Open work-list items by owner</caption><thead><tr><th scope="col">Work-list owner</th><th scope="col">Items</th><th scope="col">Status</th></tr></thead><tbody>${owners}</tbody></table></div>

  <h2>Validation results (SQL)</h2>
  <p class="muted" style="margin:-4px 0 12px">Each check runs on two loads of the same export. <strong>Rules-based migration</strong> is the real result. <strong>Naive control run</strong> copies the export in with no cleaning rules. There, a failing check is the expected outcome. It shows the check really detects the problem. ${naiveFailing.length} of ${naive.length - 1} checks fail on the naive load. The ${naivePassing.length} that pass there (${naivePassing.map((c) => c.id).join(', ')}) test things the naive load happens not to break, or depend on exception logging it does not do.</p>
  <div class="tablecard"><table><caption class="sr-only">Validation query results for both runs</caption>
    <thead><tr><th scope="col">Check</th><th scope="col">What it proves</th><th scope="col">Rules-based migration</th><th scope="col">Naive control run</th></tr></thead>
    <tbody>${checkRows}</tbody></table></div>

  <h2>Implementation tracker</h2>
  <p class="simulated"><strong>Simulated project plan.</strong> Dates, owners, statuses, risks and decisions are role-played for this fictional clinic. Only M4 (mock migration 1) was actually run, by the scripts in this repository. Status date: ${plan.statusDate} · planned go-live: ${plan.goLive}.</p>
  <h3>Milestones</h3>
  <div class="tablecard"><table><caption class="sr-only">Milestones (simulated)</caption><thead><tr><th scope="col">ID</th><th scope="col">Milestone</th><th scope="col">Dates</th><th scope="col">Owner</th><th scope="col">Status</th></tr></thead><tbody>${msRows}</tbody></table></div>
  <h3 style="margin-top:20px">Risks</h3>
  <div class="tablecard"><table><caption class="sr-only">Risk register (simulated)</caption><thead><tr><th scope="col">ID</th><th scope="col">Risk and mitigation</th><th scope="col">Likelihood</th><th scope="col">Impact</th><th scope="col">Owner</th><th scope="col">Status</th></tr></thead><tbody>${riskRows}</tbody></table></div>
  <h3 style="margin-top:20px">Decisions</h3>
  <div class="tablecard"><table><caption class="sr-only">Decision log (simulated)</caption><thead><tr><th scope="col">ID</th><th scope="col">Decision</th><th scope="col">By (role)</th><th scope="col">Date</th><th scope="col">Status</th></tr></thead><tbody>${decRows}</tbody></table></div>

  <footer>Generated by scripts/build-dashboard.mjs from results/validation.json (legacy export dated ${esc(v.asOf.legacy_export_date)}) and docs/project-plan.json. Run <code>npm run all</code> to rebuild everything from scratch.</footer>
</main></body></html>
`;
mkdirSync(join(root, 'dashboard'), { recursive: true });
writeFileSync(join(root, 'dashboard/index.html'), html);

// ---------- generated plan documents ----------
const banner = '> **Simulated project plan** for a fictional clinic (portfolio project). Generated from `docs/project-plan.json` by `scripts/build-dashboard.mjs`; do not edit by hand. Only M4 (mock migration 1) was actually executed.\n';
writeFileSync(join(root, 'docs/milestone-plan.md'), `# Milestone plan\n\n${banner}\nStatus date: ${plan.statusDate} · Planned go-live: ${plan.goLive}\n\n| ID | Milestone | Start | End | Owner | Exit criteria | Status |\n|---|---|---|---|---|---|---|\n${plan.milestones.map((m) => `| ${m.id} | ${m.name} | ${m.start} | ${m.end} | ${m.owner} | ${m.exit} | ${m.status}${m.executed ? ' (executed in this repo)' : ''} |`).join('\n')}\n`);
writeFileSync(join(root, 'docs/risk-register.md'), `# Risk register\n\n${banner}\nScale: likelihood and impact are Low / Medium / High. Reviewed weekly; daily during cutover and hypercare.\n\n| ID | Risk | Likelihood | Impact | Owner | Mitigation | Trigger to act | Status |\n|---|---|---|---|---|---|---|---|\n${plan.risks.map((r) => `| ${r.id} | ${r.risk} | ${r.likelihood} | ${r.impact} | ${r.owner} | ${r.mitigation} | ${r.trigger} | ${r.status} |`).join('\n')}\n`);
writeFileSync(join(root, 'docs/decision-log.md'), `# Decision log\n\n${banner}\nDecisions are recorded so nobody re-argues them later. Each one names who decided (a role at the fictional clinic).\n\n| ID | Decision | By | Date | Status |\n|---|---|---|---|---|\n${plan.decisions.map((d) => `| ${d.id} | ${d.decision.replace(/\|/g, '/')}${d.options ? ` Options: ${d.options}` : ''} | ${d.by} | ${d.date} | ${d.status} |`).join('\n')}\n`);
console.log(`Wrote dashboard/index.html (${verdict}), docs/milestone-plan.md, docs/risk-register.md, docs/decision-log.md`);
