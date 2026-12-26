import React from 'react';
import { Globe, Mail, MapPin, Phone } from 'lucide-react';
import { NourishLogo } from './NourishLogo';

interface FooterProps {
  onOpenAuth: (mode: 'login' | 'signup') => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenAuth }) => {
  const scrollTo = (id: string) => {
    const el = document.querySelector(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <footer className="relative overflow-hidden border-t border-[#E5C66A]/20 bg-[#01180E] pt-16 pb-10">
      <div className="mx-auto max-w-[1380px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-12 pb-14 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="lg:col-span-4">
            <NourishLogo />
            <p className="mt-5 max-w-sm text-xs leading-relaxed text-[#FFF1C7]/68">
              NourishLoop is a sustainability-driven food rescue network connecting surplus food
              from kitchens, hotels, and grocers with verified NGOs and communities in need.
            </p>
            <div className="mt-6 flex items-center gap-3">
              {['LinkedIn', 'Instagram', 'X'].map((network) => (
                <a
                  key={network}
                  href={`#${network.toLowerCase()}`}
                  onClick={(e) => e.preventDefault()}
                  aria-label={`NourishLoop on ${network}`}
                  className="rounded-full border border-[#E5C66A]/25 px-3.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#FFF1C7]/72 transition-colors hover:border-[#F5D98C] hover:text-[#F5D98C]"
                >
                  {network}
                </a>
              ))}
            </div>
          </div>

          {/* Navigation */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-semibold uppercase tracking-[0.22em] text-[#E5C66A]">
              Explore
            </h3>
            <ul className="mt-5 space-y-3 text-xs text-[#FFF1C7]/72">
              {[
                { label: 'Home', href: '#home' },
                { label: 'About Journey', href: '#about' },
                { label: 'How It Works', href: '#how-it-works' },
                { label: 'Explore Donations', href: '#donations' },
                { label: 'Our Impact', href: '#impact' },
              ].map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollTo(item.href);
                    }}
                    className="transition-colors hover:text-[#F5D98C]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Partners */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-semibold uppercase tracking-[0.22em] text-[#E5C66A]">
              Partners & Access
            </h3>
            <ul className="mt-5 space-y-3 text-xs text-[#FFF1C7]/72">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="transition-colors hover:text-[#F5D98C]"
                >
                  Become a Food Donor
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="transition-colors hover:text-[#F5D98C]"
                >
                  Register an NGO / Trust
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="transition-colors hover:text-[#F5D98C]"
                >
                  Volunteer Delivery Partners
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="transition-colors hover:text-[#F5D98C]"
                >
                  Partner Portal Login
                </button>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-semibold uppercase tracking-[0.22em] text-[#E5C66A]">
              Contact
            </h3>
            <ul className="mt-5 space-y-3.5 text-xs text-[#FFF1C7]/72">
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#E5C66A]" />
                <span>hello@nourishloop.org</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#47884C]" />
                <span>+1 (800) 555-LOOP</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F5D98C]" />
                <span>Sustainability District, Global Food Rescue Hub</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 shrink-0 text-[#47884C]" />
                <span>Demo Front-End Showcase</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="gold-hairline h-px w-full opacity-35" />

        <div className="mt-7 flex flex-col items-center justify-between gap-3 text-[11px] text-[#FFF1C7]/52 sm:flex-row">
          <p>© {new Date().getFullYear()} NourishLoop. All rights reserved.</p>
          <p>Built with your supplied 72-frame 3D globe sequence · Emerald & Champagne Gold Edition</p>
        </div>
      </div>
    </footer>
  );
};
