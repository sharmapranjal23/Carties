import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/700.css";
import type { Metadata } from "next";
import "./globals.css";
import NavBar from "@/components/nav/NavBar";
import Footer from "@/components/nav/Footer";
import { Toaster } from "@/components/ui/toast";
import SignalRProvider from "@/contexts/SignalRContext";
import LiveNotifications from "@/contexts/LiveNotifications";
import AiAssistantDrawer from "@/components/ai/AiAssistantDrawer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "APEXBID — Intelligence Meets Automotive Excellence",
  description:
    "Curated luxury and high-performance automotive auction platform for India with real-time bidding, verified provenance, and AI valuation intelligence.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="dark">
      <body className="bg-background text-foreground min-h-screen flex flex-col">
        <SignalRProvider>
          <NavBar />
          <main className="flex-1 flex flex-col">{children}</main>
          <Footer />
          <AiAssistantDrawer />
          <Toaster />
          <LiveNotifications />
        </SignalRProvider>
      </body>
    </html>
  );
}
