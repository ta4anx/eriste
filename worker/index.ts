import seedVenues from '../src/data/venues.json';
import type {
  FeatureKey,
  GuideDogPolicy,
  UserFeedbackItem,
  Venue,
} from '../src/core/types';

interface KVNamespaceLike {
  get(key: string, type: 'json'): Promise<unknown>;
  put(key: string, value: string): Promise<void>;
}

interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  ERISTE_KV?: KVNamespaceLike;
}

interface SeedFeedbackEntry {
  guideDogPolicy?: GuideDogPolicy;
  feedbacks: UserFeedbackItem[];
}

type SeedFeedbackMap = Record<string, SeedFeedbackEntry>;

const COMMUNITY_VENUES_KEY = 'eriste_community_venues_v1';
const SEED_FEEDBACKS_KEY = 'eriste_seed_feedbacks_v1';

const SEED_VENUE_IDS = new Set<string>(
  (seedVenues as Array<{ id: string }>).map((v) => v.id),
);

const REQUIRED_FEATURES: readonly FeatureKey[] = [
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
];

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function isValidVenue(candidate: unknown): candidate is Venue {
  if (typeof candidate !== 'object' || candidate === null) {
    return false;
  }
  const v = candidate as Venue;
  return (
    typeof v.id === 'string' &&
    v.id.length > 0 &&
    typeof v.name === 'string' &&
    v.name.trim().length > 0 &&
    typeof v.lat === 'number' &&
    Number.isFinite(v.lat) &&
    typeof v.lng === 'number' &&
    Number.isFinite(v.lng) &&
    typeof v.features === 'object' &&
    v.features !== null &&
    REQUIRED_FEATURES.every(
      (key) =>
        typeof v.features[key] === 'object' &&
        v.features[key] !== null &&
        typeof v.features[key].exists === 'boolean',
    )
  );
}

async function readCommunityVenues(kv: KVNamespaceLike): Promise<Venue[]> {
  const data = await kv.get(COMMUNITY_VENUES_KEY, 'json');
  if (!Array.isArray(data)) {
    return [];
  }
  return data.filter(isValidVenue);
}

