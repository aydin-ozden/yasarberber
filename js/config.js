// ─────────────────────────────────────────────────────────────
//  YAŞAR BARBER — site ayarları
//  Hizmetleri, fiyatları, çalışma saatlerini ve iletişim
//  bilgilerini buradan düzenleyin. Hem site hem randevu
//  sunucusu bu dosyayı kullanır.
// ─────────────────────────────────────────────────────────────

export const SHOP = {
  name: 'Yaşar Barber',
  tagline: 'Erkek Kuaförü',
  instagram: 'https://www.instagram.com/beciyasarberber/',
  instagramHandle: '@beciyasarberber',
  phone: '0530 038 51 81',
  phoneHref: 'tel:+905300385181',
  whatsapp: '905300385181',
  address: 'Konuralp, 553. Sokak No:1, 81620 Düzce',
  mapsQuery: 'Yaşar Berber, Konuralp, 553. Sokak No:1, 81620 Düzce',
};

// 0 = Pazar, 1 = Pazartesi ... 6 = Cumartesi. null = kapalı
export const HOURS = {
  1: ['10:00', '22:00'],
  2: ['10:00', '22:00'],
  3: ['10:00', '22:00'],
  4: ['10:00', '22:00'],
  5: ['10:00', '22:00'],
  6: ['10:00', '22:00'],
  0: null,
};

export const DAY_NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const DAY_SHORT = ['PAZ', 'PZT', 'SAL', 'ÇAR', 'PER', 'CUM', 'CMT'];

export const SLOT_MINUTES = 30;       // saat aralığı
export const BOOKING_DAYS_AHEAD = 21; // kaç gün sonrasına randevu alınabilir
export const MAX_SERVICES = 5;

export const BARBERS = [
  { id: 'yasar', name: 'Yaşar', title: 'Kurucu Usta', bio: 'Klasik kesimlerden modern fade’lere, yılların ustalığı.' },
  { id: 'sinan', name: 'Sinan', title: 'Usta', bio: 'Fade, skin fade ve sakal tasarımında detaycı.' },
];

export const CATEGORIES = [
  { id: 'sac', name: 'Saç' },
  { id: 'sakal', name: 'Sakal' },
  { id: 'bakim', name: 'Bakım' },
  { id: 'paket', name: 'Paketler' },
];

// Fiyatlar örnektir — kendi fiyatlarınızla güncelleyin.
export const SERVICES = [
  { id: 'sac-kesimi', cat: 'sac', name: 'Saç Kesimi', duration: 30, price: 400,
    desc: 'Yüz ve kafa yapınıza uygun kesim, yıkama ve şekillendirme dahil.' },
  { id: 'fade', cat: 'sac', name: 'Fade / Skin Fade', duration: 30, price: 450,
    desc: 'Sıfırdan yükselen geçişli kesim; makine ve makas ile detaylı çalışma.' },
  { id: 'cocuk', cat: 'sac', name: 'Çocuk Saç Kesimi', duration: 30, price: 300,
    desc: '12 yaş altı çocuklar için sabırlı ve özenli kesim.' },
  { id: 'sakal', cat: 'sakal', name: 'Sakal Tasarımı', duration: 30, price: 250,
    desc: 'Sakal formu belirleme, kontür, sıcak havlu ve bakım yağı.' },
  { id: 'sac-sakal', cat: 'sakal', name: 'Saç & Sakal', duration: 60, price: 600,
    desc: 'Saç kesimi ve sakal tasarımı bir arada; sıcak havlu ile.' },
  { id: 'yikama-fon', cat: 'bakim', name: 'Yıkama & Fön', duration: 30, price: 150,
    desc: 'Şampuan, masaj ve fön ile şekillendirme.' },
  { id: 'cilt', cat: 'bakim', name: 'Cilt Bakımı', duration: 30, price: 400,
    desc: 'Arındırma, siyah nokta maskesi ve nemlendirme.' },
  { id: 'kas-agda', cat: 'bakim', name: 'Kaş & Ağda', duration: 30, price: 150,
    desc: 'Kaş alımı, burun ve kulak ağdası.' },
  { id: 'bakim-paketi', cat: 'paket', name: 'Komple Bakım Paketi', duration: 60, price: 900,
    desc: 'Saç kesimi, sakal tasarımı, cilt bakımı ve kaş — tek randevuda.' },
  { id: 'damat', cat: 'paket', name: 'Damat Tıraşı', duration: 90, price: 2500,
    desc: 'Büyük gününüz için saç, sakal, cilt bakımı ve özel şekillendirme.' },
];
