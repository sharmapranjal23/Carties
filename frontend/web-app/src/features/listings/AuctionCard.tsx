import Link from "next/link";
import { MapPin, Gauge, Zap } from "lucide-react";
import CountdownTimer from "@/features/listings/CountdownTimer";
import CarImage from "@/features/listings/CarImage";
import CurrentHighBidBadge from "@/features/listings/CurrentHighBidBadge";
import WatchlistButton from "@/features/listings/WatchlistButton";
import { Auction } from "@/lib/types";
import { formatKm } from "@/lib/utils";

type Props = {
  auction: Auction;
  watched?: boolean;
  isLoggedIn?: boolean;
};

export default function AuctionCard({ auction, watched = false, isLoggedIn = false }: Props) {
  return (
    <Link
      href={`/listings/${auction.id}`}
      className="group block bg-[#121316] border border-zinc-800/90 hover:border-[#C6FF00]/60 rounded-[2px] overflow-hidden transition-all duration-300 apex-hairline-top"
    >
      <div className="relative">
        <CarImage
          imageUrl={auction.imageUrl}
          alt={`${auction.year} ${auction.make} ${auction.model}`}
        />

        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <CurrentHighBidBadge
            reservePrice={auction.reservePrice}
            amount={auction.currentHighBid}
            soldAmount={auction.soldAmount}
            auctionId={auction.id}
            status={auction.status}
          />
          {auction.isDemoListing && (
            <span className="px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-black/75 border border-zinc-700 text-zinc-300 rounded-[2px]">
              DEMO
            </span>
          )}
        </div>

        <div className="absolute top-2.5 right-2.5">
          <WatchlistButton
            auctionId={auction.id}
            initialWatched={watched}
            isLoggedIn={isLoggedIn}
            compact
          />
        </div>

        <div className="absolute bottom-2.5 left-2.5">
          <CountdownTimer
            auctionEnd={auction.auctionEnd}
            auctionId={auction.id}
            startsAt={auction.startsAt}
            status={auction.status}
            compact
          />
        </div>

        {auction.has360View && (
          <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-black/80 border border-zinc-700 text-[#C6FF00] rounded-[2px]">
            360°
          </span>
        )}
      </div>

      <div className="p-4 space-y-3">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.14em] text-zinc-400">
            <span>{auction.year} · {auction.make}</span>
            <span>{auction.transmission}</span>
          </div>
          <h3 className="font-display font-semibold text-base text-white group-hover:text-[#C6FF00] transition-colors truncate mt-0.5">
            {auction.model} {auction.variant}
          </h3>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-zinc-800/80 text-[11px] text-zinc-400">
          <div className="flex items-center gap-1 truncate">
            <Gauge className="w-3 h-3 text-zinc-500 shrink-0" />
            <span className="truncate font-mono tabular-nums">{formatKm(auction.mileage)}</span>
          </div>
          <div className="flex items-center gap-1 truncate">
            <Zap className="w-3 h-3 text-zinc-500 shrink-0" />
            <span className="truncate font-mono tabular-nums">{auction.horsepower} HP</span>
          </div>
          <div className="flex items-center gap-1 truncate justify-end">
            <MapPin className="w-3 h-3 text-zinc-500 shrink-0" />
            <span className="truncate">{auction.city}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
