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
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
  Star,
  XCircle,
} from "lucide-react";
import { Auction, Bid } from "@/lib/types";
import {
  moderateListing,
  resolveAdminReport,
  updateAdminUser,
} from "@/features/listings/actions";
import { formatInrCompact, formatIstDateTime } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

type Props = {
  overview: {
    totalListings: number;
    activeAuctions: number;
    completedAuctions: number;
    upcomingAuctions: number;
    pendingApprovals: number;
    totalAuctionValueInr: number;
    completedSalesValueInr: number;
    estimatedPlatformRevenueInr: number;
    openReports: number;
    totalPayments: number;
    byFuel: { name: string; count: number; valueInr: number }[];
    byCity: { city: string; count: number }[];
  };
  listings: Auction[];
  users: {
    id: string;
    userName: string;
    email: string;
    fullName: string;
    city: string;
    sellerVerified: boolean;
    isSuspended: boolean;
    roles: string[];
  }[];
  reports: {
    id: string;
    auctionId: string;
    reportedBy: string;
    reason: string;
    details?: string;
    status: string;
    createdAt: string;
  }[];
  suspiciousBids: Bid[];
  auditLogs: {
    id: string;
    actor: string;
    action: string;
    entityType: string;
    entityId: string;
    details?: string;
    timestamp: string;
  }[];
};

const TABS = [
  { id: "analytics", label: "Analytics" },
  { id: "moderation", label: "Listings & Moderation" },
  { id: "users", label: "Users & Sellers" },
  { id: "reports", label: "Reports & Fraud" },
  { id: "audit", label: "Audit Logs" },
];

