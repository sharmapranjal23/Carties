import Link from "next/link";
import { ApexLogo } from "@/components/nav/ApexLogo";

export default function Footer() {
  return (
    <footer className="border-t border-zinc-800/90 bg-[#09090B] mt-20">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-3">
            <ApexLogo />
            <p className="text-xs text-zinc-400 max-w-md leading-relaxed">
              APEXBID is India&apos;s curated luxury and performance automotive auction platform — pairing
              real-time SignalR bidding with transparent provenance, INR Lakh/Crore settlement, and
              database-backed valuation intelligence.
            </p>
            <p className="text-[11px] text-zinc-500">
              Demonstration environment notice: Seeded vehicles, inspection records, and sandbox payments
              are clearly tagged as demonstration data. Built upon the open-source Carsties microservices architecture.
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="uppercase tracking-[0.16em] text-zinc-400 font-semibold">Marketplace</div>
            <div className="flex flex-col gap-2 text-zinc-300">
              <Link href="/explore" className="hover:text-[#C6FF00]">Explore Inventory</Link>
              <Link href="/?filterBy=live#auctions" className="hover:text-[#C6FF00]">Live Auctions</Link>
              <Link href="/?filterBy=endingSoon#auctions" className="hover:text-[#C6FF00]">Ending Soon</Link>
              <Link href="/?filterBy=upcoming#auctions" className="hover:text-[#C6FF00]">Upcoming Lots</Link>
              <Link href="/?filterBy=finished#auctions" className="hover:text-[#C6FF00]">Recently Sold</Link>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="uppercase tracking-[0.16em] text-zinc-400 font-semibold">Account &amp; Tools</div>
            <div className="flex flex-col gap-2 text-zinc-300">
              <Link href="/listings/create" className="hover:text-[#C6FF00]">Consign / Sell Vehicle</Link>
              <Link href="/dashboard" className="hover:text-[#C6FF00]">Collector Dashboard</Link>
              <Link href="/dashboard?tab=watchlist" className="hover:text-[#C6FF00]">Watchlist</Link>
              <Link href="/admin" className="hover:text-[#C6FF00]">Admin Operations</Link>
            </div>
          </div>
        </div>

        <div className="border-t border-zinc-800/80 mt-10 pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-[11px] text-zinc-500">
          <span>APEXBID — Intelligence Meets Automotive Excellence</span>
          <span>All timestamps in IST · Prices in INR (₹) · Distances in km</span>
        </div>
      </div>
    </footer>
  );
}
