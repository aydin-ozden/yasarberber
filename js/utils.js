// Ortak yardımcı fonksiyonlar
import { SHOP, HOURS, DAY_NAMES } from './config.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Kullanıcıdan gelen metni HTML'e güvenle yazmak için */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const formatTL = (n) => `${new Intl.NumberFormat('tr-TR').format(n)} TL`;

export const formatDuration = (min) => {
  const h = Math.floor(min / 60), m = min % 60;
  if (!h) return `${m} dk`;
  return m ? `${h} sa ${m} dk` : `${h} sa`;
};

export const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const dowOf = (date) => new Date(`${date}T12:00:00Z`).getUTCDay();
export const addDays = (date, n) => {
  const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export function istanbulNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return { date, minutes: Number(parts.hour) * 60 + Number(parts.minute), dow: dowOf(date) };
}

const fmt = (opts) => (date) => new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', ...opts }).format(new Date(`${date}T12:00:00Z`));
export const formatDateLong = fmt({ day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
export const formatDayMonth = fmt({ day: 'numeric', month: 'long' });
export const formatMonthYear = fmt({ month: 'long', year: 'numeric' });
export const formatMonthShort = fmt({ month: 'short' });

export function formatPhone(p) {
  const d = String(p).replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '');
  if (d.length !== 10) return p;
  return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
}

/** Şu an açık mı? Değilse bir sonraki açılış */
export function openStatus() {
  const now = istanbulNow();
  const today = HOURS[now.dow];
  if (today && now.minutes >= toMin(today[0]) && now.minutes < toMin(today[1]))
    return { open: true, label: 'Şu an açık', sub: `${today[1]}’e kadar` };
  if (today && now.minutes < toMin(today[0]))
    return { open: false, label: 'Şu an kapalı', sub: `Bugün ${today[0]}’da açılır` };
  for (let i = 1; i <= 7; i++) {
    const d = (now.dow + i) % 7;
    if (HOURS[d]) return { open: false, label: 'Şu an kapalı', sub: `${i === 1 ? 'Yarın' : DAY_NAMES[d]} ${HOURS[d][0]}’da açılır` };
  }
  return { open: false, label: 'Şu an kapalı', sub: '' };
}

/** data-open-badge özniteliği olan tüm öğeleri doldurur */
export function renderOpenBadges() {
  const s = openStatus();
  $$('[data-open-badge]').forEach((el) => {
    el.classList.add('open-badge');
    el.classList.toggle('is-open', s.open);
    el.innerHTML = `<span class="dot"></span><strong>${s.label}</strong>${s.sub ? `<span class="muted">· ${s.sub}</span>` : ''}`;
  });
}

export async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.error || 'Bir hata oluştu.');
    e.status = res.status; e.code = data.code;
    throw e;
  }
  return data;
}

/** Takvime ekle (.ics) — İstanbul UTC+3 */
export function downloadIcs(appt) {
  const [y, mo, d] = appt.date.split('-').map(Number);
  const start = toMin(appt.time);
  const utc = (min) => new Date(Date.UTC(y, mo - 1, d, 0, min - 180)).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yasar Barber//Randevu//TR', 'BEGIN:VEVENT',
    `UID:${appt.code}@yasarbarber`, `DTSTAMP:${utc(0)}`,
    `DTSTART:${utc(start)}`, `DTEND:${utc(start + appt.duration)}`,
    `SUMMARY:${SHOP.name} randevusu`,
    `DESCRIPTION:${appt.services.map((s) => s.name).join(', ')} — Usta: ${appt.barberName} — Kod: ${appt.code}`,
    `LOCATION:${SHOP.address}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `yasar-barber-${appt.date}.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Kaydırınca beliren bölümler */
export function setupReveal() {
  const items = $$('.reveal');
  if (!('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '-60px' });
  items.forEach((el) => io.observe(el));
}

/** Alt bilgi (footer) */
export function renderFooter() {
  const el = $('#footer');
  if (!el) return;
  el.className = 'footer';
  el.innerHTML = `
    <div class="container footer-inner">
      <div class="footer-brand"><b>YAŞAR BARBER</b><span>© ${new Date().getFullYear()}</span></div>
      <div class="footer-links">
        <a href="randevu.html">Randevu Al</a>
        <a href="randevum.html">Randevumu Yönet</a>
        <a href="${SHOP.instagram}" target="_blank" rel="noreferrer">${icon('instagram')} ${SHOP.instagramHandle}</a>
      </div>
    </div>`;
}

/* ── İkonlar (Lucide tarzı, satır içi SVG) ── */
const ICONS = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  'map-pin': '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  navigation: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  'calendar-check': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 16 2 2 4-4"/>',
  'calendar-x': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m14 14-4 4m0-4 4 4"/>',
  'calendar-plus': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M12 14v6M9 17h6"/>',
  message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  copy: '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  note: '<path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z"/><path d="M15 3v5h6"/>',
  instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>',
};

export function icon(name, cls = '') {
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/** data-icon="isim" olan öğelere ikon ekler (HTML içinde kolay kullanım) */
export function fillIcons(root = document) {
  $$('[data-icon]', root).forEach((el) => {
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon, el.dataset.iconClass || ''));
    el.removeAttribute('data-icon');
  });
}
