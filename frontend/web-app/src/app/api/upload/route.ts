import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getSessionCookie } from "better-auth/cookies";

export async function POST(req: NextRequest) {
  try {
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

    const formData = await req.formData();
    const baseApi = process.env.BASE_API_URL ?? "http://localhost:6001";
    const publicApi = process.env.NEXT_PUBLIC_BASE_API ?? "http://localhost:6001";

    const upstream = await fetch(`${baseApi}/auctions/uploads`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      return NextResponse.json({ error: errText || "Upload failed" }, { status: upstream.status });
    }

    const data = (await upstream.json()) as { url: string; fileName: string; size: number };
    return NextResponse.json({
      ...data,
      url: data.url.startsWith("http") ? data.url : `${publicApi}${data.url}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload error" },
      { status: 500 }
    );
  }
}
