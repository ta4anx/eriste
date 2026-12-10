export type UserProfile = 'wheelchair' | 'vision' | 'stroller' | 'elderly';

export type AppMode = 'explore' | 'contribute';

export type FeatureKey =
  | 'ramp'
  | 'accessible_entrance'
  | 'accessible_wc'
  | 'elevator'
  | 'tactile_paving'
  | 'audio_guidance'
  | 'braille_menu'
  | 'quiet_sensory'
  | 'baby_care'
  | 'seating_space';

export type ElevatorLabel = 'green' | 'blue' | 'yellow' | 'red';

export type ScoreBand = 'green' | 'orange' | 'red';

export type GuideDogPolicy = 'welcome' | 'restricted' | 'unknown';

export interface FeatureAudit {
  exists: boolean;
  qualityScore: number;
  lastVerifiedAt: string;
  verificationCount: number;
  /** Opsiyonel kriterler (örn. kütüphanede Braille menü) bu mekan türü için geçersizse true */
  notApplicable?: boolean;
  measuredSlopePercent?: number;
  elevatorLabel?: ElevatorLabel;
}

export interface UserFeedbackItem {
  id: string;
  authorLabel: string;
  profile: UserProfile;
  guideDogFriendly?: boolean;
  comment: string;
  createdAt: string;
}

export interface Venue {
  id: string;
  name: string;
  category: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  features: Record<FeatureKey, FeatureAudit>;
  guideDogPolicy?: GuideDogPolicy;
  feedbacks?: UserFeedbackItem[];
  notes?: string;
}

export interface FeatureBreakdown {
  feature: FeatureKey;
  baseWeight: number;
  weight: number;
  notApplicable: boolean;
  exists: boolean;
  qualityScore: number;
  confidence: number;
  effectiveScore: number;
  weightedContribution: number;
  daysSinceVerification: number;
}

export interface VenueScoreResult {
  profile: UserProfile;
  score: number;
  confidencePercent: number;
  band: ScoreBand;
  breakdown: Record<FeatureKey, FeatureBreakdown>;
}

export interface ImprovementSuggestion {
  feature: FeatureKey;
  reason: 'missing' | 'low_quality' | 'stale_data';
  currentEffectiveScore: number;
  potentialGain: number;
  weight: number;
}
