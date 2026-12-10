import L from 'leaflet';
import { MapPin } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import {
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { SCORE_BAND_META } from '../core/labels';
import { calculateVenueScore } from '../core/scoring';
import type {
  AppMode,
  ScoreBand,
  UserProfile,
  Venue,
  VenueScoreResult,
} from '../core/types';

interface MapViewProps {
  venues: Venue[];
  selectedProfile: UserProfile;
  selectedVenueId: string | null;
  onSelectVenue: (venueId: string) => void;
  mode?: AppMode;
  isVisible?: boolean;
  isPickingLocation?: boolean;
  draftCoordinates?: { lat: number; lng: number } | null;
  onPickLocation?: (lat: number, lng: number) => void;
  darkMode?: boolean;
  colorblindMode?: boolean;
}

const ESKISEHIR_CENTER: [number, number] = [39.769, 30.506];
const DEFAULT_ZOOM = 13;

function createScorePinIcon(
  score: number,
  band: ScoreBand,
  isSelected: boolean,
  colorblindMode: boolean,
): L.DivIcon {
  const bandMeta = SCORE_BAND_META[band];
  const colorHex = colorblindMode ? bandMeta.colorblindHex : bandMeta.hex;
  const rounded = Math.round(score);
  const ringClass = isSelected
    ? 'scale-115 ring-4 ring-stone-900/35 dark:ring-white/40'
    : '';
  const shapeClass = colorblindMode
    ? band === 'green'
      ? 'rounded-full'
      : band === 'orange'
        ? 'rounded-xl'
        : 'rounded-md'
    : 'rounded-full';
  const labelHtml = colorblindMode
    ? `<span class="text-[9px] leading-none opacity-95">${bandMeta.symbol}</span><span class="text-[11px] leading-none font-bold tabular-nums">${rounded}</span>`
    : `<span class="text-xs font-bold tabular-nums">${rounded}</span>`;

  return L.divIcon({
    className: 'eriste-pin-wrapper',
    iconSize: [38, 44],
    iconAnchor: [19, 42],
    tooltipAnchor: [0, -38],
    html: `
      <div class="relative flex flex-col items-center transition-transform ${ringClass}">
        <div
          style="background-color: ${colorHex};"
          class="flex h-9 w-9 flex-col items-center justify-center border-2 border-white text-white shadow-md ${shapeClass}"
        >
          ${labelHtml}
        </div>
        <div
          style="border-top-color: ${colorHex};"
          class="-mt-0.5 h-0 w-0 border-x-[5px] border-t-[7px] border-x-transparent"
        ></div>
      </div>
    `,
  });
}

function createDraftPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'eriste-pin-wrapper',
    iconSize: [38, 44],
    iconAnchor: [19, 42],
    html: `
      <div class="relative flex flex-col items-center">
        <div class="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-stone-900 text-sm font-bold text-white shadow-md ring-4 ring-stone-900/25">
          +
        </div>
        <div class="-mt-0.5 h-0 w-0 border-x-[5px] border-t-[7px] border-x-transparent border-t-stone-900"></div>
      </div>
    `,
  });
}

function MapController({
  isPickingLocation,
  onPickLocation,
  selectedVenueId,
  mode,
  isVisible,
  venues,
}: {
  isPickingLocation: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
  selectedVenueId: string | null;
  mode: AppMode;
  isVisible: boolean;
  venues: Venue[];
}) {
  const map = useMap();

  useMapEvents({
    click(event) {
      if (isPickingLocation && onPickLocation) {
        onPickLocation(event.latlng.lat, event.latlng.lng);
      }
    },
  });

  useEffect(() => {
    const container = map.getContainer();
    const invalidate = () => {
      map.invalidateSize({ animate: false });
    };

    const timer = window.setTimeout(invalidate, 80);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        invalidate();
      });
      observer.observe(container);
    }

    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [map, selectedVenueId, mode, isVisible]);

  useEffect(() => {
    if (!selectedVenueId) {
      return;
    }
    const target = venues.find((v) => v.id === selectedVenueId);
    if (target) {
      map.panTo([target.lat, target.lng], { animate: true, duration: 0.35 });
    }
  }, [map, selectedVenueId, venues]);

  return null;
}

