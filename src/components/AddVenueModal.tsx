import {
  Compass,
  Crosshair,
  MapPin,
  Maximize2,
  Navigation,
  Sliders,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  ELEVATOR_LABEL_META,
  ESKISEHIR_DISTRICTS,
  FEATURE_META,
  PROFILE_META,
  SCORE_BAND_META,
  VENUE_CATEGORIES,
} from '../core/labels';
import {
  FEATURE_KEYS,
  TS9111_MAX_SLOPE_PERCENT,
  calculateElevatorQualityFromLabel,
  calculateRampQualityFromSlope,
  calculateVenueScore,
  isFeatureOptional,
} from '../core/scoring';
import type {
  ElevatorLabel,
  FeatureAudit,
  FeatureKey,
  GuideDogPolicy,
  UserProfile,
  Venue,
} from '../core/types';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { useInclinometer } from '../hooks/useInclinometer';
import {
  type CreateVenueInput,
  type FeatureAuditUpdateInput,
  buildFeatureAudit,
} from '../hooks/useVenues';
import { InclinometerModal } from './InclinometerModal';

interface AddVenueModalProps {
  isOpen: boolean;
  coordinates: { lat: number; lng: number } | null;
  selectedProfile: UserProfile;
  onRepickLocation: () => void;
  onUseCurrentLocation: (coords: { lat: number; lng: number }) => void;
  onClose: () => void;
  onCreate: (input: CreateVenueInput) => void;
}

const ELEVATOR_LABELS: ElevatorLabel[] = ['green', 'blue', 'yellow', 'red'];

const QUALITY_LEVELS = [
  { label: 'Tam', score: 95 },
  { label: 'İyi', score: 80 },
  { label: 'Orta', score: 60 },
  { label: 'Kısıtlı', score: 35 },
];

export function AddVenueModal({
  isOpen,
  coordinates,
  selectedProfile,
  onRepickLocation,
  onUseCurrentLocation,
  onClose,
  onCreate,
}: AddVenueModalProps) {
  if (!isOpen || !coordinates) {
    return null;
  }

  return (
    <AddVenueModalContent
      key={`${coordinates.lat}-${coordinates.lng}`}
      coordinates={coordinates}
      selectedProfile={selectedProfile}
      onRepickLocation={onRepickLocation}
      onUseCurrentLocation={onUseCurrentLocation}
      onClose={onClose}
      onCreate={onCreate}
    />
  );
}

interface AddVenueModalContentProps {
  coordinates: { lat: number; lng: number };
  selectedProfile: UserProfile;
  onRepickLocation: () => void;
  onUseCurrentLocation: (coords: { lat: number; lng: number }) => void;
  onClose: () => void;
  onCreate: (input: CreateVenueInput) => void;
}

