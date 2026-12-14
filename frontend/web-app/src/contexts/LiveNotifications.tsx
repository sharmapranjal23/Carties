"use client";

import { useSignalR } from "@/contexts/SignalRContext";
import { useEffect } from "react";
import { Auction } from "@/lib/types";
import { toast } from "@/components/ui/toast";
import { getListingDetails } from "@/features/listings/actions";
import { formatInrCompact } from "@/lib/utils";
import Link from "next/link";

type AuctionFinishedEvent = {
  itemSold: boolean;
  auctionId: string;
  winner?: string;
  seller?: string;
  amount?: number;
};

type AuctionExtendedEvent = {
  auctionId: string;
  newAuctionEnd: string;
  extendedBySeconds: number;
  extensionCount: number;
};

type OutbidAlertEvent = {
  auctionId: string;
  vehicleTitle: string;
  outbidUser: string;
  newHighBid: number;
  newHighBidder: string;
};

function AuctionToastContent({
  auctionId,
  title,
  description,
  imageUrl,
}: {
  auctionId: string;
  title: string;
  description: string;
  imageUrl?: string;
}) {
  return (
    <Link href={`/listings/${auctionId}`} className="flex items-center gap-3">
      {imageUrl && (
        <img
          src={imageUrl}
          alt={title}
          className="h-12 w-16 rounded-[2px] object-cover shrink-0 border border-zinc-800"
        />
      )}
      <span className="flex flex-col justify-center gap-0.5 py-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#C6FF00]">{title}</span>
        <span className="text-sm text-zinc-200">{description}</span>
      </span>
    </Link>
  );
}

export default function LiveNotifications() {
  const connection = useSignalR();

  useEffect(() => {
    if (!connection) return;

    const handleAuctionCreated = (auction: Auction) => {
      toast.add({
        title: (
          <AuctionToastContent
            auctionId={auction.id}
            title="New Lot Live"
            description={`${auction.year} ${auction.make} ${auction.model}`}
            imageUrl={auction.imageUrl}
          />
        ),
      });
    };

    const handleAuctionFinished = async (payload: AuctionFinishedEvent) => {
      const result = await getListingDetails(payload.auctionId);
      const auction = result.ok ? result.data : null;
      const message = payload.itemSold
        ? `Sold to ${payload.winner} for ${formatInrCompact(payload.amount ?? 0)}`
        : "Reserve not met — lot closed unsold";

      toast.add({
        title: (
          <AuctionToastContent
            auctionId={payload.auctionId}
            title={auction ? `${auction.year} ${auction.make} ${auction.model}` : "Auction Concluded"}
            description={message}
            imageUrl={auction?.imageUrl}
          />
        ),
      });
    };

    const handleAuctionExtended = (payload: AuctionExtendedEvent) => {
      toast.add({
        title: (
          <AuctionToastContent
            auctionId={payload.auctionId}
            title="Anti-Sniping Extension"
            description={`Bidding extended by ${payload.extendedBySeconds}s (Extension #${payload.extensionCount})`}
          />
        ),
      });
    };

    const handleOutbid = (payload: OutbidAlertEvent) => {
      window.dispatchEvent(new CustomEvent("apexbid:notification-refresh"));
      toast.add({
        title: (
          <AuctionToastContent
            auctionId={payload.auctionId}
            title="Bid Update"
            description={`${payload.newHighBidder} bid ${formatInrCompact(payload.newHighBid)} on ${payload.vehicleTitle}`}
          />
        ),
      });
    };

    connection.on("AuctionCreated", handleAuctionCreated);
    connection.on("AuctionFinished", handleAuctionFinished);
    connection.on("AuctionExtended", handleAuctionExtended);
    connection.on("OutbidAlert", handleOutbid);

    return () => {
      connection.off("AuctionCreated", handleAuctionCreated);
      connection.off("AuctionFinished", handleAuctionFinished);
      connection.off("AuctionExtended", handleAuctionExtended);
      connection.off("OutbidAlert", handleOutbid);
    };
  }, [connection]);

  return null;
}
