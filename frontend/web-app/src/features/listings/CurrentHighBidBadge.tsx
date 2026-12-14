"use client";

import { clsx } from "clsx";
import { formatInrCompact } from "@/lib/utils";
import { useSignalR } from "@/contexts/SignalRContext";
import { useEffect, useState } from "react";
import { Bid } from "@/lib/types";

type Props = {
  amount?: number;
  soldAmount?: number;
  reservePrice: number;
  auctionId: string;
  status?: string;
};

export default function CurrentHighBidBadge({
  amount,
  soldAmount,
  reservePrice,
  auctionId,
  status,
}: Props) {
  const connection = useSignalR();
  const [liveBid, setLiveBid] = useState<number | undefined>(undefined);
  const baseAmount = soldAmount ?? amount;
  const currentAmount = liveBid !== undefined ? Math.max(liveBid, baseAmount ?? 0) : baseAmount;

  useEffect(() => {
    if (!connection) return;

    const handleBidPlaced = (bid: Bid) => {
      if (bid.auctionId !== auctionId) return;
      if (!bid.bidStatus.includes("Accepted")) return;
      setLiveBid((prev) => (!prev || bid.amount > prev ? bid.amount : prev));
    };

    connection.on("BidPlaced", handleBidPlaced);
    return () => {
      connection.off("BidPlaced", handleBidPlaced);
    };
  }, [connection, auctionId]);

  const isSold = status === "Finished" && !!currentAmount;
  const reserveMet = !!currentAmount && currentAmount >= reservePrice;

  const text = isSold
    ? `Sold ${formatInrCompact(currentAmount)}`
    : currentAmount
    ? formatInrCompact(currentAmount)
    : reservePrice > 0
    ? `Res ${formatInrCompact(reservePrice)}`
    : "No Reserve";

  return (
    <div
      className={clsx(
        "px-2.5 py-1 text-xs font-mono tabular-nums font-bold rounded-[2px] border backdrop-blur-sm",
        isSold
          ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-300"
          : reserveMet
          ? "bg-[#C6FF00] border-[#C6FF00] text-[#09090B]"
          : currentAmount
          ? "bg-amber-500/20 border-amber-400/60 text-amber-200"
          : "bg-[#09090B]/85 border-zinc-700 text-zinc-200"
      )}
    >
      {text}
    </div>
  );
}
