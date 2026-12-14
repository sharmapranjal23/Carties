import { betterAuth } from "better-auth";
import { genericOAuth, username } from "better-auth/plugins";
import { headers } from "next/headers";

const idExternalUrl = process.env.NEXT_PUBLIC_ID_URL ?? "http://localhost:5001";
const idInternalUrl = process.env.ID_URL_INTERNAL ?? idExternalUrl;
const betterAuthUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const betterAuthSecret = process.env.BETTER_AUTH_SECRET ?? "ApexBidDevSessionSecretChangeInProd2026!";
const oidcSecret = process.env.OIDC_CLIENT_SECRET ?? "ApexBidLocalDevSecret2026";

export const auth = betterAuth({
  secret: betterAuthSecret,
  baseURL: betterAuthUrl,
  user: {
    additionalFields: {
      username: {
        type: "string",
        required: true,
      },
    },
  },
  plugins: [
    genericOAuth({
      config: [
        {
          providerId: "duende",
          clientId: "nextApp",
          clientSecret: oidcSecret,
          issuer: idExternalUrl,
          authorizationUrl: idExternalUrl + "/connect/authorize",
          tokenUrl: idInternalUrl + "/connect/token",
          userInfoUrl: idInternalUrl + "/connect/userinfo",
          scopes: ["openid", "profile", "email", "roles", "auctionApp"],
          pkce: true,
          prompt: "login",
        },
      ],
    }),
    username(),
  ],
});

export type SessionUser = typeof auth.$Infer.Session.user & {
  roles: string[];
  isAdmin: boolean;
};

function decodeJwtRoles(token?: string): string[] {
  if (!token) return ["Buyer", "Seller"];
  try {
    const parts = token.split(".");
    if (parts.length < 2) return ["Buyer", "Seller"];
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    const raw = payload.role;
    if (Array.isArray(raw)) return raw.map(String);
    if (typeof raw === "string") return [raw];
    return ["Buyer", "Seller"];
  } catch {
    return ["Buyer", "Seller"];
  }
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const reqHeaders = await headers();
    const session = await auth.api.getSession({
      headers: reqHeaders,
    });

    if (!session) return null;

    let roles: string[] = ["Buyer", "Seller"];
    try {
      const tokenResp = await auth.api.getAccessToken({
        body: { providerId: "duende" },
        headers: reqHeaders,
      });
      if (tokenResp?.accessToken) {
        roles = decodeJwtRoles(tokenResp.accessToken);
      }
    } catch {
      // Fallback if access token lookup fails
    }

    return {
      ...session.user,
      roles,
      isAdmin: roles.includes("Admin"),
    };
  } catch {
    return null;
  }
}
