import React, { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Navigation, Radio, WifiOff } from 'lucide-react';
import { getStoredTokens, isLiveApiConfigured, nourishApi } from '../../services/apiClient';
import { NourishWsClient } from '../../services/wsClient';

const driverPin = L.divIcon({
  className: 'nl-leaflet-pin',
  html: `<div style="width:30px;height:30px;border-radius:9999px;background:#38bdf8;color:#011F12;border:2px solid #FFF1C7;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;box-shadow:0 0 18px rgba(56,189,248,0.65);">C</div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const FollowDriver: React.FC<{ pos: [number, number] }> = ({ pos }) => {
  const map = useMap();
  useEffect(() => {
    map.panTo(pos, { animate: true, duration: 0.6 });
  }, [map, pos]);
  return null;
};

interface LiveLoc {
  latitude: number;
  longitude: number;
  recorded_at?: string;
}

export const LiveDriverTracker: React.FC<{ assignmentId: string; title?: string }> = ({ assignmentId, title }) => {
  const [status, setStatus] = useState<string>('WAITING');
  const [driverName, setDriverName] = useState<string>('Assigned Courier');
  const [liveLoc, setLiveLoc] = useState<LiveLoc | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isLiveApiConfigured) return;
    let cancelled = false;

    const loadSnapshot = () => {
      nourishApi
        .getDeliveryTracking(assignmentId)
        .then((data) => {
          if (cancelled) return;
          setStatus(String(data.status || 'ACTIVE'));
          setIsStale(Boolean(data.is_stale));
          const driver = data.driver as { name?: string } | null;
          if (driver?.name) setDriverName(driver.name);
          const loc = data.live_location as LiveLoc | null;
          if (loc && typeof loc.latitude === 'number' && typeof loc.longitude === 'number') {
            setLiveLoc(loc);
          }
          setError('');
        })
        .catch((err: unknown) => {
          if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load driver location.');
        });
    };

    loadSnapshot();
    const poll = window.setInterval(loadSnapshot, 15000);

    const { accessToken } = getStoredTokens();
    const ws = accessToken
      ? new NourishWsClient(
          accessToken,
          (evt) => {
            if (evt.assignment_id !== assignmentId) return;
            if (evt.type === 'delivery.location_updated' && typeof evt.latitude === 'number' && typeof evt.longitude === 'number') {
              setLiveLoc({ latitude: evt.latitude, longitude: evt.longitude, recorded_at: String(evt.recorded_at || '') });
              setIsStale(false);
            }
            if (evt.type === 'delivery.status_updated' && evt.status) {
              setStatus(String(evt.status));
            }
          },
          (ok) => setConnected(ok)
        )
      : null;
    ws?.connect();

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      ws?.disconnect();
    };
  }, [assignmentId]);

  const pos: [number, number] | null = liveLoc ? [liveLoc.latitude, liveLoc.longitude] : null;
  const moving = ['ACCEPTED', 'PICKUP_PENDING', 'PICKED_UP', 'IN_TRANSIT'].includes(status) && Boolean(pos) && !isStale;

  return (
    <div className="luxury-card space-y-3 rounded-2xl border-[#E5C66A]/35 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-sky-300" />
          <span className="font-display text-sm text-[#FFF1C7]">{title || `Live Driver · ${driverName}`}</span>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em]">
          {moving ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-emerald-300">
              <Radio className="h-3 w-3 animate-pulse" /> Driver Moving Live
            </span>
          ) : isStale ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-amber-300">
              <WifiOff className="h-3 w-3" /> Location Stale
            </span>
          ) : (
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[#FFF1C7]/75">{status.replace(/_/g, ' ')}</span>
          )}
          <span className={connected ? 'text-emerald-300' : 'text-[#FFF1C7]/45'}>{connected ? 'WS Live' : 'Polling'}</span>
        </div>
      </div>

      {error && <p className="text-[11px] text-rose-300">{error}</p>}

      {pos ? (
        <div className="overflow-hidden rounded-xl border border-[#E5C66A]/22">
          <MapContainer center={pos} zoom={14} className="nl-dark-map h-52 w-full" style={{ height: '208px', width: '100%' }}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FollowDriver pos={pos} />
            <Marker position={pos} icon={driverPin}>
              <Tooltip permanent direction="top" offset={[0, -16]} className="nl-map-label">
                {driverName}
              </Tooltip>
              <Popup>
                <strong>{driverName}</strong>
                <div>Status: {status}</div>
                {liveLoc?.recorded_at && <div>Updated: {new Date(liveLoc.recorded_at).toLocaleTimeString()}</div>}
              </Popup>
            </Marker>
          </MapContainer>
        </div>
      ) : (
        <p className="rounded-xl border border-white/10 bg-[#01180E]/70 px-3 py-4 text-center text-[11px] text-[#FFF1C7]/65">
          {isLiveApiConfigured
            ? 'Waiting for the driver to start sharing real GPS location...'
            : 'Live driver GPS streams appear automatically when connected to the backend API.'}
        </p>
      )}
    </div>
  );
};
