"use client";

import { authClient } from "@/lib/auth-client";

type Props = {
  callbackUrl?: string;
  label?: string;
  className?: string;
};

export default function LoginButton({
  callbackUrl = "/",
  label = "Sign In",
  className,
}: Props) {
  return (
    <button
      type="button"
      onClick={() =>
        authClient.signIn.oauth2({
          providerId: "duende",
          callbackURL: callbackUrl,
        })
      }
      className={
        className ??
        "inline-flex items-center justify-center px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] border border-zinc-700 bg-[#121316] text-zinc-100 hover:border-[#C6FF00] hover:text-[#C6FF00] rounded-[2px] transition-colors"
      }
    >
      {label}
    </button>
  );
}
