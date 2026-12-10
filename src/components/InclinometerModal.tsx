import {
  AlertTriangle,
  Check,
  Compass,
  Lock,
  RotateCcw,
  Sliders,
  Smartphone,
  Target,
  X,
} from 'lucide-react';
import { useRef } from 'react';
import { TS9111_MAX_SLOPE_PERCENT } from '../core/scoring';
import { useDialogFocus } from '../hooks/useDialogFocus';
import {
  type OrientationMode,
  useInclinometer,
} from '../hooks/useInclinometer';

interface InclinometerModalProps {
  isOpen: boolean;
  initialSlopePercent: number;
  onClose: () => void;
  onConfirmSlope: (slopePercent: number) => void;
}

const ORIENTATION_MODES: Array<{
  id: OrientationMode;
  label: string;
  hint: string;
}> = [
  {
    id: 'flat',
    label: 'Yüz Üstü Yatır',
    hint: 'Telefonu ekranı yukarı bakacak şekilde rampa yüzeyine düz yatırın. Yön fark etmeksizin yüzey eğimini ölçer.',
  },
  {
    id: 'edge_landscape',
    label: 'Yatay Kenar',
    hint: 'Telefonun uzun yan kenarını rampa iniş/çıkış doğrultusuna paralel oturtun.',
  },
  {
    id: 'edge_portrait',
    label: 'Dik Tutuş',
    hint: 'Telefonun alt kısa kenarını rampa yüzeyine dik yerleştirin; düşey eksenden sapma açısı ölçülür.',
  },
];

export function InclinometerModal({
  isOpen,
  initialSlopePercent,
  onClose,
  onConfirmSlope,
}: InclinometerModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <InclinometerModalContent
      initialSlopePercent={initialSlopePercent}
      onClose={onClose}
      onConfirmSlope={onConfirmSlope}
    />
  );
}

