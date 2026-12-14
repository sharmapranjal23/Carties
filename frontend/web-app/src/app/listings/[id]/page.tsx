import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  CarFront,
  CheckCircle2,
  Eye,
  FileText,
  Gauge,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  getBidInsights,
  getBidsForListing,
  getListingDetails,
  getRecommendations,
  getWatchlistIds,
} from "@/features/listings/actions";
import { getCurrentUser } from "@/lib/auth";
import CountdownTimer from "@/features/listings/CountdownTimer";
import DeleteButton from "@/features/listings/details/DeleteButton";
import BidPanel from "@/features/listings/details/BidPanel";
import VehicleGallery from "@/features/listings/details/VehicleGallery";
import WatchlistButton from "@/features/listings/WatchlistButton";
import {
  ListingActionBar,
  ListingViewTracker,
} from "@/features/listings/details/ListingExtrasClient";
import AuctionStatusProvider from "@/contexts/AuctionStatusContext";
import Listings from "@/features/listings/Listings";
import { InspectionCheck } from "@/lib/types";
import {
  formatInrCompact,
  formatIstDateTime,
  formatKm,
  parseJsonArray,
} from "@/lib/utils";

export default async function ListingDetailedPage(
  props: PageProps<"/listings/[id]">
) {
  const user = await getCurrentUser();
  const { id } = await props.params;

  const [result, bidResult, insightsRes, recRes, watchlistRes] = await Promise.all([
    getListingDetails(id),
    getBidsForListing(id),
    getBidInsights(id),
    getRecommendations(id),
    user ? getWatchlistIds() : Promise.resolve({ ok: true as const, data: [] as string[] }),
  ]);

  if (!result.ok && result.status === 404) notFound();
  if (!result.ok) throw new Error(result.error);
  if (!bidResult.ok) throw new Error(bidResult.error);

  const auction = result.data;
  const bids = bidResult.data;
  const insights = insightsRes.ok ? insightsRes.data : null;
  const similar = recRes.ok ? recRes.data.items.slice(0, 4) : [];
  const watchlistIds = watchlistRes.ok ? watchlistRes.data : [];
  const isWatched = watchlistIds.includes(auction.id);

  const gallery = parseJsonArray<string>(auction.imageUrlsJson, [auction.imageUrl]).filter(Boolean);
  if (gallery.length === 0 && auction.imageUrl) gallery.push(auction.imageUrl);
  const panorama = parseJsonArray<string>(auction.panoramaImagesJson, []);
  const docs = parseJsonArray<{ name: string; url: string }>(auction.documentsJson, []);
  const inspectionChecks = parseJsonArray<InspectionCheck>(auction.inspectionReportJson, []);

  const specs = [
    { label: "Engine", value: auction.engineCapacity || "N/A" },
    { label: "Horsepower", value: `${auction.horsepower} HP` },
    { label: "Torque", value: auction.torque || "N/A" },
    { label: "Top Speed", value: `${auction.topSpeedKmh} km/h` },
    { label: "0–100 km/h", value: auction.accelerationZeroToHundred || "N/A" },
    { label: "Fuel Type", value: auction.fuelType },
    { label: "Transmission", value: auction.transmission },
    { label: "Drivetrain", value: auction.drivetrain },
    { label: "Body Type", value: auction.bodyType },
    { label: "Exterior Color", value: auction.color },
    { label: "Odometer", value: formatKm(auction.mileage) },
    { label: "Ownership", value: auction.ownershipCount },
    { label: "RTO Reg", value: auction.registrationNumber },
    { label: "Reg Year", value: String(auction.registrationYear || auction.year) },
    { label: "Location", value: `${auction.city}, ${auction.state}` },
    { label: "Condition", value: auction.conditionGrade },
  ];

  return (
    <AuctionStatusProvider>
      <ListingViewTracker auctionId={auction.id} />

      <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
        {/* Top Lot Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-400">
              <span>Lot #{auction.id}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-zinc-300">
                <MapPin className="w-3 h-3 text-[#C6FF00]" />
                {auction.city}, {auction.state}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Eye className="w-3 h-3" />
                {auction.viewCount} views
              </span>
              {auction.isDemoListing && (
                <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-700 text-[#C6FF00] rounded-[2px]">
                  Demonstration Lot
                </span>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
              {auction.year} {auction.make} {auction.model}{" "}
              <span className="text-zinc-400 font-normal">{auction.variant}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 mr-2">
              <span className="text-[11px] uppercase tracking-wider text-zinc-400">Closes</span>
              <CountdownTimer
                auctionEnd={auction.auctionEnd}
                auctionId={auction.id}
                startsAt={auction.startsAt}
                status={auction.status}
              />
            </div>

            <WatchlistButton
              auctionId={auction.id}
              initialWatched={isWatched}
              isLoggedIn={!!user}
            />
            <ListingActionBar auctionId={auction.id} isLoggedIn={!!user} />

            {(user?.username === auction.seller || user?.isAdmin) && (
              <>
                <Link
                  href={`/listings/${auction.id}/edit`}
                  className="px-3.5 py-2 border border-zinc-700 bg-[#121316] text-xs font-semibold uppercase tracking-wider text-white hover:border-[#C6FF00] rounded-[2px]"
                >
                  Edit
                </Link>
                <DeleteButton auction={auction} />
              </>
            )}
          </div>
        </div>

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left 7 Columns: Gallery, Specs, Inspection, AI Insights */}
          <div className="lg:col-span-7 space-y-8">
            <VehicleGallery
              images={gallery}
              panoramaImages={panorama}
              has360View={auction.has360View}
              title={`${auction.year} ${auction.make} ${auction.model}`}
            />

            {/* Editorial Overview */}
            <div className="bg-[#121316] border border-zinc-800 p-6 rounded-[2px] space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <h2 className="font-display text-lg font-bold text-white">Vehicle Provenance &amp; Overview</h2>
                <div className="flex items-center gap-2 text-xs text-zinc-300">
                  <UserCheck className="w-4 h-4 text-[#C6FF00]" />
                  <span>Seller: @{auction.seller}</span>
                </div>
              </div>
              <p className="text-sm text-zinc-300 leading-relaxed">{auction.description}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 text-[11px] font-mono text-zinc-400">
                <div>Listed: {formatIstDateTime(auction.createdAt)}</div>
                <div>Ends: {formatIstDateTime(auction.auctionEnd)}</div>
                <div>Extensions: {auction.extensionCount}</div>
              </div>
            </div>

            {/* Technical Specifications Grid */}
            <div className="bg-[#121316] border border-zinc-800 p-6 rounded-[2px] space-y-4">
              <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
                <Gauge className="w-4 h-4 text-[#C6FF00]" />
                <h2 className="font-display text-lg font-bold text-white">Technical Specifications</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {specs.map((s) => (
                  <div key={s.label} className="p-3 bg-[#09090B] border border-zinc-800/80 rounded-[2px]">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">{s.label}</div>
                    <div className="text-xs font-semibold text-zinc-100 mt-1 break-words">{s.value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Inspection Report */}
            <div className="bg-[#121316] border border-zinc-800 p-6 rounded-[2px] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#C6FF00]" />
                  <h2 className="font-display text-lg font-bold text-white">
                    Inspection &amp; Condition Report
                  </h2>
                </div>
                <span className="px-2.5 py-1 text-xs font-mono font-bold bg-[#C6FF00]/15 border border-[#C6FF00]/40 text-[#C6FF00] rounded-[2px]">
                  Score: {auction.inspectionScore}/100 · {auction.conditionGrade}
                </span>
              </div>

              {auction.isDemoListing && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-[2px] flex items-start gap-2.5 text-xs text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Demonstration Data Notice:</strong> {auction.inspectionSummary}
                  </span>
                </div>
              )}

              {inspectionChecks.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {inspectionChecks.map((chk) => (
                    <div key={chk.Category} className="p-3.5 bg-[#09090B] border border-zinc-800 rounded-[2px] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">{chk.Category}</span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {chk.Score}/100
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400">{chk.Notes}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-400">{auction.inspectionSummary}</p>
              )}

              {docs.length > 0 && (
                <div className="pt-2 border-t border-zinc-800 space-y-2">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400">Uploaded Documents</div>
                  <div className="flex flex-wrap gap-2">
                    {docs.map((d, i) => (
                      <a
                        key={i}
                        href={d.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#09090B] border border-zinc-800 text-xs text-zinc-200 hover:border-[#C6FF00] rounded-[2px]"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#C6FF00]" />
                        {d.name}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* AI Valuation & Intelligent Bid Insights */}
            {insights && (
              <div className="bg-[#121316] border border-zinc-800 p-6 rounded-[2px] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#C6FF00]" />
                    <h2 className="font-display text-lg font-bold text-white">
                      AI Valuation &amp; Intelligent Bid Insights
                    </h2>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                    {insights.methodology}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 bg-[#09090B] border border-zinc-800 rounded-[2px]">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">Est. Low</div>
                    <div className="font-mono font-bold text-sm text-zinc-200 mt-1">
                      {formatInrCompact(insights.estimatedMinInr)}
                    </div>
                  </div>
                  <div className="p-3 bg-[#09090B] border border-[#C6FF00]/50 rounded-[2px]">
                    <div className="text-[10px] uppercase tracking-wider text-[#C6FF00]">Fair Market Value</div>
                    <div className="font-mono font-bold text-base text-[#C6FF00] mt-1">
                      {formatInrCompact(insights.estimatedFairValueInr)}
                    </div>
                  </div>
                  <div className="p-3 bg-[#09090B] border border-zinc-800 rounded-[2px]">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">Est. High</div>
                    <div className="font-mono font-bold text-sm text-zinc-200 mt-1">
                      {formatInrCompact(insights.estimatedMaxInr)}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-zinc-300">{insights.positioning}</p>

                <div className="space-y-2">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400">Valuation Drivers</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {insights.supportingFactors.map((f) => (
                      <div key={f.factor} className="p-2.5 bg-[#09090B] border border-zinc-800/80 rounded-[2px] text-[11px]">
                        <div className="flex justify-between font-semibold text-zinc-200">
                          <span>{f.factor}</span>
                          <span className="font-mono text-[#C6FF00]">{f.impact}</span>
                        </div>
                        <div className="text-zinc-400 mt-0.5">{f.explanation}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {insights.comparableAuctions.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-zinc-800">
                    <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                      Comparable APEXBID Lots
                    </div>
                    <div className="divide-y divide-zinc-800/80 bg-[#09090B] border border-zinc-800 rounded-[2px]">
                      {insights.comparableAuctions.map((c) => (
                        <Link
                          key={c.id}
                          href={`/listings/${c.id}`}
                          className="flex items-center justify-between px-3 py-2 text-xs hover:bg-zinc-900/60"
                        >
                          <span className="text-zinc-200">
                            {c.vehicle} · <span className="text-zinc-500">{c.city}</span>
                          </span>
                          <span className="font-mono font-semibold text-[#C6FF00]">
                            {formatInrCompact(c.priceInr)} ({c.status})
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right 5 Columns: Real-Time Bid Panel */}
          <div className="lg:col-span-5">
            <BidPanel bids={bids} auction={auction} />
          </div>
        </div>

        {/* Similar Vehicle Recommendations */}
        {similar.length > 0 && (
          <section className="space-y-5 pt-4 border-t border-zinc-800">
            <div className="flex items-center gap-2">
              <CarFront className="w-4 h-4 text-[#C6FF00]" />
              <h2 className="font-display text-2xl font-bold text-white">
                Smart Similar Recommendations
              </h2>
            </div>
            <Listings auctions={similar} watchlistIds={watchlistIds} isLoggedIn={!!user} />
          </section>
        )}
      </div>
    </AuctionStatusProvider>
  );
}
