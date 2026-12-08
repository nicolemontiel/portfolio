// Builds dashboard/index.html from the REAL Playwright results files (results/seeded.json, results/fixed.json).
// Nothing in the dashboard is typed in by hand except the catalog (requirements, defect triage, manual checks).
// If a results file is missing, that build shows as "not run". Usage: node scripts/build-dashboard.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(readFileSync(join(root, 'docs/catalog.json'), 'utf8'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function load(build) {
  const f = join(root, 'results', `${build}.json`);
  if (!existsSync(f)) return null;
  const j = JSON.parse(readFileSync(f, 'utf8'));
  const tests = [];
  const walk = (suite, file) => {
    for (const s of suite.suites || []) walk(s, s.file || file);
    for (const spec of suite.specs || []) {
      for (const t of spec.tests) {
        const r = t.results[t.results.length - 1] || {};
        const tags = [...spec.title.matchAll(/@(\w[\w-]*)/g)].map((m) => m[1]);
        const shot = (r.attachments || []).find((a) => a.contentType === 'image/png' && a.path)?.path;
        tests.push({
          title: spec.title.replace(/\s*@\S+/g, '').trim(),
          id: (spec.title.match(/^(TC-[A-Z0-9]+-\d+)/) || [])[1] || '',
          tags, project: t.projectName,
          status: r.status === 'passed' ? 'passed' : r.status === 'skipped' || !r.status ? 'not run' : 'failed',
          duration: r.duration || 0, shot, file: spec.file,
        });
      }
    }
  };
  for (const s of j.suites) walk(s, s.file);
  return { build, started: j.stats.startTime, durationMs: j.stats.duration, tests };
}

const runs = { seeded: load('seeded'), fixed: load('fixed') };
const count = (ts, st) => ts.filter((t) => t.status === st).length;

// Copy failure screenshots for seeded-defect tests into docs/evidence so defect reports can link them.
mkdirSync(join(root, 'docs/evidence'), { recursive: true });
const evidence = {};
for (const t of runs.seeded?.tests || []) {
  const d = t.tags.find((x) => /^D\d$/.test(x));
  if (d && t.status === 'failed' && t.shot && existsSync(t.shot)) {
    const name = `${d}_${t.id}_${t.project}.png`;
    copyFileSync(t.shot, join(root, 'docs/evidence', name));
    (evidence[d] ||= []).push(name);
  }
}

// ---------- release readiness: explicit, checkable criteria ----------
function readiness(run) {
  if (!run) return null;
  const ts = run.tests;
  const failedDefects = new Set(ts.filter((t) => t.status === 'failed').flatMap((t) => t.tags.filter((x) => /^D\d$/.test(x))));
  const openHigh = catalog.defects.filter((d) => d.seeded && failedDefects.has(d.id) && ['Critical', 'High'].includes(d.severity));
  const executed = ts.filter((t) => t.status !== 'not run');
  const passRate = executed.length ? count(ts, 'passed') / executed.length : 0;
  const a11yFail = ts.some((t) => t.tags.includes('a11y') && t.status === 'failed');
  const uncovered = catalog.requirements.filter((r) => !ts.some((t) => t.tags.includes(r.id) && t.status !== 'not run'));
  const criteria = [
    ['No open Critical or High defects', openHigh.length === 0, openHigh.length ? `${openHigh.length} open: ${openHigh.map((d) => d.id).join(', ')}` : 'None open'],
    ['Automated pass rate at least 98%', passRate >= 0.98, `${(passRate * 100).toFixed(1)}% (${count(ts, 'passed')} of ${executed.length})`],
    ['Every requirement has executed tests', uncovered.length === 0, uncovered.length ? `Missing: ${uncovered.map((r) => r.id).join(', ')}` : `${catalog.requirements.length} of ${catalog.requirements.length}`],
    ['No automated accessibility violations', !a11yFail, a11yFail ? 'Violations found' : 'None found'],
    ['Manual checks complete (exploratory, screen reader, UAT)', false, `${catalog.manualChecks.length} not yet executed`],
  ];
  const autoPass = criteria.slice(0, 4).every((c) => c[1]);
  return { criteria, failedDefects, passRate, verdict: autoPass ? 'Ready for UAT, not production' : 'No-go' };
}
const ready = { seeded: readiness(runs.seeded), fixed: readiness(runs.fixed) };

