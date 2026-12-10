import type {
  ElevatorLabel,
  FeatureAudit,
  FeatureBreakdown,
  FeatureKey,
  ImprovementSuggestion,
  ScoreBand,
  UserProfile,
  Venue,
  VenueScoreResult,
} from './types';

export const FEATURE_KEYS: readonly FeatureKey[] = [
  'ramp',
  'accessible_entrance',
  'accessible_wc',
  'elevator',
  'tactile_paving',
  'audio_guidance',
  'braille_menu',
  'quiet_sensory',
  'baby_care',
  'seating_space',
] as const;

export const OPTIONAL_FEATURES: ReadonlySet<FeatureKey> = new Set<FeatureKey>([
  'braille_menu',
]);

export const MIN_CONFIDENCE = 0.1;
export const MS_PER_DAY = 1000 * 60 * 60 * 24;
export const TS9111_MAX_SLOPE_PERCENT = 8;

/**
 * Günlük zamanla bozunma katsayıları (lambda).
 * Yapısal özellikler yavaş, elektronik veya kilitlenme/kapatılma riski yüksek özellikler hızlı bozunur.
 */
export const DECAY_RATES: Readonly<Record<FeatureKey, number>> = {
  ramp: 0.002,
  accessible_entrance: 0.003,
  tactile_paving: 0.004,
  seating_space: 0.005,
  quiet_sensory: 0.008,
  braille_menu: 0.008,
  baby_care: 0.01,
  audio_guidance: 0.012,
  elevator: 0.015,
  accessible_wc: 0.02,
};

/**
 * Kullanıcı profiline göre ÇKKV taban özellik ağırlıkları (her profil için toplam = 1.0).
 * Opsiyonel bir özellik (örn. braille_menu) mekan türü için geçersizse (notApplicable: true),
 * ağırlığı aktif kriterlere oransal olarak yeniden dağıtılır.
 */
export const PROFILE_WEIGHTS: Readonly<
  Record<UserProfile, Readonly<Record<FeatureKey, number>>>
> = {
  wheelchair: {
    ramp: 0.25,
    accessible_wc: 0.25,
    elevator: 0.2,
    accessible_entrance: 0.15,
    seating_space: 0.15,
    tactile_paving: 0.0,
    audio_guidance: 0.0,
    braille_menu: 0.0,
    quiet_sensory: 0.0,
    baby_care: 0.0,
  },
  vision: {
    tactile_paving: 0.3,
    audio_guidance: 0.25,
    accessible_entrance: 0.15,
    braille_menu: 0.15,
    quiet_sensory: 0.15,
    ramp: 0.0,
    accessible_wc: 0.0,
    elevator: 0.0,
    baby_care: 0.0,
    seating_space: 0.0,
  },
  stroller: {
    baby_care: 0.3,
    ramp: 0.25,
    accessible_entrance: 0.15,
    elevator: 0.15,
    seating_space: 0.1,
    quiet_sensory: 0.05,
    accessible_wc: 0.0,
    tactile_paving: 0.0,
    audio_guidance: 0.0,
    braille_menu: 0.0,
  },
  elderly: {
    elevator: 0.25,
    seating_space: 0.2,
    ramp: 0.2,
    accessible_entrance: 0.15,
    accessible_wc: 0.1,
    quiet_sensory: 0.05,
    audio_guidance: 0.05,
    tactile_paving: 0.0,
    braille_menu: 0.0,
    baby_care: 0.0,
  },
};

