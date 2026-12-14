import Link from "next/link";

export function ApexLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 group shrink-0">
      <div className="h-8 w-8 bg-[#C6FF00] text-[#09090B] flex items-center justify-center font-display font-bold text-base tracking-tighter rounded-[2px] transition-transform group-hover:scale-105">
        A
      </div>
      <div className="flex flex-col leading-none">
        <span className="font-display font-bold text-base tracking-[0.18em] text-white">
          APEX<span className="text-[#C6FF00]">BID</span>
        </span>
        {!compact && (
          <span className="text-[9px] uppercase tracking-[0.22em] text-zinc-400 mt-0.5">
            Automotive Intelligence
          </span>
        )}
      </div>
    </Link>
  );
}
