import {
  ArrowDownUp,
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  FEATURE_META,
  PROFILE_META,
  SCORE_BAND_META,
  USER_PROFILES,
} from '../core/labels';
import {
  FEATURE_KEYS,
  TS9111_MAX_SLOPE_PERCENT,
  calculateVenueScore,
  getDaysSince,
} from '../core/scoring';
import type { UserProfile, Venue, VenueScoreResult } from '../core/types';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { type SyncStatus, isSeedVenue } from '../hooks/useVenues';

interface AdminDashboardProps {
  isOpen: boolean;
  venues: Venue[];
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  onRefresh: () => void;
  onClose: () => void;
  onInspectVenue: (venueId: string) => void;
  onEditVenue: (venueId: string) => void;
  onDeleteVenue: (venueId: string) => void;
  onStartAddVenue: () => void;
  onExportJson: () => string;
}

type SortKey =
  | 'name'
  | 'wheelchair'
  | 'vision'
  | 'stroller'
  | 'elderly'
  | 'confidence'
  | 'recent';

interface ComputedRow {
  venue: Venue;
  isSeed: boolean;
  scores: Record<UserProfile, VenueScoreResult>;
  avgConfidence: number;
  minDaysSince: number;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value).replace(/"/g, '""');
  return `"${str}"`;
}

