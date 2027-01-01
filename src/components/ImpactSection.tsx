import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';
import { Building2, Info, Leaf, Users, Utensils } from 'lucide-react';
import {
  IMPACT_BREAKDOWN,
  IMPACT_METRICS,
  IMPACT_TREND_DATA,
  ImpactMetric,
} from '../data/nourishData';
import { isLiveApiConfigured, nourishApi } from '../services/apiClient';

const ICON_MAP = {
  utensils: Utensils,
  leaf: Leaf,
  users: Users,
  building: Building2,
};

const AnimatedCounter: React.FC<{ metric: ImpactMetric; start: boolean }> = ({ metric, start }) => {
  const [display, setDisplay] = useState('0');

  useEffect(() => {
    if (!start) return;
    const duration = 1400;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = metric.value * eased;
      if (metric.displayFormat === 'decimalM') {
        setDisplay(current.toFixed(1));
      } else {
        setDisplay(Math.round(current).toLocaleString());
      }
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [metric.displayFormat, metric.value, start]);

  return (
    <span className="font-display text-4xl font-semibold tracking-[0.02em] gold-text-gradient sm:text-5xl">
      {display}
      {metric.suffix}
    </span>
  );
};

export const ImpactSection: React.FC = () => {
  const ref = useRef<HTMLElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const [metrics, setMetrics] = useState<ImpactMetric[]>(IMPACT_METRICS);

  useEffect(() => {
    if (!isLiveApiConfigured) return;
    let cancelled = false;
    nourishApi
      .analyticsSummary()
      .then((data) => {
        if (cancelled) return;
        const meals = Number(data.estimated_meals ?? 0);
        const rescuedKg = Number(data.total_food_rescued_kg ?? 0);
        const donations = Number(data.total_donations ?? 0);
        if (meals > 0 || rescuedKg > 0 || donations > 0) {
          setMetrics(
            IMPACT_METRICS.map((m) => {
              if (m.id === 'meals') return { ...m, value: meals, suffix: '+', displayFormat: 'integer' };
              if (m.id === 'food') return { ...m, value: Math.round(rescuedKg), suffix: ' kg', displayFormat: 'integer' };
              if (m.id === 'donors') return { ...m, value: donations, suffix: '+', displayFormat: 'integer' };
              return m;
            })
          );
        }
      })
      .catch(() => {
        // Keep baseline illustrative figures when offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Build SVG path for monthly meals growth chart (viewBox 0 0 600 220)
  const maxVal = 360;
  const chartW = 600;
  const chartH = 190;
  const padX = 28;
  const padY = 18;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padY * 2;

  const points = IMPACT_TREND_DATA.map((d, i) => {
    const x = padX + (i / (IMPACT_TREND_DATA.length - 1)) * innerW;
    const y = padY + innerH - (d.meals / maxVal) * innerH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(chartH - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(chartH - padY).toFixed(1)} Z`;

  return (
    <section
      id="impact"
      ref={ref}
      className="relative overflow-hidden bg-gradient-to-b from-[#011F12] via-[#02301E] to-[#011F12] py-24 sm:py-32"
    >
      <div className="gold-hairline absolute inset-x-0 top-0 h-px opacity-45" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 55% 45% at 75% 30%, rgba(229,198,106,0.1), transparent 70%), radial-gradient(ellipse 50% 45% at 20% 80%, rgba(71,136,76,0.16), transparent 70%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-[1380px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#E5C66A]">
              Our Collective Impact
            </p>
            <h2 className="mt-4 font-display text-3xl font-medium leading-tight text-[#FFF1C7] sm:text-4xl lg:text-5xl">
              Measuring Hope in <span className="gold-text-gradient">Every Meal Saved</span>
            </h2>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E5C66A]/28 bg-[#011F12]/70 px-4 py-2 text-[11px] text-[#FFF1C7]/72">
            <Info className="h-3.5 w-3.5 shrink-0 text-[#E5C66A]" />
            <span>Community rescue metrics updated continuously</span>
          </div>
        </div>

        {/* 4 Animated KPI Metric Cards */}
        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric, idx) => {
            const Icon = ICON_MAP[metric.icon];
            return (
              <motion.div
                key={metric.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.6, delay: idx * 0.08 }}
                className="luxury-card flex flex-col rounded-2xl p-6 sm:p-7"
              >
                <div className="mb-5 flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5C66A]/32 bg-[#02422A]/80 text-[#F5D98C]">
                    <Icon className="h-5 w-5" strokeWidth={1.65} />
                  </span>
                  <span className="h-2 w-2 rounded-full bg-[#47884C] shadow-[0_0_12px_#47884C]" />
                </div>
                <AnimatedCounter metric={metric} start={inView} />
                <p className="mt-2 font-display text-sm font-medium uppercase tracking-[0.1em] text-[#FFF1C7]">
                  {metric.label}
                </p>
                <p className="mt-1 text-xs text-[#FFF1C7]/58">{metric.subtitle}</p>
              </motion.div>
            );
          })}
        </div>

        {/* Charts Row */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Growth Area Chart */}
          <div className="luxury-card rounded-2xl p-6 sm:p-8 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E5C66A]">
                  Monthly Rescue Momentum
                </p>
                <h3 className="mt-1 font-display text-xl text-[#FFF1C7]">
                  Cumulative Meals Trajectory
                </h3>
              </div>
              <span className="rounded-full border border-[#47884C]/50 bg-[#246232]/30 px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-[#FFF1C7]/85">
                K Meals
              </span>
            </div>

            <div className="mt-6 w-full overflow-x-auto">
              <svg viewBox={`0 0 ${chartW} 220`} className="h-auto w-full min-w-[420px]">
                <defs>
                  <linearGradient id="impactAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E5C66A" stopOpacity="0.34" />
                    <stop offset="65%" stopColor="#47884C" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#011F12" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="impactLineGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#47884C" />
                    <stop offset="55%" stopColor="#E5C66A" />
                    <stop offset="100%" stopColor="#FFF1C7" />
                  </linearGradient>
                </defs>

                {[0.25, 0.5, 0.75, 1].map((g) => {
                  const gy = padY + innerH * (1 - g);
                  return (
                    <line
                      key={g}
                      x1={padX}
                      x2={chartW - padX}
                      y1={gy}
                      y2={gy}
                      stroke="rgba(229,198,106,0.1)"
                      strokeDasharray="4 6"
                    />
                  );
                })}

                <motion.path
                  d={areaPath}
                  fill="url(#impactAreaGrad)"
                  initial={{ opacity: 0 }}
                  animate={inView ? { opacity: 1 } : { opacity: 0 }}
                  transition={{ duration: 1, delay: 0.25 }}
                />

                <motion.path
                  d={linePath}
                  fill="none"
                  stroke="url(#impactLineGrad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={inView ? { pathLength: 1 } : { pathLength: 0 }}
                  transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
                />

                {points.map((pt, i) => (
                  <g key={pt.month}>
                    <motion.circle
                      cx={pt.x}
                      cy={pt.y}
                      r="4.5"
                      fill="#011F12"
                      stroke="#F5D98C"
                      strokeWidth="2"
                      initial={{ scale: 0, opacity: 0 }}
                      animate={inView ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
                      transition={{ duration: 0.35, delay: 0.2 + i * 0.08 }}
                    />
                    <text
                      x={pt.x}
                      y={208}
                      textAnchor="middle"
                      fill="rgba(255,241,199,0.6)"
                      fontSize="11"
                      fontFamily="Montserrat, sans-serif"
                    >
                      {pt.month}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* Rescue Category Mix */}
          <div className="luxury-card flex flex-col justify-between rounded-2xl p-6 sm:p-8 lg:col-span-5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E5C66A]">
                Surplus Composition
              </p>
              <h3 className="mt-1 font-display text-xl text-[#FFF1C7]">
                Where Donations Originate
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#FFF1C7]/68">
                A balanced urban food-rescue mix ensures both immediate hot meals and long-keeping
                fresh ingredients reach shelters daily.
              </p>
            </div>

            <div className="mt-7 space-y-5">
              {IMPACT_BREAKDOWN.map((row, idx) => (
                <div key={row.label}>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#FFF1C7]/88">{row.label}</span>
                    <span className="font-mono text-[#F5D98C]">{row.pct}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#02422A]/85">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={inView ? { width: `${row.pct}%` } : { width: 0 }}
                      transition={{ duration: 1, delay: 0.2 + idx * 0.12, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: row.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
