"use client";

import { ArrowDownAZ, Clock, Flame, Sparkles, Timer, TrendingUp } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const orderButtons = [
  { label: "Ending Soon", icon: Clock, value: "endingSoon" },
  { label: "Newest", icon: Sparkles, value: "new" },
  { label: "Brand A–Z", icon: ArrowDownAZ, value: "make" },
  { label: "Price High–Low", icon: TrendingUp, value: "priceDesc" },
];

const filterButtons = [
  { label: "Live", icon: Flame, value: "live" },
  { label: "Ending < 10h", icon: Timer, value: "endingSoon" },
  { label: "Upcoming", icon: Sparkles, value: "upcoming" },
  { label: "Sold / Closed", icon: Clock, value: "finished" },
];

export default function Filters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeOrderBy = searchParams.get("orderBy") ?? "endingSoon";
  const activeFilterBy = searchParams.get("filterBy") ?? "live";

  const setParams = (key: "orderBy" | "filterBy", value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    params.set("pageNumber", "1");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
      <div className="flex flex-wrap items-center gap-1.5">
        {filterButtons.map(({ label, icon: Icon, value }) => {
          const active = activeFilterBy === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setParams("filterBy", value)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium uppercase tracking-wider border rounded-[2px] transition-colors ${
                active
                  ? "bg-[#C6FF00] text-[#09090B] border-[#C6FF00] font-semibold"
                  : "bg-[#121316] text-zinc-300 border-zinc-800 hover:border-zinc-600"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] uppercase tracking-[0.18em] text-zinc-500 mr-1">Sort</span>
        {orderButtons.map(({ label, icon: Icon, value }) => {
          const active = activeOrderBy === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setParams("orderBy", value)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-[2px] transition-colors ${
                active
                  ? "bg-zinc-100 text-[#09090B] border-zinc-100 font-semibold"
                  : "bg-[#121316] text-zinc-300 border-zinc-800 hover:border-zinc-600"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
