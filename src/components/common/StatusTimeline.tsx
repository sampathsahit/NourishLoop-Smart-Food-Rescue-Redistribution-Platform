import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import type { DonationStatus, DonationTimelineEvent } from '../../types/platform';
import { DONATION_STATUS_LABELS, formatDateTime } from '../../utils/helpers';

const ORDER: DonationStatus[] = [
  'POSTED',
  'CLAIMED',
  'DELIVERY_ASSIGNED',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
  'DISTRIBUTED',
];

export const StatusTimeline: React.FC<{
  status: DonationStatus;
  events: DonationTimelineEvent[];
}> = ({ status, events }) => {
  const currentIdx = ORDER.indexOf(status);

  return (
    <div className="space-y-6">
      {/* Horizontal lifecycle bar */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {ORDER.map((step, i) => {
          const done = currentIdx >= i && status !== 'CANCELLED' && status !== 'EXPIRED';
          return (
            <div
              key={step}
              className={`rounded-xl border p-2.5 text-center transition-all ${
                done
                  ? 'border-[#E5C66A]/55 bg-[#02422A]/75 text-[#FFF1C7]'
                  : 'border-white/10 bg-white/[0.02] text-[#FFF1C7]/40'
              }`}
            >
              <div className="mx-auto mb-1.5 flex justify-center">
                {done ? <CheckCircle2 className="h-4 w-4 text-[#E5C66A]" /> : <Circle className="h-4 w-4 opacity-50" />}
              </div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.12em]">{DONATION_STATUS_LABELS[step]}</p>
            </div>
          );
        })}
      </div>

      {/* Audit timeline list */}
      <div className="space-y-3 border-l border-[#E5C66A]/25 pl-4">
        {events.map((ev) => (
          <div key={ev.id} className="relative">
            <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#E5C66A]" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#F5D98C]">{DONATION_STATUS_LABELS[ev.status]}</span>
              <span className="text-[10px] text-[#FFF1C7]/55">{formatDateTime(ev.timestamp)}</span>
            </div>
            <p className="mt-0.5 text-xs text-[#FFF1C7]/78">{ev.note}</p>
            <p className="text-[10px] text-[#47884C]">By {ev.actor}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
