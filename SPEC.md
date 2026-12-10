# ERİŞTE — Teknik Şartname (SPEC.md)

## 1. Proje Özeti

ERİŞTE; topluluk destekli, sensör doğrulamalı ve dinamik güven skorlu bir erişilebilirlik denetim (audit) web uygulamasıdır (PWA uyumlu).
Amaç: Mekanları statik "var/yok" etiketleriyle değil, **kullanıcı profiline göre ağırlıklandırılmış ÇKKV (Çok Kriterli Karar Verme)** ve **Zamanla Bozunma (Temporal Decay)** matematiksel modeliyle puanlamak; kullanıcıların telefon sensörleriyle (eğim ölçer) veya tek tıkla yerinde teyit vererek veriyi canlı tutmasını sağlamaktır.

## 2. Teknoloji Yığını (Sıfır Backend / Kolay Deploy)

- **Framework:** React 18 + TypeScript + Vite
- **Stil:** Tailwind CSS + Lucide React (ikonlar)
- **Harita:** Leaflet + React-Leaflet (OpenStreetMap tile katmanı, API key gerektirmez)
- **Veri Saklama:** Başlangıç için statik `src/data/venues.json` + kullanıcı denetimlerini tarayıcıda kalıcı tutan `localStorage` katmanı.
- **Deploy Hedefi:** Vercel veya Cloudflare Pages (`npm run build` -> `dist/`).

## 3. Klasör Yapısı

text
src/
├── core/
│   ├── types.ts         # Tüm TypeScript arayüzleri
│   ├── scoring.ts       # Matematiksel motor (Decay + ÇKKV + Rampa Eğim)
│   └── scoring.test.ts  # Vitest birim testleri
├── data/
│   └── venues.json      # Eskişehir (ESOGÜ / Merkez / Adalar) 15 mekanlık seed veri
├── hooks/
│   ├── useVenues.ts     # JSON + localStorage yönetimi
│   └── useInclinometer.ts # DeviceOrientationEvent + Demo Simülasyon modu
├── components/
│   ├── MapView.tsx      # Leaflet haritası ve profil skoruna göre renkli pinler
│   ├── ProfileSelector.tsx # Profil seçici (Tekerlekli Sandalye, Bebek Arabası, Yaşlı)
│   ├── VenueDrawer.tsx  # Mekan detayı, güven skoru grafiği, tek tık teyit & iyileştirme raporu
│   └── AuditModal.tsx   # Sensörlü rampa eğim ölçer + asansör etiket rengi + durum denetimi
└── App.tsx



## 4. Veri Şeması (`src/core/types.ts`)

- **UserProfile:** `'wheelchair' | 'stroller' | 'elderly'`

- **FeatureKey:** `'ramp' | 'accessible_wc' | 'elevator' | 'baby_care' | 'seating_space'`

- **FeatureAudit:**
  
  - `exists: boolean`
  
  - `qualityScore: number` (0 ile 100 arası; örn. rampa eğimi <= %8 ise 100, %8-12 arası 60, >%12 ise 20)
  
  - `lastVerifiedAt: string` (ISO tarih)
  
  - `verificationCount: number`
  
  - `measuredSlopePercent?: number` (sadece rampa için)
  
  - `elevatorLabel?: 'green' | 'blue' | 'yellow' | 'red'` (asansör periyodik kontrol etiketi)

## 5. Matematiksel Motor (`src/core/scoring.ts`)

### A. Zamanla Bozunma (Temporal Decay) — Veri Tazeliği / Güven Skoru

Her özelliğin son teyitten geçen gün sayısına ($t$) göre güven katsayısı ($C \in [0.1, 1.0]$):

$$C(t) = \max\left(0.1,\; e^{-\lambda t}\right)$$

Özellik bazlı bozunma katsayıları ($\lambda$, günlük):

- `ramp`: `0.002` (yapısal, yavaş bozunur)

- `seating_space`: `0.005`

- `baby_care`: `0.010`

- `elevator`: `0.015` (arızalanma/etiket süresi riski yüksek)

- `accessible_wc`: `0.020` (depo yapılma/kilitlenme riski en yüksek)

### B. Profil Bazlı ÇKKV (Ağırlıklı Skorlama)

Her kullanıcı profili için özellik ağırlıkları ($w_i$, toplam = 1.0):

- **wheelchair:** `{ ramp: 0.35, accessible_wc: 0.30, elevator: 0.20, seating_space: 0.15, baby_care: 0.00 }`

- **stroller:** `{ ramp: 0.30, baby_care: 0.35, elevator: 0.20, seating_space: 0.15, accessible_wc: 0.00 }`

- **elderly:** `{ ramp: 0.25, elevator: 0.30, seating_space: 0.30, accessible_wc: 0.15, baby_care: 0.00 }`

### C. Mekan Final Skoru & Güvenilirlik

- Özellik Etkin Skoru: `exists ? qualityScore * (0.4 + 0.6 * C(t)) : 0`

- Mekan Profil Skoru (0–100): $\sum (w_i \times \text{Özellik Etkin Skoru}_i)$

- Mekan Genel Güven Yüzdesi: Ağırlıklı ortalama $C(t) \times 100$.

- **Harita Renk Kodlaması:** Skor $\ge 75$ Yeşil, $45 \le \text{Skor} < 75$ Turuncu, $< 45$ Kırmızı.

## 6. Kritik UI & Demo Gereksinimleri

1. **Türkçe Arayüz:** Temiz, yüksek kontrastlı (WCAG uyumlu), mobil öncelikli tasarım.

2. **Tek Tıkla "Hala Aktif" Teyidi:** Mekan detayında her özellik için "Şu an kullanımda olduğunu teyit et" butonu; tıklandığında `lastVerifiedAt` şimdiki zaman olur, `verificationCount` 1 artar ve güven skoru anlık güncellenir.

3. **Rampa Eğim Ölçer + Demo Simülasyon Modu:** `DeviceOrientationEvent` ile telefon eğiminden `% eğim = tan(açı) * 100` hesaplar. Bilgisayarda sunum yapabilmek için üstte **"Demo / Sensör Simülasyonu"** anahtarı bulunur; açıldığında bir slider ile eğim (%0 - %20) elle değiştirilip TS 9111 (%8 sınırı) uyarısı canlı test edilebilir.

4. **Mekan Sahibi İyileştirme Özeti:** Mekan detayında eksik veya düşük skorlu özellikleri listeleyen "Bu Mekan Neyi İyileştirmeli?" kartı.

5. **Şeffaflık / KVKK Notu:** Footer'da kişisel veri tutulmadığı ve skorların topluluk/sensör tabanlı tahmini endeks olduğu belirtilir.




