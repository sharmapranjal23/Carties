"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset?: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex-1 flex items-center justify-center px-4 py-20">
      <div className="max-w-lg w-full bg-[#121316] border border-zinc-800 p-8 rounded-[2px] text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
        <h2 className="font-display text-2xl font-bold text-white">Service Unavailable</h2>
        <p className="text-xs text-zinc-400">
          {process.env.NODE_ENV === "development"
            ? error.message
            : "An unexpected error occurred while contacting APEXBID services."}
        </p>
        {reset && (
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C6FF00] text-[#09090B] text-xs font-bold uppercase tracking-wider rounded-[2px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry
          </button>
        )}
      </div>
    </div>
  );
}
