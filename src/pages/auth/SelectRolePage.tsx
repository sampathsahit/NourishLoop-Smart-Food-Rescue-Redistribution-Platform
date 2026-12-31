import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChefHat, HeartHandshake, Shield, Truck } from 'lucide-react';
import { NourishLogo } from '../../components/NourishLogo';

export const SelectRolePage: React.FC = () => {
  const navigate = useNavigate();

  const roles = [
    {
      id: 'donor',
      title: 'Food Donor',
      subtitle: 'Restaurants, Hotels, Bakeries & Caterers',
      description: 'Post daily end-of-service surplus with food-safety checklists, track pickups, and download impact receipts.',
      benefits: ['60-second listing flow', 'Verified NGO pickups', 'ESG & waste reports'],
      icon: ChefHat,
      action: () => navigate('/register/donor'),
      cta: 'Register as Donor',
      restricted: false,
    },
    {
      id: 'receiver',
      title: 'NGO / Charitable Trust',
      subtitle: 'NGOs, Shelters & Community Kitchens',
      description: 'Discover nearby surplus ranked by smart compatibility, manage claims, track inventory, and log distributions.',
      benefits: ['Smart matching score', 'Inventory expiry alerts', 'Publish food requests'],
      icon: HeartHandshake,
      action: () => navigate('/register/receiver'),
      cta: 'Register as NGO',
      restricted: false,
    },
    {
      id: 'delivery',
      title: 'Delivery Partner',
      subtitle: 'Gig Riders, Drivers & Fleet Operators',
      description: 'Bridge donors and NGOs with clear route missions, OTP handoff checks, and earnings summaries.',
      benefits: ['Flexible shift toggle', 'Clear pickup / drop-off cues', 'Performance badges'],
      icon: Truck,
      action: () => navigate('/register/delivery'),
      cta: 'Register as Courier',
      restricted: false,
    },
    {
      id: 'admin',
      title: 'Administrator',
      subtitle: 'Restricted Operations & Trust Desk',
      description: 'Manage platform verification, compliance flags, complaints, audit logs, and analytics. Public signup is disabled.',
      benefits: ['Trust & Safety Centre', 'Audit logs & flags', 'Authorized login only'],
      icon: Shield,
      action: () => navigate('/admin/login'),
      cta: 'Admin Sign In',
      restricted: true,
    },
  ];

  return (
    <div className="min-h-screen bg-[#011F12] px-5 py-10 text-[#FFF1C7] sm:px-8 lg:px-12">
      <div className="mx-auto max-w-[1320px]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to="/"><NourishLogo /></Link>
          <div className="flex items-center gap-4 text-xs">
            <Link to="/" className="inline-flex items-center gap-1.5 text-[#FFF1C7]/72 hover:text-[#F5D98C]">
              <ArrowLeft className="h-4 w-4" /> Home
            </Link>
            <Link to="/login" className="rounded-full border border-[#E5C66A]/40 px-4 py-2 text-[#F5D98C] hover:bg-[#02422A]">
              Already Registered? Login
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-12 max-w-2xl text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#E5C66A]">Choose Your Portal</p>
          <h1 className="mt-3 font-display text-3xl font-medium sm:text-5xl">
            Join the <span className="gold-text-gradient">NourishLoop Network</span>
          </h1>
          <p className="mt-3 font-editorial text-base italic text-[#FFF1C7]/78">
            Public registration is open for food donors, verified NGOs, and delivery partners.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
          {roles.map((r) => {
            const Icon = r.icon;
            return (
              <div
                key={r.id}
                className={`luxury-card flex flex-col rounded-3xl p-6 transition-all duration-300 hover:-translate-y-1 ${
                  r.restricted ? 'border-white/15 bg-[#01180E]/90' : 'hover:border-[#F5D98C]/55'
                }`}
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E5C66A]/40 bg-[#02422A]/70 text-[#F5D98C]">
                    <Icon className="h-6 w-6" />
                  </span>
                  {r.restricted && (
                    <span className="rounded-full border border-amber-400/40 bg-amber-500/12 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-amber-200">
                      Restricted
                    </span>
                  )}
                </div>

                <h2 className="mt-5 font-display text-xl text-[#FFF1C7]">{r.title}</h2>
                <p className="mt-1 text-[11px] font-medium text-[#E5C66A]/85">{r.subtitle}</p>
                <p className="mt-3 text-xs leading-relaxed text-[#FFF1C7]/72">{r.description}</p>

                <ul className="mt-5 space-y-2 text-[11px] text-[#FFF1C7]/82">
                  {r.benefits.map((b) => (
                    <li key={b} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#E5C66A]" /> {b}
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-7">
                  <button
                    type="button"
                    onClick={r.action}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] transition-all ${
                      r.restricted
                        ? 'border border-[#E5C66A]/35 bg-[#02422A]/45 text-[#F5D98C] hover:bg-[#02422A]'
                        : 'bg-gradient-to-r from-[#E5C66A] via-[#F5D98C] to-[#D4AF4F] text-[#011F12]'
                    }`}
                  >
                    {r.cta} <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
