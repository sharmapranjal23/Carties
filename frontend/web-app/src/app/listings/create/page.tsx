import AuctionForm from "@/features/listings/AuctionForm";

export default function CreatePage() {
  return (
    <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="border-b border-zinc-800 pb-4">
        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6FF00]">
          Seller Consignment Portal
        </span>
        <h1 className="font-display text-3xl font-bold text-white mt-1">
          List Your Vehicle on APEXBID
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          Complete the 8-step specification, media, AI valuation, and scheduling workflow.
        </p>
      </div>

      <div className="bg-[#121316] border border-zinc-800 p-6 rounded-[2px]">
        <AuctionForm />
      </div>
    </div>
  );
}
