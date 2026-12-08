const $ = (s) => document.querySelector(s);
let patientId = null;

const fmt = (iso) => new Date(iso).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const localDate = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

async function call(method, path, body) {
  const r = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}
function show(el, msg) { el.textContent = msg; el.hidden = !msg; }

$('#register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const r = await call('POST', '/api/patients', Object.fromEntries(f));
  if (!r.ok) return show($('#register-error'), r.data.error?.message || 'Could not create account.');
  patientId = r.data.id;
  show($('#register-error'), '');
  $('#register').hidden = true;
  $('#book').hidden = false;
  $('#welcome').textContent = `Welcome, ${f.get('firstName')}. Patient ID ${patientId}.`;
  await loadProviders();
  const tomorrow = new Date(Date.now() + 86400000);
  $('#date').value = localDate(tomorrow);
  lastDate = $('#date').value;
  await loadSlots();
  await loadAppointments();
  $('#book-h').focus?.();
});

async function loadProviders() {
  const r = await call('GET', '/api/providers');
  $('#provider').innerHTML = r.data.map((p) => `<option value="${p.id}">${p.name} (${p.specialty})</option>`).join('');
}

async function loadSlots() {
  const box = $('#slots');
  const r = await call('GET', `/api/slots?providerId=${$('#provider').value}&date=${$('#date').value}`);
  if (!r.ok) { box.innerHTML = `<p class="error">${r.data.error?.message || 'Could not load times.'}</p>`; return; }
  if (!r.data.length) { box.innerHTML = '<p class="muted">No open times on this date.</p>'; return; }
  box.innerHTML = r.data.map((s) =>
    `<label class="slot"><input type="radio" name="slot" value="${s.id}"> ${new Date(s.startsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</label>`).join('');
}
$('#provider').addEventListener('change', loadSlots);
// F-01 (found by the WebKit test run, not seeded): listen to 'input' too. WebKit did not fire 'change'
// when the date was filled, so the list of times never refreshed.
let lastDate = '';
const onDate = () => { if ($('#date').value !== lastDate) { lastDate = $('#date').value; loadSlots(); } };
$('#date').addEventListener('change', onDate);
$('#date').addEventListener('input', onDate);
$('#reason').addEventListener('input', () => { $('#reason-count').textContent = $('#reason').value.length; });

$('#book-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const slot = document.querySelector('input[name="slot"]:checked');
  if (!slot) return show($('#book-error'), 'Choose a time.');
  const r = await call('POST', '/api/appointments', { patientId, slotId: Number(slot.value), reason: $('#reason').value });
  if (!r.ok) { show($('#book-success'), ''); return show($('#book-error'), r.data.error?.message || 'Could not book.'); }
  show($('#book-error'), '');
  show($('#book-success'), `Booked for ${fmt(r.data.startsAt)}. A confirmation is on its way.`);
  $('#reason').value = ''; $('#reason-count').textContent = '0';
  await loadSlots();
  await loadAppointments();
});

async function loadAppointments() {
  const r = await call('GET', `/api/patients/${patientId}/appointments`);
  $('#my-appts tbody').innerHTML = r.data.map((a) => `<tr>
    <td>${fmt(a.startsAt)}</td><td>${a.provider}</td><td>${a.reason.replace(/</g, '&lt;')}</td><td>${a.status}</td>
    <td>${a.status === 'booked' ? `<button class="link" data-cancel="${a.id}">Cancel<span class="sr-only"> appointment on ${fmt(a.startsAt)}</span></button>` : ''}</td></tr>`).join('')
    || '<tr><td colspan="5" class="muted">No appointments yet.</td></tr>';
}
$('#my-appts').addEventListener('click', async (e) => {
  const id = e.target.closest('[data-cancel]')?.dataset.cancel;
  if (!id) return;
  const r = await call('POST', `/api/appointments/${id}/cancel`);
  show($('#cancel-error'), r.ok ? '' : r.data.error?.message || 'Could not cancel.');
  await loadAppointments();
  await loadSlots();
});
