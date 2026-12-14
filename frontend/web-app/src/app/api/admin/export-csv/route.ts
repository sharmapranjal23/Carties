import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getSessionCookie } from "better-auth/cookies";

export async function GET() {
  const reqHeaders = await headers();
  if (!getSessionCookie(reqHeaders)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { accessToken } = await auth.api.getAccessToken({
    body: { providerId: "duende" },
    headers: reqHeaders,
  });

  if (!accessToken) {
    return NextResponse.json({ error: "No access token" }, { status: 401 });
  }

  const baseApi = process.env.BASE_API_URL ?? "http://localhost:6001";
  const upstream = await fetch(`${baseApi}/admin/export/csv`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!upstream.ok) {
    return NextResponse.json({ error: "Export failed" }, { status: upstream.status });
  }

  const csvText = await upstream.text();
  return new NextResponse(csvText, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="apexbid-auctions-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
