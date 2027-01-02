import React, { useCallback, useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import { Building2, HeartHandshake, RefreshCw, Truck } from 'lucide-react';
import { isLiveApiConfigured, nourishApi } from '../../services/apiClient';
import { usePlatform } from '../../contexts/PlatformContext';
import { PageHeader, StatCard, inputCls, primaryBtnCls } from '../../components/common/UI';

const makePin = (color: string, label: string) =>
  L.divIcon({
    className: 'nl-leaflet-pin',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:${color};color:#011F12;border:2px solid #FFF1C7;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;box-shadow:0 4px 12px rgba(0,0,0,0.45);">${label}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

export const AdminGeospatialPage: React.FC = () => {
  const { state } = usePlatform();
  const [city, setCity] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'donor' | 'receiver'>('all');
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string; role_scope: string; verification_status: string; city: string; latitude: number; longitude: number }>>([]);
  const [deliveries, setDeliveries] = useState<Array<{ id: string; mission_code: string; status: string; urgency: string; live_location: { latitude: number; longitude: number; recorded_at?: string } | null }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    if (!isLiveApiConfigured) {
      setOrgs(
        state.users
          .filter((u) => u.role === 'donor' || u.role === 'receiver')
          .map((u, i) => ({
            id: u.id,
            name: u.organizationName,
            role_scope: u.role,
            verification_status: u.verificationStatus,
            city: u.city,
            latitude: 17.6868 + (i % 2 === 0 ? 0.01 : -0.01) * (i + 1) * 0.45,
            longitude: 83.2185 + (i % 2 === 0 ? 0.012 : -0.008) * (i + 1) * 0.45,
          }))
      );
      setDeliveries([]);
      return;
    }
    setLoading(true);
    try {
      const res = await nourishApi.adminGeospatial(city.trim() || undefined);
      setOrgs(res.organizations);
      setDeliveries(res.active_deliveries);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load geospatial overview.');
    } finally {
      setLoading(false);
    }
  }, [city, state.users]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleOrgs = orgs.filter((o) => roleFilter === 'all' || o.role_scope === roleFilter);
  const center: [number, number] = visibleOrgs[0]
    ? [visibleOrgs[0].latitude, visibleOrgs[0].longitude]
    : [17.6868, 83.2185];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations Control"
        title="Geospatial Control Center"
        description="Live map of registered donors, verified charitable trusts, and active tracked deliveries."
        actions={
          <button type="button" onClick={() => void load()} className={primaryBtnCls}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh Map
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Mapped Donors" value={orgs.filter((o) => o.role_scope === 'donor').length} icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="Mapped NGOs" value={orgs.filter((o) => o.role_scope === 'receiver').length} icon={<HeartHandshake className="h-5 w-5" />} accent="emerald" />
        <StatCard label="Active Deliveries" value={deliveries.length} icon={<Truck className="h-5 w-5" />} accent="warn" />
      </div>

      <div className="luxury-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Filter city..." className={`${inputCls} max-w-[200px]`} />
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as 'all' | 'donor' | 'receiver')} className={`${inputCls} max-w-[180px]`}>
          <option value="all">All Roles</option>
          <option value="donor">Food Donors</option>
          <option value="receiver">NGOs / Trusts</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200">{error}</div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#E5C66A]/28 bg-[#01180E]">
        <MapContainer center={center} zoom={12} className="nl-dark-map h-[520px] w-full" style={{ height: '520px', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {visibleOrgs.map((o) => (
            <Marker
              key={o.id}
              position={[o.latitude, o.longitude]}
              icon={makePin(o.role_scope === 'donor' ? '#E5C66A' : '#47884C', o.role_scope === 'donor' ? 'D' : 'N')}
            >
              <Tooltip permanent direction="top" offset={[0, -14]} className="nl-map-label">
                {o.name.length > 24 ? `${o.name.slice(0, 22)}…` : o.name}
              </Tooltip>
              <Popup>
                <div className="font-sans text-xs">
                  <strong>{o.name}</strong>
                  <div>{o.role_scope.toUpperCase()} · {o.verification_status}</div>
                  <div>{o.city}</div>
                </div>
              </Popup>
            </Marker>
          ))}
          {deliveries
            .filter((d) => d.live_location)
            .map((d) => (
              <Marker
                key={d.id}
                position={[d.live_location!.latitude, d.live_location!.longitude]}
                icon={makePin(d.urgency === 'URGENT' ? '#f59e0b' : '#38bdf8', 'C')}
              >
                <Popup>
                  <div className="font-sans text-xs">
                    <strong>{d.mission_code}</strong>
                    <div>Status: {d.status}</div>
                    <div>Urgency: {d.urgency}</div>
                  </div>
                </Popup>
              </Marker>
            ))}
        </MapContainer>
      </div>
    </div>
  );
};
