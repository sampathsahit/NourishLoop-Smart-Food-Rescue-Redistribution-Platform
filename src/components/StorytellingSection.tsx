import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion } from 'motion/react';
import { HeartHandshake, PackageCheck, Truck, Users, Utensils } from 'lucide-react';
import { JOURNEY_STEPS } from '../data/nourishData';
import { useReducedMotion } from '../hooks/useReducedMotion';

gsap.registerPlugin(ScrollTrigger);

const ICON_MAP = {
  utensils: Utensils,
  package: PackageCheck,
  heart: HeartHandshake,
  truck: Truck,
  users: Users,
};

export const StorytellingSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || prefersReduced) return;

    const ctx = gsap.context(() => {
      if (pathRef.current) {
        const len = pathRef.current.getTotalLength();
        gsap.set(pathRef.current, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(pathRef.current, {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top 72%',
            end: 'bottom 78%',
            scrub: 0.65,
          },
        });
      }
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReduced]);

  return (
    <section
      id="about"
      ref={sectionRef}
      className="relative overflow-hidden bg-[#011F12] py-24 sm:py-32"
    >
      {/* Subtle layered emerald radiance */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 60% 45% at 20% 25%, rgba(2,66,42,0.55), transparent 70%), radial-gradient(ellipse 50% 40% at 85% 75%, rgba(229,198,106,0.09), transparent 70%)',
        }}
      />

      {/* Subtle CSS orbital 3D rings for depth without heavy WebGL overhead */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-1/2 h-[540px] w-[540px] -translate-y-1/2 rounded-full border border-[#E5C66A]/10"
        style={{ transform: 'translateY(-50%) rotateX(62deg) rotateZ(18deg)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 top-24 h-[380px] w-[380px] rounded-full border border-[#47884C]/18"
        style={{ transform: 'rotateX(65deg) rotateZ(-22deg)' }}
      />

      <div className="relative z-10 mx-auto max-w-[1380px] px-5 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#E5C66A]">
            The Food Rescue Journey
          </p>
          <h2 className="mt-4 font-display text-3xl font-medium leading-tight tracking-[0.02em] text-[#FFF1C7] sm:text-4xl lg:text-5xl">
            From Kitchen Surplus to{' '}
            <span className="gold-text-gradient">Shared Nourishment</span>
          </h2>
          <p className="mt-5 font-editorial text-base italic leading-relaxed text-[#FFF1C7]/78 sm:text-lg">
            Every rescued meal travels a coordinated, dignified path designed to preserve freshness,
            build local trust, and eliminate unnecessary food waste.
          </p>
        </div>

        {/* Animated Horizontal SVG Golden Connector (Desktop) */}
        <div className="relative mt-16 lg:mt-20">
          <div className="relative mb-6 hidden lg:block" aria-hidden="true">
            <svg
              viewBox="0 0 1200 44"
              preserveAspectRatio="none"
              className="h-11 w-full overflow-visible"
            >
              <defs>
                <linearGradient id="journeyGoldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#47884C" stopOpacity="0.65" />
                  <stop offset="50%" stopColor="#E5C66A" stopOpacity="1" />
                  <stop offset="100%" stopColor="#FFF1C7" stopOpacity="0.95" />
                </linearGradient>
              </defs>
              <path
                d="M 100 22 Q 220 4, 340 22 T 600 22 T 860 22 T 1100 22"
                fill="none"
                stroke="rgba(229,198,106,0.16)"
                strokeWidth="2"
                strokeDasharray="6 8"
              />
              <path
                ref={pathRef}
                d="M 100 22 Q 220 4, 340 22 T 600 22 T 860 22 T 1100 22"
                fill="none"
                stroke="url(#journeyGoldGrad)"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              {[100, 350, 600, 850, 1100].map((cx) => (
                <circle
                  key={cx}
                  cx={cx}
                  cy="22"
                  r="5"
                  fill="#011F12"
                  stroke="#F5D98C"
                  strokeWidth="2"
                />
              ))}
            </svg>
          </div>

          {/* 5 Journey Stages */}
          <div className="journey-grid relative z-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5">
            {JOURNEY_STEPS.map((step, idx) => {
              const Icon = ICON_MAP[step.icon];
              return (
                <motion.article
                  key={step.number}
                  initial={prefersReduced ? false : { opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{
                    duration: 0.65,
                    delay: idx * 0.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="journey-step-card group relative flex flex-col items-start rounded-2xl border border-[#E5C66A]/22 bg-gradient-to-b from-[#02422A]/55 to-[#011F12]/94 p-6 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-[#F5D98C]/50 hover:shadow-[0_24px_60px_-24px_rgba(229,198,106,0.22)]"
                >
                  {/* Step emblem */}
                  <div className="relative mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#E5C66A]/45 bg-[#011F12] shadow-[0_0_24px_rgba(229,198,106,0.16)] transition-transform duration-300 group-hover:scale-105">
                    <Icon className="h-6 w-6 text-[#F5D98C]" strokeWidth={1.65} />
                    <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#E5C66A] font-mono text-[10px] font-bold text-[#011F12]">
                      {step.number}
                    </span>
                  </div>

                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#47884C]">
                    {step.subtitle}
                  </p>
                  <h3 className="mt-1.5 font-display text-lg font-medium text-[#FFF1C7]">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-xs leading-relaxed text-[#FFF1C7]/74">
                    {step.description}
                  </p>

                  <div className="mt-auto w-full pt-5">
                    <div className="gold-hairline mb-3 h-px w-full opacity-55" />
                    <p className="text-[11px] font-medium text-[#E5C66A]/90">{step.detail}</p>
                  </div>

                  {/* Mobile/tablet step index connector hint */}
                  {idx < JOURNEY_STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-3.5 left-1/2 h-3.5 w-px bg-[#E5C66A]/30 sm:hidden"
                    />
                  )}
                </motion.article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
