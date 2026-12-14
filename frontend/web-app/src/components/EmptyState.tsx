"use client";

import { useRouter } from "next/navigation";
import { RotateCcw, SearchX } from "lucide-react";

type Props = {
  title?: string;
  subtitle?: string;
  showReset?: boolean;
};

export default function EmptyState({
  title = "No matching vehicles found",
  subtitle = "Try adjusting your brand, budget, city, or auction status filters.",
  showReset = true,
}: Props) {
  const router = useRouter();

  return (
    <div className="w-full py-16 px-6 bg-[#121316] border border-zinc-800 rounded-[2px] flex flex-col items-center justify-center text-center">
      <SearchX className="w-10 h-10 text-zinc-500 mb-3" />
      <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
      <p className="text-xs text-zinc-400 mt-1 max-w-md">{subtitle}</p>
      {showReset && (
        <button
          type="button"
          onClick={() => router.push("/")}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 bg-[#C6FF00] text-[#09090B] text-xs font-semibold uppercase tracking-wider rounded-[2px]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset All Filters
        </button>
      )}
    </div>
  );
}
