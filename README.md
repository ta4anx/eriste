# ERİŞTE — Dinamik Güven Skorlu Erişilebilirlik Denetim ve Keşif Platformu

> **Depo:** [github.com/ta4anx/eriste](https://github.com/ta4anx/eriste) • **Yığın:** React 18 + TypeScript + Vite + Tailwind CSS + Leaflet + Vitest

**ERİŞTE**, şehir içi kamusal ve ticari mekanların erişilebilirliğini ikili (**"var / yok"**) statik etiketler yerine; **kullanıcı profiline göre ağırlıklandırılmış Çok Kriterli Karar Verme (ÇKKV)**, **Zamanla Bozunma (Temporal Decay)** ve **mobil sensör doğrulaması** ile modelleyen topluluk destekli bir web uygulamasıdır (Proof-of-Concept).

Eskişehir (ESOGÜ Meşelik Kampüsü, Adalar, Espark/Hoşnudiye, Doktorlar Caddesi ve Odunpazarı hattı) üzerinde **15 örnek mekan** ile çalışan uygulama; sıfır backend mimarisiyle tarayıcıda (`localStorage`) kalıcı çalışır ve statik olarak deploy edilebilir.

---

## Problem ve Çözüm

### Mevcut Sorunlar
1. **Tek Tip Puanlama Yanılgısı:** Tekerlekli sandalye kullanıcısı için kritik olan rampa eğimi ile görme engelli birey için kritik olan taktil yer yönlendirmesi veya bebek arabalı ebeveyn için gereken bebek bakım odası aynı önemde değildir.
2. **Veri Eskimesi (Stale Data):** Aylar önce "engelli tuvaleti var" olarak işaretlenen bir alan zamanla depo olarak kullanılabilir, kilitlenebilir veya asansör arızalanabilir.
3. **Subjektif Rampa Beyanları:** Girişte rampa bulunması, o rampanın **TS 9111** standardına ($\le \%8$ eğim) uygun olduğu anlamına gelmez.
4. **Erişilebilir Olmayan Harita Arayüzleri:** Harita pinlerine bağımlı sistemler, ekran okuyucu kullanan görme engelli bireyler için yeterince erişilebilir değildir.

### ERİŞTE Çözümü
- **4 Farklı Kullanıcı Profili:** Tekerlekli Sandalye (`wheelchair`), Görme Engelli / Az Gören (`vision`), Bebek Arabası (`stroller`) ve Yaşlı / Hareket Kısıtlı (`elderly`).
- **Zamanla Bozunma (Temporal Decay):** Yapısal ve operasyonel kriterler için farklı günlük bozunma hızları ($\lambda$) tanımlanır; teyit edilmeyen verinin güven katsayısı zamanla düşer.
- **İkili Kullanım Akışı (`Keşfet` & `Saha Katkısı`):** Ziyaretçiler sade liste + harita üzerinden filtreleme ve Türkçe sesli özet (TTS) kullanırken, denetçiler sensörlü rampa ölçümü, tek tık aktif teyit ve yeni mekan girişi yapabilir.
- **Rehber Köpek Politikası & Ziyaretçi Geri Bildirimleri:** Mekanların rehber köpek kabul durumu ve gerçek kullanıcı deneyimleri kaydedilir.

---

## Matematiksel Model (`src/core/scoring.ts`)

### 1. Zamanla Bozunma (Temporal Decay)

Her özelliğin son teyitten geçen gün sayısına ($t \ge 0$) göre veri güven katsayısı $C(t) \in [0.1, 1.0]$ şu şekilde hesaplanır:

$$C(t) = \max\left(0.1,\; e^{-\lambda t}\right)$$

Özellik türüne göre günlük bozunma katsayıları ($\lambda$):

| Özellik Anahtarı (`FeatureKey`) | Açıklama | Günlük $\lambda$ | Bozunma Karakteristiği |
| :--- | :--- | :---: | :--- |
| `ramp` | Giriş Rampası | `0.002` | Yapısal — çok yavaş bozunur |
| `accessible_entrance` | Engelsiz Kapı & Eşiksiz Geçiş | `0.003` | Yapısal — yavaş bozunur |
| `tactile_paving` | Taktil Yer Yönlendirmesi | `0.004` | Yüzeysel aşınma / engel riski |
| `seating_space` | Geniş Oturma & Manevra Alanı | `0.005` | Masa düzeni değişikliği riski |
| `quiet_sensory` | Sakin / Duyusal Dostu Alan | `0.008` | Ortam/akustik değişim riski |
| `braille_menu` | Braille / QR Sesli Menü *(Opsiyonel)* | `0.008` | Menü güncelliği riski |
| `baby_care` | Bebek Bakım Odası | `0.010` | Hijyen / erişim kısıtı riski |
| `audio_guidance` | Sesli Anons & Yönlendirme | `0.012` | Donanım/ses kapatılma riski |
| `elevator` | Asansör | `0.015` | Arıza ve kontrol etiketi riski |
| `accessible_wc` | Engelli Tuvaleti (WC) | `0.020` | Kilitlenme / depo yapılma riski en yüksek |

### 2. Profil Bazlı ÇKKV Ağırlık Matrisi (`PROFILE_WEIGHTS`)

Her profil için taban ağırlık vektörünün toplamı $\sum w_i = 1.0$ olacak şekilde tanımlanmıştır:

| Kriter (`FeatureKey`) | Tekerlekli Sandalye (`wheelchair`) | Görme / Az Gören (`vision`) | Bebek Arabası (`stroller`) | Yaşlı / Kısıtlı (`elderly`) |
| :--- | :---: | :---: | :---: | :---: |
| `ramp` | **0.25** | 0.00 | **0.25** | **0.20** |
| `accessible_entrance` | **0.15** | **0.15** | **0.15** | **0.15** |
| `accessible_wc` | **0.25** | 0.00 | 0.00 | **0.10** |
| `elevator` | **0.20** | 0.00 | **0.15** | **0.25** |
| `tactile_paving` | 0.00 | **0.30** | 0.00 | 0.00 |
| `audio_guidance` | 0.00 | **0.25** | 0.00 | **0.05** |
| `braille_menu` *(opsiyonel)* | 0.00 | **0.15** | 0.00 | 0.00 |
| `quiet_sensory` | 0.00 | **0.15** | **0.05** | **0.05** |
| `baby_care` | 0.00 | 0.00 | **0.30** | 0.00 |
| `seating_space` | **0.15** | 0.00 | **0.10** | **0.20** |
| **Toplam** | **1.00** | **1.00** | **1.00** | **1.00** |

> **Opsiyonel Kriter Normalizasyonu:** `braille_menu` gibi opsiyonel bir kriter, kütüphane veya kamu binası gibi bir mekanda `notApplicable: true` olarak işaretlenirse ağırlığı sıfırlanır ve diğer uygulanabilir kriterlere oransal olarak yeniden dağıtılır (`resolveEffectiveWeights`).

### 3. Mekan Skoru, Güven Yüzdesi ve Sensör Ölçümü

- **Özellik Etkin Skoru:**
  $$\text{Etkin Skor}_i = \begin{cases} Q_i \cdot (0.4 + 0.6 \cdot C_i(t)) & \text{özellik mevcutsa} \\ 0 & \text{mevcut değilse} \end{cases}$$
- **Mekan Profil Skoru (0–100):** $\sum_{i} w_i \cdot \text{Etkin Skor}_i$
- **Mekan Veri Tazeliği / Güven Yüzdesi:** $\left(\sum_{i} w_i \cdot C_i(t)\right) \times 100$
- **Harita Renk Kodlaması:** $\ge 75$ Yeşil (Uygun), $45\text{–}74$ Kehribar/Turuncu (Kısmi), $< 45$ Kırmızı (Yetersiz) — *Renk körü modunda Okabe-Ito uyumlu palet + `✓ / ! / ✕` şekil kodlaması.*
- **Rampa Eğim Ölçümü (TS 9111):** Cihaz `DeviceOrientationEvent` açısı ($\alpha$) veya demo simülasyon kaydırıcısı ile $\% \text{ eğim} = |\tan(\alpha)| \times 100$ hesaplanır ($\le \%8 \to 100$, $\%8\text{–}\%12 \to 60$, $> \%12 \to 20$).
- **Asansör Kontrol Etiketi:** Yeşil `100`, Mavi `80`, Sarı `45`, Kırmızı `0`.

---

## Kullanılan Teknolojiler

- **Çekirdek:** React 18, TypeScript (strict), Vite 6
- **Arayüz & İkonlar:** Tailwind CSS v3.4 (`darkMode: 'class'`), Lucide React
- **Harita:** Leaflet + React-Leaflet (OpenStreetMap katmanı, özel HTML `DivIcon` pinler)
- **Web API'leri:** `DeviceOrientationEvent` (eğim ölçer + iOS izin akışı), Geolocation API (GPS konum seçimi), Web Speech API (`speechSynthesis` Türkçe sesli özet), `localStorage`
- **Test:** Vitest (`src/core/scoring.test.ts` ve `src/hooks/useSpeech.test.ts`)

---

## Klasör Yapısı

```text
├── public/
│   ├── _redirects           # Cloudflare Pages SPA yönlendirmesi
│   └── favicon.svg          # SVG uygulama ikonu
├── src/
│   ├── core/
│   │   ├── types.ts         # TypeScript veri tipleri
│   │   ├── scoring.ts       # ÇKKV, Temporal Decay, TS 9111 & iyileştirme motoru
│   │   ├── scoring.test.ts  # Matematiksel model birim testleri
│   │   └── labels.ts        # Türkçe etiketler, ağırlık/renk/sembol metaverisi
│   ├── data/
│   │   └── venues.json      # Eskişehir 15 mekanlık seed veri seti
│   ├── hooks/
│   │   ├── useVenues.ts     # JSON + localStorage CRUD & JSON içe/dışa aktarım
│   │   ├── useInclinometer.ts # DeviceOrientation + Demo Simülasyon modu
│   │   ├── useSettings.ts   # Koyu mod, yüksek kontrast, büyük yazı, TTS ayarları
│   │   ├── useSpeech.ts     # Türkçe sesli okuma (TTS) & özet üretici
│   │   └── useDialogFocus.ts # WCAG odak kapanı (focus trap) & Escape desteği
│   ├── components/
│   │   ├── WelcomeScreen.tsx # Mod ve profil seçimli karşılama ekranı
│   │   ├── ExplorePanel.tsx # Ekran okuyucu uyumlu filtrelenebilir mekan listesi
│   │   ├── MapView.tsx      # Leaflet haritası ve renk/sembol kodlu pinler
│   │   ├── ProfileSelector.tsx # 4'lü profil seçici
│   │   ├── VenueDrawer.tsx  # Skor, teyit, geri bildirim ve iyileştirme çekmecesi
│   │   ├── AuditModal.tsx   # Sensörlü rampa ölçer & kriter denetim penceresi
│   │   ├── AddVenueModal.tsx # Haritadan/GPS'ten yeni mekan ekleme modalı
│   │   ├── EditVenueModal.tsx # Mekan bilgileri düzenleme modalı
│   │   └── SettingsModal.tsx # Erişilebilirlik ayarları, mekan yönetimi & JSON yedek
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── index.html
├── vercel.json              # Vercel SPA yönlendirme yapılandırması
└── package.json
```

---

## Lokal Kurulum ve Çalıştırma

Ön koşul: **Node.js 20+** ve **npm**

```bash
# 1. Depoyu klonlayın ve proje dizinine girin
git clone https://github.com/ta4anx/eriste.git
cd eriste

# 2. Bağımlılıkları yükleyin
npm install

# 3. Geliştirme sunucusunu başlatın
npm run dev

# 4. Matematiksel model ve sesli özet birim testlerini çalıştırın
npm test

# 5. Production derlemesini alın (dist/ klasörüne üretilir)
npm run build
```

---

## Canlıya Alma (Vercel / Cloudflare Pages)

- **Vercel:** Depoyu bağladığınızda `npm run build` ve `dist` çıktısı otomatik algılanır; SPA yönlendirmesi için kök dizindeki `vercel.json` kullanılır.
- **Cloudflare Pages:** Build komutu olarak `npm run build`, çıktı dizini olarak `dist` seçin; `public/_redirects` otomatik olarak `dist/_redirects` içine kopyalanır.

---

## KVKK & Erişilebilirlik Notu

- **Gizlilik:** Hiçbir kişisel veri sunucuya gönderilmez; kullanıcı tercihleri ve saha denetimleri yalnızca tarayıcı `localStorage` alanında tutulur.
- **Erişilebilirlik:** Klavye ile tam gezinme, `aria-live` bildirimleri, modal odak kapanı (`Tab` / `Shift+Tab` / `Escape`), koyu mod, yüksek kontrast, büyük yazı ölçeği, renk körü dostu pinler ve Türkçe sesli okuma desteği sunar.