// ---------- html pieces ----------
const pill = (ok, label) => ok === null
  ? `<span class="pill neutral"><span aria-hidden="true">–</span> ${esc(label)}</span>`
  : `<span class="pill ${ok ? 'good' : 'bad'}"><span aria-hidden="true">${ok ? '✓' : '✕'}</span> ${esc(label)}</span>`;
const fmtDate = (iso) => new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

function tiles(run, label) {
  if (!run) return `<div class="tile"><p class="tl">${label}</p><p class="tv">not run</p></div>`;
  const ts = run.tests;
  return `<div class="card build"><h3>${label}</h3>
    <p class="meta">Run ${fmtDate(run.started)} · ${(run.durationMs / 1000).toFixed(0)} s · ${new Set(ts.map((t) => t.project)).size} test projects</p>
    <div class="tiles">
      <div class="tile"><p class="tl">Executed</p><p class="tv">${ts.length - count(ts, 'not run')}</p></div>
      <div class="tile"><p class="tl">Passed</p><p class="tv">${count(ts, 'passed')}</p></div>
      <div class="tile"><p class="tl">Failed</p><p class="tv">${count(ts, 'failed')}</p></div>
      <div class="tile"><p class="tl">Not run</p><p class="tv">${count(ts, 'not run')}</p></div>
    </div></div>`;
}

function layerBars(run) {
  if (!run) return '';
  const layers = [['API', (t) => t.project === 'api' && t.file.startsWith('api')], ['Database (SQL)', (t) => t.file.startsWith('db')],
    ['UI, cross-browser', (t) => t.file.startsWith('ui') && !t.tags.includes('a11y')], ['Accessibility', (t) => t.tags.includes('a11y')]];
  const max = Math.max(...layers.map(([, f]) => run.tests.filter(f).length));
  return layers.map(([name, f]) => {
    const ts = run.tests.filter(f); const p = count(ts, 'passed'); const x = count(ts, 'failed');
    return `<div class="bar-row"><span class="bar-label">${name}</span>
      <span class="bar" style="width:${(ts.length / max) * 100}%">
        <span class="seg good" style="flex:${p}" title="${name}: ${p} passed"></span>${x ? `<span class="seg bad" style="flex:${x}" title="${name}: ${x} failed"></span>` : ''}
      </span><span class="bar-val">${p} passed${x ? ` · <strong>${x} failed</strong>` : ''}</span></div>`;
  }).join('');
}

const projects = ['api', 'chromium', 'firefox', 'webkit', 'mobile-chrome'];
const projectName = { api: 'API + SQL (no browser)', chromium: 'Chromium', firefox: 'Firefox', webkit: 'WebKit (Safari engine)', 'mobile-chrome': 'Mobile Chrome (Pixel 7 size)' };
function browserRows() {
  return projects.map((p) => {
    const cell = (run) => {
      if (!run) return '<td>not run</td>';
      const ts = run.tests.filter((t) => t.project === p);
      const x = count(ts, 'failed');
      return `<td>${pill(x === 0, `${count(ts, 'passed')}/${ts.length}`)}</td>`;
    };
    return `<tr><th scope="row">${projectName[p]}</th>${cell(runs.seeded)}${cell(runs.fixed)}</tr>`;
  }).join('');
}

function defectRows() {
  return catalog.defects.map((d) => {
    const tests = (runs.seeded?.tests || []).filter((t) => t.tags.includes(d.id));
    const caught = tests.filter((t) => t.status === 'failed').length;
    const fixedTests = (runs.fixed?.tests || []).filter((t) => t.tags.includes(d.id));
    const fixedOk = fixedTests.length > 0 && fixedTests.every((t) => t.status === 'passed');
    const seededCell = d.seeded ? pill(caught > 0 ? false : null, caught > 0 ? `Caught by ${caught} of ${tests.length} test${tests.length === 1 ? '' : 's'}` : 'Not detected') : '<span class="muted">Not planted</span>';
    const fixedCell = d.seeded ? pill(fixedOk, fixedOk ? `Verified fixed (${fixedTests.length} test${fixedTests.length === 1 ? ' passes' : 's pass'})` : 'Still failing') : pill(true, 'Fixed in both builds');
    const ev = (evidence[d.id] || []).slice(0, 1).map((n) => `<a href="../docs/evidence/${n}">screenshot</a>`).join('');
    return `<tr><th scope="row">${d.id}</th><td>${esc(d.title)}<br><span class="muted">${esc(d.impact)}</span></td>
      <td><span class="sev sev-${d.severity.toLowerCase()}">${d.severity}</span></td><td>${d.priority}</td><td>${d.requirement}</td>
      <td>${seededCell}</td><td>${fixedCell}</td><td><a href="../docs/defect-reports.md#${d.id.toLowerCase()}">report</a>${ev ? ' · ' + ev : ''}</td></tr>`;
  }).join('');
}

