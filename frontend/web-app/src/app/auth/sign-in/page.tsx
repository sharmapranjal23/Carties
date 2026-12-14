import { Lock } from "lucide-react";
import LoginButton from "@/components/nav/LoginButton";

export default async function SignInPage(props: PageProps<"/auth/sign-in">) {
  const searchParams = await props.searchParams;
  const rawCallback = searchParams["callbackUrl"];
  const callback = typeof rawCallback === "string" && rawCallback.trim() !== "" ? rawCallback : "/";

  return (
    <div className="flex-1 flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md bg-[#121316] border border-zinc-800 p-8 rounded-[2px] text-center space-y-5">
        <div className="w-12 h-12 mx-auto bg-[#C6FF00]/10 border border-[#C6FF00]/40 flex items-center justify-center rounded-[2px]">
          <Lock className="w-5 h-5 text-[#C6FF00]" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold text-white">Authentication Required</h1>
          <p className="text-xs text-zinc-400">
            Sign in via APEXBID Secure Identity to place bids, save vehicles, or manage listings.
          </p>
        </div>
        <LoginButton
          callbackUrl={callback}
          label="Continue to APEXBID Sign In"
          className="w-full py-3 bg-[#C6FF00] text-[#09090B] font-display font-bold text-xs uppercase tracking-[0.14em] rounded-[2px] hover:bg-[#d8ff4d] transition-colors"
        />
      </div>
    </div>
  );
}
