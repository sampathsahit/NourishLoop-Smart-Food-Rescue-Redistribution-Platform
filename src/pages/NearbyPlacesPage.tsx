import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { ArrowLeft, Building2, ExternalLink, HeartHandshake, LocateFixed, MapPin, Phone, RefreshCw } from 'lucide-react';
import { NourishLogo } from '../components/NourishLogo';
import { usePlatform } from '../contexts/PlatformContext';
import { isLiveApiConfigured, nourishApi } from '../services/apiClient';
import { primaryBtnCls } from '../components/common/UI';

export interface RealNearbyPlace {
  id: string;
  name: string;
  category: string;
  address: string;
  lat: number;
  lon: number;
  distance_km: number;
  phone?: string | null;
  website?: string | null;
  maps_url: string;
  source: string;
  is_verified_partner: boolean;
}

const DEFAULT_CENTER: [number, number] = [17.6868, 83.2185]; // Visakhapatnam, Andhra Pradesh default until user clicks Use My GPS

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

async function fetchOverpassDirect(lat: number, lon: number, kind: 'ngo' | 'donor' | 'all', radiusM: number): Promise<RealNearbyPlace[]> {
  const clauses =
    kind === 'ngo'
      ? `node["office"~"ngo|charity|foundation|association"](around:${radiusM},${lat},${lon});way["office"~"ngo|charity|foundation|association"](around:${radiusM},${lat},${lon});node["amenity"~"social_facility|soup_kitchen|food_bank"](around:${radiusM},${lat},${lon});way["amenity"~"social_facility|soup_kitchen|food_bank"](around:${radiusM},${lat},${lon});node["social_facility"](around:${radiusM},${lat},${lon});`
      : kind === 'donor'
      ? `node["amenity"~"restaurant|cafe|fast_food"](around:${radiusM},${lat},${lon});node["tourism"~"hotel|guest_house"](around:${radiusM},${lat},${lon});node["shop"~"bakery|supermarket|greengrocer|farm"](around:${radiusM},${lat},${lon});`
      : `node["office"~"ngo|charity|foundation"](around:${radiusM},${lat},${lon});node["amenity"~"social_facility|soup_kitchen|food_bank|restaurant"](around:${radiusM},${lat},${lon});node["shop"~"bakery|supermarket|greengrocer"](around:${radiusM},${lat},${lon});`;

  const query = `[out:json][timeout:15];(${clauses});out center 40;`;
  const resp = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: new URLSearchParams({ data: query }),
  });
  if (!resp.ok) throw new Error(`OpenStreetMap Overpass request failed (${resp.status})`);
  const json = (await resp.json()) as { elements?: Array<Record<string, unknown>> };
  const elements = json.elements || [];
  const seen = new Set<string>();
  const out: RealNearbyPlace[] = [];

  for (const el of elements) {
    const tags = (el.tags || {}) as Record<string, string>;
    const name = (tags.name || tags.operator || '').trim();
    if (!name) continue;
    const center = (el.center || {}) as { lat?: number; lon?: number };
    const pLat = typeof el.lat === 'number' ? el.lat : center.lat;
    const pLon = typeof el.lon === 'number' ? el.lon : center.lon;
    if (typeof pLat !== 'number' || typeof pLon !== 'number') continue;
    const key = `${name.toLowerCase()}|${pLat.toFixed(4)}|${pLon.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const cat = (tags.office || tags.social_facility || tags.amenity || tags.tourism || tags.shop || 'organization')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const address = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'] || tags['addr:neighbourhood'], tags['addr:city']]
      .filter(Boolean)
      .join(', ');
    out.push({
      id: `osm-${String(el.type || 'n')}-${String(el.id)}`,
      name,
      category: cat,
      address: address || tags['addr:full'] || '',
      lat: pLat,
      lon: pLon,
      distance_km: haversineKm(lat, lon, pLat, pLon),
      phone: tags.phone || tags['contact:phone'] || null,
      website: tags.website || tags['contact:website'] || null,
      maps_url: `https://www.google.com/maps/search/?api=1&query=${pLat},${pLon}`,
      source: 'OpenStreetMap',
      is_verified_partner: false,
    });
  }
  return out.sort((a, b) => a.distance_km - b.distance_km).slice(0, 30);
}

const makePin = (color: string, label: string) =>
  L.divIcon({
    className: 'nl-leaflet-pin',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:${color};color:#011F12;border:2px solid #FFF1C7;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;box-shadow:0 4px 12px rgba(0,0,0,0.45);">${label}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

const RecenterMap: React.FC<{ center: [number, number] }> = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 13);
  }, [center, map]);
  return null;
};

