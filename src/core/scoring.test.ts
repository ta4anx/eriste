import { describe, expect, it } from 'vitest';
import {
  DECAY_RATES,
  FEATURE_KEYS,
  MIN_CONFIDENCE,
  PROFILE_WEIGHTS,
  calculateConfidence,
  calculateElevatorQualityFromLabel,
  calculateFeatureEffectiveScore,
  calculateRampQualityFromSlope,
  calculateSlopePercentFromDegrees,
  calculateVenueScore,
  confirmFeatureActive,
  getScoreBand,
  getVenueImprovements,
  resolveEffectiveWeights,
} from './scoring';
import type { FeatureAudit, FeatureKey, UserProfile, Venue } from './types';

const ALL_PROFILES: readonly UserProfile[] = [
  'wheelchair',
  'vision',
  'stroller',
  'elderly',
];

function makeAudit(overrides: Partial<FeatureAudit> = {}): FeatureAudit {
  return {
    exists: true,
    qualityScore: 100,
    lastVerifiedAt: '2026-12-10T12:00:00.000Z',
    verificationCount: 3,
    ...overrides,
  };
}

function makeVenue(
  overrides: Partial<Record<FeatureKey, Partial<FeatureAudit>>> = {},
): Venue {
  const features = {} as Record<FeatureKey, FeatureAudit>;
  for (const key of FEATURE_KEYS) {
    features[key] = makeAudit(overrides[key]);
  }
  return {
    id: 'test-venue-1',
    name: 'Test Kafe',
    category: 'Kafe',
    district: 'Adalar',
    address: 'Porsuk Bulvarı No: 1, Eskişehir',
    lat: 39.7767,
    lng: 30.5206,
    features,
  };
}

describe('PROFILE_WEIGHTS & DECAY_RATES invariants', () => {
  it('each of the 4 profile weight vectors sums to exactly 1.0', () => {
    for (const profile of ALL_PROFILES) {
      const sum = FEATURE_KEYS.reduce(
        (acc, key) => acc + PROFILE_WEIGHTS[profile][key],
        0,
      );
      expect(sum).toBeCloseTo(1.0, 10);
    }
  });

  it('orders decay rates from structural (slowest) to operational (fastest)', () => {
    expect(DECAY_RATES.ramp).toBe(0.002);
    expect(DECAY_RATES.accessible_entrance).toBe(0.003);
    expect(DECAY_RATES.tactile_paving).toBe(0.004);
    expect(DECAY_RATES.seating_space).toBe(0.005);
    expect(DECAY_RATES.braille_menu).toBe(0.008);
    expect(DECAY_RATES.quiet_sensory).toBe(0.008);
    expect(DECAY_RATES.baby_care).toBe(0.01);
    expect(DECAY_RATES.audio_guidance).toBe(0.012);
    expect(DECAY_RATES.elevator).toBe(0.015);
    expect(DECAY_RATES.accessible_wc).toBe(0.02);
  });
});

describe('Temporal Decay — calculateConfidence', () => {
  it('returns 1.0 when verified today (t = 0) or future timestamp clamped to 0', () => {
    expect(calculateConfidence('ramp', 0)).toBe(1);
    expect(calculateConfidence('accessible_wc', -5)).toBe(1);
  });

  it('computes e^(-lambda * t) accurately for physical and vision features', () => {
    expect(calculateConfidence('accessible_wc', 30)).toBeCloseTo(
      Math.exp(-0.6),
      6,
    );
    expect(calculateConfidence('tactile_paving', 50)).toBeCloseTo(
      Math.exp(-0.2),
      6,
    );
  });

  it('never drops below MIN_CONFIDENCE = 0.1 even after very long periods or invalid date', () => {
    expect(calculateConfidence('accessible_wc', 10000)).toBe(MIN_CONFIDENCE);
    expect(calculateConfidence('ramp', Number.POSITIVE_INFINITY)).toBe(
      MIN_CONFIDENCE,
    );
  });
});

describe('Ramp slope & elevator label scoring', () => {
  it('converts inclination degrees to slope percentage via tan(angle) * 100', () => {
    expect(calculateSlopePercentFromDegrees(0)).toBeCloseTo(0, 6);
    expect(calculateSlopePercentFromDegrees(45)).toBeCloseTo(100, 5);
    expect(calculateSlopePercentFromDegrees(4.573921)).toBeCloseTo(8, 4);
    expect(calculateSlopePercentFromDegrees(-4.573921)).toBeCloseTo(8, 4);
  });

  it('scores ramp quality according to TS 9111 thresholds (<=8%: 100, 8-12%: 60, >12%: 20)', () => {
    expect(calculateRampQualityFromSlope(0)).toBe(100);
    expect(calculateRampQualityFromSlope(8)).toBe(100);
    expect(calculateRampQualityFromSlope(8.01)).toBe(60);
    expect(calculateRampQualityFromSlope(12)).toBe(60);
    expect(calculateRampQualityFromSlope(12.01)).toBe(20);
    expect(calculateRampQualityFromSlope(-15)).toBe(20);
  });

  it('maps Turkish elevator inspection labels to quality scores', () => {
    expect(calculateElevatorQualityFromLabel('green')).toBe(100);
    expect(calculateElevatorQualityFromLabel('blue')).toBe(80);
    expect(calculateElevatorQualityFromLabel('yellow')).toBe(45);
    expect(calculateElevatorQualityFromLabel('red')).toBe(0);
  });
});

