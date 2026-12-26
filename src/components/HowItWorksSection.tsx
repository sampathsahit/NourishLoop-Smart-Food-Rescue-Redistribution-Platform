import React from 'react';
import { motion } from 'motion/react';
import { CalendarCheck2, PlusCircle, Route, SearchCheck } from 'lucide-react';
import { HOW_IT_WORKS } from '../data/nourishData';
import { TiltCard } from './TiltCard';

const ICON_MAP = {
  plus: PlusCircle,
  search: SearchCheck,
  calendar: CalendarCheck2,
  route: Route,
};

export const HowItWorksSection: React.FC = () => {
  return (
    <section
      id="how-it-works"
      className="relative overflow-hidden bg-gradient-to-b from-[#011F12] via-[#022A1B] to-[#011F12] py-24 sm:py-32"
    >
      <div className="gold-hairline absolute inset-x-0 top-0 h-px opacity-45" />

      <div className="relative z-10 mx-auto max-w-[1380px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#E5C66A]">
              How It Works
            </p>
            <h2 className="mt-4 font-display text-3xl font-medium leading-tight text-[#FFF1C7] sm:text-4xl lg:text-5xl">
              Effortless Coordination,{' '}
              <span className="gold-text-gradient">Built for Trust</span>
            </h2>
          </div>
          <p className="max-w-md font-editorial text-sm italic leading-relaxed text-[#FFF1C7]/75 sm:text-base">
            Four clear steps connect hospitality kitchens with verified local NGOs and volunteer
            couriers—no paperwork bottlenecks.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
          {HOW_IT_WORKS.map((item, idx) => {
            const Icon = ICON_MAP[item.icon];
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{
                  duration: 0.65,
                  delay: idx * 0.1,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <TiltCard
                  maxTilt={5.5}
                  className="luxury-card group flex h-full flex-col rounded-2xl p-7 transition-colors duration-300"
                >
                  <div className="mb-6 flex items-center justify-between">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5C66A]/35 bg-[#02422A]/75 text-[#F5D98C] transition-all duration-300 group-hover:border-[#F5D98C] group-hover:bg-[#246232]/75">
                      <Icon className="h-6 w-6 transition-transform duration-300 group-hover:scale-110" strokeWidth={1.6} />
                    </span>
                    <span className="font-display text-xs font-semibold uppercase tracking-[0.22em] text-[#E5C66A]/65">
                      {item.step}
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-medium leading-snug text-[#FFF1C7]">
                    {item.title}
                  </h3>
                  <p className="mt-3.5 text-sm leading-relaxed text-[#FFF1C7]/72">
                    {item.description}
                  </p>

                  <div className="mt-auto pt-6">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#47884C]/45 bg-[#246232]/25 px-3 py-1 text-[11px] font-medium text-[#FFF1C7]/90">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#E5C66A]" />
                      {item.highlight}
                    </span>
                  </div>
                </TiltCard>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
