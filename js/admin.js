// Yönetim paneli
import { BARBERS } from './config.js';
import {
  $, $$, esc, icon, api, fillIcons, addDays, istanbulNow, formatDateLong, formatTL, formatDuration, formatPhone,
} from './utils.js';

const KEY = 'yb-admin';
const store = {
  get: () => { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; } },
  set: (v) => { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch { /* yok say */ } },
};

const state = { password: store.get(), date: istanbulNow().date, mode: 'day', filter: 'all', list: [] };

function setError(id, msg) {
  const el = $(id);
  el.classList.toggle('hidden', !msg);
  el.textContent = msg || '';
}

function showPanel(on) {
  $('#login-view').classList.toggle('hidden', on);
  $('#panel-view').classList.toggle('hidden', !on);
}

async function load() {
  const refreshIcon = $('#refresh svg');
  refreshIcon?.classList.add('spin');
  setError('#panel-error', '');
  try {
    const q = state.mode === 'day' ? `?date=${state.date}` : '';
    state.list = await api(`/api/admin/appointments${q}`, { headers: { 'x-admin-password': state.password } });
    store.set(state.password);
    showPanel(true);
    render();
    return true;
  } catch (e) {
    if (e.status === 401) {
      store.set(''); showPanel(false);
      setError('#login-error', 'Şifre hatalı.');
    } else {
      const msg = location.protocol === 'file:' || e instanceof TypeError
        ? 'Sunucuya bağlanılamadı. Sunucuyu "npm start" ile başlatıp siteyi http://localhost:3000/admin adresinden açın.'
        : e.message;
      setError($('#panel-view').classList.contains('hidden') ? '#login-error' : '#panel-error', msg);
    }
    return false;
  } finally {
    refreshIcon?.classList.remove('spin');
  }
}

function render() {
  // üst kontroller
  $$('#mode [data-mode]').forEach((b) => b.classList.toggle('active', b.dataset.mode === state.mode));
  $$('#barber-filter [data-filter]').forEach((b) => b.classList.toggle('active', b.dataset.filter === state.filter));
  $('#date-nav').classList.toggle('hidden', state.mode !== 'day');
  $('#date').value = state.date;
  $('#date-label').textContent = formatDateLong(state.date);

  const shown = state.list.filter((a) => state.filter === 'all' || a.barberId === state.filter);
  const active = shown.filter((a) => a.status === 'active');
  $('#stat-active').textContent = active.length;
  $('#stat-total').textContent = formatTL(active.reduce((n, a) => n + a.total, 0));
  $('#stat-cancelled').textContent = shown.length - active.length;

  $('#appts').innerHTML = shown.length ? shown.map((a) => `
    <div class="appt ${a.status !== 'active' ? 'cancelled' : ''}">
      <div class="appt-time">
        ${state.mode === 'upcoming' ? `<small>${a.date.split('-').reverse().join('.')}</small>` : ''}
        <b>${a.time}</b>
        <small>${formatDuration(a.duration)}</small>
      </div>
      <div class="appt-main">
        <p class="who">${esc(a.name)} <span class="tag">${esc(a.barberName)}</span>
          ${a.status !== 'active' ? '<span class="tag bad">İptal</span>' : ''}</p>
        <p class="what">${a.services.map((s) => esc(s.name)).join(', ')} · ${formatTL(a.total)}</p>
        ${a.note ? `<p class="note">${icon('note')} ${esc(a.note)}</p>` : ''}
      </div>
      <div class="appt-side">
        <span class="mono">${esc(a.code)}</span>
        <a class="btn btn-outline btn-sm" href="tel:+90${esc(a.phone)}">${icon('phone')} ${formatPhone(a.phone)}</a>
        ${a.status === 'active' ? `<button class="btn btn-ghost btn-sm btn-danger" data-cancel="${a.id}">İptal</button>` : ''}
      </div>
    </div>`).join('')
    : '<p class="empty-box">Randevu yok.</p>';
}

/* ── Olaylar ── */
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  state.password = e.target.password.value;
  setError('#login-error', '');
  const btn = $('#login-btn');
  btn.disabled = true; btn.innerHTML = icon('loader', 'spin');
  await load();
  btn.disabled = false; btn.textContent = 'Giriş yap';
});

$('#logout').addEventListener('click', () => {
  store.set(''); state.password = '';
  $('#login-form').reset();
  showPanel(false);
});
$('#refresh').addEventListener('click', load);

$('#mode').addEventListener('click', (e) => {
  const b = e.target.closest('[data-mode]');
  if (b) { state.mode = b.dataset.mode; load(); }
});

$('#barber-filter').innerHTML = [{ id: 'all', name: 'Hepsi' }, ...BARBERS]
  .map((b) => `<button data-filter="${b.id}" class="${b.id === 'all' ? 'active' : ''}">${b.name}</button>`).join('');
$('#barber-filter').addEventListener('click', (e) => {
  const b = e.target.closest('[data-filter]');
  if (b) { state.filter = b.dataset.filter; render(); }
});

$('#prev-day').addEventListener('click', () => { state.date = addDays(state.date, -1); load(); });
$('#next-day').addEventListener('click', () => { state.date = addDays(state.date, 1); load(); });
$('#date').addEventListener('change', (e) => { if (e.target.value) { state.date = e.target.value; load(); } });

$('#appts').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-cancel]');
  if (!b) return;
  const a = state.list.find((x) => String(x.id) === b.dataset.cancel);
  if (!confirm(`${a.name} — ${a.time} randevusu iptal edilsin mi?`)) return;
  try {
    await api(`/api/admin/appointments/${a.id}/cancel`, { method: 'POST', headers: { 'x-admin-password': state.password } });
    load();
  } catch (err) { setError('#panel-error', err.message); }
});

fillIcons();
if (state.password) load();