function AddVenueModalContent({
  coordinates,
  selectedProfile,
  onRepickLocation,
  onUseCurrentLocation,
  onClose,
  onCreate,
}: AddVenueModalContentProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(dialogRef, true, onClose);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Kafe');
  const [district, setDistrict] = useState('Adalar');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [guideDogPolicy, setGuideDogPolicy] =
    useState<GuideDogPolicy>('unknown');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const [featureInputs, setFeatureInputs] = useState<
    Record<FeatureKey, FeatureAuditUpdateInput>
  >({
    ramp: { exists: true, measuredSlopePercent: 6.0 },
    accessible_entrance: { exists: true, qualityScore: 85 },
    accessible_wc: { exists: true, qualityScore: 80 },
    elevator: { exists: false, elevatorLabel: 'green' },
    tactile_paving: { exists: false, qualityScore: 80 },
    audio_guidance: { exists: false, qualityScore: 80 },
    braille_menu: { exists: false, qualityScore: 80 },
    quiet_sensory: { exists: true, qualityScore: 80 },
    baby_care: { exists: false, qualityScore: 80 },
    seating_space: { exists: true, qualityScore: 80 },
  });

  const [isAdvInclinometerOpen, setIsAdvInclinometerOpen] = useState(false);

  const inclinometer = useInclinometer(
    featureInputs.ramp.measuredSlopePercent ?? 6.0,
  );

  const effectiveFeatures = useMemo(() => {
    const nowIso = new Date().toISOString();
    const result = {} as Record<FeatureKey, FeatureAudit>;
    for (const key of FEATURE_KEYS) {
      const input: FeatureAuditUpdateInput =
        key === 'ramp' && featureInputs.ramp.exists
          ? {
              exists: true,
              measuredSlopePercent: inclinometer.activeSlopePercent,
            }
          : featureInputs[key];
      result[key] = buildFeatureAudit(key, input, nowIso, 1);
    }
    return result;
  }, [featureInputs, inclinometer.activeSlopePercent]);

  const previewScore = useMemo(() => {
    const draftVenue: Venue = {
      id: 'draft-preview',
      name: name.trim() || 'Yeni Mekan',
      category,
      district,
      address: address.trim() || 'Eskişehir',
      lat: coordinates.lat,
      lng: coordinates.lng,
      features: effectiveFeatures,
    };
    return calculateVenueScore(draftVenue, selectedProfile, new Date());
  }, [
    address,
    category,
    coordinates.lat,
    coordinates.lng,
    district,
    effectiveFeatures,
    name,
    selectedProfile,
  ]);

  const previewBandMeta = SCORE_BAND_META[previewScore.band];

  const handleRequestGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Tarayıcınız konum servisini desteklemiyor.');
      return;
    }
    setGpsStatus('Konum alınıyor...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsStatus(null);
        onUseCurrentLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setGpsStatus(
          'Konum izni alınamadı; harita üzerinden konum seçebilirsiniz.',
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const setFeatureAvailability = (
    feature: FeatureKey,
    mode: 'exists' | 'missing' | 'na',
  ) => {
    setFeatureInputs((prev) => ({
      ...prev,
      [feature]: {
        ...prev[feature],
        exists: mode === 'exists',
        notApplicable: mode === 'na',
      },
    }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Lütfen mekan adını girin.');
      return;
    }

    onCreate({
      name: name.trim(),
      category,
      district,
      address: address.trim() || `${district}, Eskişehir`,
      lat: coordinates.lat,
      lng: coordinates.lng,
      guideDogPolicy,
      notes: notes.trim() || undefined,
      features: {
        ...featureInputs,
        ramp: featureInputs.ramp.exists
          ? {
              exists: true,
              measuredSlopePercent: inclinometer.activeSlopePercent,
            }
          : { exists: false, qualityScore: 0 },
      },
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-venue-title"
      className="fixed inset-0 z-[1000] flex items-end justify-center bg-stone-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-stone-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl"
      >
        {/* Başlık */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Yeni Saha Kaydı
            </p>
            <h2
              id="add-venue-title"
              className="mt-0.5 text-base sm:text-lg font-bold text-stone-950 dark:text-white"
            >
              Yeni Mekan &amp; Erişilebilirlik Verisi Ekle
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Yeni mekan penceresini kapat"
            className="rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto px-5 py-4"
        >
          {/* Seçilen Konum */}
          <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <MapPin
                  className="h-4 w-4 shrink-0 text-stone-600 dark:text-slate-400"
                  aria-hidden="true"
                />
                <div>
                  <span className="font-semibold text-stone-900 dark:text-slate-100">
                    Koordinat:{' '}
                  </span>
                  <span className="font-mono text-stone-600 dark:text-slate-300">
                    {coordinates.lat.toFixed(5)}, {coordinates.lng.toFixed(5)}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleRequestGps}
                  className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Navigation className="h-3 w-3" aria-hidden="true" />
                  <span>GPS Konumum</span>
                </button>
                <button
                  type="button"
                  onClick={onRepickLocation}
                  className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Crosshair className="h-3 w-3" aria-hidden="true" />
                  <span>Haritadan Değiştir</span>
                </button>
              </div>
            </div>
            {gpsStatus && (
              <p className="mt-1.5 text-[11px] text-stone-600 dark:text-slate-300">
                {gpsStatus}
              </p>
            )}
          </div>

          {/* Mekan Bilgileri */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="venue-name-input"
                className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
              >
                Mekan Adı *
              </label>
              <input
                id="venue-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Örn: Porsuk Kıyı Kafe veya Odunpazarı Halk Kütüphanesi"
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="venue-category-select"
                className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
              >
                Kategori
              </label>
              <select
                id="venue-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {VENUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="venue-district-select"
                className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
              >
                Bölge / Semt
              </label>
              <select
                id="venue-district-select"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {ESKISEHIR_DISTRICTS.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="venue-address-input"
                className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
              >
                Açık Adres
              </label>
              <input
                id="venue-address-input"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Cadde, sokak, kapı no..."
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="venue-guidedog-select"
                className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
              >
                Rehber Köpek Politikası
              </label>
              <select
                id="venue-guidedog-select"
                value={guideDogPolicy}
                onChange={(e) =>
                  setGuideDogPolicy(e.target.value as GuideDogPolicy)
                }
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="unknown">Henüz Bilinmiyor</option>
                <option value="welcome">Rehber Köpek Dostu (Kabul Ediliyor)</option>
                <option value="restricted">Kısıtlı / Sorun Bildirildi</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="venue-notes-input"
                className="mb-1 block text-xs font-semibold text-stone-800 dark:text-slate-200"
              >
                Saha Gözlem Notu (Opsiyonel)
              </label>
              <input
                id="venue-notes-input"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Örn: Girişte çağrı zili var, asansör sesli anonsu Türkçe."
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Kriterler */}
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between border-b border-stone-200 pb-1.5 dark:border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-slate-300">
                Erişilebilirlik Kriterleri ({FEATURE_KEYS.length})
              </h3>
              <span className="text-[11px] text-stone-500 dark:text-slate-400">
                Fiziksel, görme ve duyusal ölçekler
              </span>
            </div>

            <div className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white px-3.5 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {FEATURE_KEYS.map((key) => {
                const meta = FEATURE_META[key];
                const state = featureInputs[key];
                const optional = isFeatureOptional(key);
                const currentMode =
                  optional && state.notApplicable
                    ? 'na'
                    : state.exists
                      ? 'exists'
                      : 'missing';

                return (
                  <div key={key} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-slate-100">
                            {meta.label}
                          </span>
                          {optional && (
                            <span className="rounded border border-stone-200 px-1.5 py-0.2 text-[10px] text-stone-500 dark:border-slate-700 dark:text-slate-400">
                              Opsiyonel
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-slate-400">
                          {meta.description}
                        </p>
                      </div>

                      <div className="inline-flex rounded-lg border border-stone-300 bg-stone-50 p-0.5 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-800">
                        <button
                          type="button"
                          aria-pressed={currentMode === 'exists'}
                          onClick={() => setFeatureAvailability(key, 'exists')}
                          className={`rounded-md px-2.5 py-1 transition ${
                            currentMode === 'exists'
                              ? 'bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-950'
                              : 'text-stone-700 hover:bg-stone-200/60 dark:text-slate-300'
                          }`}
                        >
                          Var
                        </button>
                        <button
                          type="button"
                          aria-pressed={currentMode === 'missing'}
                          onClick={() => setFeatureAvailability(key, 'missing')}
                          className={`rounded-md px-2.5 py-1 transition ${
                            currentMode === 'missing'
                              ? 'bg-rose-800 text-white'
                              : 'text-stone-700 hover:bg-stone-200/60 dark:text-slate-300'
                          }`}
                        >
                          Yok
                        </button>
                        {optional && (
                          <button
                            type="button"
                            aria-pressed={currentMode === 'na'}
                            onClick={() => setFeatureAvailability(key, 'na')}
                            className={`rounded-md px-2 py-1 transition ${
                              currentMode === 'na'
                                ? 'bg-stone-300 text-stone-950 dark:bg-slate-600 dark:text-white'
                                : 'text-stone-700 hover:bg-stone-200/60 dark:text-slate-300'
                            }`}
                          >
                            Geçersiz
                          </button>
                        )}
                      </div>
                    </div>

                    {currentMode === 'exists' && key === 'ramp' && (
                      <div className="mt-2.5 space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/60">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-stone-800 dark:text-slate-200">
                            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                            Eğim: %{inclinometer.activeSlopePercent.toFixed(1)} •
                            Puan:{' '}
                            {calculateRampQualityFromSlope(
                              inclinometer.activeSlopePercent,
                            )}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setIsAdvInclinometerOpen(true)}
                              className="inline-flex items-center gap-1 rounded bg-stone-900 px-2 py-0.5 text-[11px] font-semibold text-white dark:bg-slate-100 dark:text-slate-950"
                            >
                              <Maximize2 className="h-3 w-3" aria-hidden="true" />
                              <span>Sensörle Ölç</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                inclinometer.setIsSimulationMode(
                                  !inclinometer.isSimulationMode,
                                )
                              }
                              className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            >
                              <Sliders className="h-3 w-3" aria-hidden="true" />
                              <span>
                                {inclinometer.isSimulationMode
                                  ? 'Sensör Modu'
                                  : 'Elle Ayarla'}
                              </span>
                            </button>
                          </div>
                        </div>

                        <input
                          type="range"
                          aria-label="Yeni mekan rampa eğimi yüzdesi"
                          min={0}
                          max={20}
                          step={0.1}
                          value={inclinometer.simulatedSlopePercent}
                          onChange={(e) => {
                            inclinometer.setIsSimulationMode(true);
                            inclinometer.setSimulatedSlopePercent(
                              Number(e.target.value),
                            );
                          }}
                          className="h-1.5 w-full cursor-pointer accent-stone-900 dark:accent-blue-500"
                        />

                        <div className="text-[11px] font-medium">
                          {inclinometer.activeSlopePercent <=
                          TS9111_MAX_SLOPE_PERCENT ? (
                            <span className="text-emerald-800 dark:text-emerald-300">
                              TS 9111 Uyumlu (≤%8)
                            </span>
                          ) : (
                            <span className="text-rose-800 dark:text-rose-300">
                              TS 9111 Sınırı Üzerinde (&gt;%8)
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {currentMode === 'exists' && key === 'elevator' && (
                      <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {ELEVATOR_LABELS.map((labelKey) => {
                          const labelMeta = ELEVATOR_LABEL_META[labelKey];
                          const selected =
                            (state.elevatorLabel ?? 'green') === labelKey;
                          return (
                            <button
                              key={labelKey}
                              type="button"
                              aria-pressed={selected}
                              onClick={() =>
                                setFeatureInputs((prev) => ({
                                  ...prev,
                                  elevator: {
                                    ...prev.elevator,
                                    elevatorLabel: labelKey,
                                  },
                                }))
                              }
                              className={`rounded-md border px-2 py-1.5 text-left text-[11px] font-semibold transition ${
                                selected
                                  ? 'border-stone-900 bg-stone-100 dark:border-slate-200 dark:bg-slate-800'
                                  : 'border-stone-200 bg-white text-stone-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                              }`}
                            >
                              <div className="truncate">
                                {labelMeta.label.split(' ')[0]} Etiket
                              </div>
                              <div className="text-[10px] tabular-nums text-stone-500 dark:text-slate-400">
                                {calculateElevatorQualityFromLabel(labelKey)} puan
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {currentMode === 'exists' &&
                      key !== 'ramp' &&
                      key !== 'elevator' && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {QUALITY_LEVELS.map((level) => {
                            const selected =
                              (state.qualityScore ?? 80) === level.score;
                            return (
                              <button
                                key={level.score}
                                type="button"
                                aria-pressed={selected}
                                onClick={() =>
                                  setFeatureInputs((prev) => ({
                                    ...prev,
                                    [key]: {
                                      ...prev[key],
                                      qualityScore: level.score,
                                    },
                                  }))
                                }
                                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                                  selected
                                    ? 'border-stone-900 bg-stone-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {level.label} ({level.score})
                              </button>
                            );
                          })}
                        </div>
                      )}
                  </div>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
            >
              {errorMsg}
            </p>
          )}

          {/* Önizleme + Kaydet */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-3 dark:border-slate-800">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold tabular-nums ${previewBandMeta.badgeClass}`}
            >
              {PROFILE_META[selectedProfile].shortLabel} Önizleme Skoru:{' '}
              {Math.round(previewScore.score)}/100
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                İptal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-stone-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-slate-100 dark:text-slate-950"
              >
                Mekanı Kaydet
              </button>
            </div>
          </div>
        </form>
      </div>
      <InclinometerModal
        isOpen={isAdvInclinometerOpen}
        initialSlopePercent={inclinometer.activeSlopePercent}
        onClose={() => setIsAdvInclinometerOpen(false)}
        onConfirmSlope={(slope) => {
          inclinometer.setIsSimulationMode(true);
          inclinometer.setSimulatedSlopePercent(slope);
        }}
      />
    </div>
  );
}
