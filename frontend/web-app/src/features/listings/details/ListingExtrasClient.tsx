"use client";

import { useEffect, useState } from "react";
import { BellPlus, Flag } from "lucide-react";
import {
  recordAuctionView,
  reportListing,
  setAuctionReminder,
} from "@/features/listings/actions";
import { toast } from "@/components/ui/toast";

export function ListingViewTracker({ auctionId }: { auctionId: string }) {
  useEffect(() => {
    void recordAuctionView(auctionId);
  }, [auctionId]);
  return null;
}

export function ListingActionBar({
  auctionId,
  isLoggedIn,
}: {
  auctionId: string;
  isLoggedIn: boolean;
}) {
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("Misleading Specifications");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  const handleReminder = async () => {
    if (!isLoggedIn) {
      toast.add({ type: "info", title: "Sign in required", description: "Sign in to set auction reminders." });
      return;
    }
    const res = await setAuctionReminder(auctionId);
    if (res.ok) {
      toast.add({ title: "Reminder Activated", description: "You will be notified before this lot closes." });
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      toast.add({ type: "info", title: "Sign in required", description: "Sign in to report a listing." });
      return;
    }
    setBusy(true);
    const res = await reportListing(auctionId, reason, details);
    setBusy(false);
    if (res.ok) {
      setReportOpen(false);
      setDetails("");
      toast.add({ title: "Report Submitted", description: "Moderation team has logged your report." });
    } else {
      toast.add({ type: "error", title: "Report failed", description: res.error });
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleReminder}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium uppercase tracking-wider border border-zinc-700 bg-[#121316] text-zinc-200 hover:border-[#C6FF00] hover:text-[#C6FF00] rounded-[2px]"
      >
        <BellPlus className="w-3.5 h-3.5" />
        Remind Me
      </button>

      <button
        type="button"
        onClick={() => setReportOpen(true)}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium uppercase tracking-wider border border-zinc-800 bg-[#121316] text-zinc-400 hover:border-red-500/60 hover:text-red-400 rounded-[2px]"
      >
        <Flag className="w-3.5 h-3.5" />
        Report
      </button>

      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={submitReport}
            className="w-full max-w-md bg-[#121316] border border-zinc-800 p-6 rounded-[2px] space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-white">Report Listing</h3>
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-zinc-400">Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full bg-[#09090B] border border-zinc-800 px-3 py-2 text-xs text-white rounded-[2px]"
              >
                <option>Misleading Specifications</option>
                <option>Suspected Odometer Tampering</option>
                <option>Duplicate or Fraudulent Listing</option>
                <option>Inappropriate Content</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-zinc-400">Details</label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Provide supporting details for moderation review..."
                className="w-full bg-[#09090B] border border-zinc-800 px-3 py-2 text-xs text-white rounded-[2px]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="px-4 py-2 border border-zinc-700 text-xs text-zinc-300 rounded-[2px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-red-600 text-white text-xs font-semibold uppercase tracking-wider rounded-[2px]"
              >
                {busy ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
