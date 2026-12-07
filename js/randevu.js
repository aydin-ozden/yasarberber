// Randevu sayfası: Hizmet → Usta, Tarih & Saat → İletişim
import {
  HOURS, BARBERS, CATEGORIES, SERVICES, MAX_SERVICES, BOOKING_DAYS_AHEAD, DAY_SHORT,
} from './config.js';
import {
  $, $$, esc, icon, api, formatTL, formatDuration, istanbulNow, addDays, dowOf, toMin,
  formatDateLong, formatDayMonth, formatMonthYear, formatMonthShort, formatPhone, downloadIcs, renderOpenBadges,
} from './utils.js';

const STEPS = ['Hizmet', 'Usta, Tarih & Saat', 'İletişim'];

const preset = new URLSearchParams(location.search).get('s');
const state = {
  step: 1,
  selected: SERVICES.some((s) => s.id === preset) ? [preset] : [],
  barber: 'any',
  date: null,
  time: null,
  form: { name: '', phone: '', note: '', kvkk: false },
  slots: null,
  slotsLoading: false,
  submitting: false,
  query: '',
  cat: 'all',
};

const services = () => SERVICES.filter((s) => state.selected.includes(s.id));
const duration = () => services().reduce((n, s) => n + s.duration, 0);
const total = () => services().reduce((n, s) => n + s.price, 0);

function canNext() {
  if (state.step === 1) return state.selected.length > 0;
  if (state.step === 2) return Boolean(state.date && state.time);
  const f = state.form;
  return f.name.trim().length >= 2 && f.phone.replace(/\D/g, '').length >= 10 && f.kvkk;
}

function showError(msg) {
  const el = $('#error');
  el.classList.toggle('hidden', !msg);
  el.innerHTML = msg ? `${icon('alert')} <span>${esc(msg)}</span>` : '';
}

/* ───────── Üst ilerleme ───────── */
function renderProgress() {
  $('#step-count').textContent = `${state.step}/3`;
  $('#progress-fill').style.width = `${(state.step / 3) * 100}%`;
  $('#steps').innerHTML = STEPS.map((label, i) => {
    const n = i + 1;
    const cls = n === state.step ? 'active' : n < state.step ? 'done' : '';
    return `<li><button class="${cls}" data-goto="${n}" ${n >= state.step ? 'disabled' : ''}>
      <span class="step-num">${n < state.step ? icon('check') : n}</span>${label}</button></li>`;
  }).join('');
}

$('#steps').addEventListener('click', (e) => {
  const b = e.target.closest('[data-goto]');
  if (b && !b.disabled) goTo(Number(b.dataset.goto));
});

/* ───────── Özet ve alt çubuk ───────── */
function renderSummary() {
  const list = services();
  const b = BARBERS.find((x) => x.id === state.barber);
  $('#summary').innerHTML = `
    <p class="eyebrow">Özet</p>
    ${!list.length ? '<p class="sub" style="margin-top:12px">Henüz hizmet seçmediniz.</p>' : `
      <ul>${list.map((s) => `<li><span>${s.name}</span><span>${formatTL(s.price)}</span></li>`).join('')}</ul>
      <div class="dashed"></div>
      <dl class="rows">
        <div><dt>Toplam süre</dt><dd>${formatDuration(duration())}</dd></div>
        <div><dt>Usta</dt><dd>${b ? b.name : 'Fark etmez'}</dd></div>
        ${state.date ? `<div><dt>Tarih</dt><dd>${formatDateLong(state.date)}</dd></div>` : ''}
        ${state.time ? `<div><dt>Saat</dt><dd>${state.time}</dd></div>` : ''}
        <div><dt>Toplam</dt><dd class="total">${formatTL(total())}</dd></div>
      </dl>`}
    <p class="note-small">Ödeme dükkânda, hizmet sonrası yapılır.</p>`;
}

function renderBar() {
  const list = services();
  $('#back-btn').classList.toggle('hidden', state.step === 1);
  $('#bottom-info').innerHTML = list.length
    ? `<p class="line1">${list.map((s) => s.name).join(', ')}${state.date && state.time ? ` · ${formatDayMonth(state.date)} ${state.time}` : ''}</p>
       <p class="line2">${formatDuration(duration())} · ${formatTL(total())}</p>`
    : '<p class="muted">Hizmet seçin</p>';
  const next = $('#next-btn');
  next.disabled = !canNext() || state.submitting;
  next.innerHTML = state.submitting ? icon('loader', 'spin') : state.step === 3 ? 'Randevuyu Onayla' : 'Devam et';
}

function refresh() { renderSummary(); renderBar(); }

