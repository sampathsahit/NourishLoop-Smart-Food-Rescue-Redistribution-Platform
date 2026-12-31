import React from 'react';

export const AreaLineChart: React.FC<{
  data: Array<{ label: string; value: number }>;
  height?: number;
  unit?: string;
}> = ({ data, height = 190, unit = '' }) => {
  if (data.length === 0) return null;
  const w = 560;
  const padX = 28;
  const padY = 20;
  const innerW = w - padX * 2;
  const innerH = height - padY * 2 - 18;
  const maxVal = Math.max(10, ...data.map((d) => d.value)) * 1.15;

  const pts = data.map((d, i) => ({
    x: padX + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW),
    y: padY + innerH - (d.value / maxVal) * innerH,
    ...d,
  }));

  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${height}`} className="h-auto w-full min-w-[360px]">
        <defs>
          <linearGradient id="nlChartFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E5C66A" stopOpacity="0.32" />
            <stop offset="70%" stopColor="#47884C" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#011F12" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="nlChartStroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#47884C" />
            <stop offset="60%" stopColor="#E5C66A" />
            <stop offset="100%" stopColor="#FFF1C7" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line
            key={g}
            x1={padX}
            x2={w - padX}
            y1={padY + innerH * (1 - g)}
            y2={padY + innerH * (1 - g)}
            stroke="rgba(229,198,106,0.1)"
            strokeDasharray="4 6"
          />
        ))}
        <path d={area} fill="url(#nlChartFill)" />
        <path d={line} fill="none" stroke="url(#nlChartStroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="4.2" fill="#011F12" stroke="#F5D98C" strokeWidth="2" />
            <text x={p.x} y={p.y - 10} textAnchor="middle" fill="#F5D98C" fontSize="9.5" fontFamily="Montserrat, sans-serif">
              {p.value}{unit}
            </text>
            <text x={p.x} y={height - 6} textAnchor="middle" fill="rgba(255,241,199,0.62)" fontSize="10" fontFamily="Montserrat, sans-serif">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

export const BarDistributionChart: React.FC<{
  data: Array<{ label: string; value: number; color?: string }>;
  unit?: string;
}> = ({ data, unit = '' }) => {
  const max = Math.max(1, ...data.map((d) => d.value));
  const palette = ['#E5C66A', '#47884C', '#F5D98C', '#246232', '#C89F3F', '#78C27D'];
  return (
    <div className="space-y-3.5">
      {data.map((row, idx) => (
        <div key={row.label}>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-[#FFF1C7]/85">{row.label}</span>
            <span className="font-mono text-[#F5D98C]">
              {row.value}
              {unit}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#02422A]/80">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.max(4, Math.round((row.value / max) * 100))}%`,
                backgroundColor: row.color || palette[idx % palette.length],
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};