export default function AdminDashboardClient(props: Props) {
  const [tab, setTab] = useState("analytics");
  const [listings, setListings] = useState(props.listings);
  const [users, setUsers] = useState(props.users);
  const [reports, setReports] = useState(props.reports);

  const handleModerate = async (id: string, approvalStatus: string, isFeatured?: boolean) => {
    const res = await moderateListing(id, approvalStatus, isFeatured);
    if (!res.ok) {
      toast.add({ type: "error", title: "Moderation failed", description: res.error });
      return;
    }
    setListings((prev) => prev.map((l) => (l.id === id ? res.data : l)));
    toast.add({ title: `Listing ${approvalStatus}` });
  };

  const handleToggleSellerVerify = async (username: string, current: boolean) => {
    const res = await updateAdminUser(username, { sellerVerified: !current });
    if (res.ok) {
      setUsers((prev) =>
        prev.map((u) => (u.userName === username ? { ...u, sellerVerified: !current } : u))
      );
      toast.add({ title: `Seller verification updated for @${username}` });
    }
  };

  const handleToggleSuspend = async (username: string, current: boolean) => {
    const res = await updateAdminUser(username, { isSuspended: !current });
    if (res.ok) {
      setUsers((prev) =>
        prev.map((u) => (u.userName === username ? { ...u, isSuspended: !current } : u))
      );
      toast.add({ title: !current ? `Suspended @${username}` : `Reinstated @${username}` });
    }
  };

  const handleResolveReport = async (id: string, status: string) => {
    const res = await resolveAdminReport(id, status);
    if (res.ok) {
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      toast.add({ title: `Report marked ${status}` });
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Action Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold uppercase tracking-wider border rounded-[2px] ${
                tab === t.id
                  ? "bg-[#C6FF00] text-[#09090B] border-[#C6FF00]"
                  : "bg-[#121316] text-zinc-300 border-zinc-800 hover:border-zinc-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 no-print">
          <a
            href="/api/admin/export-csv"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-zinc-700 bg-[#121316] hover:border-[#C6FF00] text-xs font-semibold text-white rounded-[2px]"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#C6FF00]" />
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#C6FF00] text-[#09090B] text-xs font-bold uppercase tracking-wider rounded-[2px]"
          >
            <Printer className="w-3.5 h-3.5" />
            PDF Report
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px]">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">Users</div>
          <div className="text-2xl font-mono font-bold text-white mt-1">{users.length}</div>
        </div>
        <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px]">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">Active Lots</div>
          <div className="text-2xl font-mono font-bold text-[#C6FF00] mt-1">{props.overview.activeAuctions}</div>
        </div>
        <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px]">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">Completed</div>
          <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">{props.overview.completedAuctions}</div>
        </div>
        <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px]">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">Total Value</div>
          <div className="text-xl font-mono font-bold text-white mt-1">
            {formatInrCompact(props.overview.totalAuctionValueInr)}
          </div>
        </div>
        <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px]">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">Fee Revenue</div>
          <div className="text-xl font-mono font-bold text-white mt-1">
            {formatInrCompact(props.overview.estimatedPlatformRevenueInr)}
          </div>
        </div>
        <div className="p-4 bg-[#121316] border border-zinc-800 rounded-[2px]">
          <div className="text-[10px] uppercase tracking-widest text-zinc-400">Open Reports</div>
          <div className="text-2xl font-mono font-bold text-amber-400 mt-1">{props.overview.openReports}</div>
        </div>
      </div>

      {tab === "analytics" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 bg-[#121316] border border-zinc-800 rounded-[2px] space-y-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-white">
              Catalog Value by Powertrain (INR)
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={props.overview.byFuel}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={10} width={68} tickFormatter={(v) => formatInrCompact(Number(v))} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#09090B", borderColor: "#27272a", fontSize: "12px" }}
                    formatter={(v: unknown) => [formatInrCompact(Number(v)), "Value"]}
                  />
                  <Bar dataKey="valueInr" fill="#C6FF00" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 bg-[#121316] border border-zinc-800 rounded-[2px] space-y-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-white">
              Vehicle Distribution Across Indian Cities
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={props.overview.byCity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="city" stroke="#71717a" fontSize={10} />
                  <YAxis stroke="#71717a" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: "#09090B", borderColor: "#27272a", fontSize: "12px" }} />
                  <Bar dataKey="count" fill="#e4e4e7" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === "moderation" && (
        <div className="bg-[#121316] border border-zinc-800 rounded-[2px] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="p-3.5">Vehicle</th>
                <th className="p-3.5">Seller</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Approval</th>
                <th className="p-3.5">Reserve / High Bid</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {listings.map((l) => (
                <tr key={l.id} className="hover:bg-zinc-900/40">
                  <td className="p-3.5">
                    <Link href={`/listings/${l.id}`} className="font-semibold text-white hover:text-[#C6FF00]">
                      {l.year} {l.make} {l.model}
                    </Link>
                    <div className="text-[11px] text-zinc-500">{l.city} {l.isDemoListing ? "· DEMO" : ""}</div>
                  </td>
                  <td className="p-3.5 font-mono text-zinc-300">@{l.seller}</td>
                  <td className="p-3.5">{l.status}</td>
                  <td className="p-3.5">
                    <span className={`px-2 py-0.5 text-[10px] font-mono uppercase rounded-[2px] ${
                      l.approvalStatus === "Approved"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : l.approvalStatus === "Rejected"
                        ? "bg-red-500/20 text-red-300"
                        : "bg-amber-500/20 text-amber-300"
                    }`}>
                      {l.approvalStatus}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-[#C6FF00]">
                    {formatInrCompact(l.currentHighBid ?? l.reservePrice)}
                  </td>
                  <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void handleModerate(l.id, "Approved", l.isFeatured)}
                      className="px-2 py-1 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20 rounded-[2px]"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleModerate(l.id, "Rejected", false)}
                      className="px-2 py-1 border border-red-500/40 text-red-300 hover:bg-red-500/20 rounded-[2px]"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleModerate(l.id, l.approvalStatus, !l.isFeatured)}
                      className={`px-2 py-1 border rounded-[2px] inline-flex items-center gap-1 ${
                        l.isFeatured
                          ? "bg-[#C6FF00] text-[#09090B] border-[#C6FF00]"
                          : "border-zinc-700 text-zinc-300"
                      }`}
                    >
                      <Star className="w-3 h-3" />
                      {l.isFeatured ? "Featured" : "Feature"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "users" && (
        <div className="bg-[#121316] border border-zinc-800 rounded-[2px] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="p-3.5">User</th>
                <th className="p-3.5">City</th>
                <th className="p-3.5">Roles</th>
                <th className="p-3.5">Seller Verified</th>
                <th className="p-3.5">Account State</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3.5">
                    <div className="font-semibold text-white">{u.fullName || u.userName}</div>
                    <div className="text-[11px] text-zinc-400">@{u.userName} · {u.email}</div>
                  </td>
                  <td className="p-3.5">{u.city || "—"}</td>
                  <td className="p-3.5 font-mono text-[11px]">{u.roles.join(", ")}</td>
                  <td className="p-3.5">
                    {u.sellerVerified ? (
                      <span className="text-emerald-400 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                      </span>
                    ) : (
                      <span className="text-zinc-500">Unverified</span>
                    )}
                  </td>
                  <td className="p-3.5">
                    {u.isSuspended ? (
                      <span className="text-red-400 inline-flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Suspended
                      </span>
                    ) : (
                      <span className="text-zinc-300">Active</span>
                    )}
                  </td>
                  <td className="p-3.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleSellerVerify(u.userName, u.sellerVerified)}
                      className="px-2.5 py-1 border border-zinc-700 hover:border-[#C6FF00] text-zinc-200 rounded-[2px]"
                    >
                      {u.sellerVerified ? "Revoke Verify" : "Verify Seller"}
                    </button>
                    {u.userName !== "admin" && (
                      <button
                        type="button"
                        onClick={() => void handleToggleSuspend(u.userName, u.isSuspended)}
                        className="px-2.5 py-1 border border-red-500/40 text-red-300 hover:bg-red-500/20 rounded-[2px]"
                      >
                        {u.isSuspended ? "Reinstate" : "Suspend"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "reports" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#121316] border border-zinc-800 rounded-[2px] p-5 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Reported Listings ({reports.length})
            </div>
            {reports.length === 0 ? (
              <div className="text-xs text-zinc-500 py-6">No listing reports filed.</div>
            ) : (
              <div className="space-y-2.5">
                {reports.map((r) => (
                  <div key={r.id} className="p-3.5 bg-[#09090B] border border-zinc-800 rounded-[2px] text-xs space-y-2">
                    <div className="flex justify-between">
                      <Link href={`/listings/${r.auctionId}`} className="font-semibold text-[#C6FF00] hover:underline">
                        Lot {r.auctionId}
                      </Link>
                      <span className="font-mono text-[11px] text-zinc-400">{r.status}</span>
                    </div>
                    <div className="text-white font-medium">{r.reason}</div>
                    {r.details && <div className="text-zinc-400">{r.details}</div>}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-zinc-500">By @{r.reportedBy}</span>
                      <div className="space-x-1.5">
                        <button
                          type="button"
                          onClick={() => void handleResolveReport(r.id, "ActionTaken")}
                          className="px-2 py-1 bg-[#C6FF00] text-[#09090B] text-[10px] font-bold uppercase rounded-[2px]"
                        >
                          Action Taken
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResolveReport(r.id, "Dismissed")}
                          className="px-2 py-1 border border-zinc-700 text-zinc-300 text-[10px] uppercase rounded-[2px]"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#121316] border border-zinc-800 rounded-[2px] p-5 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C6FF00]" />
              Suspicious Bidding Flags ({props.suspiciousBids.length})
            </div>
            {props.suspiciousBids.length === 0 ? (
              <div className="text-xs text-zinc-500 py-6">No anomalous bidding activity flagged.</div>
            ) : (
              <div className="space-y-2.5">
                {props.suspiciousBids.map((b) => (
                  <div key={b.id} className="p-3 bg-[#09090B] border border-red-900/50 rounded-[2px] text-xs">
                    <div className="flex justify-between font-semibold text-white">
                      <span>@{b.bidder} on {b.auctionId}</span>
                      <span className="font-mono text-[#C6FF00]">{formatInrCompact(b.amount)}</span>
                    </div>
                    <div className="text-red-400 text-[11px] mt-1">{b.suspiciousReason}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="bg-[#121316] border border-zinc-800 rounded-[2px] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="p-3.5">Timestamp (IST)</th>
                <th className="p-3.5">Actor</th>
                <th className="p-3.5">Action</th>
                <th className="p-3.5">Entity</th>
                <th className="p-3.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {props.auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="p-3.5 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                    {formatIstDateTime(log.timestamp)}
                  </td>
                  <td className="p-3.5 font-mono text-white">@{log.actor}</td>
                  <td className="p-3.5 text-[#C6FF00] font-semibold">{log.action}</td>
                  <td className="p-3.5 font-mono text-[11px]">{log.entityType}:{log.entityId}</td>
                  <td className="p-3.5 text-zinc-300">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
