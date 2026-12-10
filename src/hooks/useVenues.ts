import { useCallback, useEffect, useState } from 'react';
import {
  FEATURE_KEYS,
  calculateElevatorQualityFromLabel,
  calculateRampQualityFromSlope,
  confirmFeatureActive,
  isFeatureOptional,
} from '../core/scoring';
import type {
  ElevatorLabel,
  FeatureAudit,
  FeatureKey,
  GuideDogPolicy,
  UserFeedbackItem,
  UserProfile,
  Venue,
} from '../core/types';
import seedVenues from '../data/venues.json';

const STORAGE_KEY = 'eriste_venues_v3';

export const SEED_VENUE_IDS: ReadonlySet<string> = new Set(
  (seedVenues as Venue[]).map((v) => v.id),
);

export function isSeedVenue(venueId: string): boolean {
  return SEED_VENUE_IDS.has(venueId);
}

export type SyncStatus = 'syncing' | 'kv-live' | 'local-only';

export interface FeatureAuditUpdateInput {
  exists: boolean;
  notApplicable?: boolean;
  qualityScore?: number;
  measuredSlopePercent?: number;
  elevatorLabel?: ElevatorLabel;
}

export interface CreateVenueInput {
  name: string;
  category: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  notes?: string;
  guideDogPolicy?: GuideDogPolicy;
  features: Record<FeatureKey, FeatureAuditUpdateInput>;
}

export interface UpdateVenueDetailsInput {
  name: string;
  category: string;
  district: string;
  address: string;
  notes?: string;
  guideDogPolicy?: GuideDogPolicy;
}

export interface AddFeedbackInput {
  authorLabel: string;
  profile: UserProfile;
  guideDogFriendly?: boolean;
  comment: string;
}

interface RemoteVenuesPayload {
  storageMode: 'kv' | 'unconfigured';
  communityVenues: Venue[];
  seedFeedbacks: Record<
    string,
    { guideDogPolicy?: GuideDogPolicy; feedbacks: UserFeedbackItem[] }
  >;
  updatedAt?: string;
}

function cloneSeedVenues(): Venue[] {
  return structuredClone(seedVenues) as Venue[];
}

function normalizeVenue(raw: Partial<Venue>): Venue | null {
  if (
    typeof raw !== 'object' ||
    raw === null ||
    typeof raw.id !== 'string' ||
    typeof raw.name !== 'string' ||
    typeof raw.lat !== 'number' ||
    typeof raw.lng !== 'number' ||
    typeof raw.features !== 'object' ||
    raw.features === null
  ) {
    return null;
  }

  const fallbackDate = '2026-10-26T12:00:00.000Z';
  const normalizedFeatures = {} as Record<FeatureKey, FeatureAudit>;

  for (const key of FEATURE_KEYS) {
    const existing = (raw.features as Partial<Record<FeatureKey, FeatureAudit>>)[
      key
    ];
    if (existing && typeof existing.exists === 'boolean') {
      normalizedFeatures[key] = {
        exists: existing.exists,
        qualityScore:
          typeof existing.qualityScore === 'number' ? existing.qualityScore : 0,
        lastVerifiedAt:
          typeof existing.lastVerifiedAt === 'string'
            ? existing.lastVerifiedAt
            : fallbackDate,
        verificationCount:
          typeof existing.verificationCount === 'number'
            ? existing.verificationCount
            : 1,
        ...(existing.notApplicable && isFeatureOptional(key)
          ? { notApplicable: true }
          : {}),
        ...(typeof existing.measuredSlopePercent === 'number'
          ? { measuredSlopePercent: existing.measuredSlopePercent }
          : {}),
        ...(existing.elevatorLabel
          ? { elevatorLabel: existing.elevatorLabel }
          : {}),
      };
    } else {
      normalizedFeatures[key] = {
        exists: false,
        qualityScore: 0,
        lastVerifiedAt: fallbackDate,
        verificationCount: 1,
      };
    }
  }

  return {
    id: raw.id,
    name: raw.name,
    category: typeof raw.category === 'string' ? raw.category : 'Diğer',
    district: typeof raw.district === 'string' ? raw.district : 'Merkez',
    address: typeof raw.address === 'string' ? raw.address : 'Eskişehir',
    lat: raw.lat,
    lng: raw.lng,
    features: normalizedFeatures,
    guideDogPolicy:
      raw.guideDogPolicy === 'welcome' ||
      raw.guideDogPolicy === 'restricted' ||
      raw.guideDogPolicy === 'unknown'
        ? raw.guideDogPolicy
        : 'unknown',
    feedbacks: Array.isArray(raw.feedbacks) ? raw.feedbacks : [],
    ...(typeof raw.notes === 'string' && raw.notes.trim()
      ? { notes: raw.notes.trim() }
      : {}),
  };
}

