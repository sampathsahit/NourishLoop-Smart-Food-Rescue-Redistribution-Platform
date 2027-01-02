import React, { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, Tooltip, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { CheckCircle2, LocateFixed, MapPin, Save } from 'lucide-react';
import { usePlatform } from '../../contexts/PlatformContext';
import { isLiveApiConfigured, nourishApi } from '../../services/apiClient';
import type { ReceiverProfile } from '../../types/platform';
import { PageHeader, inputCls, labelCls, primaryBtnCls } from '../../components/common/UI';

const DEFAULT_POS: [number, number] = [17.6868, 83.2185]; // Visakhapatnam

const trustPin = L.divIcon({
  className: 'nl-leaflet-pin',
  html: `<div style="width:32px;height:32px;border-radius:9999px;background:#47884C;color:#011F12;border:2.5px solid #F5D98C;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;box-shadow:0 0 18px rgba(229,198,106,0.55);">N</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const ClickToPin: React.FC<{ onPick: (lat: number, lon: number) => void }> = ({ onPick }) => {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

export const ReceiverLocationPage: React.FC = () => {
  const { currentUser, updateProfile, showToast } = usePlatform();
  const ngo = currentUser?.role === 'receiver' ? (currentUser as ReceiverProfile) : null;

  const [orgName, setOrgName] = useState(ngo?.organizationName || '');
  const [address, setAddress] = useState(ngo?.address || '');
  const [city, setCity] = useState(ngo?.city || 'Visakhapatnam');
  const [stateName, setStateName] = useState(ngo?.state || 'Andhra Pradesh');
  const [pinCode, setPinCode] = useState(ngo?.pinCode || '530001');
  const [hours, setHours] = useState(ngo?.operatingHours || '8:00 AM – 9:00 PM');
  const [coords, setCoords] = useState<[number, number]>([
    ngo?.latitude ?? DEFAULT_POS[0],
    ngo?.longitude ?? DEFAULT_POS[1],
  ]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isLiveApiConfigured) return;
    nourishApi
      .getMyLocation()
      .then((res) => {
        if (typeof res.latitude === 'number' && typeof res.longitude === 'number') {
          setCoords([res.latitude, res.longitude]);
        }
        if (res.street_address) setAddress(String(res.street_address));
        if (res.city) setCity(String(res.city));
        if (res.state) setStateName(String(res.state));
        if (res.pin_code) setPinCode(String(res.pin_code));
        if (res.operating_hours) setHours(String(res.operating_hours));
      })
      .catch(() => undefined);
  }, []);

  const useGps = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported in this browser.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([pos.coords.latitude, pos.coords.longitude]);
        showToast('Pinned your current GPS location!', 'success');
      },
      () => showToast('Location permission denied. Click directly on the map to pin.', 'error'),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSaving(true);
    try {
      if (isLiveApiConfigured) {
        await nourishApi.updateMyLocation({
          street_address: address.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pin_code: pinCode.trim(),
          latitude: coords[0],
          longitude: coords[1],
          operating_hours: hours.trim(),
          label: orgName.trim() || 'Trust Headquarters',
        });
      }
      updateProfile(currentUser.id, {
        organizationName: orgName.trim() || currentUser.organizationName,
        address: address.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pinCode: pinCode.trim(),
        operatingHours: hours.trim(),
        latitude: coords[0],
        longitude: coords[1],
      } as Partial<ReceiverProfile>);
      showToast('Trust location saved and highlighted on all portal maps!', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to save location.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Map Visibility"
        title="Trust / NGO Location"
        description="Pin your exact trust or shelter location on the map. Once saved, it pops up with your name for all Donors, Delivery Partners, and Admins."
        actions={
          <button type="button" onClick={useGps} className={primaryBtnCls}>
            <LocateFixed className="h-4 w-4" /> Use Current GPS
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSave} className="luxury-card space-y-4 rounded-2xl p-6 lg:col-span-5">
          <div>
            <label className={labelCls}>Trust / NGO Name (shown on map)</label>
            <input required value={orgName} onChange={(e) => setOrgName(e.target.value)} className={inputCls} placeholder="e.g. Seva Charitable Trust" />
          </div>
          <div>
            <label className={labelCls}>Street Address / Landmark</label>
            <input required value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} placeholder="Door No, Street, Area" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>City</label>
              <input required value={city} onChange={(e) => setCity(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>PIN Code</label>
              <input required value={pinCode} onChange={(e) => setPinCode(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>State</label>
              <input required value={stateName} onChange={(e) => setStateName(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Operating Hours</label>
              <input value={hours} onChange={(e) => setHours(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="rounded-xl border border-[#E5C66A]/25 bg-[#02422A]/40 p-3 text-xs">
            <p className="inline-flex items-center gap-1.5 font-semibold text-[#F5D98C]">
              <MapPin className="h-3.5 w-3.5" /> Pinned Coordinates
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#FFF1C7]/85">
              {coords[0].toFixed(5)}, {coords[1].toFixed(5)}
            </p>
            <p className="mt-1 text-[10px] text-[#FFF1C7]/55">Click anywhere on the map to move your marker.</p>
          </div>
          <button type="submit" disabled={saving} className={`${primaryBtnCls} w-full py-3`}>
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Trust Location'}
          </button>
          <p className="inline-flex items-center gap-1.5 text-[10px] text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" /> Highlighted across Donor, Delivery &amp; Admin maps immediately.
          </p>
        </form>

        <div className="overflow-hidden rounded-2xl border border-[#E5C66A]/28 bg-[#01180E] lg:col-span-7">
          <MapContainer center={coords} zoom={13} className="nl-dark-map h-[520px] w-full" style={{ height: '520px', width: '100%' }}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <ClickToPin onPick={(lat, lon) => setCoords([lat, lon])} />
            <Marker position={coords} icon={trustPin}>
              <Tooltip permanent direction="top" offset={[0, -18]} className="nl-map-label">
                {orgName || 'Your Trust Location'}
              </Tooltip>
              <Popup>
                <div className="font-sans text-xs">
                  <strong>{orgName || 'Your Trust'}</strong>
                  <div>{address || 'Pinned location'}</div>
                  <div>{city}</div>
                </div>
              </Popup>
            </Marker>
          </MapContainer>
        </div>
      </div>
    </div>
  );
};
