import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight, Handshake } from 'lucide-react';
import { HERO_CHAPTERS } from '../data/nourishData';
import { VideoSequence } from './VideoSequence';
import { MagneticButton } from './MagneticButton';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useWebGLSupport } from '../hooks/useWebGLSupport';

gsap.registerPlugin(ScrollTrigger);
const HeroScene3D = lazy(() => import('./HeroScene3D'));

interface HeroSectionProps {
  onExploreDonations: () => void;
  onBecomeDonor: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onExploreDonations, onBecomeDonor }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const parallaxRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [visible, setVisible] = useState(true);
  const reduced = useReducedMotion();
  const webgl = useWebGLSupport();
  const mobile = typeof window !== 'undefined' && window.innerWidth < 1024;

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (sectionRef.current) io.observe(sectionRef.current);
    return () => io.disconnect();
  }, []);

  // Pointer parallax lives on its own wrapper so it never fights the scroll timeline.
  useEffect(() => {
    const el = parallaxRef.current;
    if (!el || reduced || !window.matchMedia('(pointer: fine)').matches) return;
    const x = gsap.quickTo(el, 'x', { duration: 0.8, ease: 'power2.out' });
    const y = gsap.quickTo(el, 'y', { duration: 0.8, ease: 'power2.out' });
    const move = (e: MouseEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      pointerRef.current = { x: nx * 2, y: ny * 2 };
      x(nx * -18);
      y(ny * -12);
    };
    window.addEventListener('mousemove', move, { passive: true });
    return () => window.removeEventListener('mousemove', move);
  }, [reduced]);

  useEffect(() => {
    if (reduced) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: () => (window.innerWidth < 768 ? '+=200%' : '+=350%'),
          pin: true,
          scrub: 0.7,
          invalidateOnRefresh: true,
        },
      });
      // Timeline length is 1, so positions below read as scroll fractions.
      tl.to(progressRef, { current: 1, duration: 0.94 }, 0)
        .to('.intro', { autoAlpha: 0, y: -90, duration: 0.14 }, 0.08)
        .to('.side', { opacity: 0.2, duration: 0.14 }, 0.08)
        .to('.cue', { autoAlpha: 0, duration: 0.05 }, 0.04)
        .fromTo('.bar', { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0);
      gsap.utils.toArray<HTMLElement>('.chapter').forEach((el, i) => {
        const at = 0.25 + i * 0.23;
        tl.fromTo(el, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.06 }, at);
        if (i < HERO_CHAPTERS.length - 1) tl.to(el, { autoAlpha: 0, y: -40, duration: 0.05 }, at + 0.17);
      });
      tl.to('.exit', { opacity: 1, duration: 0.06 }, 0.94);
    }, sectionRef);
    return () => ctx.revert();
  }, [reduced]);

  return (
    <section id="home" ref={sectionRef} className="relative h-[100svh] min-h-[560px] w-full overflow-hidden bg-[#011F12]">
      <div ref={parallaxRef} className="absolute -inset-4">
        <div className="film h-full w-full will-change-transform">
          <VideoSequence progressRef={progressRef} active={visible} />
        </div>
      </div>

      {/* Contrast for type; the side shade lifts once the headline has gone */}
      <div aria-hidden="true" className="side pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(1,31,18,.88) 0%, rgba(1,31,18,.5) 28%, transparent 52%)' }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(0deg, rgba(1,31,18,.92) 0%, rgba(1,31,18,.6) 18%, transparent 36%), linear-gradient(180deg, rgba(1,31,18,.7) 0%, transparent 16%)' }} />

      {webgl && !reduced && !mobile && (
        <Suspense fallback={null}>
          <HeroScene3D progressRef={progressRef} pointerRef={pointerRef} isVisible={visible} isMobile={false} />
        </Suspense>
      )}

      <div className="intro absolute inset-x-0 bottom-20 z-10 px-5 sm:px-10 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 lg:px-16">
        <h1 className="font-display max-w-[14ch] text-[clamp(2.4rem,6vw,5.8rem)] font-medium leading-[1.05] text-[#FFF1C7]">
          Give Surplus Food a Second Life.
        </h1>
        <p className="mt-5 max-w-md text-base leading-relaxed text-[#FFF1C7]/85 sm:text-lg">
          Connecting surplus food with the communities that need it.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <MagneticButton variant="gold" size="md" onClick={onExploreDonations}>
            <span>Explore Donations</span>
            <ArrowRight className="h-4 w-4" />
          </MagneticButton>
          <MagneticButton variant="emerald" size="md" onClick={onBecomeDonor}>
            <Handshake className="h-4 w-4 text-[#E5C66A]" />
            <span>Become a Food Donor</span>
          </MagneticButton>
        </div>
      </div>

      {!reduced &&
        HERO_CHAPTERS.map((c) => (
          <div key={c.id} className="chapter invisible absolute bottom-20 left-5 right-5 z-10 max-w-lg sm:left-10 lg:left-16">
            <h2 className="font-display text-3xl leading-tight text-[#F5D98C] sm:text-5xl">{c.title}</h2>
            <p className="mt-4 leading-relaxed text-[#FFF1C7]/85">{c.description}</p>
          </div>
        ))}

      <div aria-hidden="true" className="cue absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-[#E5C66A]">
        <ArrowDown className="h-5 w-5 animate-bounce motion-reduce:animate-none" />
      </div>
      {!reduced && <div aria-hidden="true" className="bar absolute bottom-0 left-0 z-20 h-[3px] w-full origin-left scale-x-0 bg-[#E5C66A]" />}
      <div aria-hidden="true" className="exit pointer-events-none absolute inset-0 z-[5] bg-[#011F12] opacity-0" />
    </section>
  );
};