function InclinometerModalContent({
  initialSlopePercent,
  onClose,
  onConfirmSlope,
}: Omit<InclinometerModalProps, 'isOpen'>) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(dialogRef, true, onClose);

  const inclinometer = useInclinometer(initialSlopePercent);
  const activeModeMeta = ORIENTATION_MODES.find(
    (m) => m.id === inclinometer.orientationMode,
  )!;

  const displayedSlope =
    inclinometer.captureState === 'locked' && inclinometer.lockedMeasurement
      ? inclinometer.lockedMeasurement.slopePercent
      : inclinometer.activeSlopePercent;

  const displayedAngle =
    inclinometer.captureState === 'locked' && inclinometer.lockedMeasurement
      ? inclinometer.lockedMeasurement.angleDegrees
      : inclinometer.activeAngleDegrees;

  const displayedQuality =
    inclinometer.captureState === 'locked' && inclinometer.lockedMeasurement
      ? inclinometer.lockedMeasurement.qualityScore
      : inclinometer.rampQualityScore;

  const isCompliant = displayedSlope <= TS9111_MAX_SLOPE_PERCENT;
  const visualAngleDeg = Math.min(20, displayedAngle);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inclinometer-modal-title"
      className="fixed inset-0 z-[1200] flex items-end justify-center bg-stone-950/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-stone-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 sm:rounded-xl"
      >
        {/* Başlık */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-950">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="inclinometer-modal-title"
                className="text-sm sm:text-base font-bold text-stone-950 dark:text-white"
              >
                Gelişmiş Rampa Eğim Ölçer
              </h2>
              <p className="text-[11px] text-stone-500 dark:text-slate-400">
                Çoklu tutuş modu, sıfır kalibrasyonu ve onaylı ölçüm kilidi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Eğim ölçer penceresini kapat"
            className="rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Gövde */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* 1. Demo Simülasyon Anahtarı */}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-stone-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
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
                  Masaüstü sunumları için eğimi elle ayarlayın
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Demo sensör simülasyonu"
              aria-checked={inclinometer.isSimulationMode}
              onClick={() => {
                inclinometer.resetCapture();
                inclinometer.setIsSimulationMode(
                  !inclinometer.isSimulationMode,
                );
              }}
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

          {/* 2. Telefon Tutuş Senaryosu */}
          <fieldset>
            <legend className="mb-1.5 text-xs font-bold text-stone-800 dark:text-slate-200">
              Telefon Yerleştirme / Tutuş Senaryosu
            </legend>
            <div className="grid grid-cols-3 gap-1.5">
              {ORIENTATION_MODES.map((m) => {
                const active = inclinometer.orientationMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      inclinometer.resetCapture();
                      inclinometer.setOrientationMode(m.id);
                    }}
                    className={`rounded-lg border px-2 py-2 text-center text-[11px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      active
                        ? 'border-stone-900 bg-stone-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-stone-600 dark:text-slate-400">
              {activeModeMeta.hint}
            </p>
          </fieldset>

          {/* 3. Canlı Görsel Su Terazisi & Açı Göstergesi */}
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                  {inclinometer.captureState === 'locked'
                    ? 'Kilitlenmiş Ölçüm'
                    : 'Anlık Okuma'}
                </div>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold tabular-nums text-stone-950 dark:text-white">
                    %{displayedSlope.toFixed(1)}
                  </span>
                  <span className="text-xs font-medium tabular-nums text-stone-500 dark:text-slate-400">
                    ({displayedAngle.toFixed(1)}°)
                  </span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                  Kalite Puanı
                </div>
                <div className="mt-0.5 text-2xl font-extrabold tabular-nums text-stone-950 dark:text-white">
                  {displayedQuality}
                  <span className="text-xs font-medium text-stone-500 dark:text-slate-400">
                    /100
                  </span>
                </div>
              </div>
            </div>

            {/* SVG Eğim Çizgisi Göstergesi */}
            <div
              aria-hidden="true"
              className="my-3 flex items-center justify-center rounded-lg border border-stone-200 bg-white py-3 dark:border-slate-700 dark:bg-slate-900"
            >
              <svg viewBox="0 0 220 74" className="h-16 w-52">
                {/* Yatay referans çizgisi */}
                <line
                  x1="15"
                  y1="56"
                  x2="205"
                  y2="56"
                  stroke="currentColor"
                  strokeOpacity="0.2"
                  strokeDasharray="4 3"
                  strokeWidth="1.5"
                />
                {/* TS 9111 %8 referans çizgisi (~4.6 deg) */}
                <line
                  x1="110"
                  y1="56"
                  x2="205"
                  y2="48"
                  stroke="#16a34a"
                  strokeOpacity="0.55"
                  strokeDasharray="3 2"
                  strokeWidth="1.5"
                />
                {/* Canlı rampa eğim çizgisi */}
                <g transform={`rotate(${-visualAngleDeg}, 110, 56)`}>
                  <line
                    x1="25"
                    y1="56"
                    x2="195"
                    y2="56"
                    stroke={
                      isCompliant
                        ? '#15803d'
                        : displayedSlope <= 12
                          ? '#d97706'
                          : '#b91c1c'
                    }
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <rect
                    x="92"
                    y="45"
                    width="36"
                    height="9"
                    rx="3"
                    fill="#1c1917"
                  />
                </g>
              </svg>
            </div>

            {/* TS 9111 Durum Bandı */}
            <div
              role="status"
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold ${
                isCompliant
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : displayedSlope <= 12
                    ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                    : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
              }`}
            >
              {isCompliant ? (
                <>
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    TS 9111 Uyumlu (≤%{TS9111_MAX_SLOPE_PERCENT})
                  </span>
                </>
              ) : displayedSlope <= 12 ? (
                <>
                  <AlertTriangle
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    TS 9111 Sınırı Aşıldı (&gt;%{TS9111_MAX_SLOPE_PERCENT}) — Orta
                    diklik
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>TS 9111 Kritik İhlal (&gt;%12) — Çok dik rampa</span>
                </>
              )}
            </div>
          </div>

          {/* 4. Sensör İzni / Simülasyon Slider / Kalibrasyon */}
          {inclinometer.isSimulationMode ? (
            <div className="space-y-1.5 rounded-lg border border-stone-200 p-3 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs font-semibold">
                <label htmlFor="adv-slope-slider">
                  Simüle Edilen Eğim (%0 – %20)
                </label>
                <span className="tabular-nums">
                  %{inclinometer.simulatedSlopePercent.toFixed(1)}
                </span>
              </div>
              <input
                id="adv-slope-slider"
                type="range"
                min={0}
                max={20}
                step={0.1}
                value={inclinometer.simulatedSlopePercent}
                onChange={(e) => {
                  inclinometer.resetCapture();
                  inclinometer.setSimulatedSlopePercent(Number(e.target.value));
                }}
                className="h-2 w-full cursor-pointer accent-stone-900 dark:accent-blue-500"
              />
            </div>
          ) : (
            <div className="space-y-2 rounded-lg border border-stone-200 p-3 text-xs dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-stone-800 dark:text-slate-200">
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                  {inclinometer.hasSensorReading
                    ? 'Cihaz sensörü aktif'
                    : 'Sensör sinyali bekleniyor'}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={inclinometer.calibrateZero}
                    disabled={!inclinometer.hasSensorReading}
                    title="Kılıf veya kamera çıkıntısını sıfırlamak için düz zeminde basın"
                    className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-800 transition hover:bg-stone-100 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Target className="h-3 w-3" aria-hidden="true" />
                    <span>Sıfır Kalibre Et</span>
                  </button>
                  {inclinometer.zeroOffsetDegrees !== 0 && (
                    <button
                      type="button"
                      onClick={inclinometer.clearCalibration}
                      className="rounded-md px-1.5 py-1 text-[11px] font-medium text-stone-500 underline hover:text-stone-900 dark:text-slate-400"
                    >
                      Sıfırla ({inclinometer.zeroOffsetDegrees.toFixed(1)}°)
                    </button>
                  )}
                </div>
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
            </div>
          )}

          {/* 5. Stabilizasyonlu Ölçüm Yakalama Sonucu */}
          {inclinometer.captureState === 'sampling' && (
            <div className="space-y-1.5 rounded-lg border border-stone-300 bg-stone-50 p-3 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Örnekler toplanıyor, telefonu sabit tutun...</span>
                <span className="tabular-nums">
                  %{inclinometer.captureProgress}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-700">
                <div
                  className="h-full bg-stone-900 transition-all dark:bg-blue-500"
                  style={{ width: `${inclinometer.captureProgress}%` }}
                />
              </div>
            </div>
          )}

          {inclinometer.captureState === 'locked' &&
            inclinometer.lockedMeasurement && (
              <div
                role="status"
                className={`rounded-lg border p-3 text-xs ${
                  inclinometer.lockedMeasurement.isStable
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    {inclinometer.lockedMeasurement.isStable
                      ? 'Onaylı Stabil Ölçüm Kilitlendi'
                      : 'Ölçüm Kilitlendi (Hafif Titreşim Algılandı)'}
                  </span>
                  <span className="tabular-nums">
                    {inclinometer.lockedMeasurement.sampleCount} örnek
                  </span>
                </div>
                <p className="mt-1 opacity-90">
                  Ortalama Eğim:{' '}
                  <strong>
                    %{inclinometer.lockedMeasurement.slopePercent.toFixed(1)}
                  </strong>{' '}
                  • Sapma Aralığı: ±
                  {inclinometer.lockedMeasurement.spreadPercent.toFixed(1)}%
                </p>
              </div>
            )}
        </div>

        {/* Alt Aksiyonlar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 px-5 py-3.5 dark:border-slate-800">
          {inclinometer.captureState === 'locked' &&
          inclinometer.lockedMeasurement ? (
            <>
              <button
                type="button"
                onClick={inclinometer.resetCapture}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tekrar Ölç</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onConfirmSlope(inclinometer.lockedMeasurement!.slopePercent);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-800"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Bu Ölçümü Onayla (%
                  {inclinometer.lockedMeasurement.slopePercent.toFixed(1)})
                </span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                İptal
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onConfirmSlope(inclinometer.activeSlopePercent);
                    onClose();
                  }}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Anlık Değeri Al
                </button>
                <button
                  type="button"
                  disabled={inclinometer.captureState === 'sampling'}
                  onClick={inclinometer.startGuidedCapture}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-stone-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ölçümü Sabitle &amp; Onayla</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