function parseVenueList(value: unknown): Venue[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const result: Venue[] = [];
  for (const item of value) {
    const normalized = normalizeVenue(item as Partial<Venue>);
    if (!normalized) {
      return null;
    }
    result.push(normalized);
  }
  return result;
}

/**
 * İlk 15 referans mekanı her zaman sabit ve salt okunur tutar;
 * yalnızca geri bildirim/rehber köpek gözlemlerini ve topluluk mekanlarını birleştirir.
 */
function mergeVenuesWithSeedProtection(
  communityVenues: Venue[],
  seedFeedbacks: Record<
    string,
    { guideDogPolicy?: GuideDogPolicy; feedbacks: UserFeedbackItem[] }
  > = {},
): Venue[] {
  const lockedSeeds = cloneSeedVenues().map((seed) => {
    const remoteOverlay = seedFeedbacks[seed.id];
    if (!remoteOverlay) {
      return seed;
    }
    const baseIds = new Set((seed.feedbacks ?? []).map((f) => f.id));
    const extraFeedbacks = (remoteOverlay.feedbacks ?? []).filter(
      (f) => !baseIds.has(f.id),
    );
    return {
      ...seed,
      guideDogPolicy:
        remoteOverlay.guideDogPolicy ?? seed.guideDogPolicy ?? 'unknown',
      feedbacks: [...extraFeedbacks, ...(seed.feedbacks ?? [])],
    };
  });

  const cleanCommunity = communityVenues.filter((v) => !isSeedVenue(v.id));
  return [...lockedSeeds, ...cleanCommunity];
}

function loadInitialVenues(): { venues: Venue[]; hasCustomEdits: boolean } {
  if (typeof window === 'undefined') {
    return { venues: cloneSeedVenues(), hasCustomEdits: false };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { venues: cloneSeedVenues(), hasCustomEdits: false };
    }
    const parsed = parseVenueList(JSON.parse(raw));
    if (parsed) {
      const seedFeedbacks: Record<
        string,
        { guideDogPolicy?: GuideDogPolicy; feedbacks: UserFeedbackItem[] }
      > = {};
      for (const item of parsed) {
        if (isSeedVenue(item.id)) {
          seedFeedbacks[item.id] = {
            guideDogPolicy: item.guideDogPolicy,
            feedbacks: item.feedbacks ?? [],
          };
        }
      }
      const community = parsed.filter((v) => !isSeedVenue(v.id));
      const merged = mergeVenuesWithSeedProtection(community, seedFeedbacks);
      return { venues: merged, hasCustomEdits: community.length > 0 };
    }
  } catch {
    // Bozuk localStorage verisi durumunda seed veriye geri dön
  }

  return { venues: cloneSeedVenues(), hasCustomEdits: false };
}

function saveVenuesToStorage(venues: Venue[]): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(venues));
  } catch {
    // Depolama kotası veya gizli mod kısıtında sessizce devam et
  }
}

function clearVenuesFromStorage(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sessizce devam et
  }
}

function resolveQualityScore(
  feature: FeatureKey,
  input: FeatureAuditUpdateInput,
): number {
  if (input.notApplicable || !input.exists) {
    return 0;
  }
  if (feature === 'ramp' && typeof input.measuredSlopePercent === 'number') {
    return calculateRampQualityFromSlope(input.measuredSlopePercent);
  }
  if (feature === 'elevator' && input.elevatorLabel) {
    return calculateElevatorQualityFromLabel(input.elevatorLabel);
  }
  if (typeof input.qualityScore === 'number') {
    return Math.min(100, Math.max(0, input.qualityScore));
  }
  return 100;
}

export function buildFeatureAudit(
  feature: FeatureKey,
  input: FeatureAuditUpdateInput,
  nowIso: string,
  verificationCount: number,
): FeatureAudit {
  const isNA = Boolean(input.notApplicable) && isFeatureOptional(feature);
  const exists = isNA ? false : input.exists;
  const qualityScore = resolveQualityScore(feature, {
    ...input,
    notApplicable: isNA,
    exists,
  });

  return {
    exists,
    qualityScore,
    lastVerifiedAt: nowIso,
    verificationCount,
    ...(isNA ? { notApplicable: true } : {}),
    ...(feature === 'ramp' &&
    exists &&
    typeof input.measuredSlopePercent === 'number'
      ? {
          measuredSlopePercent:
            Math.round(Math.abs(input.measuredSlopePercent) * 10) / 10,
        }
      : {}),
    ...(feature === 'elevator' && exists && input.elevatorLabel
      ? { elevatorLabel: input.elevatorLabel }
      : {}),
  };
}

