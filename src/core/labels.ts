import type {
  ElevatorLabel,
  FeatureKey,
  GuideDogPolicy,
  ScoreBand,
  UserProfile,
} from './types';

export const USER_PROFILES: readonly UserProfile[] = [
  'wheelchair',
  'vision',
  'stroller',
  'elderly',
] as const;

export const PROFILE_META: Record<
  UserProfile,
  {
    label: string;
    shortLabel: string;
    description: string;
    focusSummary: string;
  }
> = {
  wheelchair: {
    label: 'Tekerlekli Sandalye',
    shortLabel: 'T. Sandalye',
    description: 'Rampa eğimi, engelsiz tuvalet, kapı genişliği ve asansör',
    focusSummary: 'Fiziksel & Tekerlekli Geçiş',
  },
  vision: {
    label: 'Görme Engelli / Az Gören',
    shortLabel: 'Görme',
    description:
      'Taktil yer yönlendirmesi, sesli anons, engelsiz giriş ve Braille/sesli menü',
    focusSummary: 'Dokunsal & Sesli Yönlendirme',
  },
  stroller: {
    label: 'Bebek Arabası',
    shortLabel: 'Bebek Arabası',
    description: 'Bebek bakım odası, rampa, eşiksiz kapı ve asansör erişimi',
    focusSummary: 'Bakım Alanı & Düzayak Giriş',
  },
  elderly: {
    label: 'Yaşlı / Hareket Kısıtlı',
    shortLabel: 'Yaşlı',
    description:
      'Asansör güvenliği, dinlenme/oturma alanı, düşük eğimli giriş ve sakin ortam',
    focusSummary: 'Konforlu Geçiş & Dinlenme',
  },
};

export const FEATURE_META: Record<
  FeatureKey,
  {
    label: string;
    shortLabel: string;
    category: 'physical' | 'sensory' | 'facility';
    optional?: boolean;
    description: string;
    improvementMissing: string;
    improvementLowQuality: string;
    improvementStale: string;
  }