/* ───────── Adım 1: Hizmet ───────── */
function renderStep1() {
  $('#step-content').innerHTML = `
    <section class="step">
      <h1 class="title-lg">Hizmet</h1>
      <p class="sub">Randevu almak istediğiniz hizmetleri seçin. En çok ${MAX_SERVICES} hizmet seçebilirsiniz.</p>
      <label class="search">${icon('search')}<input id="q" placeholder="Hizmet ara" value="${esc(state.query)}" /></label>
      <div class="chips mt no-scrollbar" id="chips"></div>
      <div id="service-groups"></div>
    </section>`;
  $('#q').addEventListener('input', (e) => { state.query = e.target.value; renderServiceGroups(); });
  $('#chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (b) { state.cat = b.dataset.cat; renderChips(); renderServiceGroups(); }
  });
  $('#service-groups').addEventListener('click', (e) => {
    const b = e.target.closest('[data-service]');
    if (!b || b.disabled) return;
    const id = b.dataset.service;
    if (state.selected.includes(id)) state.selected = state.selected.filter((x) => x !== id);
    else if (state.selected.length < MAX_SERVICES) state.selected = [...state.selected, id];
    state.time = null;
    updateServiceButtons(); refresh();
  });
  renderChips(); renderServiceGroups();
}

function renderChips() {
  $('#chips').innerHTML = [{ id: 'all', name: `Tümü (${SERVICES.length})` }, ...CATEGORIES]
    .map((c) => `<button class="chip ${state.cat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.name}</button>`).join('');
}

function renderServiceGroups() {
  const q = state.query.trim().toLocaleLowerCase('tr');
  const filtered = SERVICES.filter((s) =>
    (state.cat === 'all' || s.cat === state.cat) && (!q || `${s.name} ${s.desc}`.toLocaleLowerCase('tr').includes(q)));
  const html = CATEGORIES.map((c) => {
    const items = filtered.filter((s) => s.cat === c.id);
    if (!items.length) return '';
    return `<p class="label">${c.name}</p><div class="grid-sel">${items.map((s) => `
      <button class="choice" data-service="${s.id}">
        <span class="check">${icon('check')}</span>
        <span class="choice-body">
          <span class="choice-head"><b>${s.name}</b><small>${formatDuration(s.duration)}</small></span>
          <span class="choice-desc">${s.desc}</span>
          <span class="choice-price">${formatTL(s.price)}</span>
        </span>
      </button>`).join('')}</div>`;
  }).join('');
  $('#service-groups').innerHTML = html || '<p class="empty-msg">Aramanızla eşleşen hizmet bulunamadı.</p>';
  updateServiceButtons();
}

function updateServiceButtons() {
  const full = state.selected.length >= MAX_SERVICES;
  $$('[data-service]').forEach((b) => {
    const on = state.selected.includes(b.dataset.service);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    b.disabled = !on && full;
  });
}

/* ───────── Adım 2: Usta, Tarih & Saat ───────── */
let slotsRequest = 0;

function bookingDays() {
  const today = istanbulNow().date;
  return Array.from({ length: BOOKING_DAYS_AHEAD + 1 }, (_, i) => addDays(today, i));
}

function firstAvailableDay(days) {
  const now = istanbulNow();
  return days.find((d) => {
    const h = HOURS[dowOf(d)];
    if (!h) return false;
    return d !== now.date || now.minutes + 15 + duration() < toMin(h[1]);
  });
}

