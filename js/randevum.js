// Müşteri: randevu sorgulama ve iptal
import { $, esc, icon, api, fillIcons, renderFooter, formatDateLong, formatDuration, formatTL } from './utils.js';

const form = $('#lookup');
let creds = null;

function showError(msg) {
  const el = $('#error');
  el.classList.toggle('hidden', !msg);
  el.innerHTML = msg ? `${icon('alert')} <span>${esc(msg)}</span>` : '';
}

function renderResult(a) {
  const cancelled = a.status === 'cancelled';
  $('#result').innerHTML = `
    <div class="result-card">
      <div class="status ${cancelled ? 'bad' : 'ok'}">
        ${icon(cancelled ? 'calendar-x' : 'calendar-check')} ${cancelled ? 'İptal edildi' : 'Aktif randevu'}
      </div>
      <dl class="rows">
        <div><dt>Kod</dt><dd class="mono">${esc(a.code)}</dd></div>
        <div><dt>Tarih</dt><dd>${formatDateLong(a.date)}</dd></div>
        <div><dt>Saat</dt><dd>${a.time} (${formatDuration(a.duration)})</dd></div>
        <div><dt>Usta</dt><dd>${esc(a.barberName)}</dd></div>
        <div><dt>Hizmetler</dt><dd>${a.services.map((s) => esc(s.name)).join(', ')}</dd></div>
        <div><dt>Toplam</dt><dd>${formatTL(a.total)}</dd></div>
      </dl>
      ${cancelled
        ? '<a class="btn btn-dark btn-block" href="randevu.html">Yeni randevu al</a>'
        : '<button class="btn btn-outline btn-block btn-danger" id="cancel">Randevuyu iptal et</button>'}
    </div>`;
  $('#cancel')?.addEventListener('click', cancel);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('#lookup-btn');
  creds = { code: form.code.value, phone: form.phone.value };
  showError(''); $('#result').innerHTML = '';
  btn.disabled = true; btn.innerHTML = icon('loader', 'spin');
  try { renderResult(await api('/api/my-appointment', { method: 'POST', body: creds })); }
  catch (err) { showError(err.message); }
  finally { btn.disabled = false; btn.textContent = 'Randevuyu Bul'; }
});

async function cancel(e) {
  if (!confirm('Randevunuzu iptal etmek istediğinize emin misiniz?')) return;
  const btn = e.currentTarget;
  btn.disabled = true; btn.innerHTML = icon('loader', 'spin');
  showError('');
  try { renderResult(await api('/api/my-appointment/cancel', { method: 'POST', body: creds })); }
  catch (err) { showError(err.message); btn.disabled = false; btn.textContent = 'Randevuyu iptal et'; }
}

fillIcons();
renderFooter();
