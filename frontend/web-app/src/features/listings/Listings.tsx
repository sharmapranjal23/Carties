import AuctionCard from "@/features/listings/AuctionCard";
import { Auction } from "@/lib/types";

type Props = {
  auctions: Auction[];
  watchlistIds?: string[];
  isLoggedIn?: boolean;
};

export default function Listings({ auctions, watchlistIds = [], isLoggedIn = false }: Props) {
  const watchedSet = new Set(watchlistIds);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
      {auctions.map((auction) => (
        <AuctionCard
          auction={auction}
          key={auction.id}
          watched={watchedSet.has(auction.id)}
          isLoggedIn={isLoggedIn}
        />
      ))}
    </div>
  );
}
