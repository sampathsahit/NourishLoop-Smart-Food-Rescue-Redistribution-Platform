<<<<<<< HEAD
# NourishLoop — Cinematic 3D Homepage

Complete React + TypeScript + Vite homepage built around your supplied 72-frame 3D globe & food rescue island sequence.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

To build for production:

```bash
npm run build
npm run preview
```

## Folder Structure

- `public/frames/` — All 72 sequential PNG frames (`ezgif-frame-001.png` .. `ezgif-frame-072.png`) + `manifest.json`
- `src/pages/HomePage.tsx` — Composes all 9 homepage sections and active nav tracking
- `src/components/FrameSequence.tsx` — Progressive keyframe preloading, `Image.decode()` caching, DPR-capped HTML5 canvas sequence renderer
- `src/components/HeroScene3D.tsx` — Lazy-loaded React Three Fiber / Drei 3D orbital rings, floating emerald-gold shards, sparkles, and scroll-reactive lighting
- `src/components/HeroSection.tsx` — Pinned GSAP ScrollTrigger scroll-synchronized hero with timeline scrubber and chapter cards
- `src/components/Navbar.tsx` — Sticky emerald navigation with animated underline and mobile drawer
- `src/components/StorytellingSection.tsx` — 5-stage Food Rescue Journey with scrubbed golden SVG wave connector
- `src/components/HowItWorksSection.tsx` — 4 interactive 3D tilt cards
- `src/components/DonationPreviewSection.tsx` — Filterable sample donation preview grid + View Details modal
- `src/components/ImpactSection.tsx` — Animated counters, growth trajectory chart, and category breakdown (illustrative sample figures)
- `src/components/JoinMovementSection.tsx` — Role cards for Donors, NGOs, and Delivery Partners
- `src/components/FinalCTASection.tsx` — Closing emerald & champagne-gold CTA section
- `src/components/Footer.tsx` — Brand links, partner actions, contact info, and copyright
- `src/components/AuthModal.tsx` — Demo login / signup modal
- `src/components/CustomCursor.tsx`, `MagneticButton.tsx`, `TiltCard.tsx`, `NourishLogo.tsx`
- `src/data/nourishData.ts` — Frame manifest helper, hero chapters, journey steps, sample listings, and illustrative impact metrics
- `src/hooks/useReducedMotion.ts`, `useWebGLSupport.ts`
=======
# NourishLoop-Smart-Food-Rescue-Redistribution-Platform
NourishLoop is a technology-driven food rescue that connects restaurants, hotels, NGOs, charitable trusts, and delivery partners to reduce food waste and support communities in need.  The platform enables food donors to list surplus food, allows verified NGOs to discover and claim available donations, and connects delivery partners to transport
>>>>>>> 5ef9e1fb3a81d1cb38b585e70ea5b775b96b8b61
