import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { NourishLogo } from './NourishLogo';
import { MagneticButton } from './MagneticButton';

interface NavbarProps {
  activeSection: string;
  onOpenAuth: (mode: 'login' | 'signup') => void;
}

const NAV_ITEMS = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'about', label: 'About', href: '#about' },
  { id: 'how-it-works', label: 'How It Works', href: '#how-it-works' },
  { id: 'donations', label: 'Explore Donations', href: '#donations' },
  { id: 'impact', label: 'Our Impact', href: '#impact' },
];

export const Navbar: React.FC<NavbarProps> = ({ activeSection, onOpenAuth }) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNavClick = (href: string) => {
    setMobileOpen(false);
    const el = document.querySelector(href);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        scrolled
          ? 'border-b border-[#E5C66A]/20 bg-[#011F12]/90 py-3 backdrop-blur-xl shadow-[0_12px_40px_-16px_rgba(0,0,0,0.75)]'
          : 'border-b border-transparent bg-gradient-to-b from-[#011F12]/88 via-[#011F12]/48 to-transparent py-4'
      }`}
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('#home');
          }}
          className="rounded-full focus-visible:outline-[#F5D98C]"
          aria-label="NourishLoop Home"
        >
          <NourishLogo />
        </a>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.href);
                }}
                className={`relative px-4 py-2 text-[12px] font-medium uppercase tracking-[0.12em] transition-colors duration-300 ${
                  isActive ? 'text-[#F5D98C]' : 'text-[#FFF1C7]/78 hover:text-[#FFF1C7]'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-x-4 bottom-0.5 h-[1.5px] bg-gradient-to-r from-transparent via-[#E5C66A] to-transparent"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="hidden items-center gap-3 lg:flex">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="rounded-full px-4 py-2 text-[12px] font-medium uppercase tracking-[0.12em] text-[#FFF1C7]/85 transition-colors hover:text-[#F5D98C]"
          >
            Login
          </button>
          <MagneticButton
            variant="gold"
            size="sm"
            onClick={() => onOpenAuth('signup')}
          >
            Join Us
          </MagneticButton>
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E5C66A]/35 bg-[#02422A]/60 text-[#FFF1C7] transition-colors hover:border-[#F5D98C] lg:hidden"
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="border-t border-[#E5C66A]/20 bg-[#011F12]/97 px-6 pb-7 pt-5 backdrop-blur-2xl lg:hidden"
          >
            <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.href);
                  }}
                  className={`rounded-xl px-4 py-3 text-sm font-medium uppercase tracking-[0.12em] transition-colors ${
                    activeSection === item.id
                      ? 'bg-[#02422A]/80 text-[#F5D98C]'
                      : 'text-[#FFF1C7]/85 hover:bg-[#02422A]/45'
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="mt-5 flex flex-col gap-3 border-t border-[#E5C66A]/15 pt-5 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('login');
                }}
                className="flex-1 rounded-full border border-[#E5C66A]/35 py-3 text-xs font-medium uppercase tracking-[0.12em] text-[#FFF1C7]"
              >
                Login
              </button>
              <MagneticButton
                variant="gold"
                size="md"
                magnetic={false}
                className="flex-1"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('signup');
                }}
              >
                Get Started
              </MagneticButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