function createVenueId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
  return `custom-${slug || 'mekan'}-${Date.now().toString(36)}`;
}

export function useVenues() {
  const [initialState] = useState(loadInitialVenues);
  const [venues, setVenues] = useState<Venue[]>(initialState.venues);
  const [hasCustomEdits, setHasCustomEdits] = useState<boolean>(
    initialState.hasCustomEdits,
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('syncing');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const refreshVenues = useCallback(async () => {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      const response = await window.fetch('/api/venues', {
        cache: 'no-store',
      });
      if (!response.ok) {
        setSyncStatus('local-only');
        return;
      }
      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        setSyncStatus('local-only');
        return;
      }

      const payload = (await response.json()) as RemoteVenuesPayload;
      if (payload.storageMode !== 'kv') {
        setSyncStatus('local-only');
        return;
      }

      const normalizedCommunity =
        parseVenueList(payload.communityVenues) ?? [];
      const merged = mergeVenuesWithSeedProtection(
        normalizedCommunity,
        payload.seedFeedbacks ?? {},
      );

      setVenues(merged);
      saveVenuesToStorage(merged);
      setHasCustomEdits(normalizedCommunity.length > 0);
      setSyncStatus('kv-live');
      setLastSyncedAt(payload.updatedAt ?? new Date().toISOString());
    } catch {
      setSyncStatus('local-only');
    }
  }, []);

  useEffect(() => {
    void refreshVenues();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshVenues();
      }
    }, 20000);
    return () => window.clearInterval(interval);
  }, [refreshVenues]);

  const confirmFeature = useCallback(
    (venueId: string, feature: FeatureKey) => {
      if (isSeedVenue(venueId)) {
        return;
      }
      const now = new Date();
      let updatedTarget: Venue | null = null;

      setVenues((prev) => {
        const next = prev.map((venue) => {
          if (venue.id !== venueId) {
            return venue;
          }
          updatedTarget = {
            ...venue,
            features: {
              ...venue.features,
              [feature]: confirmFeatureActive(venue.features[feature], now),
            },
          };
          return updatedTarget;
        });
        saveVenuesToStorage(next);
        return next;
      });
      setHasCustomEdits(true);

      if (updatedTarget) {
        void window
          .fetch(`/api/venues/${encodeURIComponent(venueId)}`, {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ venue: updatedTarget }),
          })
          .catch(() => {});
      }
    },
    [],
  );

  const updateFeatureAudit = useCallback(
    (venueId: string, feature: FeatureKey, input: FeatureAuditUpdateInput) => {
      if (isSeedVenue(venueId)) {
        return;
      }
      const nowIso = new Date().toISOString();
      let updatedTarget: Venue | null = null;

      setVenues((prev) => {
        const next = prev.map((venue) => {
          if (venue.id !== venueId) {
            return venue;
          }
          const currentAudit = venue.features[feature];
          const updatedAudit = buildFeatureAudit(
            feature,
            input,
            nowIso,
            currentAudit.verificationCount + 1,
          );

          updatedTarget = {
            ...venue,
            features: {
              ...venue.features,
              [feature]: updatedAudit,
            },
          };
          return updatedTarget;
        });
        saveVenuesToStorage(next);
        return next;
      });
      setHasCustomEdits(true);

      if (updatedTarget) {
        void window
          .fetch(`/api/venues/${encodeURIComponent(venueId)}`, {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ venue: updatedTarget }),
          })
          .catch(() => {});
      }
    },
    [],
  );

  const addVenue = useCallback((input: CreateVenueInput): Venue => {
    const nowIso = new Date().toISOString();
    const features = {} as Record<FeatureKey, FeatureAudit>;
    for (const key of FEATURE_KEYS) {
      features[key] = buildFeatureAudit(key, input.features[key], nowIso, 1);
    }

    const createdVenue: Venue = {
      id: createVenueId(input.name),
      name: input.name.trim(),
      category: input.category,
      district: input.district.trim() || 'Merkez',
      address: input.address.trim() || 'Eskişehir',
      lat: Number(input.lat.toFixed(6)),
      lng: Number(input.lng.toFixed(6)),
      features,
      guideDogPolicy: input.guideDogPolicy ?? 'unknown',
      feedbacks: [],
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
    };

    setVenues((prev) => {
      const next = [...prev, createdVenue];
      saveVenuesToStorage(next);
      return next;
    });
    setHasCustomEdits(true);

    void window
      .fetch('/api/venues', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ venue: createdVenue }),
      })
      .then((res) => {
        if (res.ok) {
          setSyncStatus('kv-live');
          setLastSyncedAt(new Date().toISOString());
        }
      })
      .catch(() => {});

    return createdVenue;
  }, []);

  const updateVenueDetails = useCallback(
    (venueId: string, input: UpdateVenueDetailsInput) => {
      if (isSeedVenue(venueId)) {
        return;
      }
      let updatedTarget: Venue | null = null;

      setVenues((prev) => {
        const next = prev.map((venue) => {
          if (venue.id !== venueId) {
            return venue;
          }
          updatedTarget = {
            ...venue,
            name: input.name.trim(),
            category: input.category,
            district: input.district.trim() || 'Merkez',
            address: input.address.trim() || 'Eskişehir',
            guideDogPolicy:
              input.guideDogPolicy ?? venue.guideDogPolicy ?? 'unknown',
            notes: input.notes?.trim() ? input.notes.trim() : undefined,
          };
          return updatedTarget;
        });
        saveVenuesToStorage(next);
        return next;
      });
      setHasCustomEdits(true);

      if (updatedTarget) {
        void window
          .fetch(`/api/venues/${encodeURIComponent(venueId)}`, {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ venue: updatedTarget }),
          })
          .catch(() => {});
      }
    },
    [],
  );

  const addVenueFeedback = useCallback(
    (venueId: string, input: AddFeedbackInput) => {
      const newItem: UserFeedbackItem = {
        id: `fb-${Date.now().toString(36)}`,
        authorLabel: input.authorLabel.trim() || 'Ziyaretçi',
        profile: input.profile,
        ...(typeof input.guideDogFriendly === 'boolean'
          ? { guideDogFriendly: input.guideDogFriendly }
          : {}),
        comment: input.comment.trim(),
        createdAt: new Date().toISOString(),
      };

      const derivedPolicy: GuideDogPolicy | undefined =
        input.guideDogFriendly === true
          ? 'welcome'
          : input.guideDogFriendly === false
            ? 'restricted'
            : undefined;

      setVenues((prev) => {
        const next = prev.map((venue) => {
          if (venue.id !== venueId) {
            return venue;
          }
          return {
            ...venue,
            guideDogPolicy:
              derivedPolicy ?? venue.guideDogPolicy ?? 'unknown',
            feedbacks: [newItem, ...(venue.feedbacks ?? [])],
          };
        });
        saveVenuesToStorage(next);
        return next;
      });
      setHasCustomEdits(true);

      void window
        .fetch(`/api/venues/${encodeURIComponent(venueId)}/feedback`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            feedback: newItem,
            ...(derivedPolicy ? { guideDogPolicy: derivedPolicy } : {}),
          }),
        })
        .catch(() => {});
    },
    [],
  );

  const deleteVenue = useCallback((venueId: string) => {
    if (isSeedVenue(venueId)) {
      return;
    }
    setVenues((prev) => {
      const next = prev.filter((venue) => venue.id !== venueId);
      saveVenuesToStorage(next);
      return next;
    });
    setHasCustomEdits(true);

    void window
      .fetch(`/api/venues/${encodeURIComponent(venueId)}`, {
        method: 'DELETE',
      })
      .catch(() => {});
  }, []);

  const importVenues = useCallback(
    (
      rawJson: string,
    ): { ok: true; count: number } | { ok: false; error: string } => {
      try {
        const parsed = parseVenueList(JSON.parse(rawJson));
        if (!parsed || parsed.length === 0) {
          return {
            ok: false,
            error:
              'Geçersiz JSON formatı: En az bir geçerli ERİŞTE mekan kaydı içermelidir.',
          };
        }
        const communityOnly = parsed.filter((v) => !isSeedVenue(v.id));
        const merged = mergeVenuesWithSeedProtection(communityOnly);
        saveVenuesToStorage(merged);
        setVenues(merged);
        setHasCustomEdits(communityOnly.length > 0);
        return { ok: true, count: communityOnly.length };
      } catch {
        return {
          ok: false,
          error: 'JSON dosyası okunamadı. Lütfen geçerli bir yedek seçin.',
        };
      }
    },
    [],
  );

  const exportVenuesJson = useCallback(
    () => JSON.stringify(venues, null, 2),
    [venues],
  );

  const resetVenues = useCallback(() => {
    clearVenuesFromStorage();
    setVenues(cloneSeedVenues());
    setHasCustomEdits(false);
    void refreshVenues();
  }, [refreshVenues]);

  return {
    venues,
    hasCustomEdits,
    syncStatus,
    lastSyncedAt,
    refreshVenues,
    confirmFeature,
    updateFeatureAudit,
    addVenue,
    updateVenueDetails,
    addVenueFeedback,
    deleteVenue,
    importVenues,
    exportVenuesJson,
    resetVenues,
  };
}
