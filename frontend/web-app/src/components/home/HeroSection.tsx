"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, ShieldCheck } from "lucide-react";
import { Auction } from "@/lib/types";
import { formatInrCompact, formatInr, formatKm } from "@/lib/utils";
import CountdownTimer from "@/features/listings/CountdownTimer";
import AuctionStatusProvider from "@/contexts/AuctionStatusContext";

export default function HeroSection({ featured }: { featured: Auction[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (featured.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % featured.length);
    }, 7500);
    return () => clearInterval(timer);
  }, [featured.length]);

  const active = featured[index];
  if (!active) return null;

  const activePrice = active.currentHighBid ?? active.reservePrice;

  return (
    <section className="relative w-full min-h-[76vh] flex items-end overflow-hidden border-b border-zinc-800 bg-[#09090B]">
      <AnimatePresence mode="wait">
        <motion.div
          key={active.id}
          initial={{ opacity: 0.2, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0.2 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="absolute inset-0"
        >
          <img
            src={active.imageUrl}
            alt={`${active.year} ${active.make} ${active.model}`}
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/60 to-[#09090B]/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/55 to-transparent" />
        </motion.div>
      </AnimatePresence>

      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.2em] bg-[#C6FF00] text-[#09090B] font-bold rounded-[2px]">
                Featured Live Lot
              </span>
              <span className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.16em] bg-black/70 border border-zinc-700 text-zinc-200 rounded-[2px] inline-flex items-center gap-1.5">
                <MapPin className="w-3 h-3 text-[#C6FF00]" />
                {active.city}, India
              </span>
              {active.isDemoListing && (
                <span className="px-2 py-1 text-[10px] font-mono uppercase tracking-[0.16em] bg-black/70 border border-zinc-700 text-zinc-400 rounded-[2px]">
                  Demo Lot
                </span>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs sm:text-sm uppercase tracking-[0.26em] text-zinc-300 font-medium">
                {active.year} · {active.make} · {active.engineCapacity}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.02]">
                {active.model}{" "}
                <span className="text-zinc-300 font-normal block sm:inline">
                  {active.variant}
                </span>
              </h1>
            </div>

            <p className="text-sm text-zinc-300 max-w-xl leading-relaxed line-clamp-2">
              {active.description.replace("[DEMO LISTING] ", "")}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={`/listings/${active.id}`}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#C6FF00] text-[#09090B] font-display font-bold text-xs uppercase tracking-[0.16em] rounded-[2px] hover:bg-[#d8ff4d] transition-colors"
              >
                Inspect &amp; Place Bid
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/explore"
                className="inline-flex items-center gap-2 px-5 py-3 border border-zinc-700 bg-[#121316]/80 text-white font-display font-semibold text-xs uppercase tracking-[0.16em] rounded-[2px] hover:border-[#C6FF00] hover:text-[#C6FF00] transition-colors"
              >
                Explore Auctions
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-[#121316]/92 backdrop-blur-md border border-zinc-800 p-5 sm:p-6 rounded-[2px] space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.2em] text-zinc-400">
                    {active.currentHighBid ? "Current Highest Bid" : "Opening Reserve"}
                  </div>
                  <div className="text-2xl sm:text-3xl font-mono font-bold text-[#C6FF00] tabular-nums mt-0.5">
                    {formatInrCompact(activePrice)}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
                    {formatInr(activePrice)}
                  </div>
                </div>

                <div className="text-right space-y-1">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-zinc-400">
                    Closes In
                  </div>
                  <AuctionStatusProvider>
                    <CountdownTimer
                      auctionEnd={active.auctionEnd}
                      auctionId={active.id}
                      startsAt={active.startsAt}
                      status={active.status}
                    />
                  </AuctionStatusProvider>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Power</div>
                  <div className="font-mono font-semibold text-white mt-0.5">{active.horsepower} HP</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Odometer</div>
                  <div className="font-mono font-semibold text-white mt-0.5">{formatKm(active.mileage)}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Inspection</div>
                  <div className="font-mono font-semibold text-[#C6FF00] mt-0.5 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {active.inspectionScore}/100
                  </div>
                </div>
              </div>

              {featured.length > 1 && (
                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80">
                  <div className="flex items-center gap-1.5">
                    {featured.map((item, i) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={`Show featured vehicle ${i + 1}`}
                        onClick={() => setIndex(i)}
                        className={`h-1.5 transition-all rounded-[1px] ${
                          i === index ? "w-7 bg-[#C6FF00]" : "w-2.5 bg-zinc-700 hover:bg-zinc-500"
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Previous lot"
                      onClick={() => setIndex((i) => (i - 1 + featured.length) % featured.length)}
                      className="p-1.5 border border-zinc-800 hover:border-zinc-600 text-zinc-300 rounded-[2px]"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next lot"
                      onClick={() => setIndex((i) => (i + 1) % featured.length)}
                      className="p-1.5 border border-zinc-800 hover:border-zinc-600 text-zinc-300 rounded-[2px]"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
