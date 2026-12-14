import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  getDashboardSummary,
  getEmailLogs,
  getIdentityProfile,
  getListings,
  getMyBids,
  getUserNotifications,
} from "@/features/listings/actions";
import UserDashboardClient from "@/components/dashboard/UserDashboardClient";

export default async function DashboardPage(props: PageProps<"/dashboard">) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/sign-in?callbackUrl=/dashboard");

  const searchParams = await props.searchParams;
  const tab = typeof searchParams.tab === "string" ? searchParams.tab : "overview";

  const [summaryRes, profileRes, bidsRes, allLiveRes, notifRes, emailRes] = await Promise.all([
    getDashboardSummary(),
    getIdentityProfile(),
    getMyBids(),
    getListings({ pageSize: "50", filterBy: "live" }),
    getUserNotifications(),
    getEmailLogs(),
  ]);

  const summary = summaryRes.ok
    ? summaryRes.data
    : {
        username: user.username,
        myListings: [],
        wonAuctions: [],
        watchlist: [],
        recentlyViewed: [],
        payments: [],
        stats: { totalListings: 0, liveListings: 0, wonCount: 0, watchlistCount: 0, totalSpendInr: 0 },
      };

  const profile = profileRes.ok
    ? profileRes.data
    : {
        fullName: user.name ?? user.username,
        email: user.email ?? "",
        city: "Mumbai",
        phone: "",
        sellerVerified: false,
        roles: user.roles,
      };

  return (
    <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="border-b border-zinc-800 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6FF00]">
            Collector Workspace
          </span>
          <h1 className="font-display text-3xl font-bold text-white mt-1">
            Welcome, {profile.fullName || user.username}
          </h1>
        </div>
        <span className="text-xs font-mono text-zinc-400">@{user.username} · {user.roles.join(" / ")}</span>
      </div>

      <UserDashboardClient
        initialTab={tab}
        username={user.username}
        profile={profile}
        myListings={summary.myListings}
        wonAuctions={summary.wonAuctions}
        watchlist={summary.watchlist}
        recentlyViewed={summary.recentlyViewed}
        myBids={bidsRes.ok ? bidsRes.data : []}
        allAuctions={allLiveRes.ok ? allLiveRes.data.results : []}
        payments={summary.payments}
        notifications={notifRes.ok ? notifRes.data : []}
        emailLogs={emailRes.ok ? emailRes.data : []}
        stats={summary.stats}
      />
    </div>
  );
}
