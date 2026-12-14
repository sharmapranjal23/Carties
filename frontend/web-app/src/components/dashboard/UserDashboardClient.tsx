"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Bell,
  Bookmark,
  CarFront,
  CreditCard,
  Eye,
  FileText,
  Gavel,
  Mail,
  Printer,
  Settings,
  Trophy,
} from "lucide-react";
import {
  Auction,
  Bid,
  EmailLogItem,
  NotificationItem,
  PaymentRecord,
} from "@/lib/types";
import {
  createPaymentOrder,
  getPaymentInvoice,
  markAllNotificationsRead,
  updateIdentityProfile,
  verifyPayment,
} from "@/features/listings/actions";
import { formatInr, formatInrCompact, formatIstDateTime } from "@/lib/utils";
import Listings from "@/features/listings/Listings";
import { toast } from "@/components/ui/toast";

type Props = {
  initialTab?: string;
  username: string;
  profile: {
    fullName: string;
    email: string;
    city: string;
    phone: string;
    sellerVerified: boolean;
    roles: string[];
  };
  myListings: Auction[];
  wonAuctions: Auction[];
  watchlist: Auction[];
  recentlyViewed: Auction[];
  myBids: Bid[];
  allAuctions: Auction[];
  payments: PaymentRecord[];
  notifications: NotificationItem[];
  emailLogs: EmailLogItem[];
  stats: {
    totalListings: number;
    liveListings: number;
    wonCount: number;
    watchlistCount: number;
    totalSpendInr: number;
  };
};

const TABS = [
  { id: "overview", label: "Overview & Analytics", icon: Gavel },
  { id: "bids", label: "My Bids", icon: Trophy },
  { id: "watchlist", label: "Watchlist", icon: Bookmark },
  { id: "listings", label: "My Listings", icon: CarFront },
  { id: "payments", label: "Payments & Invoices", icon: CreditCard },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "profile", label: "Profile Settings", icon: Settings },
];