describe('Feature effective score & score band', () => {
  it('returns 0 when feature does not exist or is marked notApplicable', () => {
    expect(
      calculateFeatureEffectiveScore(
        makeAudit({ exists: false, qualityScore: 100 }),
        1,
      ),
    ).toBe(0);
    expect(
      calculateFeatureEffectiveScore(
        makeAudit({ exists: true, notApplicable: true, qualityScore: 100 }),
        1,
      ),
    ).toBe(0);
  });

  it('applies qualityScore * (0.4 + 0.6 * C(t)) when feature exists', () => {
    const audit = makeAudit({ exists: true, qualityScore: 80 });
    expect(calculateFeatureEffectiveScore(audit, 0.5)).toBeCloseTo(56, 6);
    expect(
      calculateFeatureEffectiveScore(makeAudit({ qualityScore: 100 }), 0.1),
    ).toBeCloseTo(46, 6);
  });

  it('maps score bands correctly (>=75 green, 45-74.99 orange, <45 red)', () => {
    expect(getScoreBand(100)).toBe('green');
    expect(getScoreBand(75)).toBe('green');
    expect(getScoreBand(74.99)).toBe('orange');
    expect(getScoreBand(45)).toBe('orange');
    expect(getScoreBand(44.99)).toBe('red');
    expect(getScoreBand(0)).toBe('red');
  });
});

describe('Optional criteria redistribution (braille_menu)', () => {
  const now = new Date('2026-12-10T12:00:00.000Z');

  it('redistributes braille_menu weight proportionally when notApplicable is true (e.g. library)', () => {
    const library = makeVenue({
      braille_menu: { exists: false, qualityScore: 0, notApplicable: true },
    });

    const weights = resolveEffectiveWeights(library, 'vision');
    expect(weights.braille_menu).toBe(0);
    const sum = FEATURE_KEYS.reduce((acc, k) => acc + weights[k], 0);
    expect(sum).toBeCloseTo(1.0, 10);
    // tactile_paving base 0.30 / 0.85
    expect(weights.tactile_paving).toBeCloseTo(0.3 / 0.85, 6);

    const result = calculateVenueScore(library, 'vision', now);
    expect(result.score).toBe(100);
    expect(result.band).toBe('green');
  });

  it('counts braille_menu normally when applicable (e.g. restaurant without braille menu)', () => {
    const cafe = makeVenue({
      braille_menu: { exists: false, qualityScore: 0, notApplicable: false },
    });
    const result = calculateVenueScore(cafe, 'vision', now);
    expect(result.score).toBe(85);
  });
});

describe('calculateVenueScore (ÇKKV + Decay across 4 profiles)', () => {
  const now = new Date('2026-12-10T12:00:00.000Z');

  it('returns 100 score and 100% confidence for a freshly verified perfect venue', () => {
    const venue = makeVenue();
    for (const profile of ALL_PROFILES) {
      const result = calculateVenueScore(venue, profile, now);
      expect(result.score).toBe(100);
      expect(result.confidencePercent).toBe(100);
      expect(result.band).toBe('green');
    }
  });

  it('differentiates scores across wheelchair, vision, stroller, and elderly profiles', () => {
    const venue = makeVenue({
      accessible_wc: { exists: false, qualityScore: 0 },
      tactile_paving: { exists: false, qualityScore: 0 },
      audio_guidance: { exists: false, qualityScore: 0 },
      baby_care: { exists: true, qualityScore: 100 },
    });

    const wheelchair = calculateVenueScore(venue, 'wheelchair', now);
    const vision = calculateVenueScore(venue, 'vision', now);
    const stroller = calculateVenueScore(venue, 'stroller', now);
    const elderly = calculateVenueScore(venue, 'elderly', now);

    expect(wheelchair.score).toBe(75); // 1 - 0.25
    expect(vision.score).toBe(45); // 1 - (0.30 + 0.25)
    expect(stroller.score).toBe(100);
    expect(elderly.score).toBe(85); // 1 - (0.10 + 0.05)
  });

  it('decays score and confidence over time and floors confidence at 10%', () => {
    const oldDate = '2020-01-01T12:00:00.000Z';
    const overrides = {} as Record<FeatureKey, Partial<FeatureAudit>>;
    for (const k of FEATURE_KEYS) {
      overrides[k] = { lastVerifiedAt: oldDate };
    }
    const venue = makeVenue(overrides);

    const result = calculateVenueScore(venue, 'wheelchair', now);
    expect(result.confidencePercent).toBe(10);
    expect(result.score).toBe(46);
    expect(result.band).toBe('orange');
  });
});

describe('One-click verification & improvement suggestions', () => {
  it('confirmFeatureActive resets lastVerifiedAt and increments verificationCount', () => {
    const now = new Date('2026-12-10T15:30:00.000Z');
    const initial = makeAudit({
      lastVerifiedAt: '2026-10-01T10:00:00.000Z',
      verificationCount: 4,
    });

    const updated = confirmFeatureActive(initial, now);
    expect(updated.lastVerifiedAt).toBe('2026-12-10T15:30:00.000Z');
    expect(updated.verificationCount).toBe(5);
  });

  it('getVenueImprovements skips notApplicable optional features and ranks by potential gain', () => {
    const now = new Date('2026-12-10T12:00:00.000Z');
    const venue = makeVenue({
      tactile_paving: { exists: false, qualityScore: 0 },
      audio_guidance: { exists: true, qualityScore: 50 },
      braille_menu: { exists: false, qualityScore: 0, notApplicable: true },
    });

    const suggestions = getVenueImprovements(venue, 'vision', now);
    expect(suggestions.map((s) => s.feature)).toEqual([
      'tactile_paving',
      'audio_guidance',
    ]);
    expect(suggestions[0].reason).toBe('missing');
    expect(suggestions[1].reason).toBe('low_quality');
  });
});
