import AdvancedSearchBar from "@/components/home/AdvancedSearchBar";
import Listings from "@/features/listings/Listings";
import Filters from "@/features/listings/Filters";
import EmptyState from "@/components/EmptyState";
import { AppPagination } from "@/components/ui/app-pagination";
import { getListings, getWatchlistIds } from "@/features/listings/actions";
import { getCurrentUser } from "@/lib/auth";

export default async function ExplorePage(props: PageProps<"/explore">) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();

  const [res, watchlistRes] = await Promise.all([
    getListings({ ...searchParams, pageSize: searchParams.pageSize ?? "12" }),
    user ? getWatchlistIds() : Promise.resolve({ ok: true as const, data: [] as string[] }),
  ]);

  if (!res.ok) throw new Error(res.error);

  const initialValues: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(searchParams)) {
    if (typeof v === "string") initialValues[k] = v;
  }

  return (
    <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6FF00]">
          Inventory Explorer
        </span>
        <h1 className="font-display text-3xl font-bold text-white mt-1">
          Curated Automotive Catalog
        </h1>
      </div>

      <AdvancedSearchBar targetPath="/explore" initialValues={initialValues} />

      <Filters />

      {res.data.totalCount === 0 ? (
        <EmptyState />
      ) : (
        <>
          <Listings
            auctions={res.data.results}
            watchlistIds={watchlistRes.ok ? watchlistRes.data : []}
            isLoggedIn={!!user}
          />
          <AppPagination
            page={Number(searchParams["pageNumber"]) || 1}
            pageSize={Number(searchParams["pageSize"]) || 12}
            totalCount={res.data.totalCount}
          />
        </>
      )}
    </div>
  );
}
