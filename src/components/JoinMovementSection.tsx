import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, CheckCircle2, ChefHat, HeartHandshake, Truck } from 'lucide-react';
import { MOVEMENT_ROLES } from '../data/nourishData';
import { TiltCard } from './TiltCard';
import { MagneticButton } from './MagneticButton';

const ICON_MAP = {
  chef: ChefHat,
  heart: HeartHandshake,
  truck: Truck,
};

interface JoinMovementSectionProps {
  onSelectRole: (roleId: string) => void;
}

export const JoinMovementSection: React.FC<JoinMovementSectionProps> = ({ onSelectRole }) => {
  return (
    <section
      id="join"
      className="relative overflow-hidden bg-[#011F12] py-24 sm:py-32"
    >
      <div className="gold-hairline absolute inset-x-0 top-0 h-px opacity-40" />

      <div className="relative z-10 mx-auto max-w-[1380px] px-5 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#E5C66A]">
            Join the Movement
          </p>
          <h2 className="mt-4 font-display text-3xl font-medium leading-tight text-[#FFF1C7] sm:text-4xl lg:text-5xl">
            Three Pillars of <span className="gold-text-gradient">One Nourishing Loop</span>
          </h2>
          <p className="mt-4 font-editorial text-base italic leading-relaxed text-[#FFF1C7]/76 sm:text-lg">
            Whether you prepare meals, serve communities, or bridge the miles between them—there is
            a meaningful role for you inside NourishLoop.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-7 lg:grid-cols-3">
          {MOVEMENT_ROLES.map((role, idx) => {
            const Icon = ICON_MAP[role.icon];
            const isPrimary = role.accent === 'gold';
            return (
              <motion.div
                key={role.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.65, delay: idx * 0.12 }}
              >
                <TiltCard
                  maxTilt={4.5}
                  className={`flex h-full flex-col rounded-3xl border p-8 transition-all duration-300 ${
                    isPrimary
                      ? 'border-[#E5C66A]/45 bg-gradient-to-b from-[#02422A]/72 via-[#022A1B]/85 to-[#011F12]/96 shadow-[0_28px_70px_-24px_rgba(229,198,106,0.22)]'
                      : 'border-[#E5C66A]/20 bg-gradient-to-b from-[#02422A]/42 to-[#011F12]/92 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)]'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl border ${
                        isPrimary
                          ? 'border-[#F5D98C]/60 bg-[#E5C66A]/18 text-[#F5D98C]'
                          : 'border-[#47884C]/55 bg-[#246232]/30 text-[#E5C66A]'
                      }`}
                    >
                      <Icon className="h-7 w-7" strokeWidth={1.6} />
                    </div>
                    <span className="rounded-full border border-[#E5C66A]/25 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#FFF1C7]/72">
                      {role.tag}
                    </span>
                  </div>

                  <h3 className="mt-7 font-display text-2xl font-medium leading-snug text-[#FFF1C7]">
                    {role.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#FFF1C7]/74">
                    {role.description}
                  </p>

                  <ul className="mt-6 space-y-2.5">
                    {role.perks.map((perk) => (
                      <li key={perk} className="flex items-center gap-2.5 text-xs text-[#FFF1C7]/85">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E5C66A]" strokeWidth={1.8} />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-8">
                    <MagneticButton
                      variant={isPrimary ? 'gold' : 'emerald'}
                      size="md"
                      magnetic={false}
                      className="w-full"
                      onClick={() => onSelectRole(role.id)}
                    >
                      <span>{role.cta}</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </MagneticButton>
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
