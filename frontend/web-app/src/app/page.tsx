import Link from "next/link";
import { ArrowRight, CheckCircle2, Flame, Gavel, ShieldCheck, Timer, Trophy } from "lucide-react";
import HeroSection from "@/components/home/HeroSection";
import AdvancedSearchBar from "@/components/home/AdvancedSearchBar";
import Listings from "@/features/listings/Listings";
import Filters from "@/features/listings/Filters";
import EmptyState from "@/components/EmptyState";
import { AppPagination } from "@/components/ui/app-pagination";
import {
  getBrandStats,
  getListings,
  getWatchlistIds,
} from "@/features/listings/actions";
import { getCurrentUser } from "@/lib/auth";
import { formatInrCompact, formatKm } from "@/lib/utils";

export default async function Home(props: PageProps<"/">) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();

  const [
    mainListingsRes,
    featuredRes,
    endingSoonRes,
    recentlySoldRes,
    brandsRes,
    watchlistRes,
  ] = await Promise.all([
    getListings({ ...searchParams, pageSize: searchParams.pageSize ?? "8" }),
    getListings({ filterBy: "featured", orderBy: "popular", pageSize: "5" }),
    getListings({ filterBy: "endingSoon", orderBy: "endingSoon", pageSize: "4" }),
    getListings({ filterBy: "finished", orderBy: "new", pageSize: "4" }),
    getBrandStats(),
    user ? getWatchlistIds() : Promise.resolve({ ok: true as const, data: [] as string[] }),
  ]);

  if (!mainListingsRes.ok) throw new Error(mainListingsRes.error);

  const featured = featuredRes.ok && featuredRes.data.results.length > 0
    ? featuredRes.data.results
    : mainListingsRes.data.results.slice(0, 4);

  const endingSoon = endingSoonRes.ok ? endingSoonRes.data.results : [];
  const recentlySold = recentlySoldRes.ok ? recentlySoldRes.data.results.filter((x) => x.status === "Finished" && x.soldAmount) : [];
  const brands = brandsRes.ok ? brandsRes.data.slice(0, 12) : [];
  const watchlistIds = watchlistRes.ok ? watchlistRes.data : [];

  const steps = [
    {
      num: "01",
      title: "Curated Provenance & Inspection",
      desc: "Every consigned car undergoes technical spec verification, RTO record validation, and condition grading prior to going live.",
      icon: ShieldCheck,
    },
    {
      num: "02",
      title: "Refundable Security Deposit",
      desc: "Verify bidder intent via Razorpay test-mode or sandbox settlement before entering high-value bidding rooms.",
      icon: CheckCircle2,
    },
    {
      num: "03",
      title: "Real-Time SignalR & Proxy Bidding",
      desc: "Place instant manual bids or set an automated maximum proxy ceiling with server-authoritative anti-sniping extensions.",
      icon: Gavel,
    },
    {
      num: "04",
      title: "GST Settlement & Handover",
      desc: "Winning bidders receive instant confirmation, itemized GST invoice generation, and concierge transfer coordination.",
      icon: Trophy,
    },
  ];

  return (
    <div className="flex flex-col">
      {/* 2. Cinematic Full-Width Hero */}
      <HeroSection featured={featured} />

      <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-16 mt-10">
        {/* 3. Advanced Vehicle Search */}
        <section>
          <AdvancedSearchBar targetPath="/explore" />
        </section>

        {/* 4. Live Auctions Grid */}
        <section id="auctions" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6FF00] inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                Live Marketplace
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                Active &amp; Curated Auctions
              </h2>
            </div>
            <Link
              href="/explore"
              className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-300 hover:text-[#C6FF00] inline-flex items-center gap-1.5"
            >
              View Full Inventory ({mainListingsRes.data.totalCount})
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <Filters />

          {mainListingsRes.data.totalCount === 0 ? (
            <EmptyState />
          ) : (
            <>
              <Listings
                auctions={mainListingsRes.data.results}
                watchlistIds={watchlistIds}
                isLoggedIn={!!user}
              />
              <AppPagination
                page={Number(searchParams["pageNumber"]) || 1}
                pageSize={Number(searchParams["pageSize"]) || 8}
                totalCount={mainListingsRes.data.totalCount}
              />
            </>
          )}
        </section>

        {/* 5. Ending Soon Auctions */}
        {endingSoon.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-end justify-between border-b border-zinc-800 pb-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-400 inline-flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5" />
                  Final Hours
                </span>
                <h2 className="font-display text-2xl font-bold text-white mt-1">
                  Ending Soon
                </h2>
              </div>
              <Link
                href="/explore?filterBy=endingSoon&orderBy=endingSoon"
                className="text-xs uppercase tracking-wider text-zinc-400 hover:text-[#C6FF00]"
              >
                See all closing lots &rarr;
              </Link>
            </div>
            <Listings auctions={endingSoon} watchlistIds={watchlistIds} isLoggedIn={!!user} />
          </section>
        )}

        {/* 6. Featured Luxury Vehicles */}
        {featured.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-end justify-between border-b border-zinc-800 pb-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6FF00]">
                  Collector Selection
                </span>
                <h2 className="font-display text-2xl font-bold text-white mt-1">
                  Featured Flagship Vehicles
                </h2>
              </div>
              <Link
                href="/explore?filterBy=featured"
                className="text-xs uppercase tracking-wider text-zinc-400 hover:text-[#C6FF00]"
              >
                Browse featured &rarr;
              </Link>
            </div>
            <Listings auctions={featured.slice(0, 4)} watchlistIds={watchlistIds} isLoggedIn={!!user} />
          </section>
        )}

        {/* 7. Browse by Automotive Brand */}
        {brands.length > 0 && (
          <section className="space-y-5">
            <div className="border-b border-zinc-800 pb-3">
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                Marques
              </span>
              <h2 className="font-display text-2xl font-bold text-white mt-1">
                Browse by Automotive Brand
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {brands.map((b) => (
                <Link
                  key={b.make}
                  href={`/explore?make=${encodeURIComponent(b.make)}`}
                  className="group p-4 bg-[#121316] border border-zinc-800 hover:border-[#C6FF00] rounded-[2px] transition-colors"
                >
                  <div className="font-display font-semibold text-sm text-white group-hover:text-[#C6FF00] truncate">
                    {b.make}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-400 mt-1">
                    {b.count} lot{b.count === 1 ? "" : "s"} · {b.liveCount} live
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 8. Recently Sold Vehicles */}
        {recentlySold.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-end justify-between border-b border-zinc-800 pb-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-emerald-400">
                  Hammer Results
                </span>
                <h2 className="font-display text-2xl font-bold text-white mt-1">
                  Recently Sold Vehicles
                </h2>
              </div>
              <Link
                href="/explore?filterBy=finished"
                className="text-xs uppercase tracking-wider text-zinc-400 hover:text-[#C6FF00]"
              >
                Full results &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recentlySold.map((car) => (
                <Link
                  key={car.id}
                  href={`/listings/${car.id}`}
                  className="bg-[#121316] border border-zinc-800 hover:border-emerald-500/50 rounded-[2px] overflow-hidden group transition-colors"
                >
                  <div className="relative aspect-16/10 overflow-hidden bg-zinc-900">
                    <img
                      src={car.imageUrl}
                      alt={`${car.year} ${car.make} ${car.model}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 rounded-[2px]">
                      Sold {formatInrCompact(car.soldAmount)}
                    </span>
                  </div>
                  <div className="p-4">
                    <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                      {car.year} · {car.make}
                    </div>
                    <div className="font-display font-semibold text-sm text-white mt-0.5 truncate">
                      {car.model} {car.variant}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 mt-2">
                      {car.city} · {formatKm(car.mileage)}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 9. How the Auction Process Works */}
        <section className="bg-[#121316] border border-zinc-800 p-6 sm:p-10 rounded-[2px]">
          <div className="max-w-2xl mb-8">
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6FF00]">
              Protocol
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
              How APEXBID Auctions Work
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map(({ num, title, desc, icon: Icon }) => (
              <div key={num} className="border-t border-zinc-800 pt-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#C6FF00] font-bold">{num}</span>
                  <Icon className="w-4 h-4 text-zinc-400" />
                </div>
                <h3 className="font-display font-semibold text-base text-white">{title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
