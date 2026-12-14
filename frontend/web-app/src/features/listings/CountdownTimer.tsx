"use client";

import { useEffect, useState } from "react";
import { useTimer } from "react-timer-hook";
import { clsx } from "clsx";
import { useAuctionStatus } from "@/contexts/AuctionStatusContext";
import { useSignalR } from "@/contexts/SignalRContext";

type Props = {
  auctionEnd: string;
  auctionId?: string;
  startsAt?: string;
  status?: string;
  compact?: boolean;
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function CountdownTimer({
  auctionEnd,
  auctionId,
  startsAt,
  status,
  compact = false,
}: Props) {
  const connection = useSignalR();
  const { setFinished } = useAuctionStatus();
  const [extendedEnd, setExtendedEnd] = useState<string | null>(null);
  const targetEnd = extendedEnd ?? auctionEnd;
  const isUpcoming = status === "Upcoming" || (!!startsAt && new Date(startsAt) > new Date());
  const [timerExpired, setTimerExpired] = useState(
    () => status === "Finished" || status === "ReserveNotMet" || new Date(targetEnd) <= new Date()
  );
  const expired = timerExpired || status === "Finished" || status === "ReserveNotMet";

  const { days, hours, minutes, seconds, restart } = useTimer({
    expiryTimestamp: new Date(targetEnd),
    autoStart: !expired && !isUpcoming,
    onExpire: () => {
      setTimerExpired(true);
      setFinished(true);
    },
  });

  useEffect(() => {
    if (!connection || !auctionId) return;
    const handleExtended = (payload: { auctionId: string; newAuctionEnd: string }) => {
      if (payload.auctionId !== auctionId) return;
      setExtendedEnd(payload.newAuctionEnd);
      setTimerExpired(false);
      setFinished(false);
      restart(new Date(payload.newAuctionEnd), true);
    };
    connection.on("AuctionExtended", handleExtended);
    return () => {
      connection.off("AuctionExtended", handleExtended);
    };
  }, [connection, auctionId, restart, setFinished]);

  if (isUpcoming) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold uppercase tracking-wider bg-zinc-900/95 border border-zinc-700 text-zinc-200 rounded-[2px]">
        Upcoming Lot
      </span>
    );
  }

  const urgent = !expired && days === 0 && hours < 10;

  return (
    <div
      className={clsx(
        "inline-flex items-center justify-center font-mono tabular-nums font-semibold tracking-wider rounded-[2px] border",
        compact ? "px-2 py-0.5 text-[11px]" : "px-3 py-1.5 text-xs",
        expired
          ? "bg-zinc-900/95 border-zinc-700 text-zinc-400"
          : urgent
          ? "bg-amber-500/15 border-amber-400/60 text-amber-300"
          : "bg-[#09090B]/90 border-zinc-700 text-zinc-100"
      )}
    >
      {expired ? (
        <span className="uppercase">Closed</span>
      ) : (
        <span suppressHydrationWarning>
          {days > 0 ? `${days}d ` : ""}
          {pad(hours)}:{pad(minutes)}:{pad(seconds)}
        </span>
      )}
    </div>
  );
}