> = {
  ramp: {
    label: 'Giriş Rampası',
    shortLabel: 'Rampa',
    category: 'physical',
    description: 'TS 9111 standardına göre en fazla %8 eğimli giriş veya düzayak erişim',
    improvementMissing:
      'Girişe TS 9111 uyumlu (en fazla %8 eğimli), kaymaz yüzeyli sabit rampa eklenmeli.',
    improvementLowQuality:
      'Mevcut rampa eğimi %8 sınırının üzerinde; eğim düşürülmeli veya ara sahanlık yapılmalı.',
    improvementStale:
      'Rampa yüzeyi ve eğim uygunluğu uzun süredir doğrulanmadı; saha kontrolü yapılmalı.',
  },
  accessible_entrance: {
    label: 'Engelsiz Kapı & Eşiksiz Geçiş',
    shortLabel: 'Engelsiz Kapı',
    category: 'physical',
    description: 'En az 90 cm net kapı açıklığı, eşiksiz zemin veya fotoselli/kolay açılır kapı',
    improvementMissing:
      'Giriş kapısı ≥90 cm geçiş açıklığına kavuşturulmalı ve yüksek kapı eşiği kaldırılmalı.',
    improvementLowQuality:
      'Ağır itmeli kapı veya eşik pahı düzeltilmeli; kolay açılır kol veya otomatik kapı sağlanmalı.',
    improvementStale:
      'Ana engelsiz giriş kapısının açık ve engelsiz olduğu yerinde doğrulanmalı.',
  },
  accessible_wc: {
    label: 'Engelli Tuvaleti (WC)',
    shortLabel: 'Engelli WC',
    category: 'facility',
    description: '150 cm dönüş çapı, tutunma barları ve dışarı açılan/sürgülü kapı',
    improvementMissing:
      'Tekerlekli sandalye manevrasına uygun, tutunma barlı erişilebilir tuvalet oluşturulmalı.',
    improvementLowQuality:
      'Engelli WC içindeki darlık, eksik tutunma barı veya depo olarak kullanım giderilmeli.',
    improvementStale:
      'Engelli WC kilitli veya servis dışı olabilir; aktif kullanımda olduğu teyit edilmeli.',
  },
  elevator: {
    label: 'Asansör',
    shortLabel: 'Asansör',
    category: 'physical',
    description: 'Katlar arası erişilebilir kabin ve güncel periyodik kontrol etiketi',
    improvementMissing:
      'Çok katlı kullanım alanları için erişilebilir asansör veya dikey platform kurulmalı.',
    improvementLowQuality:
      'Asansör periyodik bakım eksikleri (sarı/kırmızı etiket) giderilerek güvenli hale getirilmeli.',
    improvementStale:
      'Asansörün arızasız çalıştığı ve periyodik etiket durumu yeniden teyit edilmeli.',
  },
  tactile_paving: {
    label: 'Taktil Yer Yönlendirmesi',
    shortLabel: 'Taktil Yüzey',
    category: 'sensory',
    description: 'Girişten danışma/asansör/merdivene uzanan hissedilebilir kılavuz ve uyarı yüzeyi',
    improvementMissing:
      'Giriş aksından temel hizmet noktalarına kesintisiz hissedilebilir (taktil) kılavuz yüzey döşenmeli.',
    improvementLowQuality:
      'Kopuk, aşınmış veya üzerine masa/eşya konulmuş taktil yürüyüş yolu temizlenip onarılmalı.',
    improvementStale:
      'Taktil kılavuz yolun önünde engel bulunmadığı ve bütünlüğü saha gözlemiyle doğrulanmalı.',
  },
  audio_guidance: {
    label: 'Sesli Anons & Yönlendirme',
    shortLabel: 'Sesli Yönlendirme',
    category: 'sensory',
    description: 'Asansör Türkçe sesli kat anonsu, sıra çağrı veya giriş sesli bilgilendirme sistemi',
    improvementMissing:
      'Asansörlere Türkçe sesli kat anonsu ve kritik geçişlere sesli bilgilendirme eklenmeli.',
    improvementLowQuality:
      'Kısık veya arızalı sesli anons hoparlörleri onarılmalı, anlaşılırlık artırılmalı.',
    improvementStale:
      'Sesli kat anonsunun kapatılmadığı ve aktif çalıştığı yerinde kontrol edilmeli.',
  },
  braille_menu: {
    label: 'Braille / QR Sesli Menü',
    shortLabel: 'Braille / Sesli Menü',
    category: 'sensory',
    optional: true,
    description: 'Opsiyonel: Kabartma (Braille) menü/broşür veya ekran okuyucu uyumlu QR menü',
    improvementMissing:
      'Görme engelli ziyaretçiler için Braille kabartma menü veya erişilebilir QR sesli menü hazırlanmalı.',
    improvementLowQuality:
      'Güncel olmayan Braille baskı veya ekran okuyucuyla okunamayan görsel PDF QR menü yenilenmeli.',
    improvementStale:
      'Braille veya erişilebilir QR menünün güncel fiyat/içerikle sunulduğu doğrulanmalı.',
  },
  quiet_sensory: {
    label: 'Sakin / Duyusal Dostu Alan',
    shortLabel: 'Duyusal Konfor',
    category: 'sensory',
    description: 'Düşük akustik yankı/gürültü, göz yormayan aydınlatma veya işitme döngüsü desteği',
    improvementMissing:
      'Yüksek müzik/yankı azaltılarak konuşma anlaşılırlığı yüksek sakin oturma bölümü ayrılmalı.',
    improvementLowQuality:
      'Akustik gürültü ve kamaşma yapan aydınlatma iyileştirilmeli.',
    improvementStale:
      'Mekanın akustik ve duyusal konfor durumu güncel olarak değerlendirilmeli.',
  },
  baby_care: {
    label: 'Bebek Bakım Odası',
    shortLabel: 'Bebek Bakım',
    category: 'facility',
    description: 'Hijyenik bebek alt değiştirme ünitesi ve mahremiyetli bakım alanı',
    improvementMissing:
      'Güvenli bebek alt değiştirme ünitesi ve temiz bakım alanı eklenmeli.',
    improvementLowQuality:
      'Bebek bakım alanının hijyen, havalandırma ve ekipman sağlamlığı iyileştirilmeli.',
    improvementStale:
      'Bebek bakım odasının kilitli olmadığı ve kullanılabilirliği teyit edilmeli.',
  },
  seating_space: {
    label: 'Geniş Oturma & Manevra Alanı',
    shortLabel: 'Manevra Alanı',
    category: 'physical',
    description: 'Masa aralarında rahat geçiş koridoru ve erişilebilir yükseklikte oturma düzeni',
    improvementMissing:
      'Tekerlekli sandalye ve bebek arabası geçişine uygun genişlikte masa koridoru ayrılmalı.',
    improvementLowQuality:
      'Sıkışık masa düzeni seyreltilmeli ve giriş katta dinlenme koltukları sağlanmalı.',
    improvementStale:
      'Mevcut masa ve koridor yerleşiminin geçişi kapatmadığı doğrulanmalı.',
  },
};

