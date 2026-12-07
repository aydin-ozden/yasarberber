# Yaşar Barber — Web Sitesi & Online Randevu

Düz **HTML + CSS + JavaScript** site; randevuları kaydetmek için küçük bir **Node.js** sunucusu (Express + yerleşik SQLite).
Derleme (build) adımı yoktur — dosyayı değiştirip sayfayı yenilemek yeterli.

## Klasör yapısı
```
index.html        Ana sayfa (hizmetler, saatler, konum, ustalar)
randevu.html      Randevu al: Hizmet → Usta, Tarih & Saat → İletişim
randevum.html     Müşteri: kod + telefonla randevuyu gör / iptal et
admin.html        Yönetim paneli
css/style.css     Tüm stiller
js/config.js      ★ Ayarlar: telefon, adres, saatler, hizmetler, fiyatlar, ustalar
js/utils.js       Ortak yardımcılar ve ikonlar
js/home.js        Ana sayfa kodu
js/randevu.js     Randevu sihirbazı
js/randevum.js    Randevu sorgulama / iptal
js/admin.js       Yönetim paneli
img/favicon.svg   Site ikonu
server/index.js   Randevu sunucusu (API + dosyaları sunar)
data/randevu.db   Randevular (otomatik oluşur — yedekleyin)
```

## Çalıştırma
```bash
npm install
npm start          # http://localhost:3000
```
Geliştirirken `npm run dev` sunucu kodu değişince otomatik yeniden başlatır.

Yayında şifre ve port ortam değişkeniyle verilir:
```bash
ADMIN_PASSWORD=guclu-bir-sifre PORT=3000 npm start
```
> Varsayılan yönetici şifresi `yasar2026` — yayına almadan önce mutlaka değiştirin.

Not: Sayfalar sunucu üzerinden açılmalıdır (`index.html`'e çift tıklamak randevu sistemini çalıştırmaz).
Sunucu yalnızca sayfaları ve `css/ js/ img/` klasörlerini dışarı açar; `server/` ve `data/` erişilemez.

## Ayarlar — `js/config.js`
- `SHOP` — telefon, WhatsApp, adres, harita araması
- `HOURS` — çalışma saatleri (Pzt–Cmt 10:00–22:00, Pazar kapalı)
- `SERVICES` — hizmetler, süreler, fiyatlar (fiyatlar örnektir)
- `BARBERS` — ustalar (Yaşar, Sinan)

## Randevu kuralları
- 30 dakikalık aralıklar; hizmet süreleri toplanır, bitiş kapanış saatini geçemez.
- Aynı usta için çakışan randevu verilmez; "Fark etmez" seçilirse o gün en az randevusu olan müsait ustaya atanır.
- Aynı telefonla aynı güne ikinci randevu alınamaz; en fazla 21 gün ilerisi için randevu alınır.
