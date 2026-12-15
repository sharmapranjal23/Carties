import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { ApexLogo } from "@/components/nav/ApexLogo";
import LoginButton from "@/components/nav/LoginButton";
import { UserMenu } from "@/components/nav/UserMenu";
import { NavClientControls } from "@/components/nav/NavClientControls";

export default async function NavBar() {
  const user = await getCurrentUser();
  const idUrl = process.env.NEXT_PUBLIC_ID_URL ?? "http://localhost:5001";

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-800/90 bg-[#09090B]/92 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <ApexLogo />

        <nav className="hidden lg:flex items-center gap-6 text-xs font-medium uppercase tracking-[0.14em] text-zinc-300">
          <Link href="/explore" className="hover:text-[#C6FF00] transition-colors">
            Explore Cars
          </Link>
          <Link href="/?filterBy=live#auctions" className="hover:text-[#C6FF00] transition-colors">
            Live Auctions
          </Link>
          <Link href="/?filterBy=upcoming#auctions" className="hover:text-[#C6FF00] transition-colors">
            Upcoming
          </Link>
          <Link href="/listings/create" className="hover:text-[#C6FF00] transition-colors">
            Sell Your Car
          </Link>
          <Link href="/dashboard?tab=watchlist" className="hover:text-[#C6FF00] transition-colors">
            Watchlist
          </Link>
          {user?.isAdmin && (
            <Link
              href="/admin"
              className="text-[#C6FF00] border border-[#C6FF00]/40 px-2.5 py-1 rounded-[2px] hover:bg-[#C6FF00] hover:text-[#09090B] transition-colors"
            >
              Admin
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2.5">
          <NavClientControls isLoggedIn={!!user} isAdmin={!!user?.isAdmin} idUrl={idUrl} />

          {user ? (
            <UserMenu user={user} />
          ) : (
            <div className="flex items-center gap-2">
              <LoginButton />
              <Link
                href={`${idUrl}/Account/Register`}
                className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] bg-[#C6FF00] text-[#09090B] rounded-[2px] hover:bg-[#d8ff4d] transition-colors"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