export const GUIDE_DOG_META: Record<
  GuideDogPolicy,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
  }
> = {
  welcome: {
    label: 'Rehber Köpek Dostu (Kabul Ediliyor)',
    shortLabel: 'Rehber Köpek Dostu',
    badgeClass:
      'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
  },
  restricted: {
    label: 'Rehber Köpek Girişinde Sorun Bildirildi',
    shortLabel: 'Rehber Köpek Kısıtlı',
    badgeClass:
      'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200',
  },
  unknown: {
    label: 'Rehber Köpek Politikası Henüz Teyit Edilmedi',
    shortLabel: 'Rehber Köpek: Belirsiz',
    badgeClass:
      'border-stone-300 bg-stone-100 text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

export const ELEVATOR_LABEL_META: Record<
  ElevatorLabel,
  { label: string; badgeClass: string }
> = {
  green: {
    label: 'Yeşil Etiket (Kusursuz)',
    badgeClass:
      'bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700',
  },
  blue: {
    label: 'Mavi Etiket (Hafif Kusurlu)',
    badgeClass:
      'bg-sky-50 text-sky-900 border-sky-300 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-700',
  },
  yellow: {
    label: 'Sarı Etiket (Kusurlu)',
    badgeClass:
      'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700',
  },
  red: {
    label: 'Kırmızı Etiket (Güvensiz)',
    badgeClass:
      'bg-rose-50 text-rose-900 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-700',
  },
};

export const VENUE_CATEGORIES = [
  'Kafe',
  'Restoran',
  'Kütüphane',
  'AVM',
  'Kamu Binası',
  'Sağlık / Eczane',
  'Kültür & Sanat',
  'Diğer',
] as const;

export const ESKISEHIR_DISTRICTS = [
  'Adalar',
  'Espark / Hoşnudiye',
  'ESOGÜ Meşelik',
  'Odunpazarı',
  'Merkez / Doktorlar',
  'Merkez / Köprübaşı',
  'Merkez / Arifiye',
  'Tepebaşı',
] as const;

export const SCORE_BAND_META: Record<
  ScoreBand,
  {
    label: string;
    shortLabel: string;
    hex: string;
    colorblindHex: string;
    symbol: string;
    badgeClass: string;
    textClass: string;
  }
> = {
  green: {
    label: 'Yüksek Erişilebilirlik',
    shortLabel: 'Uygun',
    hex: '#166534',
    colorblindHex: '#0369a1',
    symbol: '✓',
    badgeClass:
      'bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800',
    textClass: 'text-emerald-800 dark:text-emerald-300',
  },
  orange: {
    label: 'Kısmi Uyum / Dikkat Gerektirir',
    shortLabel: 'Kısmi',
    hex: '#b45309',
    colorblindHex: '#d97706',
    symbol: '!',
    badgeClass:
      'bg-amber-50 text-amber-950 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800',
    textClass: 'text-amber-800 dark:text-amber-300',
  },
  red: {
    label: 'Düşük Erişilebilirlik',
    shortLabel: 'Yetersiz',
    hex: '#991b1b',
    colorblindHex: '#9d174d',
    symbol: '✕',
    badgeClass:
      'bg-rose-50 text-rose-900 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800',
    textClass: 'text-rose-800 dark:text-rose-300',
  },
};
