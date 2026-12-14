import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import {
  getAdminListings,
  getAdminOverview,
  getAdminReports,
  getAdminUsers,
  getAuditLogs,
  getSuspiciousBids,
} from "@/features/listings/actions";
import AdminDashboardClient from "@/components/admin/AdminDashboardClient";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/sign-in?callbackUrl=/admin");

  if (!user.isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-20 p-8 bg-[#121316] border border-red-900/50 rounded-[2px] text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-white">Administrator Access Required</h1>
        <p className="text-xs text-zinc-400">
          Your account (@{user.username}) holds role(s): {user.roles.join(", ")}. Only Admin role users can access platform moderation and audit controls.
        </p>
        <Link
          href="/dashboard"
          className="inline-block px-5 py-2.5 bg-[#C6FF00] text-[#09090B] text-xs font-bold uppercase tracking-wider rounded-[2px]"
        >
          Return to User Dashboard
        </Link>
      </div>
    );
  }

  const [overviewRes, listingsRes, usersRes, reportsRes, suspRes, auditRes] = await Promise.all([
    getAdminOverview(),
    getAdminListings(),
    getAdminUsers(),
    getAdminReports(),
    getSuspiciousBids(),
    getAuditLogs(),
  ]);

  const overview = overviewRes.ok
    ? overviewRes.data
    : {
        totalListings: 0,
        activeAuctions: 0,
        completedAuctions: 0,
        upcomingAuctions: 0,
        pendingApprovals: 0,
        totalAuctionValueInr: 0,
        completedSalesValueInr: 0,
        estimatedPlatformRevenueInr: 0,
        openReports: 0,
        totalPayments: 0,
        byFuel: [],
        byCity: [],
      };

  return (
    <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="border-b border-zinc-800 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6FF00]">
            Platform Operations
          </span>
          <h1 className="font-display text-3xl font-bold text-white mt-1">
            APEXBID Admin Control Room
          </h1>
        </div>
        <span className="text-xs font-mono text-zinc-400">Signed in as @{user.username} (Admin)</span>
      </div>

      <AdminDashboardClient
        overview={overview}
        listings={listingsRes.ok ? listingsRes.data : []}
        users={usersRes.ok ? usersRes.data : []}
        reports={reportsRes.ok ? reportsRes.data : []}
        suspiciousBids={suspRes.ok ? suspRes.data : []}
        auditLogs={auditRes.ok ? auditRes.data : []}
      />
    </div>
  );
}
