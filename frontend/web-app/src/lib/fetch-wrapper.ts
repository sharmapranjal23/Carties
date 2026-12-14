import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getSessionCookie } from "better-auth/cookies";

export type FetchResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

const baseUrl = process.env.BASE_API_URL ?? "http://localhost:6001";

async function getAuthHeaders(): Promise<HeadersInit> {
  try {
    const reqHeaders = await headers();
    if (!getSessionCookie(reqHeaders)) return {};

    const { accessToken } = await auth.api.getAccessToken({
      body: { providerId: "duende" },
      headers: reqHeaders,
    });

    return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  } catch {
    return {};
  }
}

export async function fetchWrapper<T>(
  url: string,
  init: RequestInit = {}
): Promise<FetchResult<T>> {
  try {
    const authHeaders = await getAuthHeaders();
    const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;

    const mergedHeaders: Record<string, string> = {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(authHeaders as Record<string, string>),
      ...((init.headers as Record<string, string>) ?? {}),
    };

    const res = await fetch(baseUrl + url, {
      ...init,
      cache: init.cache ?? "no-store",
      headers: mergedHeaders,
    });

    if (!res.ok) {
      let message = res.statusText || "Request failed";
      try {
        const text = await res.text();
        if (text) {
          try {
            const parsed = JSON.parse(text);
            message = parsed.detail || parsed.title || parsed.message || (typeof parsed === "string" ? parsed : text);
          } catch {
            message = text.replace(/^"|"$/g, "");
          }
        }
      } catch {}
      return { ok: false, status: res.status, error: message };
    }

    const contentType = res.headers.get("Content-Type") ?? "application/json";
    const data =
      res.status === 204
        ? undefined
        : contentType.includes("application/json")
        ? await res.json()
        : await res.text();

    return { ok: true, data: data as T };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      error: e instanceof Error ? e.message : "Something went wrong",
    };
  }
}
