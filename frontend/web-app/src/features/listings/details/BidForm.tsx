"use client";

import { useState } from "react";
import { Gavel, ShieldAlert, Zap } from "lucide-react";
import { placeBidForAuction, placeProxyBid } from "@/features/listings/actions";
import { toast } from "@/components/ui/toast";
import { useAuctionStatus } from "@/contexts/AuctionStatusContext";
import { formatInr, formatInrCompact } from "@/lib/utils";

type Props = {
  auctionId: string;
  highBid: number;
  minBidIncrement: number;
  isLoggedIn: boolean;
  isUpcoming: boolean;
};

export default function BidForm({
  auctionId,
  highBid,
  minBidIncrement,
  isLoggedIn,
  isUpcoming,
}: Props) {
  const { finished } = useAuctionStatus();
  const minNext = highBid > 0 ? highBid + minBidIncrement : Math.max(10000, minBidIncrement);

  const [mode, setMode] = useState<"manual" | "proxy">("manual");
  const [customAmount, setCustomAmount] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const amount = customAmount ?? minNext;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (finished || isUpcoming || !isLoggedIn || submitting) return;

    setSubmitting(true);
    const idempotencyKey = `bid-${auctionId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    if (mode === "proxy") {
      const res = await placeProxyBid(auctionId, amount, idempotencyKey);
      setSubmitting(false);
      if (!res.ok) {
        toast.add({ type: "error", title: `Proxy bid failed (${res.status})`, description: res.error });
      } else {
        setCustomAmount(null);
        toast.add({
          title: "Auto-Proxy Bid Armed",
          description: `Maximum ceiling set to ${formatInrCompact(res.data.proxyMaxAmount)}.`,
        });
      }
      return;
    }

    const res = await placeBidForAuction(auctionId, amount, idempotencyKey);
    setSubmitting(false);

    if (!res.ok) {
      toast.add({ type: "error", title: `Bid Rejected (${res.status})`, description: res.error });
    } else {
      setCustomAmount(null);
      toast.add({
        title: "Bid Placed",
        description: `${formatInrCompact(res.data.amount)} (${res.data.bidStatus})`,
      });
    }
  };

  const quickIncrements = [minNext, minNext + minBidIncrement, minNext + minBidIncrement * 3];

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-2 gap-1.5 bg-[#09090B] p-1 border border-zinc-800 rounded-[2px]">
        <button
          type="button"
          onClick={() => setMode("manual")}
          className={`py-1.5 text-[11px] font-semibold uppercase tracking-wider rounded-[2px] transition-colors ${
            mode === "manual" ? "bg-[#C6FF00] text-[#09090B]" : "text-zinc-400 hover:text-white"
          }`}
        >
          Instant Bid
        </button>
        <button
          type="button"
          onClick={() => setMode("proxy")}
          className={`py-1.5 text-[11px] font-semibold uppercase tracking-wider rounded-[2px] transition-colors inline-flex items-center justify-center gap-1 ${
            mode === "proxy" ? "bg-[#C6FF00] text-[#09090B]" : "text-zinc-400 hover:text-white"
          }`}
        >
          <Zap className="w-3 h-3" />
          Auto Proxy
        </button>
      </div>

      <div className="relative flex items-center bg-[#09090B] border border-zinc-700 focus-within:border-[#C6FF00] rounded-[2px]">
        <span className="px-3.5 text-xl font-mono text-zinc-400 border-r border-zinc-800">₹</span>
        <input
          type="number"
          min={10000}
          step={1000}
          value={amount}
          onChange={(e) => setCustomAmount(Number(e.target.value))}
          className="w-full bg-transparent px-3.5 py-3 text-xl font-mono font-bold text-white outline-none tabular-nums"
        />
        <span className="pr-3 text-[11px] font-mono text-[#C6FF00] shrink-0">
          {formatInrCompact(amount)}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {quickIncrements.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setCustomAmount(preset)}
            className="py-1.5 px-2 text-[11px] font-mono tabular-nums bg-[#09090B] border border-zinc-800 hover:border-[#C6FF00] text-zinc-300 hover:text-[#C6FF00] rounded-[2px]"
          >
            {formatInrCompact(preset)}
          </button>
        ))}
      </div>

      {mode === "proxy" && (
        <div className="p-2.5 bg-[#09090B] border border-zinc-800 text-[11px] text-zinc-400 rounded-[2px]">
          Proxy mode automatically increments your bid by {formatInr(minBidIncrement)} against competitors up to your ceiling.
        </div>
      )}

      <button
        type="submit"
        disabled={!isLoggedIn || finished || isUpcoming || submitting}
        className="w-full py-3 bg-[#C6FF00] hover:bg-[#d8ff4d] disabled:bg-zinc-800 disabled:text-zinc-500 text-[#09090B] font-display font-bold text-xs uppercase tracking-[0.16em] rounded-[2px] inline-flex items-center justify-center gap-2 transition-colors"
      >
        <Gavel className="w-4 h-4" />
        {finished
          ? "Auction Closed"
          : isUpcoming
          ? "Auction Starts Soon"
          : !isLoggedIn
          ? "Sign In to Place Bid"
          : submitting
          ? "Submitting..."
          : mode === "proxy"
          ? `Arm Proxy up to ${formatInrCompact(amount)}`
          : `Place Bid · ${formatInrCompact(amount)}`}
      </button>

      {!finished && !isUpcoming && (
        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
          <ShieldAlert className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <span>Anti-sniping active: bids in final 2 mins extend lot by 120s.</span>
        </div>
      )}
    </form>
  );
}