export function MapView({
  venues,
  selectedProfile,
  selectedVenueId,
  onSelectVenue,
  mode = 'explore',
  isVisible = true,
  isPickingLocation = false,
  draftCoordinates = null,
  onPickLocation,
  darkMode = false,
  colorblindMode = false,
}: MapViewProps) {
  const scoredVenues = useMemo(() => {
    const now = new Date();
    return venues.map((venue) => ({
      venue,
      result: calculateVenueScore(venue, selectedProfile, now),
    }));
  }, [venues, selectedProfile]);

  const bandCounts = useMemo(() => {
    return scoredVenues.reduce(
      (acc, { result }) => {
        acc[result.band] += 1;
        return acc;
      },
      { green: 0, orange: 0, red: 0 } as Record<ScoreBand, number>,
    );
  }, [scoredVenues]);

  return (
    <div
      role="region"
      aria-label="Eskişehir erişilebilirlik haritası"
      className={`relative h-full w-full overflow-hidden bg-stone-200 dark:bg-slate-900 ${
        isPickingLocation ? 'cursor-crosshair' : ''
      } ${darkMode ? 'eriste-map-dark' : ''}`}
    >
      <MapContainer
        center={ESKISEHIR_CENTER}
        zoom={DEFAULT_ZOOM}
        scrollWheelZoom
        className={`z-0 h-full w-full ${
          isPickingLocation ? '!cursor-crosshair' : ''
        }`}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapController
          isPickingLocation={isPickingLocation}
          onPickLocation={onPickLocation}
          selectedVenueId={selectedVenueId}
          mode={mode}
          isVisible={isVisible}
          venues={venues}
        />

        {draftCoordinates && (
          <Marker
            position={[draftCoordinates.lat, draftCoordinates.lng]}
            icon={createDraftPinIcon()}
            title="Yeni mekan konumu"
            alt="Yeni mekan taslak konumu"
            zIndexOffset={1200}
          />
        )}

        {scoredVenues.map(
          ({ venue, result }: { venue: Venue; result: VenueScoreResult }) => {
            const isSelected = venue.id === selectedVenueId;
            const bandMeta = SCORE_BAND_META[result.band];
            const roundedScore = Math.round(result.score);
            const icon = createScorePinIcon(
              result.score,
              result.band,
              isSelected,
              colorblindMode,
            );
            const accessiblePinLabel = `${venue.name} (${venue.category}, ${venue.district}) — Skor: ${roundedScore}/100, ${bandMeta.label}`;

            return (
              <Marker
                key={`${venue.id}-${selectedProfile}-${roundedScore}-${isSelected ? 'sel' : 'def'}-${colorblindMode ? 'cb' : 'std'}`}
                position={[venue.lat, venue.lng]}
                icon={icon}
                title={accessiblePinLabel}
                alt={accessiblePinLabel}
                zIndexOffset={isSelected ? 1000 : 0}
                eventHandlers={{
                  click: () => {
                    if (!isPickingLocation) {
                      onSelectVenue(venue.id);
                    }
                  },
                }}
              >
                <Tooltip direction="top" offset={[0, -4]} opacity={0.98}>
                  <div className="min-w-[165px] space-y-0.5 text-xs">
                    <div className="font-bold text-stone-900">{venue.name}</div>
                    <div className="text-stone-600">
                      {venue.category} • {venue.district}
                    </div>
                    <div className="pt-0.5 font-semibold tabular-nums text-stone-900">
                      Skor: {roundedScore}/100 • Güven: %
                      {Math.round(result.confidencePercent)}
                    </div>
                  </div>
                </Tooltip>
              </Marker>
            );
          },
        )}
      </MapContainer>

      {/* Harita Lejantı */}
      <div
        aria-label="Skor aralıkları özeti"
        className="pointer-events-auto absolute bottom-3 left-3 z-[400] rounded-lg border border-stone-200 bg-white/95 px-3 py-2 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/95"
      >
        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-stone-800 dark:text-slate-200">
          <MapPin className="h-3 w-3" aria-hidden="true" />
          <span>Skor Dağılımı ({venues.length})</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium tabular-nums text-stone-700 dark:text-slate-300">
          {(['green', 'orange', 'red'] as const).map((band) => {
            const meta = SCORE_BAND_META[band];
            const colorHex = colorblindMode ? meta.colorblindHex : meta.hex;
            const rangeText =
              band === 'green' ? '≥75' : band === 'orange' ? '45–74' : '<45';
            return (
              <span key={band} className="inline-flex items-center gap-1">
                <span
                  style={{ backgroundColor: colorHex }}
                  className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-[8px] font-bold text-white"
                >
                  {colorblindMode ? meta.symbol : ''}
                </span>
                {rangeText} ({bandCounts[band]})
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
