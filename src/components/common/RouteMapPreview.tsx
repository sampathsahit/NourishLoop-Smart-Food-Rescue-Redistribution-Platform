import React from 'react';
import { MapPin, Navigation } from 'lucide-react';

interface MapPinItem {
  id: string;
  label: string;
  x: number;
  y: number;
  kind: 'donor' | 'receiver' | 'courier';
  meta?: string;
}

export const RouteMapPreview: React.FC<{
  pins: MapPinItem[];
  routeFrom?: { x: number; y: number };
  routeTo?: { x: number; y: number };
  caption?: string;
  heightClass?: string;
}> = ({ pins, routeFrom, routeTo, caption = 'Route Overview', heightClass = 'h-72' }) => {
  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-[#E5C66A]/25 bg-[#01180E] ${heightClass}`}>
      {/* Stylized city grid backdrop */}
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full opacity-35">
        {[15, 30, 45, 60, 75, 90].map((v) => (
          <React.Fragment key={v}>
            <line x1={v} y1={0} x2={v} y2={100} stroke="#246232" strokeWidth="0.35" />
            <line x1={0} y1={v} x2={100} y2={v} stroke="#246232" strokeWidth="0.35" />
          </React.Fragment>
        ))}
        <path d="M 0 68 Q 35 55, 58 38 T 100 26" fill="none" stroke="#47884C" strokeWidth="1.2" opacity="0.55" />
        <path d="M 10 0 Q 25 45, 52 62 T 92 100" fill="none" stroke="#246232" strokeWidth="1" opacity="0.7" />
        {routeFrom && routeTo && (
          <>
            <path
              d={`M ${routeFrom.x} ${routeFrom.y} Q ${(routeFrom.x + routeTo.x) / 2} ${Math.min(routeFrom.y, routeTo.y) - 16}, ${routeTo.x} ${routeTo.y}`}
              fill="none"
              stroke="#E5C66A"
              strokeWidth="1.4"
              strokeDasharray="2.5 2.5"
            />
          </>
        )}
      </svg>

      {pins.map((pin) => {
        const cls =
          pin.kind === 'donor'
            ? 'bg-[#E5C66A] text-[#011F12] ring-[#E5C66A]/35'
            : pin.kind === 'receiver'
            ? 'bg-[#47884C] text-[#FFF1C7] ring-[#47884C]/35'
            : 'bg-sky-400 text-[#011F12] ring-sky-400/35';
        return (
          <div
            key={pin.id}
            style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
            className="group absolute -translate-x-1/2 -translate-y-1/2"
          >
            <div className={`flex h-7 w-7 items-center justify-center rounded-full ring-4 shadow-lg ${cls}`}>
              {pin.kind === 'courier' ? <Navigation className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
            </div>
            <div className="mt-1 whitespace-nowrap rounded-md border border-[#E5C66A]/25 bg-[#011F12]/90 px-2 py-0.5 text-[10px] font-medium text-[#FFF1C7]">
              {pin.label}
              {pin.meta ? ` · ${pin.meta}` : ''}
            </div>
          </div>
        );
      })}

      <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-full border border-[#E5C66A]/25 bg-[#011F12]/88 px-3 py-1 text-[10px] text-[#FFF1C7]/78 backdrop-blur-md">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#E5C66A]" /> Donor</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#47884C]" /> NGO</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sky-400" /> Courier</span>
      </div>
      <div className="absolute right-3 top-3 rounded-full border border-[#E5C66A]/35 bg-[#011F12]/88 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#F5D98C] backdrop-blur-md">
        {caption}
      </div>
    </div>
  );
};
