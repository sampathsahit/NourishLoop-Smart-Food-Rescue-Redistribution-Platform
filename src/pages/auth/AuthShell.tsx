import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { NourishLogo } from '../../components/NourishLogo';

export const AuthShell: React.FC<{
  title: string;
  subtitle: string;
  eyebrow?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, eyebrow = 'NourishLoop Platform', children }) => {
  return (
    <div className="grid min-h-screen bg-[#011F12] text-[#FFF1C7] lg:grid-cols-12">
      {/* Left cinematic brand visual */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[#E5C66A]/18 bg-[#01180E] p-12 lg:col-span-5 lg:flex">
        <img
          src="/frames-hero/001.webp"
          alt="NourishLoop 3D food rescue visual"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(160deg, rgba(1,31,18,0.88) 0%, rgba(2,66,42,0.72) 55%, rgba(1,24,14,0.95) 100%)',
          }}
        />
        <div className="relative z-10">
          <Link to="/">
            <NourishLogo />
          </Link>
        </div>

        <div className="relative z-10 max-w-md">
          <p className="font-script text-3xl text-[#F5D98C]">Every Meal Matters</p>
          <h2 className="mt-2 font-display text-4xl leading-tight text-[#FFF1C7]">
            Give Surplus Food a Second Life.
          </h2>
          <p className="mt-4 font-editorial text-base italic leading-relaxed text-[#FFF1C7]/80">
            One coordinated network connecting hospitality kitchens, verified NGOs, trusts, and
            delivery heroes—protected by Trust & Safety verification.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-3 rounded-2xl border border-[#E5C66A]/25 bg-[#011F12]/70 p-4 backdrop-blur-md">
            <div>
              <p className="font-display text-xl text-[#F5D98C]">4</p>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#FFF1C7]/60">Role Portals</p>
            </div>
            <div>
              <p className="font-display text-xl text-[#F5D98C]">OTP</p>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#FFF1C7]/60">Handoffs</p>
            </div>
            <div>
              <p className="font-display text-xl text-[#F5D98C]">8-Step</p>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#FFF1C7]/60">Trust Check</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-[#FFF1C7]/65">
          <ShieldCheck className="h-4 w-4 text-[#E5C66A]" />
          <span>Protected by Trust & Safety verification</span>
        </div>
      </div>

      {/* Right form column */}
      <div className="relative flex flex-col justify-center px-5 py-10 sm:px-10 lg:col-span-7 lg:px-16">
        <div className="mb-8 flex items-center justify-between lg:mb-6">
          <Link to="/" className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#E5C66A] hover:text-[#FFF1C7]">
            <ArrowLeft className="h-4 w-4" /> Back to Homepage
          </Link>
          <div className="lg:hidden">
            <NourishLogo compact />
          </div>
        </div>

        <div className="mx-auto w-full max-w-lg">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E5C66A]">
            {eyebrow}
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium text-[#FFF1C7] sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#FFF1C7]/70 sm:text-sm">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>
      </div>
    </div>
  );
};