function renderStep2() {
  const days = bookingDays();
  if (!state.date) state.date = firstAvailableDay(days);
  const today = days[0];

  $('#step-content').innerHTML = `
    <section class="step">
      <h1 class="title-lg">Usta, Tarih &amp; Saat</h1>
      <p class="label">Usta</p>
      <div class="grid-sel three" id="barbers">
        ${[{ id: 'any', name: 'Fark etmez', title: 'İlk müsait usta' }, ...BARBERS].map((b) => `
          <button class="choice barber" data-barber="${b.id}">
            <span class="barber-icon">${b.id === 'any' ? icon('users') : b.name[0]}</span>
            <span><b>${b.name}</b><small>${b.title}</small></span>
          </button>`).join('')}
      </div>

      <div class="month-nav">
        <button class="icon-btn" id="days-prev" aria-label="Önceki günler">${icon('chevron-left')}</button>
        <p id="month-label">${formatMonthYear(today)}</p>
        <button class="icon-btn" id="days-next" aria-label="Sonraki günler">${icon('chevron-right')}</button>
      </div>
      <div class="days no-scrollbar" id="days">
        ${days.map((d, i) => {
          const closed = !HOURS[dowOf(d)];
          return `<button class="day" data-date="${d}" ${closed ? 'disabled' : ''}>
            <small>${i === 0 ? 'BUGÜN' : i === 1 ? 'YARIN' : DAY_SHORT[dowOf(d)]}</small>
            <b>${Number(d.slice(8))}</b>
            <span>${closed ? 'Kapalı' : formatMonthShort(d)}</span>
          </button>`;
        }).join('')}
      </div>

      <p class="slots-head">${icon('clock')} <b>Saat</b> <span class="muted" id="slots-duration"></span></p>
      <div id="slots"></div>
    </section>`;

  $('#barbers').addEventListener('click', (e) => {
    const b = e.target.closest('[data-barber]');
    if (!b) return;
    state.barber = b.dataset.barber; state.time = null;
    updateBarbers(); loadSlots(); refresh();
  });
  $('#days').addEventListener('click', (e) => {
    const b = e.target.closest('[data-date]');
    if (!b || b.disabled) return;
    state.date = b.dataset.date; state.time = null;
    updateDays(); loadSlots(); refresh();
  });
  const strip = $('#days');
  $('#days-prev').addEventListener('click', () => strip.scrollBy({ left: -280 }));
  $('#days-next').addEventListener('click', () => strip.scrollBy({ left: 280 }));
  strip.addEventListener('scroll', () => {
    const idx = Math.min(days.length - 1, Math.round(strip.scrollLeft / 76));
    $('#month-label').textContent = formatMonthYear(days[idx]);
  });
  $('#slots').addEventListener('click', (e) => {
    const b = e.target.closest('[data-time]');
    if (!b || b.disabled) return;
    state.time = b.dataset.time;
    $$('[data-time]').forEach((x) => x.classList.toggle('on', x.dataset.time === state.time));
    refresh();
  });

  updateBarbers(); updateDays(); loadSlots();
  const sel = $(`[data-date="${state.date}"]`);
  if (sel) strip.scrollLeft = Math.max(0, sel.offsetLeft - strip.offsetLeft - 16);
}

function updateBarbers() {
  $$('[data-barber]').forEach((b) => {
    const on = b.dataset.barber === state.barber;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  });
}

function updateDays() {
  $$('[data-date]').forEach((b) => {
    const on = b.dataset.date === state.date;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  });
}

async function loadSlots() {
  if (!state.date) return;
  const req = ++slotsRequest;
  state.slotsLoading = true;
  $('#slots-duration').textContent = `· toplam ${formatDuration(duration())}`;
  renderSlots();
  try {
    const r = await api(`/api/availability?date=${state.date}&barber=${state.barber}&duration=${duration()}`);
    if (req !== slotsRequest) return;
    state.slots = r;
  } catch (e) {
    if (req !== slotsRequest) return;
    state.slots = { error: e.message };
  }
  state.slotsLoading = false;
  renderSlots();
}

function renderSlots() {
  const el = $('#slots');
  if (!el) return;
  const s = state.slots;
  if (state.slotsLoading && !s) {
    el.innerHTML = `<div class="slot-grid">${'<div class="skeleton"></div>'.repeat(12)}</div>`;
    return;
  }
  if (!s) return;
  el.classList.toggle('loading', state.slotsLoading);
  if (s.error) { el.innerHTML = `<p class="err">${esc(s.error)}</p>`; return; }
  if (s.closed) { el.innerHTML = `<div class="empty-box">${icon('calendar-x', 'icon-lg')} Bu gün kapalıyız. Lütfen başka bir gün seçin.</div>`; return; }
  if (!s.slots.some((x) => x.available)) {
    el.innerHTML = `<div class="empty-box">${icon('calendar-x', 'icon-lg')} Bu gün için uygun saat kalmadı. Başka bir gün ya da usta deneyin.</div>`;
    return;
  }
  const groups = [
    ['Sabah', (t) => t < '12:00'],
    ['Öğleden sonra', (t) => t >= '12:00' && t < '17:00'],
    ['Akşam', (t) => t >= '17:00'],
  ];
  el.innerHTML = groups.map(([label, fn]) => {
    const list = s.slots.filter((x) => fn(x.time));
    if (!list.length) return '';
    return `<div class="slot-group"><p>${label}</p><div class="slot-grid">${list.map((x) => `
      <button class="slot ${state.time === x.time ? 'on' : ''}" data-time="${x.time}" ${x.available ? '' : 'disabled'}>${x.time}</button>`).join('')}
    </div></div>`;
  }).join('');
}

