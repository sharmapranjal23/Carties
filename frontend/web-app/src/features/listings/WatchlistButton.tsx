"use client";

import { useState } from "react";
import { Bookmark } from "lucide-react";
import { addToWatchlist, removeFromWatchlist } from "@/features/listings/actions";
import { toast } from "@/components/ui/toast";

type Props = {
  auctionId: string;
  initialWatched?: boolean;
  isLoggedIn?: boolean;
  compact?: boolean;
};

export default function WatchlistButton({
  auctionId,
  initialWatched = false,
  isLoggedIn = false,
  compact = false,
}: Props) {
  const [watched, setWatched] = useState(initialWatched);
  const [busy, setBusy] = useState(false);

  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isLoggedIn) {
      toast.add({
        type: "info",
        title: "Sign in required",
        description: "Sign in to save vehicles to your personal Watchlist.",
      });
      return;
    }

    if (busy) return;
    setBusy(true);
    const res = watched ? await removeFromWatchlist(auctionId) : await addToWatchlist(auctionId);
    setBusy(false);

    if (res.ok) {
      setWatched(!watched);
      toast.add({
        title: !watched ? "Saved to Watchlist" : "Removed from Watchlist",
      });
    } else {
      toast.add({ type: "error", title: "Watchlist error", description: res.error });
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-label={watched ? "Remove from watchlist" : "Save to watchlist"}
      className={`inline-flex items-center gap-1.5 border rounded-[2px] transition-colors ${
        compact ? "p-1.5" : "px-3 py-2 text-xs font-medium uppercase tracking-wider"
      } ${
        watched
          ? "bg-[#C6FF00] text-[#09090B] border-[#C6FF00]"
          : "bg-[#09090B]/85 text-zinc-200 border-zinc-700 hover:border-[#C6FF00] hover:text-[#C6FF00]"
      }`}
    >
      <Bookmark className={`w-3.5 h-3.5 ${watched ? "fill-current" : ""}`} />
      {!compact && <span>{watched ? "Watchlisted" : "Watchlist"}</span>}
    </button>
  );
}
