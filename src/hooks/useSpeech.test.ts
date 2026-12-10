import { describe, expect, it } from 'vitest';
import { FEATURE_KEYS, calculateVenueScore } from '../core/scoring';
import type { FeatureAudit, FeatureKey, Venue } from '../core/types';
import { buildVenueSpeechSummary } from './useSpeech';

function makeVenue(): Venue {
  const features = {} as Record<FeatureKey, FeatureAudit>;
  for (const key of FEATURE_KEYS) {
    features[key] = {
      exists: true,
      qualityScore: 90,
      lastVerifiedAt: '2026-12-10T12:00:00.000Z',
      verificationCount: 5,
    };
  }
  features.ramp.measuredSlopePercent = 5.4;
  features.braille_menu = {
    exists: false,
    qualityScore: 0,
    notApplicable: true,
    lastVerifiedAt: '2026-12-10T12:00:00.000Z',
    verificationCount: 2,
  };
  features.audio_guidance = {
    exists: false,
    qualityScore: 0,
    lastVerifiedAt: '2026-12-10T12:00:00.000Z',
    verificationCount: 2,
  };

  return {
    id: 'speech-test',
    name: 'Odunpazarı Halk Kütüphanesi',
    category: 'Kütüphane',
    district: 'Odunpazarı',
    address: 'Atatürk Bulvarı',
    lat: 39.765,
    lng: 30.523,
    guideDogPolicy: 'welcome',
    notes: 'Giriş kapısı fotoselli.',
    features,
  };
}

describe('buildVenueSpeechSummary (Türkçe Sesli Erişilebilirlik Özeti)', () => {
  it('generates clear Turkish summary for vision profile, skipping notApplicable optional features', () => {
    const venue = makeVenue();
    const now = new Date('2026-12-10T12:00:00.000Z');
    const score = calculateVenueScore(venue, 'vision', now);
    const text = buildVenueSpeechSummary(venue, 'vision', score);

    expect(text).toContain('Odunpazarı Halk Kütüphanesi');
    expect(text).toContain('Görme Engelli / Az Gören profili');
    expect(text).toContain('Taktil Yer Yönlendirmesi');
    expect(text).toContain('Eksik öncelikli olanaklar: Sesli Anons & Yönlendirme');
    expect(text).not.toContain('Braille / QR Sesli Menü');
    expect(text).toContain('Rehber Köpek Dostu');
    expect(text).toContain('Giriş kapısı fotoselli.');
  });

  it('includes measured ramp slope for wheelchair profile', () => {
    const venue = makeVenue();
    const now = new Date('2026-12-10T12:00:00.000Z');
    const score = calculateVenueScore(venue, 'wheelchair', now);
    const text = buildVenueSpeechSummary(venue, 'wheelchair', score);

    expect(text).toContain('yüzde 5.4 eğimli');
  });
});
