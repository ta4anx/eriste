import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Dog,
  Lock,
  MapPin,
  MessageSquarePlus,
  Minus,
  Pencil,
  Square,
  Trash2,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ELEVATOR_LABEL_META,
  FEATURE_META,
  GUIDE_DOG_META,
  PROFILE_META,
  SCORE_BAND_META,
} from '../core/labels';
import {
  FEATURE_KEYS,
  TS9111_MAX_SLOPE_PERCENT,
  calculateVenueScore,
  getVenueImprovements,
} from '../core/scoring';
import type {
  AppMode,
  FeatureKey,
  UserProfile,
  Venue,
} from '../core/types';
import { buildVenueSpeechSummary, useSpeech } from '../hooks/useSpeech';
import { type AddFeedbackInput, isSeedVenue } from '../hooks/useVenues';

interface VenueDrawerProps {
  venue: Venue | null;
  selectedProfile: UserProfile;
  mode: AppMode;
  autoReadVenue?: boolean;
  onClose: () => void;
  onConfirmFeature: (venueId: string, feature: FeatureKey) => void;
  onOpenAudit?: (venueId: string, feature: FeatureKey) => void;
  onEditVenue?: (venueId: string) => void;
  onDeleteVenue?: (venueId: string) => void;
  onAddFeedback?: (venueId: string, input: AddFeedbackInput) => void;
  onAnnounce?: (message: string) => void;
}

function formatDaysAgo(days: number): string {
  const rounded = Math.floor(days);
  if (rounded <= 0) return 'Bugün doğrulandı';
  if (rounded === 1) return '1 gün önce';
  return `${rounded} gün önce`;
}

function getImprovementDescription(
  feature: FeatureKey,
  reason: 'missing' | 'low_quality' | 'stale_data',
): string {
  const meta = FEATURE_META[feature];
  if (reason === 'missing') return meta.improvementMissing;
  if (reason === 'low_quality') return meta.improvementLowQuality;
  return meta.improvementStale;
}