function coverageRows() {
  return catalog.requirements.map((r) => {
    const cell = (run) => {
      if (!run) return '<td>not run</td>';
      const ts = run.tests.filter((t) => t.tags.includes(r.id));
      const x = count(ts, 'failed');
      return `<td>${pill(ts.length ? x === 0 : null, ts.length ? (x ? `${x} of ${ts.length} failed` : `${ts.length} passed`) : 'no tests')}</td>`;
    };
    const s = runs.fixed || runs.seeded;
    const t = (s?.tests || []).filter((x) => x.tags.includes(r.id));
    const kinds = ['positive', 'negative', 'boundary', 'a11y'].filter((k) => t.some((x) => x.tags.includes(k)));
    return `<tr><th scope="row">${r.id}</th><td>${esc(r.title)}</td><td>${t.length}</td><td>${kinds.join(', ')}</td>${cell(runs.seeded)}${cell(runs.fixed)}</tr>`;
  }).join('');
}

function readinessBlock(key, label) {
  const r = ready[key];
  if (!r) return '';
  const go = r.verdict !== 'No-go';
  return `<div class="card decision ${go ? 'go' : 'nogo'}"><h3>${label}</h3>
    <p class="verdict">${pill(go ? null : false, r.verdict)}</p>
    <table><caption class="sr-only">${label} release criteria</caption><thead><tr><th scope="col">Exit criterion</th><th scope="col">Result</th><th scope="col">Detail</th></tr></thead>
    <tbody>${r.criteria.map(([c, ok, d], i) => `<tr><td>${c}</td><td>${i === 4 ? pill(null, 'Pending') : pill(ok, ok ? 'Met' : 'Not met')}</td><td>${esc(d)}</td></tr>`).join('')}</tbody></table></div>`;
}

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>QA Dashboard: Maple Ridge appointment scheduling (portfolio project)</title>
<style>
:root{--ink:#1b2730;--muted:#5a6873;--line:#e2e7eb;--surface:#fff;--bg:#f5f7f8;--brand:#1f5f6b;--good:#0aac23;--good-ink:#006c10;--bad:#dc3c3d;--bad-ink:#a4262c;--warn:#fbb315}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);background:var(--bg)}
header{background:var(--surface);border-bottom:1px solid var(--line);padding:20px 32px}
header h1{margin:0;font-size:22px}header p{margin:4px 0 0;color:var(--muted)}
.disclose{background:#fff8e6;border:1px solid #f1d58a;border-radius:6px;padding:10px 14px;margin-top:12px;font-size:14px}
main{max-width:1180px;margin:0 auto;padding:24px 32px 48px}
h2{font-size:17px;margin:32px 0 12px}h3{font-size:15px;margin:0 0 4px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media(max-width:860px){.grid2{grid-template-columns:1fr}main,header{padding-left:16px;padding-right:16px}}
.card{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:16px}
.meta,.muted{color:var(--muted);font-size:13px;margin:0}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}
.tile{border:1px solid var(--line);border-radius:6px;padding:10px}.tl{margin:0;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}.tv{margin:2px 0 0;font-size:26px;font-weight:650;font-variant-numeric:tabular-nums}
table{width:100%;border-collapse:collapse;font-size:14px;background:var(--surface)}th,td{text-align:left;}tbody th{white-space:nowrap}th,td{vertical-align:top;padding:8px 10px;border-bottom:1px solid var(--line)}thead th{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.tablecard{border:1px solid var(--line);border-radius:8px;overflow-x:auto}
.pill{display:inline-flex;gap:6px;align-items:center;white-space:nowrap;font-size:13px;font-weight:600;padding:2px 8px;border-radius:999px;border:1px solid}
.pill.good{color:var(--good-ink);border-color:var(--good);background:#eefaf0}.pill.bad{color:var(--bad-ink);border-color:var(--bad);background:#fdf0f0}.pill.neutral{color:var(--ink);border-color:#c2c2c2;background:#f4f4f4}
.sev{font-weight:650}.sev-high{color:var(--bad-ink)}.sev-medium{color:#8a5a00}.sev-low{color:var(--muted)}
.verdict{margin:8px 0 12px}.decision.nogo{border-left:4px solid var(--bad)}.decision.go{border-left:4px solid #c2c2c2}
.bar-row{display:grid;grid-template-columns:160px 1fr 170px;gap:12px;align-items:center;margin:10px 0}.bar-label{font-size:14px}.bar-val{font-size:13px;color:var(--muted)}
.bar{display:flex;gap:2px;height:14px}.seg{border-radius:4px;min-width:4px}.seg.good{background:var(--good)}.seg.bad{background:var(--bad)}
.legend{display:flex;gap:16px;font-size:13px;color:var(--muted)}.key{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}
a{color:var(--brand)}footer{color:var(--muted);font-size:13px;margin-top:32px}
@media(max-width:600px){.tiles{grid-template-columns:repeat(2,1fr)}.bar-row{grid-template-columns:1fr;gap:4px}.tv{font-size:22px}}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
</style></head><body>
<header>
  <h1>QA Dashboard: appointment scheduling release candidate</h1>
  <p>Maple Ridge Family Clinic (fictional) · patient registration, booking, cancellation, reminders</p>
  <p class="disclose"><strong>Independent portfolio project.</strong> Fictional clinic, synthetic data. The five defects D1–D5 were <strong>planted on purpose</strong> in the "seeded" build to demonstrate detection; F-01 was found for real while building the cross-browser suite. Every number below is generated from Playwright's results files by <code>scripts/build-dashboard.mjs</code>.</p>
</header>
<main>
  <h2>Release recommendation</h2>
  <div class="grid2">${readinessBlock('seeded', 'Release candidate (seeded build)')}${readinessBlock('fixed', 'After fixes (regression run)')}</div>

  <h2>Test execution</h2>
  <div class="grid2">${tiles(runs.seeded, 'Release candidate (seeded build)')}${tiles(runs.fixed, 'After fixes (regression run)')}</div>

  <div class="grid2" style="margin-top:16px">
    <div class="card"><h3>Results by test layer: release candidate</h3>
      <p class="legend"><span><span class="key" style="background:var(--good)"></span>Passed</span><span><span class="key" style="background:var(--bad)"></span>Failed</span></p>
      ${layerBars(runs.seeded)}</div>
    <div class="card"><h3>Results by browser</h3>
      <table><caption class="sr-only">Pass counts by browser and build</caption><thead><tr><th scope="col">Project</th><th scope="col">Candidate</th><th scope="col">After fixes</th></tr></thead><tbody>${browserRows()}</tbody></table></div>
  </div>

  <h2>Defects</h2>
  <div class="tablecard"><table><caption class="sr-only">Defect log with severity, priority and verification status</caption>
    <thead><tr><th scope="col">ID</th><th scope="col">Defect and impact</th><th scope="col">Severity</th><th scope="col">Priority</th><th scope="col">Req.</th><th scope="col">Release candidate</th><th scope="col">After fixes</th><th scope="col">Evidence</th></tr></thead>
    <tbody>${defectRows()}</tbody></table></div>

  <h2>Requirements coverage (traceability)</h2>
  <div class="tablecard"><table><caption class="sr-only">Requirement to test traceability</caption>
    <thead><tr><th scope="col">Req.</th><th scope="col">Requirement</th><th scope="col">Tests</th><th scope="col">Techniques</th><th scope="col">Release candidate</th><th scope="col">After fixes</th></tr></thead>
    <tbody>${coverageRows()}</tbody></table></div>
  <p class="muted" style="margin-top:8px">Test counts include each browser a UI test runs in. A test can cover more than one requirement.</p>

  <h2>Manual checks (not automated)</h2>
  <div class="tablecard"><table><thead><tr><th scope="col">Check</th><th scope="col">Status</th></tr></thead>
    <tbody>${catalog.manualChecks.map((m) => `<tr><td>${esc(m.item)}</td><td>${pill(null, m.status)}</td></tr>`).join('')}</tbody></table></div>

  <footer>Generated ${fmtDate(new Date().toISOString())} from results/seeded.json and results/fixed.json. Full Playwright HTML reports: reports/seeded, reports/fixed.</footer>
</main></body></html>`;

mkdirSync(join(root, 'dashboard'), { recursive: true });
writeFileSync(join(root, 'dashboard/index.html'), html);
writeFileSync(join(root, 'results/summary.json'), JSON.stringify({
  seeded: runs.seeded && { passed: count(runs.seeded.tests, 'passed'), failed: count(runs.seeded.tests, 'failed'), total: runs.seeded.tests.length, verdict: ready.seeded.verdict, defectsCaught: [...ready.seeded.failedDefects].sort() },
  fixed: runs.fixed && { passed: count(runs.fixed.tests, 'passed'), failed: count(runs.fixed.tests, 'failed'), total: runs.fixed.tests.length, verdict: ready.fixed.verdict },
  evidence,
}, null, 2));
// Test-case inventory, generated from the suite itself so the document can't drift from the code.
const src = runs.fixed || runs.seeded;
if (src) {
  const byTitle = new Map();
  for (const t of src.tests) {
    const e = byTitle.get(t.title) || { ...t, projects: [], seeded: [], fixed: [] };
    e.projects.push(t.project); byTitle.set(t.title, e);
  }
  const st = (run, title) => { const ts = (run?.tests || []).filter((t) => t.title === title); return !ts.length ? 'not run' : ts.every((t) => t.status === 'passed') ? 'pass' : `FAIL (${ts.filter((t) => t.status === 'failed').length}/${ts.length})`; };
  const rows = [...byTitle.values()].map((e) => {
    const tags = e.tags.filter((x) => !/^[RD]\d$/.test(x)).join(', ');
    const reqs = e.tags.filter((x) => /^R\d$/.test(x)).join(', ');
    const def = e.tags.filter((x) => /^D\d$/.test(x)).join(', ') || '';
    return `| ${e.title.replace(/\|/g, '/')} | ${tags} | ${reqs} | ${def} | ${e.projects.join(', ')} | ${st(runs.seeded, e.title)} | ${st(runs.fixed, e.title)} |`;
  });
  writeFileSync(join(root, 'docs/test-cases.md'), `# Test case inventory

Generated by \`scripts/build-dashboard.mjs\` from the latest results files. Do not edit by hand.

` +
    `${byTitle.size} test cases, ${src.tests.length} executions (UI cases run in 4 browser projects). Results: seeded build / fixed build.

` +
    `| Test case | Technique | Requirement | Targets planted defect | Projects | Seeded build | Fixed build |
|---|---|---|---|---|---|---|
${rows.join('\n')}
`);
}
// Requirements traceability matrix (generated): requirement -> test cases -> result per build.
if (src) {
  const ids = (req) => [...new Set(src.tests.filter((t) => t.tags.includes(req)).map((t) => t.id))].sort();
  const res = (run, req) => { const ts = (run?.tests || []).filter((t) => t.tags.includes(req)); const f = ts.filter((t) => t.status === 'failed').length;
    return !ts.length ? 'not run' : f ? `${f} of ${ts.length} failed` : `${ts.length} passed`; };
  const defs = (req) => catalog.defects.filter((d) => d.requirement === req).map((d) => d.id).join(', ') || 'none';
  const lines = catalog.requirements.map((r) => `| ${r.id} | ${r.title} | ${ids(r.id).join(', ')} | ${defs(r.id)} | ${res(runs.seeded, r.id)} | ${res(runs.fixed, r.id)} |`);
  writeFileSync(join(root, 'docs/traceability.md'), `# Requirements traceability matrix\n\nGenerated by \`scripts/build-dashboard.mjs\` from the latest results. Do not edit by hand.\n` +
    `Counts include each browser a UI test runs in. Manual coverage (exploratory, UAT, screen reader) is listed in the test plan and is not yet executed.\n\n` +
    `| Req. | Requirement | Test cases | Defects logged | Release candidate | After fixes |\n|---|---|---|---|---|---|\n${lines.join('\n')}\n`);
}
console.log('Wrote dashboard/index.html, results/summary.json, docs/test-cases.md, docs/traceability.md');
