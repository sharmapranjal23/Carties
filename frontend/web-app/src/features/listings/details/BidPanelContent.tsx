"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Gavel } from "lucide-react";
import { Auction, Bid } from "@/lib/types";
import { useSignalR } from "@/contexts/SignalRContext";
import BidForm from "@/features/listings/details/BidForm";
import BidHistory from "@/features/listings/details/BidHistory";
import BidPriceChart from "@/features/listings/details/BidPriceChart";
import { createPaymentOrder, getDepositStatus, verifyPayment } from "@/features/listings/actions";
import { formatInr, formatInrCompact } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

type Props = {
  bids: Bid[];
  auction: Auction;
  isSeller: boolean;
  initialHighBid: number;
  isSold: boolean;
  isLoggedIn: boolean;
};

export default function BidPanelContent({
  bids,
  auction,
  isSeller,
  initialHighBid,
  isSold,
  isLoggedIn,
}: Props) {
  const connection = useSignalR();
  const [highBid, setHighBid] = useState(initialHighBid);
  const [allBids, setAllBids] = useState<Bid[]>(bids);
  const [hasDeposit, setHasDeposit] = useState(false);
  const [depositBusy, setDepositBusy] = useState(false);

  const minInc = auction.minBidIncrement > 0 ? auction.minBidIncrement : 10000;
  const minNext = highBid > 0 ? highBid + minInc : Math.max(10000, minInc);
  const isUpcoming = auction.status === "Upcoming" || (!!auction.startsAt && new Date(auction.startsAt) > new Date());

  useEffect(() => {
    if (!isLoggedIn) return;
    getDepositStatus(auction.id).then((res) => {
      if (res.ok) setHasDeposit(res.data.hasPaidDeposit);
    });
  }, [auction.id, isLoggedIn]);

  useEffect(() => {
    if (!connection) return;

    const handleBidPlaced = (bid: Bid) => {
      if (bid.auctionId !== auction.id) return;
      setAllBids((prev) => (prev.some((b) => b.id === bid.id) ? prev : [bid, ...prev]));
      if (bid.bidStatus.includes("Accepted")) {
        setHighBid((prev) => (bid.amount > prev ? bid.amount : prev));
      }
    };

    connection.on("BidPlaced", handleBidPlaced);
    return () => {
      connection.off("BidPlaced", handleBidPlaced);
    };
  }, [auction.id, connection]);

  const handleDepositCheckout = async () => {
    if (!isLoggedIn || depositBusy) return;
    setDepositBusy(true);
    const ord = await createPaymentOrder(auction.id, "SecurityDeposit");
    if (!ord.ok) {
      setDepositBusy(false);
      toast.add({ type: "error", title: "Deposit init failed", description: ord.error });
      return;
    }

    const ver = await verifyPayment(ord.data.id, ord.data.orderId);
    setDepositBusy(false);
    if (!ver.ok) {
      toast.add({ type: "error", title: "Deposit verification failed", description: ver.error });
      return;
    }

    setHasDeposit(true);
    toast.add({
      title: "Deposit Verified (Sandbox)",
      description: `Invoice ${ver.data.invoiceNumber} · ${formatInrCompact(ord.data.totalAmountInr)} (${ord.data.provider})`,
    });
  };

  return (
    <div className="bg-[#121316] border border-zinc-800 rounded-[2px] p-5 sm:p-6 space-y-5 sticky top-20">
      <div className="flex items-start justify-between gap-4 border-b border-zinc-800 pb-4">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
            {highBid > 0 ? "Current Highest Bid" : "Opening Bid"}
          </div>
          <div className="text-3xl font-mono font-bold text-[#C6FF00] tabular-nums mt-0.5">
            {highBid > 0 ? formatInrCompact(highBid) : "No Bids Yet"}
          </div>
          <div className="text-xs font-mono text-zinc-400 tabular-nums mt-0.5">
            {highBid > 0 ? formatInr(highBid) : `Reserve Benchmark: ${formatInrCompact(auction.reservePrice)}`}
          </div>
        </div>

        <div className="text-right">
          <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-400">
            Min Next Bid
          </div>
          <div className="text-sm font-mono font-bold text-white tabular-nums mt-1">
            {formatInrCompact(minNext)}
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            +{formatInrCompact(minInc)} step
          </div>
        </div>
      </div>

      {isLoggedIn && !isSeller && (
        <div className="p-3 bg-[#09090B] border border-zinc-800 rounded-[2px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            {hasDeposit ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-emerald-300 font-medium">Refundable Deposit Verified</span>
              </>
            ) : (
              <>
                <CreditCard className="w-4 h-4 text-[#C6FF00] shrink-0" />
                <span className="text-zinc-300">Verify 1% refundable deposit (Sandbox)</span>
              </>
            )}
          </div>
          {!hasDeposit && (
            <button
              type="button"
              onClick={handleDepositCheckout}
              disabled={depositBusy}
              className="px-3 py-1 bg-zinc-800 hover:bg-[#C6FF00] hover:text-[#09090B] text-white text-[11px] font-semibold uppercase tracking-wider rounded-[2px] transition-colors shrink-0"
            >
              {depositBusy ? "Processing..." : "Verify Deposit"}
            </button>
          )}
        </div>
      )}

      {isSeller ? (
        <div className="p-4 bg-[#09090B] border border-zinc-800 rounded-[2px] flex items-center gap-3 text-xs text-zinc-200">
          <Gavel className="w-4 h-4 text-[#C6FF00] shrink-0" />
          <span>
            You are the seller of this lot. Current reserve status:{" "}
            <strong className="text-white">{isSold ? "Reserve Met" : "Reserve Not Yet Met"}</strong>.
          </span>
        </div>
      ) : (
        <BidForm
          auctionId={auction.id}
          highBid={highBid}
          minBidIncrement={minInc}
          isLoggedIn={isLoggedIn}
          isUpcoming={isUpcoming}
        />
      )}

      <BidPriceChart bids={allBids} reservePrice={auction.reservePrice} />

      <BidHistory initialBids={allBids} auctionId={auction.id} />
    </div>
  );
}
