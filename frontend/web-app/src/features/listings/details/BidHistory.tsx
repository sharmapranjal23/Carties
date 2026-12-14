"use client";

import { Bid } from "@/lib/types";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useSignalR } from "@/contexts/SignalRContext";
import { formatInrCompact, formatIstDateTime, splitPascalCase } from "@/lib/utils";
import { Zap } from "lucide-react";

type Props = {
  initialBids: Bid[];
  auctionId: string;
};

export default function BidHistory({ initialBids, auctionId }: Props) {
  const connection = useSignalR();
  const [newBidId, setNewBidId] = useState<string | null>(null);
  const [liveBids, setLiveBids] = useState<Bid[]>([]);

  const bids = [
    ...liveBids,
    ...initialBids.filter((b) => !liveBids.some((lb) => lb.id === b.id)),
  ];
  const bidsRef = useRef<Bid[]>(bids);
  useEffect(() => {
    bidsRef.current = bids;
  });

  useEffect(() => {
    if (!connection) return;

    const handleBidPlaced = (bid: Bid) => {
      if (bid.auctionId !== auctionId) return;
      if (bidsRef.current.some((b) => b.id === bid.id)) return;
      setLiveBids((prev) => (prev.some((b) => b.id === bid.id) ? prev : [bid, ...prev]));
      setNewBidId(bid.id);
    };

    connection.on("BidPlaced", handleBidPlaced);
    return () => {
      connection.off("BidPlaced", handleBidPlaced);
    };
  }, [connection, auctionId]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-zinc-400">
        <span>Live Bid Tape ({bids.length})</span>
        <span>IST Timestamps</span>
      </div>

      <div className="overflow-y-auto space-y-2 max-h-72 pr-1">
        {bids.length === 0 ? (
          <div className="p-4 bg-[#09090B] border border-zinc-800 text-xs text-zinc-500 rounded-[2px] text-center">
            No bids recorded yet. Be the first to open bidding.
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {bids.map((bid) => {
              const isNew = bid.id === newBidId;
              const accepted = bid.bidStatus.includes("Accepted");
              return (
                <motion.div
                  key={bid.id}
                  layout
                  initial={isNew ? { opacity: 0, x: -24 } : false}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                  className={`p-3 bg-[#09090B] border rounded-[2px] flex items-center justify-between gap-3 ${
                    accepted ? "border-zinc-800" : "border-red-900/50 opacity-75"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-white truncate">
                        @{bid.bidder}
                      </span>
                      {bid.isProxyBid && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-mono uppercase bg-[#C6FF00]/15 text-[#C6FF00] rounded-[2px]">
                          <Zap className="w-2.5 h-2.5" />
                          Proxy
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">
                      {formatIstDateTime(bid.bidTime)}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-mono font-bold text-[#C6FF00] tabular-nums">
                      {formatInrCompact(bid.amount)}
                    </div>
                    <div
                      className={`text-[10px] uppercase tracking-wider ${
                        bid.bidStatus === "Accepted"
                          ? "text-emerald-400"
                          : bid.bidStatus === "AcceptedBelowReserve"
                          ? "text-amber-400"
                          : "text-red-400"
                      }`}
                    >
                      {splitPascalCase(bid.bidStatus)}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