async function readSeedFeedbacks(
  kv: KVNamespaceLike,
): Promise<SeedFeedbackMap> {
  const data = await kv.get(SEED_FEEDBACKS_KEY, 'json');
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return {};
  }
  return data as SeedFeedbackMap;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    const kv = env.ERISTE_KV;

    // GET /api/venues
    if (url.pathname === '/api/venues' && request.method === 'GET') {
      if (!kv) {
        return jsonResponse({
          storageMode: 'unconfigured',
          communityVenues: [],
          seedFeedbacks: {},
          updatedAt: new Date().toISOString(),
        });
      }

      const [communityVenues, seedFeedbacks] = await Promise.all([
        readCommunityVenues(kv),
        readSeedFeedbacks(kv),
      ]);

      return jsonResponse({
        storageMode: 'kv',
        communityVenues,
        seedFeedbacks,
        updatedAt: new Date().toISOString(),
      });
    }

    if (!kv) {
      return jsonResponse(
        {
          error: 'ERISTE_KV bağlantısı henüz yapılandırılmadı.',
          storageMode: 'unconfigured',
        },
        503,
      );
    }

    // POST /api/venues (Yeni topluluk mekanı ekleme)
    if (url.pathname === '/api/venues' && request.method === 'POST') {
      const body = (await request.json().catch(() => null)) as {
        venue?: unknown;
      } | null;

      if (!body || !isValidVenue(body.venue)) {
        return jsonResponse({ error: 'Geçersiz mekan verisi.' }, 400);
      }

      if (SEED_VENUE_IDS.has(body.venue.id)) {
        return jsonResponse(
          { error: 'Referans mekan kimliği kullanılamaz.' },
          403,
        );
      }

      const existing = await readCommunityVenues(kv);
      const filtered = existing.filter((v) => v.id !== body.venue!.id);
      const next = [...filtered, body.venue].slice(-150);
      await kv.put(COMMUNITY_VENUES_KEY, JSON.stringify(next));

      return jsonResponse({ venue: body.venue, storageMode: 'kv' }, 201);
    }

    // POST /api/venues/:id/feedback (Ziyaretçi geri bildirimi — Seed & Topluluk açık)
    const feedbackMatch = url.pathname.match(
      /^\/api\/venues\/([^/]+)\/feedback$/,
    );
    if (feedbackMatch && request.method === 'POST') {
      const venueId = decodeURIComponent(feedbackMatch[1]);
      const body = (await request.json().catch(() => null)) as {
        feedback?: UserFeedbackItem;
        guideDogPolicy?: GuideDogPolicy;
      } | null;

      if (
        !body ||
        !body.feedback ||
        typeof body.feedback.comment !== 'string' ||
        !body.feedback.comment.trim()
      ) {
        return jsonResponse({ error: 'Geçersiz geri bildirim verisi.' }, 400);
      }

      if (SEED_VENUE_IDS.has(venueId)) {
        const seedMap = await readSeedFeedbacks(kv);
        const current = seedMap[venueId] ?? { feedbacks: [] };
        const nextPolicy = body.guideDogPolicy ?? current.guideDogPolicy;
        seedMap[venueId] = {
          ...(nextPolicy ? { guideDogPolicy: nextPolicy } : {}),
          feedbacks: [body.feedback, ...current.feedbacks].slice(0, 50),
        };
        await kv.put(SEED_FEEDBACKS_KEY, JSON.stringify(seedMap));
        return jsonResponse({ ok: true, storageMode: 'kv' }, 201);
      }

      const community = await readCommunityVenues(kv);
      const targetIndex = community.findIndex((v) => v.id === venueId);
      if (targetIndex === -1) {
        return jsonResponse({ error: 'Mekan bulunamadı.' }, 404);
      }

      const target = community[targetIndex];
      const updated: Venue = {
        ...target,
        guideDogPolicy:
          body.guideDogPolicy ?? target.guideDogPolicy ?? 'unknown',
        feedbacks: [body.feedback, ...(target.feedbacks ?? [])].slice(0, 50),
      };
      community[targetIndex] = updated;
      await kv.put(COMMUNITY_VENUES_KEY, JSON.stringify(community));
      return jsonResponse({ ok: true, venue: updated, storageMode: 'kv' }, 201);
    }

    // PUT / DELETE /api/venues/:id (Yalnızca topluluk mekanları; İlk 15 salt okunur)
    const venueMatch = url.pathname.match(/^\/api\/venues\/([^/]+)$/);
    if (venueMatch) {
      const venueId = decodeURIComponent(venueMatch[1]);

      if (SEED_VENUE_IDS.has(venueId)) {
        return jsonResponse(
          { error: 'İlk 15 referans mekan salt okunurdur.' },
          403,
        );
      }

      if (request.method === 'PUT') {
        const body = (await request.json().catch(() => null)) as {
          venue?: unknown;
        } | null;

        if (!body || !isValidVenue(body.venue) || body.venue.id !== venueId) {
          return jsonResponse({ error: 'Geçersiz mekan güncellemesi.' }, 400);
        }

        const community = await readCommunityVenues(kv);
        const index = community.findIndex((v) => v.id === venueId);
        if (index === -1) {
          return jsonResponse({ error: 'Mekan bulunamadı.' }, 404);
        }

        community[index] = body.venue;
        await kv.put(COMMUNITY_VENUES_KEY, JSON.stringify(community));
        return jsonResponse({ venue: body.venue, storageMode: 'kv' });
      }

      if (request.method === 'DELETE') {
        const community = await readCommunityVenues(kv);
        const next = community.filter((v) => v.id !== venueId);
        await kv.put(COMMUNITY_VENUES_KEY, JSON.stringify(next));
        return jsonResponse({ ok: true, storageMode: 'kv' });
      }
    }

    return jsonResponse({ error: 'Desteklenmeyen API isteği.' }, 404);
  },
};
