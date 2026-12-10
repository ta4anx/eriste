import {
  AlertTriangle,
  Check,
  Compass,
  Maximize2,
  Minus,
  Sliders,
  Smartphone,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { ELEVATOR_LABEL_META, FEATURE_META } from '../core/labels';
import {
  TS9111_MAX_SLOPE_PERCENT,
  calculateElevatorQualityFromLabel,
  isFeatureOptional,
} from '../core/scoring';
import type { ElevatorLabel, FeatureKey, Venue } from '../core/types';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { useInclinometer } from '../hooks/useInclinometer';
import type { FeatureAuditUpdateInput } from '../hooks/useVenues';
import { InclinometerModal } from './InclinometerModal';

interface AuditModalProps {
  venue: Venue | null;
  feature: FeatureKey | null;
  onClose: () => void;
  onSave: (
    venueId: string,
    feature: FeatureKey,
    input: FeatureAuditUpdateInput,
  ) => void;
}

const ELEVATOR_OPTIONS: ElevatorLabel[] = ['green', 'blue', 'yellow', 'red'];

const QUALITY_PRESETS = [
  { label: 'Tam Standart', score: 95 },
  { label: 'Yeterli', score: 75 },
  { label: 'Kısıtlı', score: 45 },
  { label: 'Sorunlu', score: 15 },
];

export function AuditModal({
  venue,
  feature,
  onClose,
  onSave,
}: AuditModalProps) {
  if (!venue || !feature) {
    return null;
  }

  return (
    <AuditModalContent
      key={`${venue.id}-${feature}`}
      venue={venue}
      feature={feature}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

interface AuditModalContentProps {
  venue: Venue;
  feature: FeatureKey;
  onClose: () => void;
  onSave: (
    venueId: string,
    feature: FeatureKey,
    input: FeatureAuditUpdateInput,
  ) => void;
}

type AvailabilityChoice = 'exists' | 'missing' | 'na';

function AuditModalContent({
  venue,
  feature,
  onClose,
  onSave,
}: AuditModalContentProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(dialogRef, true, onClose);

  const currentAudit = venue.features[feature];
  const featureMeta = FEATURE_META[feature];
  const optional = isFeatureOptional(feature);

  const [availability, setAvailability] = useState<AvailabilityChoice>(() => {
    if (optional && currentAudit.notApplicable) return 'na';
    return currentAudit.exists ? 'exists' : 'missing';
  });

  const [qualityScore, setQualityScore] = useState<number>(
    currentAudit.exists ? currentAudit.qualityScore : 80,
  );
  const [elevatorLabel, setElevatorLabel] = useState<ElevatorLabel>(
    currentAudit.elevatorLabel ?? 'green',
  );

  const [isAdvInclinometerOpen, setIsAdvInclinometerOpen] = useState(false);

  const inclinometer = useInclinometer(
    currentAudit.measuredSlopePercent ?? 6.0,
  );

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    if (availability === 'na' && optional) {
      onSave(venue.id, feature, {
        exists: false,
        notApplicable: true,
        qualityScore: 0,
      });
      onClose();
      return;
    }

    if (availability === 'missing') {
      onSave(venue.id, feature, {
        exists: false,
        notApplicable: false,
        qualityScore: 0,
      });
      onClose();
      return;
    }

    if (feature === 'ramp') {
      onSave(venue.id, feature, {
        exists: true,
        measuredSlopePercent: inclinometer.activeSlopePercent,
      });
      onClose();
      return;
    }

    if (feature === 'elevator') {
      onSave(venue.id, feature, {
        exists: true,
        elevatorLabel,
      });
      onClose();
      return;
    }

    onSave(venue.id, feature, {
      exists: true,
      qualityScore,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-modal-title"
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
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-stone-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-xl"
      >
        {/* Başlık */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Saha Ölçümü &amp; Denetim
            </p>
            <h2
              id="audit-modal-title"
              className="mt-0.5 text-base sm:text-lg font-bold text-stone-950 dark:text-white"
            >
              {featureMeta.label}
            </h2>
            <p className="text-xs text-stone-600 dark:text-slate-400">
              {venue.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Denetim penceresini kapat"
            className="rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
        >
          <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-400">
            {featureMeta.description}
          </p>

          {/* Mevcudiyet Seçimi */}
          <fieldset>
            <legend className="text-xs font-bold text-stone-800 dark:text-slate-200">
              Mevcudiyet Durumu
            </legend>
            <div
              className={`mt-2 grid gap-2 ${
                optional ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'
              }`}
            >
              <button
                type="button"
                aria-pressed={availability === 'exists'}
                onClick={() => setAvailability('exists')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  availability === 'exists'
                    ? 'border-stone-900 bg-stone-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                    : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mevcut</span>
              </button>

              <button
                type="button"
                aria-pressed={availability === 'missing'}
                onClick={() => setAvailability('missing')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  availability === 'missing'
                    ? 'border-rose-800 bg-rose-800 text-white dark:border-rose-400 dark:bg-rose-900'
                    : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mevcut Değil</span>
              </button>

              {optional && (
                <button
                  type="button"
                  aria-pressed={availability === 'na'}
                  onClick={() => setAvailability('na')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    availability === 'na'
                      ? 'border-stone-700 bg-stone-200 text-stone-900 dark:border-slate-400 dark:bg-slate-700 dark:text-white'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kapsam Dışı</span>
                </button>
              )}
            </div>
          </fieldset>

          {/* Rampa Eğim Ölçer + Simülasyon */}
          {availability === 'exists' && feature === 'ramp' && (
            <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
              {/* Gelişmiş Yüzen Eğim Ölçer Başlatıcısı */}
              <button
                type="button"
                onClick={() => setIsAdvInclinometerOpen(true)}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-stone-900 bg-stone-900 px-3.5 py-2.5 text-left text-xs font-semibold text-white transition hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-200 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                <div>
                  <div className="font-bold">
                    Gelişmiş Eğim Ölçer (Yüzen Pencere)
                  </div>
                  <div className="text-[11px] opacity-80">
                    Yüz üstü / yatay / dik tutuş, sıfır kalibrasyonu ve onaylı
                    ölçüm kilidi
                  </div>
                </div>
                <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>

              <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center gap-2">
                  <Sliders
                    className="h-4 w-4 text-stone-700 dark:text-slate-300"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-xs font-bold text-stone-900 dark:text-slate-100">
                      Demo / Sensör Simülasyonu
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-slate-400">
                      Bilgisayarda eğimi (%0–%20) elle test edin
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Demo sensör simülasyonunu aç veya kapat"
                  aria-checked={inclinometer.isSimulationMode}
                  onClick={() =>
                    inclinometer.setIsSimulationMode(
                      !inclinometer.isSimulationMode,
                    )
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    inclinometer.isSimulationMode
                      ? 'bg-stone-900 dark:bg-blue-600'
                      : 'bg-stone-300 dark:bg-slate-600'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                      inclinometer.isSimulationMode
                        ? 'translate-x-5'
                        : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {!inclinometer.isSimulationMode ? (
                <div className="space-y-2 rounded-lg border border-stone-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-800 dark:text-slate-200">
                      <Smartphone
                        className="h-4 w-4 text-stone-500"
                        aria-hidden="true"
                      />
                      Cihaz Eğim Sensörü
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-slate-400">
                      {inclinometer.hasSensorReading
                        ? 'Canlı veri aktif'
                        : 'Sensör bekleniyor'}
                    </span>
                  </div>

                  {inclinometer.needsPermission && (
                    <button
                      type="button"
                      onClick={inclinometer.requestPermission}
                      className="w-full rounded-lg bg-stone-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-stone-800 dark:bg-slate-100 dark:text-slate-950"
                    >
                      iOS Hareket Sensörü İzni Ver
                    </button>
                  )}

                  {inclinometer.permissionState === 'denied' && (
                    <p className="rounded bg-rose-50 p-2 text-xs text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                      Sensör izni reddedildi. Yukarıdan Simülasyon Modunu
                      açarak ölçüm girebilirsiniz.
                    </p>
                  )}

                  {!inclinometer.hasSensorReading &&
                    inclinometer.permissionState !== 'denied' && (
                      <p className="text-xs leading-relaxed text-stone-600 dark:text-slate-400">
                        Telefonunuzu rampa yüzeyine paralel yerleştirin veya{' '}
                        <button
                          type="button"
                          onClick={() => inclinometer.setIsSimulationMode(true)}
                          className="font-bold text-stone-900 underline dark:text-white"
                        >
                          Simülasyon Moduna geçin
                        </button>
                        .
                      </p>
                    )}
                </div>
              ) : (
                <div className="space-y-2 rounded-lg border border-stone-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between text-xs font-bold text-stone-900 dark:text-slate-100">
                    <label htmlFor="slope-slider">Rampa Eğimi (%)</label>
                    <span className="tabular-nums">
                      %{inclinometer.simulatedSlopePercent.toFixed(1)}
                    </span>
                  </div>
                  <input
                    id="slope-slider"
                    type="range"
                    min={0}
                    max={20}
                    step={0.1}
                    value={inclinometer.simulatedSlopePercent}
                    onChange={(e) =>
                      inclinometer.setSimulatedSlopePercent(
                        Number(e.target.value),
                      )
                    }
                    className="h-2 w-full cursor-pointer accent-stone-900 dark:accent-blue-500"
                  />
                  <div className="flex justify-between text-[10px] font-medium text-stone-500 dark:text-slate-400">
                    <span>%0</span>
                    <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                      %8 (TS 9111)
                    </span>
                    <span>%12</span>
                    <span>%20</span>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-stone-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1 text-xs text-stone-500 dark:text-slate-400">
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ölçülen Eğim</span>
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-2">
                      <span className="text-2xl font-extrabold tabular-nums text-stone-950 dark:text-white">
                        %{inclinometer.activeSlopePercent.toFixed(1)}
                      </span>
                      <span className="text-xs tabular-nums text-stone-500 dark:text-slate-400">
                        ({inclinometer.activeAngleDegrees.toFixed(1)}°)
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-stone-500 dark:text-slate-400">
                      Kalite Puanı
                    </div>
                    <div className="text-2xl font-extrabold tabular-nums text-stone-950 dark:text-white">
                      {inclinometer.rampQualityScore}
                    </div>
                  </div>
                </div>

                <div
                  role="status"
                  className={`mt-3 flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold ${
                    inclinometer.isTS9111Compliant
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                      : inclinometer.activeSlopePercent <= 12
                        ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                        : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                  }`}
                >
                  {inclinometer.isTS9111Compliant ? (
                    <>
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        TS 9111 Uyumlu (≤%{TS9111_MAX_SLOPE_PERCENT}): Bağımsız
                        geçiş için uygun.
                      </span>
                    </>
                  ) : inclinometer.activeSlopePercent <= 12 ? (
                    <>
                      <AlertTriangle
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        TS 9111 Üzeri (&gt;%{TS9111_MAX_SLOPE_PERCENT}): Orta
                        diklik, refakat gerektirebilir.
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        TS 9111 Kritik İhlal (&gt;%12): Güvensiz rampa eğimi.
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Asansör Etiket Seçici */}
          {availability === 'exists' && feature === 'elevator' && (
            <fieldset className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
              <legend className="text-xs font-bold text-stone-800 dark:text-slate-200">
                Asansör Periyodik Kontrol Etiketi
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ELEVATOR_OPTIONS.map((labelKey) => {
                  const meta = ELEVATOR_LABEL_META[labelKey];
                  const isSelected = elevatorLabel === labelKey;
                  const score = calculateElevatorQualityFromLabel(labelKey);

                  return (
                    <button
                      key={labelKey}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setElevatorLabel(labelKey)}
                      className={`flex flex-col items-start rounded-lg border p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isSelected
                          ? 'border-stone-900 bg-white ring-1 ring-stone-900 dark:border-slate-200 dark:bg-slate-900 dark:ring-slate-200'
                          : 'border-stone-200 bg-white hover:border-stone-400 dark:border-slate-700 dark:bg-slate-900'
                      }`}
                    >
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="mt-1.5 text-xs tabular-nums text-stone-600 dark:text-slate-400">
                        Kalite Puanı: <strong>{score}/100</strong>
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {/* Diğer Kriterler Kalite Derecesi */}
          {availability === 'exists' &&
            feature !== 'ramp' &&
            feature !== 'elevator' && (
              <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-800 dark:text-slate-200">
                    Uygulama Kalitesi &amp; Erişilebilirlik Düzeyi
                  </span>
                  <span className="text-base font-bold tabular-nums text-stone-950 dark:text-white">
                    {qualityScore}/100
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {QUALITY_PRESETS.map((preset) => (
                    <button
                      key={preset.score}
                      type="button"
                      aria-pressed={qualityScore === preset.score}
                      onClick={() => setQualityScore(preset.score)}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        qualityScore === preset.score
                          ? 'border-stone-900 bg-stone-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                          : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      <div>{preset.label}</div>
                      <div className="text-[11px] opacity-80">
                        {preset.score} puan
                      </div>
                    </button>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="quality-slider"
                    className="mb-1 block text-xs font-medium text-stone-600 dark:text-slate-400"
                  >
                    Hassas Puan Ayarı (0 – 100)
                  </label>
                  <input
                    id="quality-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={qualityScore}
                    onChange={(e) => setQualityScore(Number(e.target.value))}
                    className="h-2 w-full cursor-pointer accent-stone-900 dark:accent-blue-500"
                  />
                </div>
              </div>
            )}

          {/* Alt Butonlar */}
          <div className="flex items-center justify-end gap-2 border-t border-stone-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              İptal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-stone-900 px-5 py-2 text-xs font-bold text-white transition hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              Denetimi Kaydet
            </button>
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
