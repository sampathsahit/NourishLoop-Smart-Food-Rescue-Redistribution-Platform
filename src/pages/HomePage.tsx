import React, { useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { HeroSection } from '../components/HeroSection';
import { StorytellingSection } from '../components/StorytellingSection';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { DonationPreviewSection } from '../components/DonationPreviewSection';
import { ImpactSection } from '../components/ImpactSection';
import { JoinMovementSection } from '../components/JoinMovementSection';
import { FinalCTASection } from '../components/FinalCTASection';
import { Footer } from '../components/Footer';
import { CustomCursor } from '../components/CustomCursor';
import { AuthModal } from '../components/AuthModal';

const SECTION_IDS = ['home', 'about', 'how-it-works', 'donations', 'impact'];

export const HomePage: React.FC = () => {
  const [activeSection, setActiveSection] = useState<string>('home');
  const [authState, setAuthState] = useState<{
    open: boolean;
    mode: 'login' | 'signup';
    role: string;
  }>({ open: false, mode: 'signup', role: 'donors' });

  // Active nav highlighting based on visible section
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { threshold: [0.25, 0.5, 0.75], rootMargin: '-15% 0px -30% 0px' }
    );

    SECTION_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const openAuth = (mode: 'login' | 'signup', role = 'donors') => {
    setAuthState({ open: true, mode, role });
  };

  const scrollToDonations = () => {
    document.getElementById('donations')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#011F12] text-[#FFF1C7]">
      <CustomCursor />

      <Navbar activeSection={activeSection} onOpenAuth={(mode) => openAuth(mode)} />

      <main>
        <HeroSection
          onExploreDonations={scrollToDonations}
          onBecomeDonor={() => openAuth('signup', 'donors')}
        />
        <StorytellingSection />
        <HowItWorksSection />
        <DonationPreviewSection />
        <ImpactSection />
        <JoinMovementSection onSelectRole={(roleId) => openAuth('signup', roleId)} />
        <FinalCTASection
          onJoinClick={() => openAuth('signup', 'donors')}
          onExploreClick={scrollToDonations}
        />
      </main>

      <Footer onOpenAuth={(mode) => openAuth(mode)} />

      <AuthModal
        open={authState.open}
        mode={authState.mode}
        initialRole={authState.role}
        onClose={() => setAuthState((prev) => ({ ...prev, open: false }))}
        onSwitchMode={(mode) => setAuthState((prev) => ({ ...prev, mode }))}
      />
    </div>
  );
};