export function AdminDashboard({
  isOpen,
  venues,
  syncStatus,
  lastSyncedAt,
  onRefresh,
  onClose,
  onInspectVenue,
  onEditVenue,
  onDeleteVenue,
  onStartAddVenue,
  onExportJson,
}: AdminDashboardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(containerRef, isOpen, onClose);

  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'seed' | 'community'>(
    'all',
  );
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [sortKey, setSortKey] = useState<SortKey>('wheelchair');
  const [sortAsc, setSortAsc] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const computedRows = useMemo<ComputedRow[]>(() => {
    const now = new Date();
    return venues.map((venue) => {
      const scores = {} as Record<UserProfile, VenueScoreResult>;
      let confSum = 0;

      for (const profile of USER_PROFILES) {
        const res = calculateVenueScore(venue, profile, now);
        scores[profile] = res;
        confSum += res.confidencePercent;
      }

      const minDaysSince = Math.min(
        ...FEATURE_KEYS.map((k) =>
          getDaysSince(venue.features[k].lastVerifiedAt, now),
        ),
      );

      return {
        venue,
        isSeed: isSeedVenue(venue.id),
        scores,
        avgConfidence: Math.round(confSum / USER_PROFILES.length),
        minDaysSince: Number.isFinite(minDaysSince)
          ? Math.floor(minDaysSince)
          : 999,
      };
    });
  }, [venues]);

  const districts = useMemo(
    () =>
      Array.from(new Set(venues.map((v) => v.district))).sort((a, b) =>
        a.localeCompare(b, 'tr'),
      ),
    [venues],
  );

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return computedRows
      .filter((row) => {
        if (sourceFilter === 'seed' && !row.isSeed) return false;
        if (sourceFilter === 'community' && row.isSeed) return false;
        if (districtFilter !== 'all' && row.venue.district !== districtFilter) {
          return false;
        }
        if (!q) return true;
        return (
          row.venue.name.toLowerCase().includes(q) ||
          row.venue.district.toLowerCase().includes(q) ||
          row.venue.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'name') {
          cmp = a.venue.name.localeCompare(b.venue.name, 'tr');
        } else if (sortKey === 'confidence') {
          cmp = a.avgConfidence - b.avgConfidence;
        } else if (sortKey === 'recent') {
          cmp = a.minDaysSince - b.minDaysSince;
        } else {
          cmp = a.scores[sortKey].score - b.scores[sortKey].score;
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [computedRows, districtFilter, query, sortAsc, sortKey, sourceFilter]);

  const analytics = useMemo(() => {
    const seedCount = computedRows.filter((r) => r.isSeed).length;
    const communityCount = computedRows.length - seedCount;

    const profileAverages = {} as Record<UserProfile, number>;
    for (const p of USER_PROFILES) {
      const total = computedRows.reduce((acc, r) => acc + r.scores[p].score, 0);
      profileAverages[p] = computedRows.length
        ? Math.round((total / computedRows.length) * 10) / 10
        : 0;
    }

    const avgConfidence = computedRows.length
      ? Math.round(
          computedRows.reduce((acc, r) => acc + r.avgConfidence, 0) /
            computedRows.length,
        )
      : 0;

    let totalVerifications = 0;
    let totalFeedbacks = 0;
    let rampTotal = 0;
    let rampCompliant = 0;
    let guideDogWelcome = 0;

    for (const { venue } of computedRows) {
      totalFeedbacks += venue.feedbacks?.length ?? 0;
      if (venue.guideDogPolicy === 'welcome') guideDogWelcome += 1;
      for (const k of FEATURE_KEYS) {
        totalVerifications += venue.features[k].verificationCount;
      }
      const ramp = venue.features.ramp;
      if (ramp.exists) {
        rampTotal += 1;
        if (
          typeof ramp.measuredSlopePercent === 'number'
            ? ramp.measuredSlopePercent <= TS9111_MAX_SLOPE_PERCENT
            : ramp.qualityScore >= 80
        ) {
          rampCompliant += 1;
        }
      }
    }

    const districtStats = districts
      .map((dist) => {
        const rows = computedRows.filter((r) => r.venue.district === dist);
        const avg =
          rows.reduce((acc, r) => {
            const pAvg =
              USER_PROFILES.reduce((s, p) => s + r.scores[p].score, 0) /
              USER_PROFILES.length;
            return acc + pAvg;
          }, 0) / (rows.length || 1);
        return {
          district: dist,
          count: rows.length,
          avgScore: Math.round(avg),
        };
      })
      .sort((a, b) => b.avgScore - a.avgScore);

    const missingFeatureRates = FEATURE_KEYS.map((key) => {
      const applicable = computedRows.filter(
        (r) => !r.venue.features[key].notApplicable,
      );
      const missingCount = applicable.filter(
        (r) => !r.venue.features[key].exists,
      ).length;
      return {
        key,
        label: FEATURE_META[key].shortLabel,
        missingCount,
        totalApplicable: applicable.length,
        missingPct: applicable.length
          ? Math.round((missingCount / applicable.length) * 100)
          : 0,
      };
    }).sort((a, b) => b.missingPct - a.missingPct);

    const decayBuckets = {
      fresh: computedRows.filter((r) => r.minDaysSince <= 15).length,
      moderate: computedRows.filter(
        (r) => r.minDaysSince > 15 && r.minDaysSince <= 60,
      ).length,
      stale: computedRows.filter((r) => r.minDaysSince > 60).length,
    };

    return {
      seedCount,
      communityCount,
      profileAverages,
      avgConfidence,
      totalVerifications,
      totalFeedbacks,
      rampTotal,
      rampCompliant,
      guideDogWelcome,
      districtStats,
      missingFeatureRates,
      decayBuckets,
    };
  }, [computedRows, districts]);

  if (!isOpen) {
    return null;
  }

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === 'name' || key === 'recent');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Mekan Adi',
      'Kaynak',
      'Kategori',
      'Semt',
      'Tekerlekli Sandalye',
      'Gorme Engelli',
      'Bebek Arabasi',
      'Yasli',
      'Veri Guveni (%)',
      'Rehber Kopek',
      'Rampa Egimi (%)',
      'En Guncel Teyit (Gun)',
    ];

    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...filteredRows.map((r) =>
        [
          r.venue.id,
          r.venue.name,
          r.isSeed ? 'Referans' : 'Topluluk',
          r.venue.category,
          r.venue.district,
          Math.round(r.scores.wheelchair.score),
          Math.round(r.scores.vision.score),
          Math.round(r.scores.stroller.score),
          Math.round(r.scores.elderly.score),
          r.avgConfidence,
          r.venue.guideDogPolicy ?? 'unknown',
          r.venue.features.ramp.exists
            ? (r.venue.features.ramp.measuredSlopePercent ?? '-')
            : 'Yok',
          r.minDaysSince,
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];

    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eriste-analiz-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eriste-tum-veriler-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-dashboard-title"
      className="fixed inset-0 z-[950] flex flex-col bg-stone-50 text-stone-900 dark:bg-slate-950 dark:text-slate-100"
    >
      <div
        ref={containerRef}
        tabIndex={-1}
        className="flex h-full flex-col overflow-hidden focus:outline-none"
      >
        {/* Üst Yönetim Çubuğu */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-950">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="admin-dashboard-title"
                className="text-base font-bold tracking-tight text-stone-950 dark:text-white"
              >
                ERİŞTE — Mekan Yönetim &amp; Şehir İstatistik Paneli
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-500 dark:text-slate-400">
                <span
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold ${
                    syncStatus === 'kv-live'
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-stone-100 text-stone-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Database className="h-3 w-3" aria-hidden="true" />
                  {syncStatus === 'kv-live'
                    ? 'Cloudflare KV Canlı Senkron'
                    : syncStatus === 'syncing'
                      ? 'Senkronize ediliyor...'
                      : 'Yerel Önbellek Modu'}
                </span>
                {lastSyncedAt && (
                  <span>
                    Son güncelleme:{' '}
                    {new Date(lastSyncedAt).toLocaleTimeString('tr-TR')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Yenile</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>CSV İndir</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartAddVenue();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-stone-800 dark:bg-slate-100 dark:text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Yeni Mekan</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Yönetim panelini kapat"
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kapat</span>
            </button>
          </div>
        </header>

        {/* Kaydırılabilir İçerik */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* KPI Şeridi */}
          <section
            aria-label="Özet metrikler"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                Toplam Mekan Envanteri
              </div>
              <div className="mt-1 text-2xl font-extrabold tabular-nums text-stone-950 dark:text-white">
                {venues.length}
              </div>
              <div className="mt-1 text-xs text-stone-600 dark:text-slate-400">
                {analytics.seedCount} Referans (salt okunur) •{' '}
                <strong className="text-stone-900 dark:text-slate-200">
                  {analytics.communityCount} Topluluk
                </strong>
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                4 Profil Ortalama Skorları
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-xs tabular-nums">
                {USER_PROFILES.map((p) => (
                  <div key={p} className="flex items-center justify-between">
                    <span className="text-stone-600 dark:text-slate-400">
                      {PROFILE_META[p].shortLabel}
                    </span>
                    <strong className="text-stone-950 dark:text-white">
                      {analytics.profileAverages[p]}
                    </strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                Veri Tazeliği &amp; Katılım
              </div>
              <div className="mt-1 text-2xl font-extrabold tabular-nums text-stone-950 dark:text-white">
                %{analytics.avgConfidence}
              </div>
              <div className="mt-1 text-xs text-stone-600 dark:text-slate-400">
                {analytics.totalVerifications} teyit • {analytics.totalFeedbacks}{' '}
                ziyaretçi yorumu
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                TS 9111 &amp; Rehber Köpek
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold tabular-nums text-stone-950 dark:text-white">
                  {analytics.rampCompliant}/{analytics.rampTotal}
                </span>
                <span className="text-xs text-stone-500 dark:text-slate-400">
                  uyumlu rampa
                </span>
              </div>
              <div className="mt-1 text-xs text-emerald-800 dark:text-emerald-300">
                {analytics.guideDogWelcome} mekan rehber köpek dostu
              </div>
            </div>
          </section>

          {/* Filtreler & 4 Profil Karşılaştırmalı Ana Tablo */}
          <section
            aria-label="Mekan skor karşılaştırma tablosu"
            className="rounded-xl border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 px-4 py-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-64">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Mekan, semt veya kategori ara..."
                    className="w-full rounded-lg border border-stone-300 bg-stone-50 py-1.5 pl-8 pr-3 text-xs text-stone-900 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <select
                  value={sourceFilter}
                  onChange={(e) =>
                    setSourceFilter(
                      e.target.value as 'all' | 'seed' | 'community',
                    )
                  }
                  aria-label="Veri kaynağına göre filtrele"
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="all">Tüm Kaynaklar ({venues.length})</option>
                  <option value="seed">
                    Referans ({analytics.seedCount})
                  </option>
                  <option value="community">
                    Topluluk ({analytics.communityCount})
                  </option>
                </select>

                <select
                  value={districtFilter}
                  onChange={(e) => setDistrictFilter(e.target.value)}
                  aria-label="Semte göre filtrele"
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="all">Tüm Semtler</option>
                  {districts.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
              </div>

              <span className="text-xs text-stone-500 dark:text-slate-400">
                {filteredRows.length} mekan listeleniyor
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                    <th className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-stone-950 dark:hover:text-white"
                      >
                        <span>Mekan</span>
                        <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5">Kaynak</th>
                    {USER_PROFILES.map((profile) => (
                      <th key={profile} className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => toggleSort(profile)}
                          className="inline-flex items-center gap-1 hover:text-stone-950 dark:hover:text-white"
                        >
                          <span>{PROFILE_META[profile].shortLabel}</span>
                          <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => toggleSort('confidence')}
                        className="inline-flex items-center gap-1 hover:text-stone-950 dark:hover:text-white"
                      >
                        <span>Güven</span>
                        <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => toggleSort('recent')}
                        className="inline-flex items-center gap-1 hover:text-stone-950 dark:hover:text-white"
                      >
                        <span>Tazelik</span>
                        <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 text-right">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-slate-800">
                  {filteredRows.map((row) => {
                    const isConfirming = confirmDeleteId === row.venue.id;
                    return (
                      <tr
                        key={row.venue.id}
                        className="transition hover:bg-stone-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-stone-950 dark:text-white">
                            {row.venue.name}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-slate-400">
                            {row.venue.category} • {row.venue.district}
                          </div>
                        </td>

                        <td className="px-3 py-2.5">
                          {row.isSeed ? (
                            <span className="inline-flex items-center gap-1 rounded border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                              Referans
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              <CheckCircle2
                                className="h-2.5 w-2.5"
                                aria-hidden="true"
                              />
                              Topluluk
                            </span>
                          )}
                        </td>

                        {USER_PROFILES.map((profile) => {
                          const res = row.scores[profile];
                          const bandMeta = SCORE_BAND_META[res.band];
                          return (
                            <td
                              key={profile}
                              className="px-3 py-2.5 text-center tabular-nums"
                            >
                              <span
                                className={`inline-block min-w-[38px] rounded border px-1.5 py-0.5 text-[11px] font-bold ${bandMeta.badgeClass}`}
                              >
                                {Math.round(res.score)}
                              </span>
                            </td>
                          );
                        })}

                        <td className="px-3 py-2.5 text-center font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                          %{row.avgConfidence}
                        </td>

                        <td className="px-3 py-2.5 text-center tabular-nums text-stone-600 dark:text-slate-400">
                          {row.minDaysSince === 0
                            ? 'Bugün'
                            : `${row.minDaysSince}g`}
                        </td>

                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onInspectVenue(row.venue.id)}
                              title="Haritada ve detay çekmecesinde aç"
                              className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              <ExternalLink
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>Aç</span>
                            </button>

                            {!row.isSeed && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onEditVenue(row.venue.id)}
                                  title="Mekanı düzenle"
                                  className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                >
                                  <Pencil
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                </button>

                                {isConfirming ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteVenue(row.venue.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="rounded bg-rose-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-800"
                                  >
                                    Sil?
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteId(row.venue.id)
                                    }
                                    title="Mekanı sil"
                                    className="inline-flex items-center rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-300"
                                  >
                                    <Trash2
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Meraklısına İstatistikler */}
          <section
            aria-label="Şehir erişilebilirlik istatistikleri"
            className="grid grid-cols-1 gap-4 lg:grid-cols-3"
          >
            {/* 1. Semt Bazlı Ortalamalar */}
            <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-slate-400">
                Semt Bazlı Ortalama Skorlar
              </h3>
              <div className="mt-3 space-y-2.5">
                {analytics.districtStats.map((item) => (
                  <div key={item.district} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-stone-800 dark:text-slate-200">
                        {item.district}{' '}
                        <span className="text-stone-400">({item.count})</span>
                      </span>
                      <strong className="tabular-nums text-stone-950 dark:text-white">
                        {item.avgScore}/100
                      </strong>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
                      <div
                        className="h-full bg-stone-800 dark:bg-slate-200"
                        style={{ width: `${item.avgScore}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Kriter Eksiklik Matrisi */}
            <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-slate-400">
                Şehir Geneli Kriter Eksiklik Oranı
              </h3>
              <div className="mt-3 space-y-2">
                {analytics.missingFeatureRates.slice(0, 6).map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate text-stone-700 dark:text-slate-300">
                      {item.label}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-rose-800 dark:text-rose-300">
                      %{item.missingPct} eksik ({item.missingCount}/
                      {item.totalApplicable})
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Temporal Decay Yaşlanma Dağılımı */}
            <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-slate-400">
                Zamanla Bozunma (Veri Tazeliği)
              </h3>
              <div className="mt-3 space-y-3 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 dark:border-emerald-800 dark:bg-emerald-950/40">
                  <span className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Taze Veri (&le; 15 gün)
                  </span>
                  <strong className="tabular-nums text-emerald-950 dark:text-white">
                    {analytics.decayBuckets.fresh} mekan
                  </strong>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 dark:border-amber-800 dark:bg-amber-950/40">
                  <span className="font-semibold text-amber-950 dark:text-amber-200">
                    Orta Yaş (16 – 60 gün)
                  </span>
                  <strong className="tabular-nums text-amber-950 dark:text-white">
                    {analytics.decayBuckets.moderate} mekan
                  </strong>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 dark:border-rose-800 dark:bg-rose-950/40">
                  <span className="font-semibold text-rose-900 dark:text-rose-200">
                    Eskimiş (&gt; 60 gün — teyit bekler)
                  </span>
                  <strong className="tabular-nums text-rose-950 dark:text-white">
                    {analytics.decayBuckets.stale} mekan
                  </strong>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
