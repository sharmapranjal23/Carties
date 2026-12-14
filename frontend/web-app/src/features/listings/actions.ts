"use server";

import {
  AssistantQueryResponse,
  Auction,
  Bid,
  BidInsightsResponse,
  BrandStat,
  EmailLogItem,
  NotificationItem,
  PagedResult,
  PaymentRecord,
  PriceEstimateResponse,
} from "@/lib/types";
import { FieldValues } from "react-hook-form";
import { fetchWrapper } from "@/lib/fetch-wrapper";
import { revalidatePath } from "next/cache";

export type ListingSearchParams = {
  pageNumber?: string | string[];
  pageSize?: string | string[];
  searchTerm?: string | string[];
  orderBy?: string | string[];
  filterBy?: string | string[];
  seller?: string;
  winner?: string;
  make?: string | string[];
  model?: string | string[];
  minPrice?: string | string[];
  maxPrice?: string | string[];
  minYear?: string | string[];
  maxYear?: string | string[];
  fuelType?: string | string[];
  transmission?: string | string[];
  city?: string | string[];
  maxMileage?: string | string[];
  bodyType?: string | string[];
};

export async function getListings(params: ListingSearchParams = {}) {
  const query = new URLSearchParams({
    pageNumber: params.pageNumber?.toString() || "1",
    pageSize: params.pageSize?.toString() || "12",
    orderBy: params.orderBy?.toString() || "endingSoon",
    filterBy: params.filterBy?.toString() || "live",
  });

  const optionalKeys = [
    "searchTerm",
    "seller",
    "winner",
    "make",
    "model",
    "minPrice",
    "maxPrice",
    "minYear",
    "maxYear",
    "fuelType",
    "transmission",
    "city",
    "maxMileage",
    "bodyType",
  ] as const;

  for (const key of optionalKeys) {
    const val = params[key];
    if (val && val.toString().trim() !== "") {
      query.set(key, val.toString().trim());
    }
  }

  return fetchWrapper<PagedResult<Auction>>(`/search?${query.toString()}`);
}

export async function getBrandStats() {
  return fetchWrapper<BrandStat[]>("/auctions/meta/brands");
}

export async function getListingDetails(id: string) {
  return fetchWrapper<Auction>(`/auctions/${id}`);
}