export const NearbyPlacesPage: React.FC = () => {
  const { state } = usePlatform();
  const [center, setCenter] = useState<[number, number]>(DEFAULT_CENTER);
  const [kind, setKind] = useState<'ngo' | 'donor' | 'all'>('ngo');
  const [radiusM, setRadiusM] = useState(15000);
  const [searchText, setSearchText] = useState('');
  const [places, setPlaces] = useState<RealNearbyPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [usedGps, setUsedGps] = useState(false);

  const loadPlaces = useCallback(
    async (lat: number, lon: number, targetKind: 'ngo' | 'donor' | 'all', radius: number) => {
      setLoading(true);
      setError('');
      try {
        if (isLiveApiConfigured) {
          try {
            const res = await nourishApi.nearbyPlaces(lat, lon, targetKind, radius);
            setPlaces(res.places);
            return;
          } catch {
            // Fall through to direct OpenStreetMap Overpass lookup
          }
        }
        const direct = await fetchOverpassDirect(lat, lon, targetKind, radius);
        setPlaces(direct);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to fetch nearby places from OpenStreetMap.');
        setPlaces([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadPlaces(center[0], center[1], kind, radiusM);
  }, [center, kind, radiusM, loadPlaces]);

  const locateMe = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser.');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUsedGps(true);
        setCenter([pos.coords.latitude, pos.coords.longitude]);
      },
      () => {
        setLoading(false);
        setError('Location permission denied. Allow GPS access in your browser to search around you.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const savedNgos = state.users.filter(
    (u) => u.role === 'receiver' && typeof u.latitude === 'number' && typeof u.longitude === 'number'
  );

  const visiblePlaces = searchText.trim()
    ? places.filter(
        (p) =>
          p.name.toLowerCase().includes(searchText.trim().toLowerCase()) ||
          p.category.toLowerCase().includes(searchText.trim().toLowerCase()) ||
          p.address.toLowerCase().includes(searchText.trim().toLowerCase())
      )
    : places;

  return (
    <div className="min-h-screen bg-[#011F12] text-[#FFF1C7]">
      <header className="border-b border-[#E5C66A]/20 bg-[#011F12]/95 px-5 py-4 backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-4">
          <Link to="/"><NourishLogo /></Link>
          <div className="flex items-center gap-3">
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#E5C66A]">
              <ArrowLeft className="h-4 w-4" /> Home
            </Link>
            <Link to="/select-role" className={primaryBtnCls}>Join NourishLoop</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1380px] px-5 py-10 sm:px-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E5C66A]">
              Live OpenStreetMap Directory
            </p>
            <h1 className="mt-2 font-display text-3xl text-[#FFF1C7] sm:text-4xl">
              Find Real Nearby <span className="gold-text-gradient">Trusts & Food Businesses</span>
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#FFF1C7]/72">
              Real-world NGOs, charitable trusts, shelters, hotels, bakeries, and fruit shops fetched live via OpenStreetMap around your GPS.
              Places listed here are <strong>for discovery &amp; outreach</strong> — they are not claimed as verified NourishLoop partners until they register and pass Admin review.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={locateMe} className={primaryBtnCls}>
              <LocateFixed className="h-4 w-4" /> {usedGps ? 'Update My GPS' : 'Use My GPS'}
            </button>
            <button
              type="button"
              onClick={() => void loadPlaces(center[0], center[1], kind, radiusM)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5C66A]/35 bg-[#02422A]/50 px-4 py-2.5 text-xs font-medium text-[#F5D98C] hover:border-[#F5D98C]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-7 flex flex-wrap items-center gap-3">
          {([
            ['ngo', 'Charitable Trusts & NGOs', HeartHandshake],
            ['donor', 'Hotels, Bakeries & Fruit Shops', Building2],
            ['all', 'All Nearby Places', MapPin],
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setKind(key)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-all ${
                kind === key
                  ? 'bg-gradient-to-r from-[#E5C66A] to-[#F5D98C] text-[#011F12]'
                  : 'border border-[#E5C66A]/25 bg-[#02422A]/35 text-[#FFF1C7]/80 hover:border-[#E5C66A]/55'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
          <select
            value={radiusM}
            onChange={(e) => setRadiusM(Number(e.target.value))}
            aria-label="Search radius"
            className="rounded-full border border-[#E5C66A]/30 bg-[#02422A]/60 px-4 py-2 text-xs text-[#FFF1C7] focus:border-[#F5D98C] focus:outline-none"
          >
            <option value={2000}>Within 2 km</option>
            <option value={5000}>Within 5 km</option>
            <option value={10000}>Within 10 km</option>
            <option value={15000}>Within 15 km</option>
            <option value={20000}>Within 20 km</option>
          </select>
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search trust, NGO, hotel, shop..."
            aria-label="Filter nearby places"
            className="w-full max-w-[240px] rounded-full border border-[#E5C66A]/30 bg-[#02422A]/60 px-4 py-2 text-xs text-[#FFF1C7] placeholder:text-[#FFF1C7]/45 focus:border-[#F5D98C] focus:outline-none"
          />
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-amber-400/45 bg-amber-500/12 px-4 py-3 text-xs text-amber-200">
            {error}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive Map */}
          <div className="overflow-hidden rounded-2xl border border-[#E5C66A]/28 bg-[#01180E] lg:col-span-7">
            <MapContainer
              center={center}
              zoom={13}
              className="nl-dark-map h-[460px] w-full"
              style={{ height: '460px', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <RecenterMap center={center} />
              <Marker position={center} icon={makePin('#38bdf8', '•')}>
                <Popup>{usedGps ? 'Your live GPS location' : 'Default search center (click Use My GPS)'}</Popup>
              </Marker>
              {savedNgos.map((n) => (
                <Marker
                  key={`nl-${n.id}`}
                  position={[n.latitude as number, n.longitude as number]}
                  icon={makePin('#F5D98C', '★')}
                >
                  <Tooltip permanent direction="top" offset={[0, -14]} className="nl-map-label">
                    ★ {n.organizationName}
                  </Tooltip>
                  <Popup>
                    <div className="space-y-1 font-sans text-xs">
                      <strong>{n.organizationName}</strong>
                      <div className="text-[11px] font-semibold text-emerald-700">NourishLoop Registered Trust</div>
                      <div className="text-[11px]">{n.address}, {n.city}</div>
                    </div>
                  </Popup>
                </Marker>
              ))}
              {visiblePlaces.map((p) => (
                <Marker
                  key={p.id}
                  position={[p.lat, p.lon]}
                  icon={makePin(kind === 'donor' ? '#E5C66A' : '#47884C', kind === 'donor' ? 'D' : 'N')}
                >
                  <Tooltip permanent direction="top" offset={[0, -14]} className="nl-map-label">
                    {p.name.length > 26 ? `${p.name.slice(0, 24)}…` : p.name}
                  </Tooltip>
                  <Popup>
                    <div className="space-y-1 font-sans text-xs">
                      <strong>{p.name}</strong>
                      <div className="text-[11px] opacity-80">{p.category} · {p.distance_km} km away</div>
                      {p.address && <div className="text-[11px]">{p.address}</div>}
                      <a href={p.maps_url} target="_blank" rel="noreferrer" className="inline-block font-semibold text-emerald-700 underline">
                        Open in Google Maps
                      </a>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>

          {/* Results List */}
          <div className="space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between text-xs text-[#FFF1C7]/70">
              <span>{loading ? 'Searching live OpenStreetMap data...' : `${visiblePlaces.length} real place(s) found`}</span>
              <span className="text-[10px] uppercase tracking-[0.14em] text-[#E5C66A]">External Map Data</span>
            </div>

            <div className="max-h-[430px] space-y-3 overflow-y-auto pr-1">
              {!loading && visiblePlaces.length === 0 && (
                <div className="rounded-2xl border border-[#E5C66A]/20 bg-[#02422A]/25 p-6 text-center text-xs text-[#FFF1C7]/70">
                  No mapped {kind === 'ngo' ? 'charitable trusts/NGOs' : 'food businesses'} found in this radius yet. Try increasing the radius to 10–20 km or clicking <strong>Use My GPS</strong>.
                </div>
              )}

              {visiblePlaces.map((p) => (
                <div key={p.id} className="luxury-card rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base text-[#FFF1C7]">{p.name}</h3>
                      <p className="mt-0.5 text-[11px] uppercase tracking-[0.12em] text-[#E5C66A]/85">
                        {p.category} · {p.distance_km} km
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[9px] uppercase tracking-[0.12em] text-[#FFF1C7]/70">
                      OSM
                    </span>
                  </div>
                  {p.address && <p className="mt-2 text-xs text-[#FFF1C7]/72">{p.address}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px]">
                    <a
                      href={p.maps_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#F5D98C] hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Google Maps Directions
                    </a>
                    {p.phone && (
                      <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1 text-[#FFF1C7]/75 hover:text-[#FFF1C7]">
                        <Phone className="h-3.5 w-3.5" /> {p.phone}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
