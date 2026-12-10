import { Dog, MapPin, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  FEATURE_META,
  PROFILE_META,
  SCORE_BAND_META,
  VENUE_CATEGORIES,
} from '../core/labels';
import { FEATURE_KEYS, calculateVenueScore } from '../core/scoring';
import type { UserProfile, Venue, VenueScoreResult } from '../core/types';

interface ExplorePanelProps {
  venues: Venue[];
  selectedProfile: UserProfile;
  selectedVenueId: string | null;
  onSelectVenue: (venueId: string) => void;
}

type QuickFilter = 'all' | 'green_only' | 'guide_dog';
type SortMode = 'score' | 'confidence';

export function ExplorePanel({
  venues,
  selectedProfile,
  selectedVenueId,
  onSelectVenue,
}: ExplorePanelProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('score');

  const scoredList = useMemo(() => {
    const now = new Date();
    const q = query.trim().toLowerCase();

    return venues
      .map((venue) => ({
        venue,
        result: calculateVenueScore(venue, selectedProfile, now),
      }))
      .filter(({ venue, result }) => {
        if (categoryFilter !== 'all' && venue.category !== categoryFilter) {
          return false;
        }
        if (quickFilter === 'green_only' && result.band !== 'green') {
          return false;
        }
        if (quickFilter === 'guide_dog' && venue.guideDogPolicy !== 'welcome') {
          return false;
        }
        if (!q) {
          return true;
        }
        return (
          venue.name.toLowerCase().includes(q) ||
          venue.district.toLowerCase().includes(q) ||
          venue.category.toLowerCase().includes(q) ||
          venue.address.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortMode === 'confidence') {
          return (
            b.result.confidencePercent - a.result.confidencePercent ||
            b.result.score - a.result.score
          );
        }
        return (
          b.result.score - a.result.score ||
          b.result.confidencePercent - a.result.confidencePercent
        );
      });
  }, [categoryFilter, query, quickFilter, selectedProfile, sortMode, venues]);

  return (
    <section
      aria-label="Erişilebilir mekan listesi ve filtreler"
      className="flex h-full w-full flex-col border-r border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:w-[360px] lg:w-[390px] md:shrink-0"
    >
      {/* Arama ve Filtre Başlığı */}
      <div className="space-y-2.5 border-b border-stone-200 p-3.5 dark:border-slate-800">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Mekan adı, semt veya adres ara"
            placeholder="Mekan, semt veya kategori ara..."
            className="w-full rounded-lg border border-stone-300 bg-stone-50 py-2 pl-9 pr-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-400"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Mekan kategorisine göre filtrele"
            className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">Tüm Kategoriler</option>
            {VENUE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            aria-label="Sıralama ölçütü"
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="score">Skora Göre</option>
            <option value="confidence">Veri Güvenine Göre</option>
          </select>
        </div>

        {/* Hızlı Filtre Sekmeleri */}
        <div
          role="group"
          aria-label="Hızlı uygunluk filtreleri"
          className="flex flex-wrap gap-1.5"
        >
          {(
            [
              { id: 'all', label: 'Tümü' },
              { id: 'green_only', label: 'Yüksek Uyum (≥75)' },
              { id: 'guide_dog', label: 'Rehber Köpek Dostu' },
            ] as const
          ).map((tab) => {
            const active = quickFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setQuickFilter(tab.id)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'border-stone-900 bg-stone-900 text-white dark:border-slate-200 dark:bg-slate-100 dark:text-slate-950'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          aria-live="polite"
          className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400"
        >
          <span>
            {PROFILE_META[selectedProfile].label} için{' '}
            <strong className="font-semibold text-stone-800 dark:text-slate-200">
              {scoredList.length}
            </strong>{' '}
            mekan
          </span>
          <span>Detay için seçin</span>
        </div>
      </div>

      {/* Mekan Listesi */}
      <ul
        aria-label="Mekan sonuçları"
        className="flex-1 divide-y divide-stone-200 overflow-y-auto dark:divide-slate-800"
      >
        {scoredList.length === 0 ? (
          <li className="px-4 py-10 text-center text-xs text-stone-500 dark:text-slate-400">
            Arama ve filtre kriterlerinize uyan mekan bulunamadı.
          </li>
        ) : (
          scoredList.map(
            ({
              venue,
              result,
            }: {
              venue: Venue;
              result: VenueScoreResult;
            }) => {
              const isSelected = venue.id === selectedVenueId;
              const bandMeta = SCORE_BAND_META[result.band];
              const roundedScore = Math.round(result.score);
              const roundedConf = Math.round(result.confidencePercent);

              const availablePriorityLabels = FEATURE_KEYS.filter(
                (k) =>
                  result.breakdown[k].weight > 0 &&
                  !result.breakdown[k].notApplicable &&
                  result.breakdown[k].exists,
              )
                .sort(
                  (a, b) =>
                    result.breakdown[b].weight - result.breakdown[a].weight,
                )
                .slice(0, 3)
                .map((k) => FEATURE_META[k].shortLabel);

              return (
                <li key={venue.id}>
                  <button
                    type="button"
                    onClick={() => onSelectVenue(venue.id)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                      isSelected
                        ? 'bg-stone-100 dark:bg-slate-800/90'
                        : 'hover:bg-stone-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 dark:text-slate-400">
                        <span className="font-medium text-stone-700 dark:text-slate-300">
                          {venue.category}
                        </span>
                        <span aria-hidden="true">•</span>
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          {venue.district}
                        </span>
                        {venue.guideDogPolicy === 'welcome' && (
                          <span
                            title="Rehber Köpek Dostu"
                            className="inline-flex items-center gap-0.5 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.2 text-[10px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          >
                            <Dog className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>Rehber Köpek</span>
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 text-sm font-bold leading-snug text-stone-900 dark:text-slate-100">
                        {venue.name}
                      </div>

                      {availablePriorityLabels.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {availablePriorityLabels.map((lbl) => (
                            <span
                              key={lbl}
                              className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                              {lbl}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-1 text-[11px] text-rose-700 dark:text-rose-400">
                          Öncelikli erişim kriterleri eksik
                        </div>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-flex min-w-[44px] items-center justify-center rounded-md border px-2 py-1 text-sm font-bold tabular-nums ${bandMeta.badgeClass}`}
                      >
                        {roundedScore}
                      </span>
                      <div className="mt-1 text-[10px] font-medium tabular-nums text-stone-500 dark:text-slate-400">
                        %{roundedConf} güven
                      </div>
                    </div>
                  </button>
                </li>
              );
            },
          )
        )}
      </ul>
    </section>
  );
}