export const ELEVATOR_LABEL_SCORES: Readonly<Record<ElevatorLabel, number>> = {
  green: 100,
  blue: 80,
  yellow: 45,
  red: 0,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function isFeatureOptional(feature: FeatureKey): boolean {
  return OPTIONAL_FEATURES.has(feature);
}

/**
 * Verilen tarih ile referans zaman arasındaki gün farkını hesaplar (negatif olamaz).
 * Geçersiz tarihlerde `Infinity` döner ve güven katsayısı taban değere (0.1) düşer.
 */
export function getDaysSince(
  isoDate: string,
  now: Date = new Date(),
): number {
  const verifiedMs = Date.parse(isoDate);
  if (Number.isNaN(verifiedMs)) {
    return Number.POSITIVE_INFINITY;
  }
  const diffDays = (now.getTime() - verifiedMs) / MS_PER_DAY;
  return Math.max(0, diffDays);
}

/**
 * Temporal Decay modeli: C(t) = max(0.1, e^(-lambda * t))
 */
export function calculateConfidence(
  feature: FeatureKey,
  daysSinceVerification: number,
): number {
  if (!Number.isFinite(daysSinceVerification)) {
    return MIN_CONFIDENCE;
  }
  const t = Math.max(0, daysSinceVerification);
  const lambda = DECAY_RATES[feature];
  const decayed = Math.exp(-lambda * t);
  return Math.max(MIN_CONFIDENCE, decayed);
}

/**
 * Telefon eğim açısı (derece) değerinden yüzde eğim hesaplar: % eğim = |tan(açı)| * 100
 */
export function calculateSlopePercentFromDegrees(angleDegrees: number): number {
  const radians = (Math.abs(angleDegrees) * Math.PI) / 180;
  return Math.tan(radians) * 100;
}

/**
 * TS 9111 standartlarına göre rampa eğiminden kalite skoru (0-100) üretir:
 * <= %8 -> 100, (%8, %12] -> 60, > %12 -> 20
 */
export function calculateRampQualityFromSlope(slopePercent: number): number {
  const absSlope = Math.abs(slopePercent);
  if (absSlope <= TS9111_MAX_SLOPE_PERCENT) {
    return 100;
  }
  if (absSlope <= 12) {
    return 60;
  }
  return 20;
}

/**
 * Asansör periyodik kontrol etiket rengine göre kalite skoru (0-100) döner.
 */
export function calculateElevatorQualityFromLabel(
  label: ElevatorLabel,
): number {
  return ELEVATOR_LABEL_SCORES[label];
}

/**
 * Tek bir özelliğin etkin skorunu hesaplar:
 * exists ? qualityScore * (0.4 + 0.6 * C(t)) : 0
 */
export function calculateFeatureEffectiveScore(
  audit: FeatureAudit,
  confidence: number,
): number {
  if (audit.notApplicable || !audit.exists) {
    return 0;
  }
  const quality = clamp(audit.qualityScore, 0, 100);
  const c = clamp(confidence, MIN_CONFIDENCE, 1);
  return quality * (0.4 + 0.6 * c);
}

/**
 * Harita renk kodlaması:
 * >= 75 Yeşil, [45, 75) Turuncu, < 45 Kırmızı
 */
export function getScoreBand(score: number): ScoreBand {
  if (score >= 75) {
    return 'green';
  }
  if (score >= 45) {
    return 'orange';
  }
  return 'red';
}

/**
 * Opsiyonel ve mekan türü için geçersiz (notApplicable) kriterlerin ağırlığını
 * aynı profildeki uygulanabilir kriterlere oransal olarak dağıtır.
 */
export function resolveEffectiveWeights(
  venue: Venue,
  profile: UserProfile,
): Record<FeatureKey, number> {
  const baseWeights = PROFILE_WEIGHTS[profile];
  let applicableSum = 0;

  for (const feature of FEATURE_KEYS) {
    const audit = venue.features[feature];
    const isNA = Boolean(audit?.notApplicable) && isFeatureOptional(feature);
    if (!isNA) {
      applicableSum += baseWeights[feature];
    }
  }

  const effective = {} as Record<FeatureKey, number>;
  for (const feature of FEATURE_KEYS) {
    const audit = venue.features[feature];
    const isNA = Boolean(audit?.notApplicable) && isFeatureOptional(feature);
    if (isNA || applicableSum <= 0) {
      effective[feature] = 0;
    } else {
      effective[feature] = baseWeights[feature] / applicableSum;
    }
  }

  return effective;
}

/**
 * Mekan için seçilen kullanıcı profiline göre ÇKKV + Temporal Decay skorunu hesaplar.
 */
export function calculateVenueScore(
  venue: Venue,
  profile: UserProfile,
  now: Date = new Date(),
): VenueScoreResult {
  const baseWeights = PROFILE_WEIGHTS[profile];
  const effectiveWeights = resolveEffectiveWeights(venue, profile);
  const breakdown = {} as Record<FeatureKey, FeatureBreakdown>;

  let totalScore = 0;
  let weightedConfidenceSum = 0;

  for (const feature of FEATURE_KEYS) {
    const audit = venue.features[feature];
    const notApplicable =
      Boolean(audit.notApplicable) && isFeatureOptional(feature);
    const baseWeight = baseWeights[feature];
    const weight = effectiveWeights[feature];
    const daysSinceVerification = getDaysSince(audit.lastVerifiedAt, now);
    const confidence = notApplicable
      ? 1
      : calculateConfidence(feature, daysSinceVerification);
    const qualityScore =
      !notApplicable && audit.exists ? clamp(audit.qualityScore, 0, 100) : 0;
    const effectiveScore = calculateFeatureEffectiveScore(audit, confidence);
    const weightedContribution = weight * effectiveScore;

    totalScore += weightedContribution;
    weightedConfidenceSum += weight * confidence;

    breakdown[feature] = {
      feature,
      baseWeight,
      weight,
      notApplicable,
      exists: !notApplicable && audit.exists,
      qualityScore,
      confidence,
      effectiveScore,
      weightedContribution,
      daysSinceVerification,
    };
  }

  const roundedScore = Math.round(totalScore * 100) / 100;
  const confidencePercent = Math.round(weightedConfidenceSum * 10000) / 100;

  return {
    profile,
    score: roundedScore,
    confidencePercent,
    band: getScoreBand(roundedScore),
    breakdown,
  };
}

/**
 * Tek tıkla "Hala Aktif" teyidi sonrası güncel FeatureAudit kaydını üretir.
 */
export function confirmFeatureActive(
  audit: FeatureAudit,
  now: Date = new Date(),
): FeatureAudit {
  return {
    ...audit,
    lastVerifiedAt: now.toISOString(),
    verificationCount: audit.verificationCount + 1,
  };
}

/**
 * Mekan sahibine yönelik "Bu Mekan Neyi İyileştirmeli?" önerilerini
 * seçili profildeki potansiyel skor artışına göre sıralı döner.
 */
export function getVenueImprovements(
  venue: Venue,
  profile: UserProfile,
  now: Date = new Date(),
): ImprovementSuggestion[] {
  const { breakdown } = calculateVenueScore(venue, profile, now);
  const suggestions: ImprovementSuggestion[] = [];

  for (const feature of FEATURE_KEYS) {
    const item = breakdown[feature];
    if (item.weight <= 0 || item.notApplicable) {
      continue;
    }

    const maxWeightedContribution = item.weight * 100;
    const potentialGain =
      Math.round((maxWeightedContribution - item.weightedContribution) * 100) /
      100;

    if (!item.exists) {
      suggestions.push({
        feature,
        reason: 'missing',
        currentEffectiveScore: 0,
        potentialGain,
        weight: item.weight,
      });
    } else if (item.qualityScore < 75) {
      suggestions.push({
        feature,
        reason: 'low_quality',
        currentEffectiveScore: Math.round(item.effectiveScore * 100) / 100,
        potentialGain,
        weight: item.weight,
      });
    } else if (item.confidence < 0.7) {
      suggestions.push({
        feature,
        reason: 'stale_data',
        currentEffectiveScore: Math.round(item.effectiveScore * 100) / 100,
        potentialGain,
        weight: item.weight,
      });
    }
  }

  return suggestions.sort((a, b) => b.potentialGain - a.potentialGain);
}
