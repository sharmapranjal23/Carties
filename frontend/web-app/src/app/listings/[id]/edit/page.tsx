import { notFound, redirect } from "next/navigation";
import { getListingDetails } from "@/features/listings/actions";
import { getCurrentUser } from "@/lib/auth";
import AuctionForm from "@/features/listings/AuctionForm";

export default async function EditPage(props: PageProps<"/listings/[id]/edit">) {
  const { id } = await props.params;
  const [result, user] = await Promise.all([getListingDetails(id), getCurrentUser()]);

  if (!result.ok && result.status === 404) notFound();
  if (!result.ok) throw new Error(result.error);

  if (result.data.seller !== user?.username && !user?.isAdmin) {
    redirect(`/listings/${id}`);
  }

  return (
    <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="border-b border-zinc-800 pb-4">
        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6FF00]">
          Edit Consignment
        </span>
        <h1 className="font-display text-3xl font-bold text-white mt-1">
          Update {result.data.year} {result.data.make} {result.data.model}
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          Vehicle details can be updated while no bids have been placed.
        </p>
      </div>

      <div className="bg-[#121316] border border-zinc-800 p-6 rounded-[2px]">
        <AuctionForm auction={result.data} />
      </div>
    </div>
  );
}
