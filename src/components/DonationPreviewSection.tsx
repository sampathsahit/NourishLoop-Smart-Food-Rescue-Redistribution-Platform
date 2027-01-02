import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Clock,
  Info,
  MapPin,
  Package,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DonationCategory,
  DonationListing,
  SAMPLE_DONATIONS,
} from '../data/nourishData';
import { isLiveApiConfigured, nourishApi } from '../services/apiClient';
import { MagneticButton } from './MagneticButton';

const CATEGORIES: DonationCategory[] = [
  'All',
  'Prepared Meals',
  'Fresh Produce',
  'Bakery',
  'Event Surplus',
];

const STATUS_STYLES: Record<DonationListing['status'], string> = {
  Available: 'border-[#47884C]/70 bg-[#246232]/75 text-[#FFF1C7]',
  'Pickup Soon': 'border-[#E5C66A]/80 bg-[#E5C66A]/22 text-[#F5D98C]',
  Reserved: 'border-[#FFF1C7]/25 bg-[#011F12]/80 text-[#FFF1C7]/68',
};

export const DonationPreviewSection: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<DonationCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeListing, setActiveListing] = useState<DonationListing | null>(null);
  const [claimedIds, setClaimedIds] = useState<string[]>([]);
  const [liveListings, setLiveListings] = useState<DonationListing[] | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLiveApiConfigured) return;
    let cancelled = false;
    nourishApi
      .publicDonations()
      .then((rows) => {
        if (cancelled) return;
        const mapped: DonationListing[] = rows.map((r, i) => ({
          id: String(r.id || `live-${i}`),
          title: String(r.title || 'Surplus Food Donation'),
          donor: String(r.reference_code || 'Verified Donor'),
          location: String(r.city || 'Nearby'),
          distance: 'Live listing',
          quantity: `${Number(r.quantity_kg || 0)} kg`,
          mealsEstimate: Number(r.estimated_servings || Math.round(Number(r.quantity_kg || 0) * 2.8)),
          deadline: r.pickup_deadline ? new Date(String(r.pickup_deadline)).toLocaleString() : 'Pickup soon',
          category: (['Prepared Meals', 'Fresh Produce', 'Bakery', 'Event Surplus'].includes(String(r.category))
            ? String(r.category)
            : 'Prepared Meals') as Exclude<DonationCategory, 'All'>,
          status: 'Available',
          dietary: Array.isArray(r.dietary_tags) && r.dietary_tags.length > 0 ? r.dietary_tags.join(', ') : 'Verified Listing',
          image: r.image_url ? String(r.image_url) : SAMPLE_DONATIONS[i % SAMPLE_DONATIONS.length].image,
          notes: `Storage: ${String(r.storage_condition || 'Handled per safety standards')}. Sign in as a verified NGO to claim.`,
        }));
        setLiveListings(mapped);
        setLiveError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLiveError(err instanceof Error ? err.message : 'Could not load live donations from API.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const sourceListings = isLiveApiConfigured && liveListings !== null ? liveListings : SAMPLE_DONATIONS;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sourceListings.filter((item) => {
      const catMatch = selectedCategory === 'All' || item.category === selectedCategory;
      const textMatch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.donor.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [searchQuery, selectedCategory, sourceListings]);

  const handleReserveSample = (id: string) => {
    setClaimedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  return (
    <section
      id="donations"
      className="relative overflow-hidden bg-[#011F12] py-24 sm:py-32"
    >
      <div className="gold-hairline absolute inset-x-0 top-0 h-px opacity-40" />

      <div className="relative z-10 mx-auto max-w-[1380px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5C66A]/35 bg-[#02422A]/55 px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#F5D98C]">
              <Sparkles className="h-3 w-3 text-[#E5C66A]" />
              <span>Live Food Rescue Marketplace</span>
            </div>
            <h2 className="mt-4 font-display text-3xl font-medium leading-tight text-[#FFF1C7] sm:text-4xl lg:text-5xl">
              Explore Available <span className="gold-text-gradient">Donations</span>
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#FFF1C7]/72">
              Discover surplus food listings ready for pickup by verified NGOs and community
              trusts across your city.
            </p>
          </div>

          {/* Search input */}
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#E5C66A]/75" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dish, donor, or area..."
              aria-label="Search sample donations"
              className="w-full rounded-full border border-[#E5C66A]/28 bg-[#02422A]/50 py-2.5 pl-11 pr-4 text-xs text-[#FFF1C7] placeholder:text-[#FFF1C7]/45 focus:border-[#F5D98C] focus:outline-none"
            />
          </div>
        </div>

        {/* Category Filters */}
        <div className="mt-9 flex flex-wrap items-center gap-2.5">
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-full px-4 py-2 text-xs font-medium tracking-[0.08em] transition-all duration-300 ${
                  active
                    ? 'bg-gradient-to-r from-[#E5C66A] to-[#F5D98C] text-[#011F12] shadow-[0_10px_24px_-8px_rgba(229,198,106,0.45)]'
                    : 'border border-[#E5C66A]/25 bg-[#02422A]/35 text-[#FFF1C7]/78 hover:border-[#E5C66A]/55 hover:text-[#FFF1C7]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {liveError && (
          <div className="mt-6 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            Live donations feed unavailable: {liveError}
          </div>
        )}

        {/* Listings Grid */}
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filtered.map((item) => {
              const isClaimed = claimedIds.includes(item.id);
              const effectiveStatus = isClaimed ? 'Reserved' : item.status;
              return (
                <motion.article
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.35 }}
                  className="luxury-card group flex flex-col overflow-hidden rounded-2xl"
                >
                  {/* Food photography */}
                  <div className="relative h-52 w-full overflow-hidden bg-[#02422A]">
                    <img
                      src={item.image}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#011F12] via-[#011F12]/25 to-transparent"
                    />
                    <span
                      className={`absolute left-4 top-4 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] backdrop-blur-md ${STATUS_STYLES[effectiveStatus]}`}
                    >
                      {isClaimed ? 'Demo Reserved' : effectiveStatus}
                    </span>
                    <span className="absolute right-4 top-4 rounded-full border border-[#FFF1C7]/20 bg-[#011F12]/72 px-3 py-1 text-[10px] font-medium text-[#F5D98C] backdrop-blur-md">
                      {item.category}
                    </span>
                    <span className="absolute bottom-3 left-4 text-[11px] font-medium text-[#F5D98C]">
                      ~{item.mealsEstimate} meals est.
                    </span>
                  </div>

                  {/* Details */}
                  <div className="flex flex-1 flex-col p-6">
                    <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#E5C66A]/80">
                      {item.donor}
                    </p>
                    <h3 className="mt-1.5 font-display text-lg font-medium leading-snug text-[#FFF1C7]">
                      {item.title}
                    </h3>

                    <div className="mt-4 space-y-2 text-xs text-[#FFF1C7]/75">
                      <div className="flex items-center gap-2.5">
                        <Package className="h-3.5 w-3.5 shrink-0 text-[#E5C66A]" />
                        <span>{item.quantity}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#47884C]" />
                        <span>
                          {item.location} · {item.distance}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#F5D98C]" />
                        <span>Pickup by {item.deadline}</span>
                      </div>
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-3 pt-6">
                      <span className="text-[10px] uppercase tracking-[0.14em] text-[#FFF1C7]/55">
                        {item.dietary}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveListing(item)}
                        className="rounded-full border border-[#E5C66A]/40 bg-[#02422A]/65 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F5D98C] transition-all hover:border-[#F5D98C] hover:bg-[#E5C66A] hover:text-[#011F12]"
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>

        {filtered.length === 0 && (
          <div className="mt-12 rounded-2xl border border-[#E5C66A]/20 bg-[#02422A]/25 p-10 text-center">
            <p className="font-display text-lg text-[#FFF1C7]">No sample listings match your filter.</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="mt-4 text-xs uppercase tracking-[0.16em] text-[#E5C66A] underline underline-offset-4"
            >
              Reset filters
            </button>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-center text-[11px] text-[#FFF1C7]/55">
          <div className="inline-flex items-center gap-2">
            <Info className="h-3.5 w-3.5 shrink-0 text-[#E5C66A]/75" />
            <span>
              Verified listings are reserved in real time to prevent double claims and ensure timely
              pickup.
            </span>
          </div>
          <Link
            to="/nearby"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5C66A]/40 bg-[#02422A]/55 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F5D98C] hover:border-[#F5D98C]"
          >
            <MapPin className="h-3 w-3" /> Find Real Nearby Trusts &amp; Donors
          </Link>
        </div>
      </div>

      {/* Donation Detail Modal */}
      <AnimatePresence>
        {activeListing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveListing(null)}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-[#01110A]/80 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.28 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="donation-modal-title"
              className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-[#E5C66A]/35 bg-[#011F12] shadow-[0_40px_90px_-20px_rgba(0,0,0,0.92)]"
            >
              <button
                type="button"
                onClick={() => setActiveListing(null)}
                aria-label="Close donation details"
                className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#FFF1C7]/25 bg-[#011F12]/75 text-[#FFF1C7] backdrop-blur-md hover:border-[#E5C66A]"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="relative h-56 w-full overflow-hidden">
                <img
                  src={activeListing.image}
                  alt={activeListing.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#011F12] via-[#011F12]/30 to-transparent" />
              </div>

              <div className="p-6 sm:p-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E5C66A]">
                  {activeListing.donor} · Sample Listing
                </p>
                <h3
                  id="donation-modal-title"
                  className="mt-2 font-display text-2xl font-medium text-[#FFF1C7]"
                >
                  {activeListing.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#FFF1C7]/78">
                  {activeListing.notes}
                </p>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-[#E5C66A]/18 bg-[#02422A]/35 p-4 text-xs">
                  <div>
                    <p className="text-[#E5C66A]/75">Quantity</p>
                    <p className="mt-0.5 font-medium text-[#FFF1C7]">{activeListing.quantity}</p>
                  </div>
                  <div>
                    <p className="text-[#E5C66A]/75">Pickup Deadline</p>
                    <p className="mt-0.5 font-medium text-[#FFF1C7]">{activeListing.deadline}</p>
                  </div>
                  <div>
                    <p className="text-[#E5C66A]/75">Location</p>
                    <p className="mt-0.5 font-medium text-[#FFF1C7]">{activeListing.location}</p>
                  </div>
                  <div>
                    <p className="text-[#E5C66A]/75">Dietary Notes</p>
                    <p className="mt-0.5 font-medium text-[#FFF1C7]">{activeListing.dietary}</p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveListing(null)}
                    className="rounded-full border border-[#FFF1C7]/25 px-5 py-2.5 text-xs uppercase tracking-[0.12em] text-[#FFF1C7]/80 hover:border-[#E5C66A]/50"
                  >
                    Close
                  </button>
                  <MagneticButton
                    variant="gold"
                    size="sm"
                    magnetic={false}
                    onClick={() => handleReserveSample(activeListing.id)}
                  >
                    {claimedIds.includes(activeListing.id)
                      ? 'Reserved (Demo)'
                      : 'Simulate Claim'}
                  </MagneticButton>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