export async function recordAuctionView(id: string) {
  return fetchWrapper<{ viewCount: number }>(`/auctions/${id}/view`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function createListing(values: FieldValues) {
  const res = await fetchWrapper<Auction>("/auctions", {
    method: "POST",
    body: JSON.stringify(values),
  });
  if (res.ok) revalidatePath("/");
  return res;
}

export async function updateListing(values: FieldValues) {
  const res = await fetchWrapper<void>(`/auctions/${values.id}`, {
    method: "PUT",
    body: JSON.stringify(values),
  });
  if (res.ok) {
    revalidatePath(`/listings/${values.id}`);
    revalidatePath("/");
  }
  return res;
}

export async function deleteListing(id: string) {
  const res = await fetchWrapper<void>(`/auctions/${id}`, {
    method: "DELETE",
  });
  if (res.ok) revalidatePath("/");
  return res;
}

export async function getBidsForListing(id: string) {
  return fetchWrapper<Bid[]>(`/bids/${id}`);
}

export async function placeBidForAuction(id: string, amount: number, idempotencyKey?: string) {
  const result = await fetchWrapper<Bid>(`/bids?auctionId=${encodeURIComponent(id)}&amount=${amount}`, {
    method: "POST",
    headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    body: JSON.stringify({}),
  });

  if (result.ok) {
    revalidatePath(`/listings/${id}`);
    revalidatePath("/");
  }
  return result;
}

export async function placeProxyBid(auctionId: string, maxAmount: number, idempotencyKey?: string) {
  const result = await fetchWrapper<{
    proxyMaxAmount: number;
    latestBid: Bid;
    generatedBids: Bid[];
    extended: boolean;
    newAuctionEnd?: string;
  }>("/bids/proxy", {
    method: "POST",
    headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    body: JSON.stringify({ auctionId, maxAmount, idempotencyKey }),
  });

  if (result.ok) {
    revalidatePath(`/listings/${auctionId}`);
  }
  return result;
}

export async function getMyProxyBid(auctionId: string) {
  return fetchWrapper<{ id: string; maxAmount: number; active: boolean } | null>(`/bids/proxy/${auctionId}`);
}

export async function getMyBids() {
  return fetchWrapper<Bid[]>("/bids/my-bids");
}

// Watchlist
export async function getWatchlist() {
  return fetchWrapper<Auction[]>("/watchlist");
}

export async function getWatchlistIds() {
  return fetchWrapper<string[]>("/watchlist/ids");
}

export async function addToWatchlist(auctionId: string) {
  const res = await fetchWrapper<{ added: boolean }>(`/watchlist/${auctionId}`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  revalidatePath("/dashboard");
  return res;
}

export async function removeFromWatchlist(auctionId: string) {
  const res = await fetchWrapper<{ removed: boolean }>(`/watchlist/${auctionId}`, {
    method: "DELETE",
  });
  revalidatePath("/dashboard");
  return res;
}

// AI Services
export async function estimateVehiclePrice(payload: {
  make: string;
  model: string;
  year: number;
  mileage: number;
  conditionGrade: string;
  fuelType: string;
  city?: string;
}) {
  return fetchWrapper<PriceEstimateResponse>("/ai/estimate-price", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function askAiAssistant(question: string, auctionId?: string, budgetInr?: number) {
  return fetchWrapper<AssistantQueryResponse>("/ai/assistant", {
    method: "POST",
    body: JSON.stringify({ question, auctionId, budgetInr }),
  });
}

export async function getRecommendations(auctionId?: string, budgetInr?: number) {
  const q = new URLSearchParams();
  if (auctionId) q.set("auctionId", auctionId);
  if (budgetInr) q.set("budgetInr", String(budgetInr));
  return fetchWrapper<{ basis: string; items: Auction[] }>(`/ai/recommendations?${q.toString()}`);
}

export async function getBidInsights(auctionId: string) {
  return fetchWrapper<BidInsightsResponse>(`/ai/bid-insights/${auctionId}`);
}

// Payments & Invoices
export async function getPayments() {
  return fetchWrapper<PaymentRecord[]>("/payments");
}

export async function getDepositStatus(auctionId: string) {
  return fetchWrapper<{ hasPaidDeposit: boolean; payment?: PaymentRecord }>(`/payments/deposit-status/${auctionId}`);
}

export async function createPaymentOrder(auctionId: string, paymentType: "SecurityDeposit" | "FinalSettlement" = "SecurityDeposit") {
  return fetchWrapper<{
    id: string;
    auctionId: string;
    vehicle: string;
    paymentType: string;
    baseAmountInr: number;
    platformFeeInr: number;
    gstInr: number;
    totalAmountInr: number;
    currency: string;
    provider: string;
    orderId: string;
    razorpayKeyId: string;
    isLocalSimulation: boolean;
  }>("/payments/create-order", {
    method: "POST",
    body: JSON.stringify({ auctionId, paymentType }),
  });
}

export async function verifyPayment(paymentId: string, razorpayOrderId?: string, razorpayPaymentId?: string, razorpaySignature?: string) {
  const res = await fetchWrapper<PaymentRecord>("/payments/verify", {
    method: "POST",
    body: JSON.stringify({ paymentId, razorpayOrderId, razorpayPaymentId, razorpaySignature }),
  });
  revalidatePath("/dashboard");
  return res;
}

export async function getPaymentInvoice(paymentId: string) {
  return fetchWrapper<Record<string, unknown>>(`/payments/${paymentId}/invoice`);
}

// Dashboard & Profile
export async function getDashboardSummary() {
  return fetchWrapper<{
    username: string;
    myListings: Auction[];
    wonAuctions: Auction[];
    watchlist: Auction[];
    recentlyViewed: Auction[];
    payments: PaymentRecord[];
    stats: {
      totalListings: number;
      liveListings: number;
      wonCount: number;
      watchlistCount: number;
      totalSpendInr: number;
    };
  }>("/dashboard/summary");
}

export async function getIdentityProfile() {
  return fetchWrapper<{
    id: string;
    userName: string;
    email: string;
    fullName: string;
    city: string;
    phone: string;
    sellerVerified: boolean;
    roles: string[];
  }>("/identity-api/profile");
}

export async function updateIdentityProfile(payload: { fullName?: string; city?: string; phone?: string }) {
  const res = await fetchWrapper<Record<string, unknown>>("/identity-api/profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  revalidatePath("/dashboard");
  return res;
}

// Notifications
export async function getUserNotifications() {
  return fetchWrapper<NotificationItem[]>("/user-notifications");
}

export async function getEmailLogs() {
  return fetchWrapper<EmailLogItem[]>("/user-notifications/emails");
}

export async function markNotificationRead(id: string) {
  return fetchWrapper<void>(`/user-notifications/${id}/read`, { method: "POST", body: JSON.stringify({}) });
}

export async function markAllNotificationsRead() {
  return fetchWrapper<void>("/user-notifications/read-all", { method: "POST", body: JSON.stringify({}) });
}

export async function setAuctionReminder(auctionId: string) {
  return fetchWrapper<{ reminded: boolean }>(`/user-notifications/reminders/${auctionId}`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

// Reports
export async function reportListing(auctionId: string, reason: string, details?: string) {
  return fetchWrapper<Record<string, unknown>>("/reports", {
    method: "POST",
    body: JSON.stringify({ auctionId, reason, details }),
  });
}

// Admin
export async function getAdminOverview() {
  return fetchWrapper<{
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
  }>("/admin/overview");
}

export async function getAdminListings() {
  return fetchWrapper<Auction[]>("/admin/listings");
}

export async function moderateListing(id: string, approvalStatus: string, isFeatured?: boolean, moderationNotes?: string) {
  const res = await fetchWrapper<Auction>(`/admin/listings/${id}/moderate`, {
    method: "PUT",
    body: JSON.stringify({ approvalStatus, isFeatured, moderationNotes }),
  });
  revalidatePath("/admin");
  revalidatePath("/");
  return res;
}

export async function getAdminUsers() {
  return fetchWrapper<
    {
      id: string;
      userName: string;
      email: string;
      fullName: string;
      city: string;
      phone: string;
      sellerVerified: boolean;
      isSuspended: boolean;
      createdAt: string;
      roles: string[];
    }[]
  >("/identity-api/users");
}

export async function updateAdminUser(username: string, payload: { sellerVerified?: boolean; isSuspended?: boolean; roles?: string[] }) {
  const res = await fetchWrapper<Record<string, unknown>>(`/identity-api/users/${username}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  revalidatePath("/admin");
  return res;
}

export async function getAdminReports() {
  return fetchWrapper<
    {
      id: string;
      auctionId: string;
      reportedBy: string;
      reason: string;
      details?: string;
      status: string;
      createdAt: string;
      reviewedBy?: string;
    }[]
  >("/admin/reports");
}

export async function resolveAdminReport(id: string, status: string) {
  const res = await fetchWrapper<Record<string, unknown>>(`/admin/reports/${id}`, {
    method: "PUT",
    body: JSON.stringify({ status }),
  });
  revalidatePath("/admin");
  return res;
}

export async function getSuspiciousBids() {
  return fetchWrapper<Bid[]>("/bids/suspicious");
}

export async function getAuditLogs() {
  return fetchWrapper<
    {
      id: string;
      actor: string;
      action: string;
      entityType: string;
      entityId: string;
      details?: string;
      timestamp: string;
    }[]
  >("/admin/audit-logs");
}
