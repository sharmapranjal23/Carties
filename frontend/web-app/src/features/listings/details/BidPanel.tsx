import { Auction, Bid } from "@/lib/types";
import { getCurrentUser } from "@/lib/auth";
import BidPanelContent from "@/features/listings/details/BidPanelContent";

type Props = {
  bids: Bid[];
  auction: Auction;
};

export default async function BidPanel({ bids, auction }: Props) {
  const user = await getCurrentUser();
  const isSeller = user?.username === auction.seller;
  const acceptedHigh = bids
    .filter((b) => b.bidStatus.includes("Accepted"))
    .reduce((prev, cur) => (prev > cur.amount ? prev : cur.amount), 0);
  const highBid = Math.max(acceptedHigh, auction.currentHighBid ?? 0);
  const isSold = highBid >= auction.reservePrice && highBid > 0;

  return (
    <BidPanelContent
      bids={bids}
      auction={auction}
      isSeller={isSeller}
      initialHighBid={highBid}
      isSold={isSold}
      isLoggedIn={!!user}
    />
  );
}
