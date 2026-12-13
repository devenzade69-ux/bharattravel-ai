import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ItineraryDay } from '../../types/trip';

interface DestinationMapProps {
  destination: string;
  itinerary?: ItineraryDay[];
}

interface MapLocation {
  name: string;
  lat: number;
  lon: number;
  category: string;
  isMain?: boolean;
}

const geoCache = new Map<string, { main: MapLocation; attractions: MapLocation[] }>();

const createPinIcon = (isMain: boolean) =>
  L.divIcon({
    className: 'custom-leaflet-pin',
    html: isMain
      ? `<div style="width:32px;height:32px;border-radius:50% 50% 50% 0;background:#00458d;border:3px solid #ffffff;transform:rotate(-45deg);box-shadow:0 4px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><div style="width:10px;height:10px;border-radius:50%;background:#ffba20;transform:rotate(45deg);"></div></div>`
      : `<div style="width:24px;height:24px;border-radius:50% 50% 50% 0;background:#5d4100;border:2px solid #ffffff;transform:rotate(-45deg);box-shadow:0 3px 8px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;"><div style="width:7px;height:7px;border-radius:50%;background:#ffdea8;transform:rotate(45deg);"></div></div>`,
    iconSize: isMain ? [32, 32] : [24, 24],
    iconAnchor: isMain ? [16, 32] : [12, 24],
    popupAnchor: [0, isMain ? -30 : -22],
  });

