import React, { useEffect, useState } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import { usePlatform } from '../../contexts/PlatformContext';

interface MapPinItem {
  id: string;
  label: string;
  x: number;
  y: number;
  kind: 'donor' | 'receiver' | 'courier';
  meta?: string;
}

// Map demo 0..100 coordinates onto Visakhapatnam, Andhra Pradesh metro lat/lng bounds
const BASE_LAT = 17.6868;
const BASE_LNG = 83.2185;
const toLatLng = (pt: { x: number; y: number }): [number, number] => [
  BASE_LAT + (50 - pt.y) * 0.0014,
  BASE_LNG + (pt.x - 50) * 0.0018,
];

function makeMarkerIcon(kind: MapPinItem['kind']): L.DivIcon {
  const color =
    kind === 'donor' ? '#E5C66A' : kind === 'receiver' ? '#47884C' : '#38bdf8';
  const text = kind === 'donor' ? 'D' : kind === 'receiver' ? 'N' : 'C';
  return L.divIcon({
    className: 'nl-leaflet-pin',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:${color};color:#011F12;border:2px solid #FFF1C7;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;box-shadow:0 4px 12px rgba(0,0,0,0.45);">${text}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

const RecenterButton: React.FC<{ onLocated: (pos: [number, number]) => void }> = ({ onLocated }) => {
  const map = useMap();
  const [busy, setBusy] = useState(false);

  const locate = () => {
    if (!navigator.geolocation) return;
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        map.flyTo(next, 14, { duration: 1 });
        onLocated(next);
        setBusy(false);
      },
      () => setBusy(false),
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  return (
    <button
      type="button"
      onClick={locate}
      disabled={busy}
      title="Center on my GPS location"
      className="absolute right-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-full border border-[#E5C66A]/45 bg-[#011F12]/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#F5D98C] backdrop-blur-md hover:border-[#F5D98C]"
    >
      <LocateFixed className="h-3.5 w-3.5" />
      {busy ? 'Locating…' : 'Use GPS'}
    </button>
  );
};

export const RouteMapPreview: React.FC<{
  pins: MapPinItem[];
  routeFrom?: { x: number; y: number };
  routeTo?: { x: number; y: number };
  caption?: string;
  heightClass?: string;
}> = ({ pins, routeFrom, routeTo, caption = 'OpenStreetMap · Interactive View', heightClass = 'h-72' }) => {
  const { state } = usePlatform();
  const savedNgos = state.users.filter(
    (u) => u.role === 'receiver' && typeof u.latitude === 'number' && typeof u.longitude === 'number'
  );
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const [roadCoords, setRoadCoords] = useState<Array<[number, number]> | null>(null);
  const center: [number, number] = pins[0] ? toLatLng(pins[0]) : [BASE_LAT, BASE_LNG];

  useEffect(() => {
    if (!routeFrom || !routeTo) {
      setRoadCoords(null);
      return;
    }
    const [lat1, lng1] = toLatLng(routeFrom);
    const [lat2, lng2] = toLatLng(routeTo);
    let cancelled = false;
    fetch(
      `https://router.project-osrm.org/route/v1/driving/${lng1},${lat1};${lng2},${lat2}?overview=full&geometries=geojson`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { routes?: Array<{ geometry?: { coordinates?: Array<[number, number]> } }> } | null) => {
        if (cancelled) return;
        const coords = json?.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(coords) && coords.length > 1) {
          setRoadCoords(coords.map(([lng, lat]) => [lat, lng]));
        } else {
          setRoadCoords(null);
        }
      })
      .catch(() => {
        if (!cancelled) setRoadCoords(null);
      });
    return () => {
      cancelled = true;
    };
  }, [routeFrom?.x, routeFrom?.y, routeTo?.x, routeTo?.y]);

  const polylinePositions: Array<[number, number]> | null =
    roadCoords || (routeFrom && routeTo ? [toLatLng(routeFrom), toLatLng(routeTo)] : null);

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-[#E5C66A]/28 bg-[#01180E] ${heightClass}`}>
      <MapContainer
        center={center}
        zoom={13}
        scrollWheelZoom={false}
        className="nl-dark-map h-full w-full"
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {polylinePositions && (
          <Polyline
            positions={polylinePositions}
            pathOptions={{
              color: '#E5C66A',
              weight: 3.5,
              dashArray: roadCoords ? undefined : '8 6',
              opacity: 0.9,
            }}
          />
        )}

        {pins.map((pin) => (
          <Marker key={pin.id} position={toLatLng(pin)} icon={makeMarkerIcon(pin.kind)}>
            <Tooltip permanent direction="top" offset={[0, -14]} className="nl-map-label">
              {pin.label.length > 22 ? `${pin.label.slice(0, 20)}…` : pin.label}
            </Tooltip>
            <Popup>
              <div className="text-xs font-sans">
                <strong>{pin.label}</strong>
                {pin.meta && <div>{pin.meta}</div>}
                <div className="uppercase opacity-70">{pin.kind}</div>
              </div>
            </Popup>
          </Marker>
        ))}

        {savedNgos.map((n) => (
          <Marker
            key={`saved-ngo-${n.id}`}
            position={[n.latitude as number, n.longitude as number]}
            icon={makeMarkerIcon('receiver')}
          >
            <Tooltip permanent direction="top" offset={[0, -14]} className="nl-map-label">
              ★ {n.organizationName}
            </Tooltip>
            <Popup>
              <div className="text-xs font-sans">
                <strong>{n.organizationName}</strong>
                <div>Registered NGO / Trust</div>
                <div>{n.address}, {n.city}</div>
              </div>
            </Popup>
          </Marker>
        ))}

        {userPos && (
          <Marker position={userPos} icon={makeMarkerIcon('courier')}>
            <Popup>Your current GPS location</Popup>
          </Marker>
        )}

        <RecenterButton onLocated={setUserPos} />
      </MapContainer>

      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-3 rounded-full border border-[#E5C66A]/28 bg-[#011F12]/90 px-3 py-1 text-[10px] text-[#FFF1C7]/82 backdrop-blur-md">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#E5C66A]" /> Donor</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#47884C]" /> NGO</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sky-400" /> Courier</span>
        <span className="hidden text-[#F5D98C]/75 sm:inline">· {caption}</span>
      </div>
    </div>
  );
};
