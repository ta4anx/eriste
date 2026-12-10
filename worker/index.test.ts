import { describe, expect, it } from 'vitest';
import { FEATURE_KEYS } from '../src/core/scoring';
import type { FeatureAudit, FeatureKey, Venue } from '../src/core/types';
import worker from './index';

class MemoryKV {
  private store = new Map<string, string>();

  async get(key: string): Promise<unknown> {
    const val = this.store.get(key);
    return val ? JSON.parse(val) : null;
  }

  async put(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }
}

function makeCommunityVenue(id = 'custom-test-1'): Venue {
  const features = {} as Record<FeatureKey, FeatureAudit>;
  for (const k of FEATURE_KEYS) {
    features[k] = {
      exists: true,
      qualityScore: 85,
      lastVerifiedAt: '2026-12-11T00:00:00.000Z',
      verificationCount: 1,
    };
  }
  return {
    id,
    name: 'Yeni Topluluk Kafe',
    category: 'Kafe',
    district: 'Adalar',
    address: 'Adalar Sokak',
    lat: 39.776,
    lng: 30.519,
    features,
  };
}

const dummyAssets = {
  fetch: async () => new Response('<html></html>', { status: 200 }),
};

describe('Cloudflare Worker /api/venues endpoint', () => {
  it('returns unconfigured mode gracefully when ERISTE_KV is not bound', async () => {
    const res = await worker.fetch(
      new Request('https://eriste.bitdahi.com/api/venues'),
      { ASSETS: dummyAssets },
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { storageMode: string };
    expect(body.storageMode).toBe('unconfigured');
  });

  it('persists new community venues and shares them across GET requests', async () => {
    const kv = new MemoryKV();
    const venue = makeCommunityVenue('custom-adalar-1');

    const postRes = await worker.fetch(
      new Request('https://eriste.bitdahi.com/api/venues', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ venue }),
      }),
      { ASSETS: dummyAssets, ERISTE_KV: kv },
    );
    expect(postRes.status).toBe(201);

    const getRes = await worker.fetch(
      new Request('https://eriste.bitdahi.com/api/venues'),
      { ASSETS: dummyAssets, ERISTE_KV: kv },
    );
    const data = (await getRes.json()) as {
      storageMode: string;
      communityVenues: Venue[];
    };
    expect(data.storageMode).toBe('kv');
    expect(data.communityVenues).toHaveLength(1);
    expect(data.communityVenues[0].id).toBe('custom-adalar-1');
  });

  it('blocks PUT and DELETE on the 15 read-only seed venues with 403', async () => {
    const kv = new MemoryKV();
    const seedId = 'espark-avm';

    const putRes = await worker.fetch(
      new Request(`https://eriste.bitdahi.com/api/venues/${seedId}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ venue: makeCommunityVenue(seedId) }),
      }),
      { ASSETS: dummyAssets, ERISTE_KV: kv },
    );
    expect(putRes.status).toBe(403);

    const delRes = await worker.fetch(
      new Request(`https://eriste.bitdahi.com/api/venues/${seedId}`, {
        method: 'DELETE',
      }),
      { ASSETS: dummyAssets, ERISTE_KV: kv },
    );
    expect(delRes.status).toBe(403);
  });

  it('allows adding visitor feedback and guide dog policy on seed venues', async () => {
    const kv = new MemoryKV();
    const res = await worker.fetch(
      new Request('https://eriste.bitdahi.com/api/venues/espark-avm/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          guideDogPolicy: 'welcome',
          feedback: {
            id: 'fb-new',
            authorLabel: 'Test Ziyaretçi',
            profile: 'vision',
            guideDogFriendly: true,
            comment: 'Rehber köpekle çok rahat gezdik.',
            createdAt: '2026-12-11T01:00:00.000Z',
          },
        }),
      }),
      { ASSETS: dummyAssets, ERISTE_KV: kv },
    );
    expect(res.status).toBe(201);

    const getRes = await worker.fetch(
      new Request('https://eriste.bitdahi.com/api/venues'),
      { ASSETS: dummyAssets, ERISTE_KV: kv },
    );
    const data = (await getRes.json()) as {
      seedFeedbacks: Record<string, { feedbacks: Array<{ id: string }> }>;
    };
    expect(data.seedFeedbacks['espark-avm'].feedbacks[0].id).toBe('fb-new');
  });
});
