"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Bot, Menu, X } from "lucide-react";
import { getUserNotifications, markAllNotificationsRead, markNotificationRead } from "@/features/listings/actions";
import { NotificationItem } from "@/lib/types";
import { formatIstDateTime } from "@/lib/utils";

export function NavClientControls({
  isLoggedIn,
  isAdmin = false,
  idUrl = "http://localhost:5001",
}: {
  isLoggedIn: boolean;
  isAdmin?: boolean;
  idUrl?: string;
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!isLoggedIn) return;
    let active = true;
    const fetchInitial = async () => {
      const res = await getUserNotifications();
      if (active && res.ok) setNotifications(res.data);
    };
    void fetchInitial();
    const handler = () => void fetchInitial();
    window.addEventListener("apexbid:notification-refresh", handler);
    return () => {
      active = false;
      window.removeEventListener("apexbid:notification-refresh", handler);
    };
  }, [isLoggedIn]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  return (
    <>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent("apexbid:open-ai"))}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.1em] border border-zinc-800 bg-[#121316] text-zinc-200 hover:border-[#C6FF00] hover:text-[#C6FF00] rounded-[2px] transition-colors"
      >
        <Bot className="w-3.5 h-3.5 text-[#C6FF00]" />
        <span className="hidden sm:inline">Concierge AI</span>
      </button>

      {isLoggedIn && (
        <div className="relative">
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => {
              const opening = !notifOpen;
              setNotifOpen(opening);
              if (opening) {
                void getUserNotifications().then((res) => {
                  if (res.ok) setNotifications(res.data);
                });
              }
            }}
            className="relative p-2 border border-zinc-800 bg-[#121316] text-zinc-300 hover:text-white hover:border-zinc-700 rounded-[2px] transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 bg-[#C6FF00] text-[#09090B] text-[10px] font-bold flex items-center justify-center rounded-[2px] tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#121316] border border-zinc-800 shadow-2xl z-50 rounded-[2px]">
              <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-200">
                  Notifications
                </span>
                <div className="flex items-center gap-3">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAll}
                      className="text-[11px] text-[#C6FF00] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                  <Link
                    href="/dashboard?tab=notifications"
                    onClick={() => setNotifOpen(false)}
                    className="text-[11px] text-zinc-400 hover:text-white"
                  >
                    View all
                  </Link>
                </div>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-zinc-800/80">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-500">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.slice(0, 8).map((n) => (
                    <div
                      key={n.id}
                      onClick={() => void handleMarkRead(n.id)}
                      className={`p-3.5 cursor-pointer hover:bg-zinc-900/60 transition-colors ${
                        !n.isRead ? "border-l-2 border-l-[#C6FF00]" : ""
                      }`}
                    >
                      <div className="flex justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{n.title}</span>
                        <span className="text-[10px] text-zinc-500">{n.type}</span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-1">{n.message}</p>
                      <div className="flex justify-between items-center mt-1.5">
                        <span className="text-[10px] text-zinc-500">{formatIstDateTime(n.createdAt)}</span>
                        {n.auctionId && (
                          <Link
                            href={`/listings/${n.auctionId}`}
                            onClick={() => setNotifOpen(false)}
                            className="text-[11px] text-[#C6FF00] hover:underline"
                          >
                            Open lot
                          </Link>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        aria-label="Toggle Menu"
        onClick={() => setMobileOpen((v) => !v)}
        className="lg:hidden p-2 border border-zinc-800 bg-[#121316] text-zinc-300 rounded-[2px]"
      >
        {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
      </button>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-x-0 top-16 bg-[#09090B] border-b border-zinc-800 p-4 z-40 flex flex-col gap-3 text-sm uppercase tracking-[0.12em]">
          <Link href="/explore" onClick={() => setMobileOpen(false)} className="py-2 border-b border-zinc-800/60">
            Explore Cars
          </Link>
          <Link href="/?filterBy=live#auctions" onClick={() => setMobileOpen(false)} className="py-2 border-b border-zinc-800/60">
            Live Auctions
          </Link>
          <Link href="/?filterBy=upcoming#auctions" onClick={() => setMobileOpen(false)} className="py-2 border-b border-zinc-800/60">
            Upcoming Auctions
          </Link>
          <Link href="/listings/create" onClick={() => setMobileOpen(false)} className="py-2 border-b border-zinc-800/60">
            Sell Your Car
          </Link>
          <Link href="/dashboard?tab=watchlist" onClick={() => setMobileOpen(false)} className="py-2 border-b border-zinc-800/60">
            Watchlist
          </Link>
          <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="py-2 border-b border-zinc-800/60">
            User Dashboard
          </Link>
          {isAdmin && (
            <Link href="/admin" onClick={() => setMobileOpen(false)} className="py-2 border-b border-zinc-800/60 text-[#C6FF00]">
              Admin Control Room
            </Link>
          )}
          {!isLoggedIn && (
            <Link href={`${idUrl}/Account/Register`} onClick={() => setMobileOpen(false)} className="py-2 text-[#C6FF00]">
              Create Account
            </Link>
          )}
        </div>
      )}
    </>
  );
}
