import {
  Accessibility,
  ArrowUpRight,
  Baby,
  ClipboardCheck,
  Compass,
  Eye,
  PersonStanding,
  Search,
  Settings,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { FEATURE_META, PROFILE_META } from '../core/labels';
import {
  FEATURE_KEYS,
  PROFILE_WEIGHTS,
  calculateVenueScore,
} from '../core/scoring';
import type { AppMode, UserProfile, Venue } from '../core/types';

interface WelcomeScreenProps {
  venues: Venue[];
  selectedProfile: UserProfile;
  initialMode: AppMode;
  onStart: (profile: UserProfile, mode: AppMode) => void;
  onOpenSettings: () => void;
  onOpenLegal: () => void;
}

const PROFILE_ITEMS: Array<{
  id: UserProfile;
  icon: typeof Accessibility;
}> = [
  { id: 'wheelchair', icon: Accessibility },
  { id: 'vision', icon: Eye },
  { id: 'stroller', icon: Baby },
  { id: 'elderly', icon: PersonStanding },
];

export function WelcomeScreen({
  venues,
  selectedProfile,
  initialMode,
  onStart,
  onOpenSettings,
  onOpenLegal,
}: WelcomeScreenProps) {
  const [chosenMode, setChosenMode] = useState<AppMode>(initialMode);

  const profileStats = useMemo(() => {
    const now = new Date();
    const stats = {} as Record<
      UserProfile,
      {
        greenCount: number;
        orangeCount: number;
        topWeights: Array<{ label: string; pct: number }>;
      }
    >;

    for (const { id: profile } of PROFILE_ITEMS) {
      let greenCount = 0;
      let orangeCount = 0;
      for (const venue of venues) {
        const band = calculateVenueScore(venue, profile, now).band;
        if (band === 'green') greenCount += 1;
        else if (band === 'orange') orangeCount += 1;
      }

      const topWeights = FEATURE_KEYS.map((key) => ({
        label: FEATURE_META[key].shortLabel,
        pct: Math.round(PROFILE_WEIGHTS[profile][key] * 100),
      }))
        .filter((item) => item.pct > 0)
        .sort((a, b) => b.pct - a.pct)
        .slice(0, 4);

      stats[profile] = { greenCount, orangeCount, topWeights };
    }

    return stats;
  }, [venues]);

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900 dark:bg-slate-950 dark:text-slate-100">
      <a
        href="#welcome-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[1200] focus:rounded-md focus:bg-stone-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Ana içeriğe atla
      </a>

      {/* Üst Başlık */}
      <header className="border-b border-stone-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900 sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-950">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-stone-900 dark:text-white">
                ERİŞTE
              </span>
              <span className="ml-2 hidden border-l border-stone-300 pl-2 text-xs text-stone-600 dark:border-slate-700 dark:text-slate-400 sm:inline">
                Eskişehir Erişilebilirlik Endeksi
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs tabular-nums text-stone-600 dark:text-slate-400 sm:inline">
              {venues.length} kayıtlı mekan
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Görünüm, sesli okuma ve erişilebilirlik ayarlarını aç"
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ayarlar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Ana İçerik */}
      <main
        id="welcome-main"
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-8 sm:px-8 sm:py-12"
      >
        <div className="grid grid-cols-1 gap-6 border-b border-stone-200 pb-8 dark:border-slate-800 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Dinamik Güven Skorlu Şehir Rehberi
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-950 dark:text-white sm:text-4xl">
              Mekanları kendi erişilebilirlik önceliklerinize göre değerlendirin.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-600 dark:text-slate-300">
              Tek tip &ldquo;engelliye uygun&rdquo; etiketi yerine; fiziksel,
              dokunsal ve sesli erişilebilirlik kriterlerini profilinize göre
              ağırlıklandıran ve veri güncelliğini takip eden açık şehir endeksi.
            </p>
          </div>

          {/* Mod Seçimi: Keşfet vs Saha Katkısı */}
          <div className="lg:col-span-5">
            <fieldset>
              <legend className="mb-2 text-xs font-semibold text-stone-700 dark:text-slate-300">
                1. Kullanım amacınızı seçin
              </legend>
              <div
                role="radiogroup"
                aria-label="Kullanım modu seçimi"
                className="grid grid-cols-2 gap-2 rounded-xl border border-stone-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={chosenMode === 'explore'}
                  onClick={() => setChosenMode('explore')}
                  className={`flex flex-col items-start rounded-lg px-3 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    chosenMode === 'explore'
                      ? 'bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-950'
                      : 'text-stone-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    Mekan Keşfet
                  </span>
                  <span
                    className={`mt-0.5 text-[11px] leading-snug ${
                      chosenMode === 'explore'
                        ? 'text-stone-300 dark:text-slate-700'
                        : 'text-stone-500 dark:text-slate-400'
                    }`}
                  >
                    Sade liste, harita ve sesli durum özeti
                  </span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={chosenMode === 'contribute'}
                  onClick={() => setChosenMode('contribute')}
                  className={`flex flex-col items-start rounded-lg px-3 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    chosenMode === 'contribute'
                      ? 'bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-950'
                      : 'text-stone-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Saha Katkısı Sağla
                  </span>
                  <span
                    className={`mt-0.5 text-[11px] leading-snug ${
                      chosenMode === 'contribute'
                        ? 'text-stone-300 dark:text-slate-700'
                        : 'text-stone-500 dark:text-slate-400'
                    }`}
                  >
                    Sensör ölçümü, teyit ve yeni mekan girişi
                  </span>
                </button>
              </div>
            </fieldset>
          </div>
        </div>

        {/* 2. Profil Seçim Kartları */}
        <section aria-labelledby="profile-heading" className="mt-7">
          <div className="mb-3 flex items-baseline justify-between">
            <h2
              id="profile-heading"
              className="text-xs font-semibold text-stone-700 dark:text-slate-300"
            >
              2. Erişilebilirlik profilinizi seçerek başlayın
            </h2>
            <span className="text-xs text-stone-500 dark:text-slate-400">
              Harita üzerinde profili istediğiniz an değiştirebilirsiniz
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PROFILE_ITEMS.map(({ id, icon: Icon }) => {
              const meta = PROFILE_META[id];
              const stat = profileStats[id];
              const isSelected = selectedProfile === id;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onStart(id, chosenMode)}
                  aria-label={`${meta.label} profili ile ${chosenMode === 'explore' ? 'mekan keşfetmeye' : 'saha katkısına'} başla. ${stat.greenCount} yüksek uyumlu mekan mevcut.`}
                  className={`group flex flex-col justify-between rounded-xl border bg-white p-4 text-left transition hover:border-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:bg-slate-900 dark:hover:border-slate-300 ${
                    isSelected
                      ? 'border-stone-900 dark:border-slate-300'
                      : 'border-stone-200 dark:border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-900 transition group-hover:border-stone-900 group-hover:bg-stone-900 group-hover:text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:group-hover:border-slate-100 dark:group-hover:bg-slate-100 dark:group-hover:text-slate-950">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <span className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                        {meta.focusSummary}
                      </span>
                    </div>

                    <h3 className="mt-3.5 text-base font-bold text-stone-950 dark:text-white">
                      {meta.label}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-slate-400">
                      {meta.description}.
                    </p>

                    {/* Yatay Ağırlık Satırları */}
                    <div
                      aria-hidden="true"
                      className="mt-4 space-y-1.5 border-t border-stone-100 pt-3 dark:border-slate-800"
                    >
                      {stat.topWeights.map((w) => (
                        <div
                          key={w.label}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="truncate text-stone-600 dark:text-slate-400">
                            {w.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <div className="h-1 w-12 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                              <div
                                className="h-full bg-stone-800 dark:bg-slate-300"
                                style={{ width: `${Math.min(100, w.pct * 3)}%` }}
                              />
                            </div>
                            <span className="w-7 text-right font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                              %{w.pct}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 dark:border-slate-800">
                    <span className="text-xs font-semibold tabular-nums text-emerald-800 dark:text-emerald-300">
                      {stat.greenCount} uygun • {stat.orangeCount} kısmi
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-xs font-bold text-stone-900 dark:text-white">
                      <span>{chosenMode === 'explore' ? 'Keşfet' : 'Başla'}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Metodoloji Özeti — Sade 3 Sütun Çizgili Düzen */}
        <section
          aria-label="Sistem ilkeleri"
          className="mt-10 grid grid-cols-1 gap-6 border-t border-stone-200 pt-6 text-xs text-stone-600 dark:border-slate-800 dark:text-slate-400 sm:grid-cols-3"
        >
          <div>
            <h3 className="font-bold text-stone-900 dark:text-slate-200">
              Çok Kriterli Puanlama (ÇKKV)
            </h3>
            <p className="mt-1 leading-relaxed">
              Rampa, taktil yüzey, sesli anons, engelsiz kapı, duyusal konfor ve
              opsiyonel Braille menü seçilen profile göre ağırlıklandırılır.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-stone-900 dark:text-slate-200">
              Zamanla Bozunma &amp; Veri Tazeliği
            </h3>
            <p className="mt-1 leading-relaxed">
              Kilitlenme veya arıza riski taşıyan olanakların güven katsayısı
              gün geçtikçe düşer; saha teyidiyle güncellenir.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-stone-900 dark:text-slate-200">
              Sesli &amp; Ekran Okuyucu Uyumlu
            </h3>
            <p className="mt-1 leading-relaxed">
              Haritaya bağımlı kalmadan tüm mekanları klavyeyle filtreleyebilir ve
              Türkçe sesli özet (TTS) özelliğiyle dinleyebilirsiniz.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-white px-4 py-3 text-[11px] text-stone-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <span>
            KVKK &amp; Şeffaflık: Kişisel veri toplanmaz; tercihler ve saha
            kayıtları yalnızca tarayıcınızda tutulur.
          </span>
          <button
            type="button"
            onClick={onOpenLegal}
            className="font-semibold text-stone-700 underline underline-offset-2 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white"
          >
            Yasal, KVKK &amp; Standartlar Beyanı
          </button>
        </div>
      </footer>
    </div>
  );
}