export const DestinationMap: React.FC<DestinationMapProps> = ({ destination, itinerary = [] }) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [mainLocation, setMainLocation] = useState<MapLocation | null>(null);
  const [nearbyAttractions, setNearbyAttractions] = useState<MapLocation[]>([]);
  const [activePlace, setActivePlace] = useState<string | null>(null);

  // Extract unique planned places from the itinerary
  const itineraryPlaces = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    itinerary.forEach((day) => {
      [day.morning, day.afternoon, day.evening].forEach((slot) => {
        if (slot?.placesToVisit) {
          slot.placesToVisit.forEach((p) => {
            const clean = p?.trim();
            if (clean && !seen.has(clean.toLowerCase())) {
              seen.add(clean.toLowerCase());
              list.push(clean);
            }
          });
        }
      });
    });
    return list.slice(0, 8);
  }, [itinerary]);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const loadMapData = async () => {
      if (!destination.trim()) return;
      setLoading(true);
      setError(null);

      const cacheKey = destination.trim().toLowerCase();
      if (geoCache.has(cacheKey)) {
        const cached = geoCache.get(cacheKey)!;
        if (isMounted) {
          setMainLocation(cached.main);
          setNearbyAttractions(cached.attractions);
          setLoading(false);
        }
        return;
      }

      try {
        // 1. Geocode main destination via OpenStreetMap Nominatim
        const query = destination.toLowerCase().includes('india')
          ? destination
          : `${destination}, India`;
        let nomRes = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`,
          { signal: controller.signal, headers: { Accept: 'application/json' } }
        );
        let nomData = nomRes.ok ? await nomRes.json() : [];

        if (!Array.isArray(nomData) || nomData.length === 0) {
          nomRes = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(destination)}`,
            { signal: controller.signal, headers: { Accept: 'application/json' } }
          );
          nomData = nomRes.ok ? await nomRes.json() : [];
        }

        if (!Array.isArray(nomData) || nomData.length === 0) {
          throw new Error(`Could not locate "${destination}" on OpenStreetMap.`);
        }

        const lat = parseFloat(nomData[0].lat);
        const lon = parseFloat(nomData[0].lon);
        const mainLoc: MapLocation = {
          name: destination,
          lat,
          lon,
          category: 'Destination Center',
          isMain: true,
        };

        // 2. Query real nearby landmarks around the destination via Wikipedia GeoSearch API (CORS-enabled)
        let attractions: MapLocation[] = [];
        try {
          const wikiController = new AbortController();
          const wikiTimeout = setTimeout(() => wikiController.abort(), 7000);
          const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lon}&gsradius=10000&gslimit=12&format=json&origin=*`;
          const wikiRes = await fetch(wikiUrl, { signal: wikiController.signal });
          clearTimeout(wikiTimeout);

          if (wikiRes.ok) {
            const wikiData = await wikiRes.json();
            const cityBase = destination.split(',')[0].trim().toLowerCase();
            if (Array.isArray(wikiData?.query?.geosearch)) {
              for (const item of wikiData.query.geosearch) {
                const title = item?.title?.trim();
                if (!title) continue;
                const lowerTitle = title.toLowerCase();
                if (lowerTitle === cityBase || lowerTitle.startsWith('kingdom of ')) continue;
                if (typeof item.lat === 'number' && typeof item.lon === 'number') {
                  const distKm = typeof item.dist === 'number'
                    ? (item.dist >= 1000 ? `${(item.dist / 1000).toFixed(1)} km away` : `${Math.round(item.dist)} m away`)
                    : 'Nearby landmark';
                  attractions.push({
                    name: title,
                    lat: item.lat,
                    lon: item.lon,
                    category: distKm,
                  });
                }
                if (attractions.length >= 8) break;
              }
            }
          }
        } catch {
          // Non-fatal: still render destination pin even if nearby search fails
        }

        geoCache.set(cacheKey, { main: mainLoc, attractions });

        if (isMounted) {
          setMainLocation(mainLoc);
          setNearbyAttractions(attractions);
          setLoading(false);
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        if (isMounted) {
          setError(err?.message || 'Unable to load interactive map right now.');
          setLoading(false);
        }
      }
    };

    loadMapData();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [destination]);

  // Initialize and clean up Leaflet map instance
  useEffect(() => {
    if (!mapContainerRef.current || !mainLocation) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }
    markersRef.current.clear();

    const map = L.map(mapContainerRef.current, {
      center: [mainLocation.lat, mainLocation.lon],
      zoom: 12,
      scrollWheelZoom: false,
    });
    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(map);

    const bounds = L.latLngBounds([[mainLocation.lat, mainLocation.lon]]);

    const mainMarker = L.marker([mainLocation.lat, mainLocation.lon], {
      icon: createPinIcon(true),
    })
      .addTo(map)
      .bindPopup(`<strong>${mainLocation.name}</strong><br/><span style="font-size:12px;color:#52606d;">Destination Center</span>`);
    markersRef.current.set(mainLocation.name, mainMarker);

    nearbyAttractions.forEach((spot) => {
      const marker = L.marker([spot.lat, spot.lon], {
        icon: createPinIcon(false),
      })
        .addTo(map)
        .bindPopup(
          `<strong>${spot.name}</strong><br/><span style="font-size:12px;color:#5d4100;text-transform:capitalize;">${spot.category}</span>`
        );
      markersRef.current.set(spot.name, marker);
      bounds.extend([spot.lat, spot.lon]);
    });

    if (nearbyAttractions.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    }

    // Ensure proper tile sizing inside modals or lazy tabs
    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      markersRef.current.clear();
    };
  }, [mainLocation, nearbyAttractions]);

  const focusPlace = (spot: MapLocation) => {
    setActivePlace(spot.name);
    const map = mapInstanceRef.current;
    const marker = markersRef.current.get(spot.name);
    if (map && marker) {
      map.setView([spot.lat, spot.lon], 14, { animate: true });
      marker.openPopup();
    }
  };

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-card p-6 md:p-8 custom-shadow space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="font-headline-md text-headline-md text-primary font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-2xl" data-icon="map">
              map
            </span>
            <span>Interactive Map & Nearby Attractions</span>
          </h3>
          <p className="text-body-sm text-on-surface-variant">
            Explore {destination} and real nearby landmarks powered by OpenStreetMap
          </p>
        </div>
        {mainLocation && (
          <a
            href={`https://www.openstreetmap.org/?mlat=${mainLocation.lat}&mlon=${mainLocation.lon}#map=13/${mainLocation.lat}/${mainLocation.lon}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 shrink-0"
          >
            <span>Open in OpenStreetMap</span>
            <span className="material-symbols-outlined text-sm" data-icon="open_in_new">
              open_in_new
            </span>
          </a>
        )}
      </div>

      {loading && (
        <div className="h-[320px] rounded-2xl bg-surface-container-low border border-outline-variant/30 flex flex-col items-center justify-center gap-3 animate-pulse">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-body-sm text-on-surface-variant font-medium">
            Loading OpenStreetMap for {destination}...
          </span>
        </div>
      )}

      {error && !loading && (
        <div className="p-4 bg-surface-container-low border border-outline-variant/40 rounded-2xl text-body-sm text-on-surface-variant flex items-center gap-2">
          <span className="material-symbols-outlined text-outline" data-icon="location_off">
            location_off
          </span>
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && mainLocation && (
        <div
          ref={mapContainerRef}
          className="w-full h-[320px] md:h-[360px] rounded-2xl overflow-hidden border border-outline-variant/40 z-0"
          aria-label={`Interactive map of ${destination}`}
        />
      )}

      {/* Nearby OSM Attractions */}
      {!loading && nearbyAttractions.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-outline">
            Nearby Landmarks on Map (Click to focus)
          </p>
          <div className="flex flex-wrap gap-2">
            {nearbyAttractions.map((spot) => (
              <button
                key={spot.name}
                type="button"
                onClick={() => focusPlace(spot)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  activePlace === spot.name
                    ? 'bg-primary text-white border-primary shadow-sm'
                    : 'bg-surface-container-low text-on-surface-variant border-outline-variant/50 hover:border-primary hover:text-primary'
                }`}
              >
                <span className="material-symbols-outlined text-sm" data-icon="place">
                  place
                </span>
                <span>{spot.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Planned Itinerary Stops */}
      {itineraryPlaces.length > 0 && (
        <div className="pt-2 border-t border-outline-variant/20 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-outline">
            Featured Itinerary Stops
          </p>
          <div className="flex flex-wrap gap-2">
            {itineraryPlaces.map((place) => (
              <a
                key={place}
                href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${place}, ${destination}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1 bg-secondary-container/70 text-on-secondary-container rounded-full text-xs font-medium hover:bg-secondary-container transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-xs text-primary" data-icon="explore">
                  explore
                </span>
                <span>{place}</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
