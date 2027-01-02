import React, { useCallback, useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { CheckCircle2, LocateFixed, MapPin, RefreshCw, Snowflake, Sparkles } from 'lucide-react';
import { isLiveApiConfigured, nourishApi } from '../../services/apiClient';
import { usePlatform } from '../../contexts/PlatformContext';
import type { ReceiverProfile } from '../../types/platform';
import { PageHeader, inputCls, primaryBtnCls } from '../../components/common/UI';

interface NearbyNgoItem {
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  distance_km: number | null;
  beneficiaries_served: number;
  daily_requirement_kg: number;
  max_capacity_kg: number;
  storage_available: boolean;
  refrigeration_available: boolean;
  operating_hours: string | null;
  has_urgent_request: boolean;
  compatibility_score: number;
  matching_reasons: string[];
}

const makeMarker = (color: string, label: string) =>
  L.divIcon({
    className: 'nl-leaflet-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${color};color:#011F12;border:2px solid #FFF1C7;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;box-shadow:0 4px 14px rgba(0,0,0,0.5);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });

const FlyToSelected: React.FC<{ target: [number, number] | null }> = ({ target }) => {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, 14, { duration: 0.7 });
  }, [map, target]);
  return null;
};

export const NearbyNgosPage: React.FC = () => {
  const { state } = usePlatform();
  const [ngos, setNgos] = useState<NearbyNgoItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [radiusKm, setRadiusKm] = useState(25);
  const [city, setCity] = useState('');
  const [fridgeOnly, setFridgeOnly] = useState(false);
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [center, setCenter] = useState<[number, number]>([17.6868, 83.2185]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadNgos = useCallback(async () => {
    setError('');
    if (!isLiveApiConfigured) {
      const demo = state.users
        .filter((u): u is ReceiverProfile => u.role === 'receiver' && u.verificationStatus === 'VERIFIED')
        .map((u, idx) => ({
          id: u.id,
          name: u.organizationName,
          city: u.city,
          address: u.address,
          latitude: u.latitude ?? center[0] + (idx % 2 === 0 ? 0.012 : -0.014) * (idx + 1) * 0.4,
          longitude: u.longitude ?? center[1] + (idx % 2 === 0 ? 0.015 : -0.011) * (idx + 1) * 0.4,
          distance_km: Math.round((1.8 + idx * 1.4) * 10) / 10,
          beneficiaries_served: u.beneficiariesServed,
          daily_requirement_kg: u.dailyFoodRequirementKg,
          max_capacity_kg: u.maxCapacityKg,
          storage_available: u.storageAvailable,
          refrigeration_available: u.refrigerationAvailable,
          operating_hours: u.operatingHours,
          has_urgent_request: idx === 0,
          compatibility_score: Math.max(62, 94 - idx * 8),
          matching_reasons: [
            `Verified NGO serving ${u.beneficiariesServed} beneficiaries`,
            u.refrigerationAvailable ? 'Refrigeration available for cold-chain food' : 'Dry storage available',
          ],
        }));
      setNgos(demo.filter((n) => (!fridgeOnly || n.refrigeration_available) && (!urgentOnly || n.has_urgent_request)));
      return;
    }

    setLoading(true);
    try {
      const q = new URLSearchParams({
        lat: String(center[0]),
        lon: String(center[1]),
        radius_km: String(radiusKm),
        refrigeration_only: String(fridgeOnly),
        urgent_only: String(urgentOnly),
      });
      if (city.trim()) q.set('city', city.trim());
      const res = await nourishApi.nearbyVerifiedNgos(`?${q.toString()}`);
      setNgos(res.ngos as unknown as NearbyNgoItem[]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to fetch nearby verified NGOs.');
    } finally {
      setLoading(false);
    }
  }, [center, city, fridgeOnly, radiusKm, state.users, urgentOnly]);

  useEffect(() => {
    void loadNgos();
  }, [loadNgos]);

  const useGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setCenter([pos.coords.latitude, pos.coords.longitude]),
      () => setError('Location permission denied. Using default city center.')
    );
  };

  const selected = ngos.find((n) => n.id === selectedId) || null;
  const flyTarget: [number, number] | null =
    selected && selected.latitude !== null && selected.longitude !== null
      ? [selected.latitude, selected.longitude]
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Intelligent Matching"
        title="Nearby Verified NGOs"
        description="Discover verified charitable trusts ranked by requirement compatibility, distance, storage, and urgency."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={useGps} className={primaryBtnCls}>
              <LocateFixed className="h-4 w-4" /> Use My GPS
            </button>
            <button
              type="button"
              onClick={() => void loadNgos()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5C66A]/35 bg-[#02422A]/55 px-4 py-2 text-xs text-[#F5D98C]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        }
      />

      {/* Filters */}
      <div className="luxury-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Filter by city..."
          className={`${inputCls} max-w-[180px]`}
        />
        <select
          value={radiusKm}
          onChange={(e) => setRadiusKm(Number(e.target.value))}
          className={`${inputCls} max-w-[150px]`}
        >
          <option value={5}>Within 5 km</option>
          <option value={10}>Within 10 km</option>
          <option value={25}>Within 25 km</option>
          <option value={50}>Within 50 km</option>
        </select>
        <label className="flex items-center gap-2 text-xs text-[#FFF1C7]/82">
          <input type="checkbox" checked={fridgeOnly} onChange={(e) => setFridgeOnly(e.target.checked)} className="accent-[#E5C66A]" />
          <Snowflake className="h-3.5 w-3.5 text-sky-300" /> Refrigeration Only
        </label>
        <label className="flex items-center gap-2 text-xs text-[#FFF1C7]/82">
          <input type="checkbox" checked={urgentOnly} onChange={(e) => setUrgentOnly(e.target.checked)} className="accent-[#E5C66A]" />
          Urgent Needs Only
        </label>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200">{error}</div>
      )}

      {/* Split Screen */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="max-h-[540px] space-y-3 overflow-y-auto pr-1 lg:col-span-5">
          {ngos.length === 0 && !loading && (
            <div className="luxury-card rounded-2xl p-6 text-center text-xs text-[#FFF1C7]/68">
              No verified NGOs match the current filters.
            </div>
          )}
          {ngos.map((n) => {
            const active = selectedId === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setSelectedId(n.id)}
                className={`luxury-card w-full rounded-2xl p-4 text-left transition-all ${
                  active ? 'border-[#F5D98C] ring-1 ring-[#E5C66A]/60' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="inline-flex items-center gap-1.5 font-display text-base text-[#FFF1C7]">
                      {n.name} <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#E5C66A]">
                      {n.city || 'Location pending'} {n.distance_km !== null ? `· ${n.distance_km} km` : ''}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E5C66A]/20 px-2.5 py-1 text-[10px] font-bold text-[#F5D98C]">
                    <Sparkles className="h-3 w-3" /> {n.compatibility_score}%
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-[#FFF1C7]/72">
                  <span>Serves {n.beneficiaries_served}</span>
                  <span>· Daily need {n.daily_requirement_kg} kg</span>
                  {n.refrigeration_available && <span className="text-sky-300">· Cold-chain</span>}
                  {n.has_urgent_request && <span className="font-semibold text-amber-300">· Urgent Need</span>}
                </div>
                {n.matching_reasons.length > 0 && (
                  <p className="mt-2 text-[11px] text-[#FFF1C7]/68">
                    {n.matching_reasons[0]}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E5C66A]/28 bg-[#01180E] lg:col-span-7">
          <MapContainer center={center} zoom={12} className="nl-dark-map h-[540px] w-full" style={{ height: '540px', width: '100%' }}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FlyToSelected target={flyTarget} />
            <Marker position={center} icon={makeMarker('#E5C66A', 'D')}>
              <Popup>Your location</Popup>
            </Marker>
            {ngos
              .filter((n) => n.latitude !== null && n.longitude !== null)
              .map((n) => (
                <Marker
                  key={n.id}
                  position={[n.latitude as number, n.longitude as number]}
                  icon={makeMarker(n.has_urgent_request ? '#f59e0b' : '#47884C', 'N')}
                  eventHandlers={{ click: () => setSelectedId(n.id) }}
                >
                  <Tooltip permanent direction="top" offset={[0, -14]} className="nl-map-label">
                    {n.name.length > 26 ? `${n.name.slice(0, 24)}…` : n.name}
                  </Tooltip>
                  <Popup>
                    <div className="font-sans text-xs">
                      <strong>{n.name}</strong>
                      <div>Match score: {n.compatibility_score}%</div>
                      {n.distance_km !== null && <div>{n.distance_km} km away</div>}
                      {n.address && <div><MapPin className="inline h-3 w-3" /> {n.address}</div>}
                    </div>
                  </Popup>
                </Marker>
              ))}
          </MapContainer>
        </div>
      </div>
    </div>
  );
};
