import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function toDatetimeLocal(date: string) {
  return format(new Date(date), "yyyy-MM-dd'T'HH:mm");
}

export function formatIstDateTime(date: string | Date) {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d) + " IST";
}

export function formatDateTime(date: string) {
  return formatIstDateTime(date);
}

export function splitPascalCase(value: string) {
  return value.replace(/([a-z])([A-Z])/g, "$1 $2");
}

export const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

// Keep alias for any backward compatibility
export const usdFormatter = inrFormatter;

export function formatInr(amount?: number | null): string {
  if (amount === undefined || amount === null) return "₹0";
  return inrFormatter.format(amount);
}

export function formatInrCompact(amount?: number | null): string {
  if (!amount || amount <= 0) return "₹0";
  if (amount >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(2).replace(/\.00$/, "")} Cr`;
  }
  if (amount >= 100_000) {
    return `₹${(amount / 100_000).toFixed(2).replace(/\.00$/, "")} Lakh`;
  }
  return inrFormatter.format(amount);
}

export function formatKm(km?: number | null): string {
  if (km === undefined || km === null) return "0 km";
  return `${new Intl.NumberFormat("en-IN").format(km)} km`;
}

export function parseJsonArray<T>(raw?: string | null, fallback: T[] = []): T[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function debounce<F extends (...args: Parameters<F>) => ReturnType<F>>(
  func: F,
  waitFor: number
) {
  let timeout: ReturnType<typeof setTimeout>;

  const debounced = (...args: Parameters<F>): void => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), waitFor);
  };

  debounced.cancel = () => clearTimeout(timeout);

  return debounced;
}