export default function UserDashboardClient(props: Props) {
  const [tab, setTab] = useState(
    TABS.some((t) => t.id === props.initialTab) ? props.initialTab! : "overview"
  );
  const [fullName, setFullName] = useState(props.profile.fullName);
  const [city, setCity] = useState(props.profile.city);
  const [phone, setPhone] = useState(props.profile.phone);
  const [savingProfile, setSavingProfile] = useState(false);
  const [notifications, setNotifications] = useState(props.notifications);
  const [payments, setPayments] = useState(props.payments);
  const [invoice, setInvoice] = useState<Record<string, unknown> | null>(null);
  const [settlingId, setSettlingId] = useState<string | null>(null);

  const auctionById = new Map(props.allAuctions.map((a) => [a.id, a]));

  const bidGroups = {
    active: [] as { bid: Bid; auction?: Auction }[],
    winning: [] as { bid: Bid; auction?: Auction }[],
    lost: [] as { bid: Bid; auction?: Auction }[],
  };

  const seenAuctionIds = new Set<string>();
  for (const bid of props.myBids) {
    if (seenAuctionIds.has(bid.auctionId)) continue;
    seenAuctionIds.add(bid.auctionId);
    const auc = auctionById.get(bid.auctionId);
    if (!auc) {
      bidGroups.active.push({ bid, auction: undefined });
    } else if (auc.winner === props.username) {
      bidGroups.winning.push({ bid, auction: auc });
    } else if (auc.status === "Live") {
      bidGroups.active.push({ bid, auction: auc });
    } else {
      bidGroups.lost.push({ bid, auction: auc });
    }
  }

  const bidChartData = props.myBids
    .slice(0, 10)
    .reverse()
    .map((b, i) => ({
      idx: `#${i + 1}`,
      amount: b.amount,
      lot: auctionById.get(b.auctionId)?.model ?? b.auctionId,
    }));

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await updateIdentityProfile({ fullName, city, phone });
    setSavingProfile(false);
    if (res.ok) {
      toast.add({ title: "Profile Updated", description: "Your account details have been saved." });
    } else {
      toast.add({ type: "error", title: "Update Failed", description: res.error });
    }
  };

  const openInvoice = async (paymentId: string) => {
    const res = await getPaymentInvoice(paymentId);
    if (res.ok) setInvoice(res.data);
  };

  const handleWinnerSettlement = async (auctionId: string) => {
    setSettlingId(auctionId);
    const ord = await createPaymentOrder(auctionId, "FinalSettlement");
    if (!ord.ok) {
      setSettlingId(null);
      toast.add({ type: "error", title: "Order failed", description: ord.error });
      return;
    }
    const ver = await verifyPayment(ord.data.id, ord.data.orderId);
    setSettlingId(null);
    if (ver.ok) {
      setPayments((prev) => [ver.data, ...prev]);
      toast.add({
        title: "Settlement Completed",
        description: `Invoice ${ver.data.invoiceNumber} generated.`,
      });
    }
  };

  return (
    <div className="space-y-8">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px]">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">Active Bids</div>
          <div className="text-2xl font-mono font-bold text-[#C6FF00] mt-1">{bidGroups.active.length}</div>
        </div>
        <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px]">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">Auctions Won</div>
          <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">{props.stats.wonCount}</div>
        </div>
        <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px]">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">Watchlisted</div>
          <div className="text-2xl font-mono font-bold text-white mt-1">{props.stats.watchlistCount}</div>
        </div>
        <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px]">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">My Listings</div>
          <div className="text-2xl font-mono font-bold text-white mt-1">{props.stats.totalListings}</div>
        </div>
        <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px]">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">Total Settled</div>
          <div className="text-2xl font-mono font-bold text-white mt-1">
            {formatInrCompact(props.stats.totalSpendInr)}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-zinc-800 pb-3">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider border rounded-[2px] transition-colors ${
              tab === id
                ? "bg-[#C6FF00] text-[#09090B] border-[#C6FF00]"
                : "bg-[#121316] text-zinc-300 border-zinc-800 hover:border-zinc-600"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 bg-[#121316] border border-zinc-800 rounded-[2px] space-y-4">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-white">
                Recent Bid Activity (INR)
              </div>
              {bidChartData.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-500">
                  Place bids on live auctions to see your bidding activity chart.
                </div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={bidChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="lot" stroke="#71717a" fontSize={10} />
                      <YAxis stroke="#71717a" fontSize={10} tickFormatter={(v) => formatInrCompact(Number(v))} width={64} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#09090B", borderColor: "#27272a", fontSize: "12px" }}
                        formatter={(v: unknown) => [formatInrCompact(Number(v)), "Bid"]}
                      />
                      <Bar dataKey="amount" fill="#C6FF00" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="p-5 bg-[#121316] border border-zinc-800 rounded-[2px] space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white inline-flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#C6FF00]" />
                  Recently Viewed Vehicles
                </span>
              </div>
              {props.recentlyViewed.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-500">
                  Vehicles you inspect will appear here.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {props.recentlyViewed.map((car) => (
                    <Link
                      key={car.id}
                      href={`/listings/${car.id}`}
                      className="flex items-center gap-3 p-2.5 bg-[#09090B] border border-zinc-800 hover:border-[#C6FF00] rounded-[2px]"
                    >
                      <img src={car.imageUrl} alt={car.model} className="w-16 h-11 object-cover rounded-[2px]" />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {car.year} {car.make} {car.model}
                        </div>
                        <div className="text-[11px] font-mono text-zinc-400">
                          {car.city} · {formatInrCompact(car.currentHighBid ?? car.reservePrice)}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "bids" && (
        <div className="space-y-8">
          <div className="space-y-3">
            <h3 className="font-display text-lg font-bold text-white">Won Auctions &amp; Settlement</h3>
            {props.wonAuctions.length === 0 ? (
              <div className="p-6 bg-[#121316] border border-zinc-800 text-xs text-zinc-400 rounded-[2px]">
                No won auctions yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {props.wonAuctions.map((auc) => (
                  <div key={auc.id} className="p-4 bg-[#121316] border border-emerald-500/40 rounded-[2px] flex items-center justify-between gap-4">
                    <div>
                      <Link href={`/listings/${auc.id}`} className="font-display font-bold text-white hover:text-[#C6FF00]">
                        {auc.year} {auc.make} {auc.model}
                      </Link>
                      <div className="text-xs font-mono text-emerald-400 mt-1">
                        Winning Bid: {formatInrCompact(auc.soldAmount ?? auc.currentHighBid)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={settlingId === auc.id}
                      onClick={() => void handleWinnerSettlement(auc.id)}
                      className="px-3.5 py-2 bg-[#C6FF00] text-[#09090B] text-xs font-bold uppercase tracking-wider rounded-[2px]"
                    >
                      {settlingId === auc.id ? "Processing..." : "Pay Settlement"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-lg font-bold text-white">Bid Ledger ({props.myBids.length})</h3>
            <div className="bg-[#121316] border border-zinc-800 rounded-[2px] divide-y divide-zinc-800">
              {props.myBids.length === 0 ? (
                <div className="p-6 text-xs text-zinc-500">No bids placed yet.</div>
              ) : (
                props.myBids.map((b) => {
                  const auc = auctionById.get(b.auctionId);
                  return (
                    <div key={b.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <Link href={`/listings/${b.auctionId}`} className="font-semibold text-white hover:text-[#C6FF00]">
                          {auc ? `${auc.year} ${auc.make} ${auc.model}` : b.auctionId}
                        </Link>
                        <div className="text-[11px] text-zinc-400 mt-0.5">{formatIstDateTime(b.bidTime)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold text-[#C6FF00]">{formatInrCompact(b.amount)}</div>
                        <div className="text-[11px] text-zinc-400">{b.bidStatus}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "watchlist" && (
        <div className="space-y-4">
          <h3 className="font-display text-lg font-bold text-white">Watchlisted Vehicles</h3>
          {props.watchlist.length === 0 ? (
            <div className="p-8 bg-[#121316] border border-zinc-800 text-xs text-zinc-400 rounded-[2px] text-center">
              Your watchlist is empty. Bookmark vehicles from the Explore page to track them here.
            </div>
          ) : (
            <Listings auctions={props.watchlist} watchlistIds={props.watchlist.map((w) => w.id)} isLoggedIn />
          )}
        </div>
      )}

      {tab === "listings" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white">My Consigned Vehicles ({props.myListings.length})</h3>
            <Link
              href="/listings/create"
              className="px-4 py-2 bg-[#C6FF00] text-[#09090B] text-xs font-bold uppercase tracking-wider rounded-[2px]"
            >
              + List New Vehicle
            </Link>
          </div>
          {props.myListings.length === 0 ? (
            <div className="p-8 bg-[#121316] border border-zinc-800 text-xs text-zinc-400 rounded-[2px] text-center">
              You have not consigned any vehicles yet.
            </div>
          ) : (
            <Listings auctions={props.myListings} isLoggedIn />
          )}
        </div>
      )}

      {tab === "payments" && (
        <div className="space-y-5">
          <h3 className="font-display text-lg font-bold text-white">Payment History &amp; Invoices</h3>
          <div className="bg-[#121316] border border-zinc-800 rounded-[2px] divide-y divide-zinc-800">
            {payments.length === 0 ? (
              <div className="p-6 text-xs text-zinc-500">No deposits or settlements recorded yet.</div>
            ) : (
              payments.map((p) => (
                <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div>
                    <div className="font-semibold text-white">
                      {p.paymentType} · <span className="font-mono text-[#C6FF00]">{formatInr(p.amountInr)}</span>
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      Lot: {p.auctionId} · Provider: {p.provider} · Status: {p.status} · {formatIstDateTime(p.createdAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void openInvoice(p.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-zinc-700 hover:border-[#C6FF00] text-zinc-200 rounded-[2px]"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#C6FF00]" />
                    View Invoice
                  </button>
                </div>
              ))
            )}
          </div>

          {invoice && (
            <div className="p-6 bg-[#121316] border border-[#C6FF00]/50 rounded-[2px] space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-widest text-[#C6FF00]">
                    Tax Invoice (Sandbox)
                  </div>
                  <div className="font-display text-xl font-bold text-white">
                    {String(invoice.invoiceNumber)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="no-print inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#C6FF00] text-[#09090B] text-xs font-bold uppercase rounded-[2px]"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div><span className="text-zinc-500 block">Vehicle</span>{String(invoice.vehicle)}</div>
                <div><span className="text-zinc-500 block">Buyer</span>@{String(invoice.buyerUsername)}</div>
                <div><span className="text-zinc-500 block">Registration</span>{String(invoice.registrationNumber)}</div>
                <div><span className="text-zinc-500 block">Base Amount</span>{formatInr(Number(invoice.baseAmountInr))}</div>
                <div><span className="text-zinc-500 block">Platform Fee + GST</span>{formatInr(Number(invoice.platformFeeInr) + Number(invoice.gstInr))}</div>
                <div><span className="text-zinc-500 block">Total Paid</span><strong className="text-[#C6FF00]">{formatInr(Number(invoice.totalAmountInr))}</strong></div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "notifications" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#121316] border border-zinc-800 rounded-[2px] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-white">In-App Alerts</span>
              <button
                type="button"
                onClick={async () => {
                  await markAllNotificationsRead();
                  setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                }}
                className="text-xs text-[#C6FF00] hover:underline"
              >
                Mark all read
              </button>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {notifications.map((n) => (
                <div key={n.id} className="p-3 bg-[#09090B] border border-zinc-800 rounded-[2px] text-xs">
                  <div className="flex justify-between font-semibold text-white">
                    <span>{n.title}</span>
                    <span className="text-[10px] text-zinc-500">{n.type}</span>
                  </div>
                  <p className="text-zinc-400 mt-1">{n.message}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#121316] border border-zinc-800 rounded-[2px] p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
              <Mail className="w-4 h-4 text-[#C6FF00]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-white">
                Email Dispatch Log (Local Sandbox)
              </span>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {props.emailLogs.length === 0 ? (
                <div className="text-xs text-zinc-500">No email notifications dispatched yet.</div>
              ) : (
                props.emailLogs.map((e) => (
                  <div key={e.id} className="p-3 bg-[#09090B] border border-zinc-800 rounded-[2px] text-xs">
                    <div className="font-semibold text-white">{e.subject}</div>
                    <p className="text-zinc-400 mt-1">{e.body}</p>
                    <div className="text-[10px] text-zinc-500 mt-1">{e.status} · {formatIstDateTime(e.sentAt)}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "profile" && (
        <form onSubmit={saveProfile} className="max-w-xl bg-[#121316] border border-zinc-800 p-6 rounded-[2px] space-y-4">
          <h3 className="font-display text-lg font-bold text-white">Collector Profile &amp; Settings</h3>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Full Name</label>
            <input
              className="w-full bg-[#09090B] border border-zinc-800 px-3 py-2 text-xs text-white rounded-[2px]"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">City (India)</label>
            <input
              className="w-full bg-[#09090B] border border-zinc-800 px-3 py-2 text-xs text-white rounded-[2px]"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Phone</label>
            <input
              className="w-full bg-[#09090B] border border-zinc-800 px-3 py-2 text-xs text-white rounded-[2px]"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="text-[11px] text-zinc-500">
            Email: {props.profile.email} · Roles: {props.profile.roles.join(", ")} · Verified Seller:{" "}
            {props.profile.sellerVerified ? "Yes" : "Standard"}
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 bg-[#C6FF00] text-[#09090B] text-xs font-bold uppercase tracking-wider rounded-[2px]"
          >
            {savingProfile ? "Saving..." : "Save Profile"}
          </button>
        </form>
      )}
    </div>
  );
}
