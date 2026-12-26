import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { MagneticButton } from './MagneticButton';

interface FinalCTASectionProps {
  onJoinClick: () => void;
  onExploreClick: () => void;
}

export const FinalCTASection: React.FC<FinalCTASectionProps> = ({
  onJoinClick,
  onExploreClick,
}) => {
  return (
    <section className="relative overflow-hidden bg-[#011F12] py-24 sm:py-32">
      <div className="gold-hairline absolute inset-x-0 top-0 h-px opacity-45" />

      <div className="relative z-10 mx-auto max-w-[1220px] px-5 sm:px-8 lg:px-12">
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-[32px] border border-[#E5C66A]/35 bg-gradient-to-br from-[#02422A] via-[#012918] to-[#011F12] px-6 py-16 text-center shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)] sm:px-12 sm:py-24"
        >
          {/* Subtle 3D perspective rings */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#E5C66A]/18"
            style={{ transform: 'translate(-50%, -50%) rotateX(68deg)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[700px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#47884C]/20"
            style={{ transform: 'translate(-50%, -50%) rotateX(72deg) rotateZ(22deg)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 65% 55% at 50% 45%, rgba(229,198,106,0.16), transparent 72%)',
            }}
          />

          <div className="relative z-10 mx-auto max-w-3xl">
            <p className="font-script text-3xl text-[#F5D98C] sm:text-4xl">
              Together We Nourish
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium leading-[1.15] text-[#FFF1C7] sm:text-5xl lg:text-[3.4rem]">
              Every Meal Saved Creates a{' '}
              <span className="gold-text-gradient">Better Tomorrow.</span>
            </h2>
            <p className="mx-auto mt-6 max-w-xl font-editorial text-base italic leading-relaxed text-[#FFF1C7]/80 sm:text-lg">
              Step into a cleaner, kinder food system—where kitchens share abundance with dignity and
              zero good food goes to waste.
            </p>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <MagneticButton variant="gold" size="lg" onClick={onJoinClick}>
                <span>Join NourishLoop</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </MagneticButton>
              <MagneticButton variant="ghost" size="lg" magnetic={false} onClick={onExploreClick}>
                Explore Donations
              </MagneticButton>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
