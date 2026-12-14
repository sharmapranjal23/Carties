"use client";

import {
  Bookmark,
  CarFront,
  ChevronDown,
  CreditCard,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { SessionUser } from "@/lib/auth";

export function UserMenu({ user }: { user: SessionUser }) {
  const router = useRouter();

  const signOut = () => {
    void authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          router.push("/");
          router.refresh();
        },
      },
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="inline-flex items-center gap-2 px-3 py-1.5 border border-zinc-800 bg-[#121316] hover:border-zinc-700 text-xs font-medium text-zinc-100 rounded-[2px] transition-colors"
          >
            <span className="h-5 w-5 rounded-[2px] bg-[#C6FF00] text-[#09090B] font-bold flex items-center justify-center text-[11px] uppercase">
              {(user.name || user.username || "U")[0]}
            </span>
            <span className="hidden md:inline max-w-[120px] truncate">{user.name || user.username}</span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
          </button>
        }
      />
      <DropdownMenuContent className="w-56 bg-[#121316] border-zinc-800 text-zinc-100 rounded-[2px]">
        <div className="px-3 py-2 border-b border-zinc-800">
          <div className="text-xs font-semibold text-white">{user.name}</div>
          <div className="text-[11px] text-zinc-400">@{user.username} · {user.roles.join(", ")}</div>
        </div>

        <DropdownMenuItem>
          <Link href="/dashboard" className="flex items-center gap-2 w-full">
            <LayoutDashboard className="w-4 h-4 text-[#C6FF00]" />
            User Dashboard
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Link href="/dashboard?tab=watchlist" className="flex items-center gap-2 w-full">
            <Bookmark className="w-4 h-4 text-zinc-400" />
            Watchlist
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Link href="/dashboard?tab=payments" className="flex items-center gap-2 w-full">
            <CreditCard className="w-4 h-4 text-zinc-400" />
            Payments &amp; Invoices
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Link href="/listings/create" className="flex items-center gap-2 w-full">
            <CarFront className="w-4 h-4 text-zinc-400" />
            Sell Your Car
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Link href="/dashboard?tab=profile" className="flex items-center gap-2 w-full">
            <UserIcon className="w-4 h-4 text-zinc-400" />
            Profile &amp; Settings
          </Link>
        </DropdownMenuItem>

        {user.isAdmin && (
          <>
            <DropdownMenuSeparator className="bg-zinc-800" />
            <DropdownMenuItem>
              <Link href="/admin" className="flex items-center gap-2 w-full text-[#C6FF00] font-semibold">
                <ShieldCheck className="w-4 h-4" />
                Admin Control Room
              </Link>
            </DropdownMenuItem>
          </>
        )}

        <DropdownMenuSeparator className="bg-zinc-800" />
        <DropdownMenuItem onClick={signOut} variant="destructive">
          <LogOut className="w-4 h-4" />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