export function VenueDrawer({
  venue,
  selectedProfile,
  mode,
  autoReadVenue = false,
  onClose,
  onConfirmFeature,
  onOpenAudit,
  onEditVenue,
  onDeleteVenue,
  onAddFeedback,
  onAnnounce,
}: VenueDrawerProps) {
  const [justConfirmedKey, setJustConfirmedKey] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [showSecondaryFeatures, setShowSecondaryFeatures] = useState(false);
  const [isFeedbackFormOpen, setIsFeedbackFormOpen] = useState(false);
  const [feedbackAuthor, setFeedbackAuthor] = useState('');
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackGuideDog, setFeedbackGuideDog] = useState<
    'unspecified' | 'yes' | 'no'
  >('unspecified');

  const speech = useSpeech();
  const lastAutoReadKeyRef = useRef<string | null>(null);

  const scoreResult = useMemo(() => {
    if (!venue) return null;
    return calculateVenueScore(venue, selectedProfile, new Date());
  }, [venue, selectedProfile]);

  const improvements = useMemo(() => {
    if (!venue) return [];
    return getVenueImprovements(venue, selectedProfile, new Date());
  }, [venue, selectedProfile]);

  const speechText = useMemo(() => {
    if (!venue || !scoreResult) return '';
    return buildVenueSpeechSummary(venue, selectedProfile, scoreResult);
  }, [venue, selectedProfile, scoreResult]);

  useEffect(() => {
    setConfirmingDelete(false);
    setIsFeedbackFormOpen(false);
    speech.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venue?.id]);

  useEffect(() => {
    if (!autoReadVenue || !venue || !speechText) {
      return;
    }
    const readKey = `${venue.id}:${selectedProfile}`;
    if (lastAutoReadKeyRef.current === readKey) {
      return;
    }
    lastAutoReadKeyRef.current = readKey;
    speech.speak(speechText);
  }, [autoReadVenue, selectedProfile, speech, speechText, venue]);

  if (!venue || !scoreResult) {
    return null;
  }

  const bandMeta = SCORE_BAND_META[scoreResult.band];
  const profileMeta = PROFILE_META[selectedProfile];
  const roundedScore = Math.round(scoreResult.score);
  const roundedConfidence = Math.round(scoreResult.confidencePercent);
  const guideDogPolicy = venue.guideDogPolicy ?? 'unknown';
  const guideDogMeta = GUIDE_DOG_META[guideDogPolicy];
  const isReadOnlySeed = isSeedVenue(venue.id);

  const primaryFeatures = FEATURE_KEYS.filter(
    (k) => scoreResult.breakdown[k].baseWeight > 0,
  ).sort(
    (a, b) =>
      scoreResult.breakdown[b].baseWeight - scoreResult.breakdown[a].baseWeight,
  );

  const secondaryFeatures = FEATURE_KEYS.filter(
    (k) => scoreResult.breakdown[k].baseWeight === 0,
  );

  const handleConfirm = (feature: FeatureKey) => {
    onConfirmFeature(venue.id, feature);
    const token = `${venue.id}:${feature}`;
    setJustConfirmedKey(token);
    onAnnounce?.(`${FEATURE_META[feature].label} aktif olarak teyit edildi.`);
    window.setTimeout(() => {
      setJustConfirmedKey((curr) => (curr === token ? null : curr));
    }, 1800);
  };

  const handleSubmitFeedback = (event: React.FormEvent) => {
    event.preventDefault();
    if (!feedbackComment.trim() || !onAddFeedback) {
      return;
    }
    onAddFeedback(venue.id, {
      authorLabel:
        feedbackAuthor.trim() || `${profileMeta.shortLabel} Ziyaretçisi`,
      profile: selectedProfile,
      guideDogFriendly:
        feedbackGuideDog === 'yes'
          ? true
          : feedbackGuideDog === 'no'
            ? false
            : undefined,
      comment: feedbackComment.trim(),
    });
    setFeedbackAuthor('');
    setFeedbackComment('');
    setFeedbackGuideDog('unspecified');
    setIsFeedbackFormOpen(false);
    onAnnounce?.('Ziyaretçi geri bildiriminiz kaydedildi.');
  };

  const renderFeatureRow = (featureKey: FeatureKey, isPrimary: boolean) => {
    const audit = venue.features[featureKey];
    const item = scoreResult.breakdown[featureKey];
    const meta = FEATURE_META[featureKey];
    const confidencePct = Math.round(item.confidence * 100);
    const weightPct = Math.round(item.weight * 100);
    const isJustConfirmed = justConfirmedKey === `${venue.id}:${featureKey}`;

    return (
      <div
        key={featureKey}
        className="border-b border-stone-200 py-3 last:border-b-0 dark:border-slate-800"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-xs font-bold ${
                item.notApplicable
                  ? 'bg-stone-100 text-stone-500 dark:bg-slate-800 dark:text-slate-400'
                  : item.exists
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-300'
              }`}
            >
              {item.notApplicable ? (
                <Minus className="h-3.5 w-3.5" />
              ) : item.exists ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <X className="h-3.5 w-3.5" />
              )}
            </span>

            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-slate-100">
                  {meta.label}
                </span>
                {meta.optional && (
                  <span className="rounded border border-stone-200 px-1.5 py-0.2 text-[10px] font-medium text-stone-500 dark:border-slate-700 dark:text-slate-400">
                    Opsiyonel
                  </span>
                )}
                {mode === 'contribute' && isPrimary && !item.notApplicable && (
                  <span className="text-[11px] tabular-nums text-stone-500 dark:text-slate-400">
                    (%{weightPct})
                  </span>
                )}
              </div>

              {/* Durum Detayı */}
              <div className="mt-0.5 text-xs text-stone-600 dark:text-slate-400">
                {item.notApplicable ? (
                  <span>Bu mekan türü için geçerli değil (puanı etkilemez)</span>
                ) : item.exists ? (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>
                      Kalite:{' '}
                      <strong className="font-semibold tabular-nums text-stone-900 dark:text-slate-200">
                        {audit.qualityScore}/100
                      </strong>
                    </span>
                    {featureKey === 'ramp' &&
                      typeof audit.measuredSlopePercent === 'number' && (
                        <span
                          className={`font-semibold tabular-nums ${
                            audit.measuredSlopePercent <=
                            TS9111_MAX_SLOPE_PERCENT
                              ? 'text-emerald-800 dark:text-emerald-300'
                              : 'text-rose-800 dark:text-rose-300'
                          }`}
                        >
                          • Eğim %{audit.measuredSlopePercent}
                          {audit.measuredSlopePercent <=
                          TS9111_MAX_SLOPE_PERCENT
                            ? ' (TS 9111 uygun)'
                            : ' (TS 9111 üstü)'}
                        </span>
                      )}
                    {featureKey === 'elevator' && audit.elevatorLabel && (
                      <span
                        className={`rounded border px-1.5 py-0.2 text-[10px] font-semibold ${ELEVATOR_LABEL_META[audit.elevatorLabel].badgeClass}`}
                      >
                        {ELEVATOR_LABEL_META[audit.elevatorLabel].label}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-rose-800 dark:text-rose-300">
                    Mekanda bulunmuyor
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Sağ Bilgi (Keşfet modunda sade durum, Katkı modunda güven + teyit sayısı) */}
          {!item.notApplicable && (
            <div className="shrink-0 text-right text-[11px] tabular-nums">
              {mode === 'contribute' ? (
                <>
                  <div className="font-semibold text-stone-800 dark:text-slate-200">
                    Güven %{confidencePct}
                  </div>
                  <div className="text-stone-500 dark:text-slate-400">
                    {audit.verificationCount} teyit
                  </div>
                </>
              ) : (
                <span className="text-stone-500 dark:text-slate-400">
                  {formatDaysAgo(item.daysSinceVerification)}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Katkı Modu Eylem Satırı */}
        {mode === 'contribute' && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pl-7">
            <span className="inline-flex items-center gap-1 text-[11px] text-stone-500 dark:text-slate-400">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {item.notApplicable
                ? 'Kapsam dışı işaretli'
                : formatDaysAgo(item.daysSinceVerification)}
            </span>

            {isReadOnlySeed ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-stone-400 dark:text-slate-500">
                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                Salt okunur referans
              </span>
            ) : (
              <div className="flex items-center gap-1.5">
                {onOpenAudit && (
                  <button
                    type="button"
                    onClick={() => onOpenAudit(venue.id, featureKey)}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-800 transition hover:bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Wrench className="h-3 w-3" aria-hidden="true" />
                    <span>Ölç / Güncelle</span>
                  </button>
                )}
                {!item.notApplicable && (
                  <button
                    type="button"
                    onClick={() => handleConfirm(featureKey)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isJustConfirmed
                        ? 'bg-emerald-800 text-white'
                        : 'bg-stone-900 text-white hover:bg-stone-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white'
                    }`}
                  >
                    <Check className="h-3 w-3" aria-hidden="true" />
                    <span>{isJustConfirmed ? 'Teyit Edildi' : 'Aktif Teyit'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      aria-label={`${venue.name} erişilebilirlik detayları`}
      className="fixed inset-x-0 bottom-0 z-[500] flex max-h-[84vh] flex-col rounded-t-2xl border-t border-stone-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 md:static md:inset-auto md:h-full md:max-h-none md:w-[420px] lg:w-[440px] md:shrink-0 md:rounded-none md:border-l md:border-t-0 md:shadow-none"
    >
      {/* Üst Başlık */}
      <div className="border-b border-stone-200 px-4 py-3.5 dark:border-slate-800 sm:px-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-slate-400">
              <span className="font-semibold text-stone-800 dark:text-slate-200">
                {venue.category}
              </span>
              <span aria-hidden="true">•</span>
              <span>{venue.district}</span>
            </div>
            <h2 className="mt-0.5 text-base sm:text-lg font-bold leading-snug text-stone-950 dark:text-white">
              {venue.name}
            </h2>
            <p className="mt-0.5 flex items-start gap-1 text-xs text-stone-600 dark:text-slate-400">
              <MapPin
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400"
                aria-hidden="true"
              />
              <span>{venue.address}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Detay panelini kapat"
            className="rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sesli Okuma + (Sadece Katkı Modunda) Düzenle/Sil */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {speech.isSupported && (
            <button
              type="button"
              onClick={() => speech.toggle(speechText)}
              aria-pressed={speech.isSpeaking}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                speech.isSpeaking
                  ? 'border-stone-900 bg-stone-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                  : 'border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {speech.isSpeaking ? (
                <>
                  <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>Sesli Okumayı Durdur</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Özeti Sesli Oku</span>
                </>
              )}
            </button>
          )}

          {mode === 'contribute' && isReadOnlySeed && (
            <span className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-semibold text-stone-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Referans Mekan (Salt Okunur)</span>
            </span>
          )}

          {mode === 'contribute' &&
            !isReadOnlySeed &&
            (onEditVenue || onDeleteVenue) && (
            <div className="flex items-center gap-1.5">
              {onEditVenue && (
                <button
                  type="button"
                  onClick={() => onEditVenue(venue.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  <span>Düzenle</span>
                </button>
              )}

              {onDeleteVenue &&
                (confirmingDelete ? (
                  <div className="flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2 py-1 dark:border-rose-800 dark:bg-rose-950/60">
                    <span className="text-[11px] font-bold text-rose-900 dark:text-rose-200">
                      Sil?
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteVenue(venue.id)}
                      className="rounded bg-rose-700 px-1.5 py-0.5 text-[11px] font-bold text-white hover:bg-rose-800"
                    >
                      Evet
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      className="px-1 text-[11px] font-semibold text-stone-700 dark:text-slate-300"
                    >
                      İptal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(true)}
                    aria-label="Mekanı sil"
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-300 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Kaydırılabilir Gövde */}
      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
        {/* Skor & Güven Özeti */}
        <section
          aria-label="Erişilebilirlik skoru ve veri güveni"
          className="rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-slate-800 dark:bg-slate-800/50"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                {profileMeta.label} Skoru
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span
                  className={`text-3xl font-extrabold tabular-nums ${bandMeta.textClass}`}
                >
                  {roundedScore}
                </span>
                <span className="text-xs font-semibold text-stone-500 dark:text-slate-400">
                  / 100
                </span>
              </div>
              <span
                className={`mt-2 inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${bandMeta.badgeClass}`}
              >
                {bandMeta.label}
              </span>
            </div>

            <div className="min-w-[128px] text-right">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                Veri Tazeliği
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-stone-900 dark:text-white">
                %{roundedConfidence}
              </div>
              <div
                aria-hidden="true"
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-700"
              >
                <div
                  className="h-full rounded-full bg-stone-800 transition-all dark:bg-slate-200"
                  style={{ width: `${roundedConfidence}%` }}
                />
              </div>
            </div>
          </div>

          {/* Rehber Köpek Politikası Satırı */}
          <div className="mt-3 flex items-center justify-between border-t border-stone-200 pt-2.5 text-xs dark:border-slate-700">
            <span className="inline-flex items-center gap-1.5 font-medium text-stone-700 dark:text-slate-300">
              <Dog className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Rehber Köpek Durumu</span>
            </span>
            <span
              className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${guideDogMeta.badgeClass}`}
            >
              {guideDogMeta.shortLabel}
            </span>
          </div>

          {venue.notes && (
            <p className="mt-2.5 border-t border-stone-200 pt-2.5 text-xs leading-relaxed text-stone-700 dark:border-slate-700 dark:text-slate-300">
              {venue.notes}
            </p>
          )}
        </section>

        {/* Profil İçin Öncelikli Kriterler */}
        <section aria-label="Öncelikli erişilebilirlik kriterleri">
          <div className="flex items-baseline justify-between border-b border-stone-200 pb-2 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-slate-300">
              {profileMeta.shortLabel} Öncelikli Kriterleri
            </h3>
            <span className="text-[11px] text-stone-500 dark:text-slate-400">
              {primaryFeatures.length} kriter
            </span>
          </div>

          <div className="divide-y divide-stone-200 dark:divide-slate-800">
            {primaryFeatures.map((key) => renderFeatureRow(key, true))}
          </div>

          {/* İkincil Kriterler (diğer profillerin kriterleri) */}
          {secondaryFeatures.length > 0 && (
            <div className="mt-3">
              <button
                type="button"
                aria-expanded={showSecondaryFeatures}
                onClick={() => setShowSecondaryFeatures((v) => !v)}
                className="flex w-full items-center justify-between rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <span>
                  Diğer Erişilebilirlik Olanakları ({secondaryFeatures.length})
                </span>
                {showSecondaryFeatures ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {showSecondaryFeatures && (
                <div className="mt-1 px-1">
                  {secondaryFeatures.map((key) => renderFeatureRow(key, false))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Kullanıcı Deneyimleri & Rehber Köpek Geri Bildirimleri */}
        <section
          aria-label="Ziyaretçi geri bildirimleri"
          className="space-y-3 border-t border-stone-200 pt-4 dark:border-slate-800"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-slate-300">
              Ziyaretçi Geri Bildirimleri ({venue.feedbacks?.length ?? 0})
            </h3>
            {onAddFeedback && (
              <button
                type="button"
                aria-expanded={isFeedbackFormOpen}
                onClick={() => setIsFeedbackFormOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-800 transition hover:bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <MessageSquarePlus className="h-3 w-3" aria-hidden="true" />
                <span>Geri Bildirim Yaz</span>
              </button>
            )}
          </div>

          {isFeedbackFormOpen && onAddFeedback && (
            <form
              onSubmit={handleSubmitFeedback}
              className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50 p-3 dark:border-slate-700 dark:bg-slate-800/70"
            >
              <div>
                <label
                  htmlFor="fb-author"
                  className="mb-1 block text-[11px] font-semibold text-stone-700 dark:text-slate-300"
                >
                  Rumuz / Ziyaretçi Tanımı (İsteğe Bağlı)
                </label>
                <input
                  id="fb-author"
                  type="text"
                  value={feedbackAuthor}
                  onChange={(e) => setFeedbackAuthor(e.target.value)}
                  placeholder="Örn: Beyaz Baston Kullanıcısı veya Refakatçi"
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="fb-guidedog"
                  className="mb-1 block text-[11px] font-semibold text-stone-700 dark:text-slate-300"
                >
                  Rehber Köpek Gözlemi
                </label>
                <select
                  id="fb-guidedog"
                  value={feedbackGuideDog}
                  onChange={(e) =>
                    setFeedbackGuideDog(
                      e.target.value as 'unspecified' | 'yes' | 'no',
                    )
                  }
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="unspecified">Gözlemim yok / Belirtmiyorum</option>
                  <option value="yes">Rehber köpekle sorunsuz kabul edildik</option>
                  <option value="no">Rehber köpek girişinde zorluk yaşandı</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="fb-comment"
                  className="mb-1 block text-[11px] font-semibold text-stone-700 dark:text-slate-300"
                >
                  Deneyim Notunuz *
                </label>
                <textarea
                  id="fb-comment"
                  rows={2}
                  required
                  value={feedbackComment}
                  onChange={(e) => setFeedbackComment(e.target.value)}
                  placeholder="Personel yaklaşımı, rehber köpek deneyimi veya iç yönlendirme gözleminiz..."
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsFeedbackFormOpen(false)}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-stone-900 px-3 py-1 text-xs font-semibold text-white hover:bg-stone-800 dark:bg-slate-100 dark:text-slate-950"
                >
                  Gönder
                </button>
              </div>
            </form>
          )}

          {!venue.feedbacks || venue.feedbacks.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-slate-400">
              Bu mekan için henüz ziyaretçi deneyimi paylaşılmamış.
            </p>
          ) : (
            <ul className="space-y-2">
              {venue.feedbacks.map((fb) => (
                <li
                  key={fb.id}
                  className="rounded-lg border border-stone-200 bg-stone-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-semibold text-stone-900 dark:text-slate-200">
                      {fb.authorLabel}
                    </span>
                    {typeof fb.guideDogFriendly === 'boolean' && (
                      <span
                        className={`rounded border px-1.5 py-0.2 text-[10px] font-semibold ${
                          fb.guideDogFriendly
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {fb.guideDogFriendly
                          ? 'Rehber Köpek Dostu'
                          : 'Rehber Köpek Sorunu'}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 leading-relaxed text-stone-700 dark:text-slate-300">
                    {fb.comment}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Sadece Katkı Modunda: Mekan Sahibi İçin İyileştirme Raporu */}
        {mode === 'contribute' && (
          <section
            aria-label="Mekan iyileştirme raporu"
            className="space-y-2.5 border-t border-stone-200 pt-4 dark:border-slate-800"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-slate-300">
              Mekan İyileştirme Raporu
            </h3>

            {improvements.length === 0 ? (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                {profileMeta.label} profili için tüm uygulanabilir kriterler
                yüksek standartta ve güncel.
              </p>
            ) : (
              <ul className="space-y-2">
                {improvements.map((suggestion) => {
                  const featureMeta = FEATURE_META[suggestion.feature];
                  return (
                    <li
                      key={suggestion.feature}
                      className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-stone-900 dark:text-slate-100">
                          {featureMeta.label}
                        </span>
                        <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          +{Math.round(suggestion.potentialGain)} puan etkisi
                        </span>
                      </div>
                      <p className="mt-1 leading-relaxed text-stone-600 dark:text-slate-400">
                        {getImprovementDescription(
                          suggestion.feature,
                          suggestion.reason,
                        )}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </div>
    </aside>
  );
}