/* ───────── Adım 3: İletişim ───────── */
function renderStep3() {
  const f = state.form;
  $('#step-content').innerHTML = `
    <section class="step">
      <h1 class="title-lg">İletişim</h1>
      <p class="sub">Randevunuzu onaylamak için bilgilerinizi girin.</p>
      <div class="form">
        <label><span class="field-label">Ad Soyad</span>
          <input class="field" name="name" autocomplete="name" placeholder="Adınız Soyadınız" maxlength="60" value="${esc(f.name)}" /></label>
        <label><span class="field-label">Cep Telefonu</span>
          <input class="field" name="phone" autocomplete="tel" inputmode="tel" placeholder="05XX XXX XX XX" maxlength="16" value="${esc(f.phone)}" />
          <span class="hint">Randevunuzu sorgulamak ve iptal etmek için kullanılır.</span></label>
        <label><span class="field-label">Not <span>(isteğe bağlı)</span></span>
          <textarea class="field" name="note" maxlength="300" placeholder="Ustanıza iletmek istediğiniz bir not…">${esc(f.note)}</textarea></label>
        <label class="consent">
          <input type="checkbox" name="kvkk" ${f.kvkk ? 'checked' : ''} />
          <span>Kişisel verilerimin randevu işlemleri için işlenmesine ilişkin <b>KVKK Aydınlatma Metni</b>’ni okudum ve kabul ediyorum.</span>
        </label>
      </div>
    </section>`;
  $('.form').addEventListener('input', (e) => {
    const t = e.target;
    if (!t.name) return;
    state.form[t.name] = t.type === 'checkbox' ? t.checked : t.value;
    renderBar();
  });
}

/* ───────── Gezinme ───────── */
function goTo(step) {
  state.step = step;
  showError('');
  renderProgress();
  if (step === 1) renderStep1();
  if (step === 2) renderStep2();
  if (step === 3) renderStep3();
  refresh();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

$('#back-btn').innerHTML = icon('chevron-left');
$('#back-btn').addEventListener('click', () => state.step > 1 && goTo(state.step - 1));
$('#next-btn').addEventListener('click', () => {
  if (!canNext()) return;
  if (state.step < 3) goTo(state.step + 1);
  else submit();
});

async function submit() {
  state.submitting = true; renderBar(); showError('');
  try {
    const appt = await api('/api/appointments', {
      method: 'POST',
      body: {
        services: state.selected, barberId: state.barber, date: state.date, time: state.time,
        name: state.form.name, phone: state.form.phone, note: state.form.note,
      },
    });
    showSuccess(appt);
  } catch (e) {
    state.submitting = false;
    if (e.code === 'SLOT_TAKEN') { state.time = null; state.slots = null; goTo(2); }
    showError(e.message);
    renderBar();
  }
}

/* ───────── Başarılı ───────── */
function showSuccess(a) {
  $('#booking').classList.add('hidden');
  const el = $('#success');
  el.classList.remove('hidden');
  el.innerHTML = `
    <div class="success">
      <div class="success-card">
        <div class="success-top grain">
          <div class="tick">${icon('check')}</div>
          <h1>Randevunuz alındı</h1>
          <p>Sizi bekliyoruz, ${esc(a.name.split(' ')[0])}!</p>
          <div class="barber-pole"></div>
        </div>
        <div class="success-body">
          <div class="code-box">
            <div><p class="eyebrow">Randevu kodu</p><p class="code">${esc(a.code)}</p></div>
            <button class="copy-btn" id="copy">${icon('copy')} Kopyala</button>
          </div>
          <dl class="rows" style="margin-top:20px">
            <div><dt>Tarih</dt><dd>${formatDateLong(a.date)}</dd></div>
            <div><dt>Saat</dt><dd>${a.time} (${formatDuration(a.duration)})</dd></div>
            <div><dt>Usta</dt><dd>${esc(a.barberName)}</dd></div>
            <div><dt>Hizmetler</dt><dd>${a.services.map((s) => esc(s.name)).join(', ')}</dd></div>
            <div><dt>Telefon</dt><dd>${formatPhone(a.phone)}</dd></div>
            <div><dt>Toplam</dt><dd class="total">${formatTL(a.total)}</dd></div>
          </dl>
          <p class="info-box">Randevunuzu iptal etmek için <a href="randevum.html">Randevumu Yönet</a> sayfasında
            kodunuzu ve telefon numaranızı kullanabilirsiniz.</p>
          <div class="two-btns">
            <button class="btn btn-outline" id="ics">${icon('calendar-plus')} Takvime ekle</button>
            <a class="btn btn-dark" href="index.html">${icon('home')} Ana sayfa</a>
          </div>
        </div>
      </div>
      <div data-open-badge class="center" style="margin-top:24px"></div>
    </div>`;
  $('#copy').addEventListener('click', (e) => {
    navigator.clipboard?.writeText(a.code);
    e.currentTarget.innerHTML = `${icon('check')} Kopyalandı`;
  });
  $('#ics').addEventListener('click', () => downloadIcs(a));
  renderOpenBadges();
  window.scrollTo({ top: 0 });
}

goTo(1);
