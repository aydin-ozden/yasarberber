import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HOURS, SLOT_MINUTES, BOOKING_DAYS_AHEAD, MAX_SERVICES, BARBERS, SERVICES,
} from '../js/config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'yasar2026';

// ── Veritabanı ───────────────────────────────────────────────
fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
const db = new DatabaseSync(path.join(ROOT, 'data', 'randevu.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    barber_id TEXT NOT NULL,
    date TEXT NOT NULL,
    start_min INTEGER NOT NULL,
    duration INTEGER NOT NULL,
    services TEXT NOT NULL,
    total INTEGER NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    note TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_appt_date ON appointments(date, status);
`);

// ── Yardımcılar ──────────────────────────────────────────────
const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const dowOf = (date) => new Date(`${date}T12:00:00Z`).getUTCDay();
const addDays = (date, n) => {
  const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

function istanbulNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

function normalizePhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('90')) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  return /^5\d{9}$/.test(d) ? d : null;
}

const isValidDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

function dateInRange(date) {
  const today = istanbulNow().date;
  return date >= today && date <= addDays(today, BOOKING_DAYS_AHEAD);
}

function computeSlots(date, barberId, duration) {
  const hours = HOURS[dowOf(date)];
  if (!hours || !dateInRange(date)) return { closed: true, slots: [] };
  const [open, close] = hours.map(toMin);
  const ids = barberId === 'any' ? BARBERS.map((b) => b.id) : [barberId];
  const appts = db.prepare(
    "SELECT barber_id, start_min, duration FROM appointments WHERE date = ? AND status = 'active'",
  ).all(date);
  const now = istanbulNow();
  const slots = [];
  for (let t = open; t + duration <= close; t += SLOT_MINUTES) {
    const past = date === now.date && t <= now.minutes + 15;
    const free = ids.filter((b) => !appts.some(
      (a) => a.barber_id === b && t < a.start_min + a.duration && a.start_min < t + duration,
    ));
    slots.push({ time: toHHMM(t), available: !past && free.length > 0, freeBarbers: past ? [] : free });
  }
  return { closed: false, slots };
}

function newCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

function publicAppt(row) {
  const services = JSON.parse(row.services);
  return {
    id: row.id, code: row.code, barberId: row.barber_id,
    barberName: BARBERS.find((b) => b.id === row.barber_id)?.name ?? row.barber_id,
    date: row.date, time: toHHMM(row.start_min), duration: row.duration,
    services, total: row.total, name: row.name, phone: row.phone, note: row.note,
    status: row.status, createdAt: row.created_at,
  };
}

// ── API ──────────────────────────────────────────────────────
const app = express();
app.use(express.json({ limit: '20kb' }));

app.get('/api/availability', (req, res) => {
  const { date, barber = 'any' } = req.query;
  const duration = Number(req.query.duration) || SLOT_MINUTES;
  if (!isValidDate(date)) return res.status(400).json({ error: 'Geçersiz tarih.' });
  if (barber !== 'any' && !BARBERS.some((b) => b.id === barber)) return res.status(400).json({ error: 'Geçersiz usta.' });
  res.json(computeSlots(date, barber, Math.min(Math.max(duration, SLOT_MINUTES), 600)));
});

app.post('/api/appointments', (req, res) => {
  const { services: serviceIds, barberId = 'any', date, time, name, phone, note } = req.body || {};
  if (!Array.isArray(serviceIds) || serviceIds.length === 0 || serviceIds.length > MAX_SERVICES)
    return res.status(400).json({ error: 'Lütfen en az bir hizmet seçin.' });
  const services = [...new Set(serviceIds)].map((id) => SERVICES.find((s) => s.id === id));
  if (services.some((s) => !s)) return res.status(400).json({ error: 'Geçersiz hizmet.' });
  if (!isValidDate(date) || !/^\d{2}:\d{2}$/.test(time || '')) return res.status(400).json({ error: 'Geçersiz tarih veya saat.' });
  if (barberId !== 'any' && !BARBERS.some((b) => b.id === barberId)) return res.status(400).json({ error: 'Geçersiz usta.' });
  const cleanName = String(name || '').trim().slice(0, 60);
  if (cleanName.length < 2) return res.status(400).json({ error: 'Lütfen adınızı ve soyadınızı girin.' });
  const cleanPhone = normalizePhone(phone);
  if (!cleanPhone) return res.status(400).json({ error: 'Lütfen geçerli bir cep telefonu girin (5XX XXX XX XX).' });

  const duration = services.reduce((n, s) => n + s.duration, 0);
  const total = services.reduce((n, s) => n + s.price, 0);

  // Aynı numaraya aynı gün birden fazla aktif randevu verme
  const dup = db.prepare("SELECT 1 FROM appointments WHERE phone = ? AND date = ? AND status = 'active'").get(cleanPhone, date);
  if (dup) return res.status(409).json({ error: 'Bu telefon numarasıyla bu güne zaten bir randevunuz var.' });

  const { slots } = computeSlots(date, barberId, duration);
  const slot = slots.find((s) => s.time === time);
  if (!slot || !slot.available)
    return res.status(409).json({ error: 'Üzgünüz, bu saat az önce doldu. Lütfen başka bir saat seçin.', code: 'SLOT_TAKEN' });

  let assigned = barberId;
  if (barberId === 'any') {
    // en az randevusu olan müsait ustaya ata
    const counts = db.prepare("SELECT barber_id, COUNT(*) c FROM appointments WHERE date = ? AND status='active' GROUP BY barber_id").all(date);
    const load = (id) => counts.find((c) => c.barber_id === id)?.c ?? 0;
    assigned = [...slot.freeBarbers].sort((a, b) => load(a) - load(b))[0];
  }

  let code = newCode();
  while (db.prepare('SELECT 1 FROM appointments WHERE code = ?').get(code)) code = newCode();

  const info = db.prepare(`
    INSERT INTO appointments (code, barber_id, date, start_min, duration, services, total, name, phone, note)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(code, assigned, date, toMin(time), duration,
    JSON.stringify(services.map(({ id, name: n, price, duration: d }) => ({ id, name: n, price, duration: d }))),
    total, cleanName, cleanPhone, String(note || '').trim().slice(0, 300) || null);

  const row = db.prepare('SELECT * FROM appointments WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(publicAppt(row));
});

// Müşteri: kod + telefon ile randevu sorgula / iptal et
function findByCodePhone(code, phone) {
  const p = normalizePhone(phone);
  if (!p || !code) return null;
  return db.prepare('SELECT * FROM appointments WHERE code = ? AND phone = ?').get(String(code).trim().toUpperCase(), p);
}

app.post('/api/my-appointment', (req, res) => {
  const row = findByCodePhone(req.body?.code, req.body?.phone);
  if (!row) return res.status(404).json({ error: 'Bu bilgilere ait randevu bulunamadı.' });
  res.json(publicAppt(row));
});

app.post('/api/my-appointment/cancel', (req, res) => {
  const row = findByCodePhone(req.body?.code, req.body?.phone);
  if (!row) return res.status(404).json({ error: 'Bu bilgilere ait randevu bulunamadı.' });
  if (row.status !== 'active') return res.status(400).json({ error: 'Bu randevu zaten iptal edilmiş.' });
  const now = istanbulNow();
  if (row.date < now.date || (row.date === now.date && row.start_min <= now.minutes))
    return res.status(400).json({ error: 'Geçmiş randevular iptal edilemez.' });
  db.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?").run(row.id);
  res.json(publicAppt({ ...row, status: 'cancelled' }));
});

// Yönetim paneli
function requireAdmin(req, res, next) {
  if (req.get('x-admin-password') !== ADMIN_PASSWORD) return res.status(401).json({ error: 'Yetkisiz.' });
  next();
}

app.get('/api/admin/appointments', requireAdmin, (req, res) => {
  const { date } = req.query;
  const rows = isValidDate(date)
    ? db.prepare('SELECT * FROM appointments WHERE date = ? ORDER BY start_min').all(date)
    : db.prepare("SELECT * FROM appointments WHERE date >= ? AND status = 'active' ORDER BY date, start_min LIMIT 300").all(istanbulNow().date);
  res.json(rows.map(publicAppt));
});

app.post('/api/admin/appointments/:id/cancel', requireAdmin, (req, res) => {
  const r = db.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?").run(Number(req.params.id));
  if (!r.changes) return res.status(404).json({ error: 'Bulunamadı.' });
  res.json({ ok: true });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'Bulunamadı.' }));

// ── Site dosyalarını sun ─────────────────────────────────────
// Yalnızca css/, js/, img/ klasörleri ve sayfalar dışarı açılır;
// server/ ve data/ (veritabanı) erişilemez.
for (const dir of ['css', 'js', 'img']) app.use(`/${dir}`, express.static(path.join(ROOT, dir)));

const PAGES = { '': 'index.html', randevu: 'randevu.html', randevum: 'randevum.html', admin: 'admin.html' };
app.get(/^\/([a-z]*)(?:\.html)?\/?$/, (req, res, next) => {
  const file = PAGES[req.params[0]] ?? (req.params[0] === 'index' ? 'index.html' : null);
  return file ? res.sendFile(path.join(ROOT, file)) : next();
});
app.use((_req, res) => res.status(404).sendFile(path.join(ROOT, 'index.html')));

app.listen(PORT, () => {
  console.log(`Yaşar Barber randevu sunucusu: http://localhost:${PORT}`);
  if (!process.env.ADMIN_PASSWORD) console.log('Uyarı: ADMIN_PASSWORD ayarlanmadı, varsayılan şifre kullanılıyor.');
});
