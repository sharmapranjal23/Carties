"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Send, Sparkles, X, ArrowUpRight } from "lucide-react";
import { askAiAssistant } from "@/features/listings/actions";
import { AssistantQueryResponse } from "@/lib/types";
import { formatInrCompact, formatKm } from "@/lib/utils";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  meta?: AssistantQueryResponse;
};

const quickPrompts = [
  "Which car is suitable under Rs. 30 lakh?",
  "Compare BMW M4 and Audi RS5",
  "Which auctions are ending soon?",
  "Suggest performance cars within Rs. 1.5 crore",
];

export default function AiAssistantDrawer() {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Welcome to APEXBID Automotive Concierge. Ask me about live lots under a specific INR budget, head-to-head vehicle comparisons, ending-soon auctions, or current highest bids.",
    },
  ]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("apexbid:open-ai", onOpen);
    return () => window.removeEventListener("apexbid:open-ai", onOpen);
  }, []);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setQuestion("");
    setLoading(true);

    const res = await askAiAssistant(trimmed);
    setLoading(false);

    if (!res.ok) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Unable to reach concierge right now: ${res.error}` },
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      { role: "assistant", content: res.data.answer, meta: res.data },
    ]);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-md bg-[#09090B] border-l border-zinc-800 h-full flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-[#121316]">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 bg-[#C6FF00]/15 border border-[#C6FF00]/40 flex items-center justify-center rounded-[2px]">
              <Bot className="w-4 h-4 text-[#C6FF00]" />
            </div>
            <div>
              <div className="text-xs font-display font-bold uppercase tracking-[0.14em] text-white">
                APEXBID Concierge
              </div>
              <div className="text-[11px] text-zinc-400">Live Inventory &amp; Valuation Advisor</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 text-zinc-400 hover:text-white border border-zinc-800 rounded-[2px]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[90%] px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line rounded-[2px] ${
                  m.role === "user"
                    ? "bg-[#C6FF00] text-[#09090B] font-medium"
                    : "bg-[#121316] border border-zinc-800 text-zinc-200"
                }`}
              >
                {m.content}
              </div>

              {m.meta?.providerMode && (
                <span className="text-[10px] text-zinc-500 mt-1 flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5 text-[#C6FF00]" />
                  {m.meta.providerMode}
                </span>
              )}

              {m.meta?.referencedVehicles && m.meta.referencedVehicles.length > 0 && (
                <div className="mt-2 w-full space-y-2">
                  {m.meta.referencedVehicles.map((v) => (
                    <Link
                      key={v.id}
                      href={`/listings/${v.id}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 p-2 bg-[#121316] border border-zinc-800 hover:border-[#C6FF00]/60 rounded-[2px] transition-colors"
                    >
                      <img
                        src={v.imageUrl}
                        alt={v.title}
                        className="w-14 h-10 object-cover rounded-[2px] shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{v.title}</div>
                        <div className="text-[11px] text-zinc-400 font-mono tabular-nums">
                          {formatInrCompact(v.priceInr)} · {v.city} · {formatKm(v.mileage)}
                        </div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#C6FF00] shrink-0" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="text-xs text-zinc-400 animate-pulse">
              Analyzing live inventory &amp; bid records...
            </div>
          )}
        </div>

        <div className="p-4 border-t border-zinc-800 bg-[#121316] space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => void sendPrompt(p)}
                className="text-[11px] px-2.5 py-1 bg-[#09090B] border border-zinc-800 text-zinc-300 hover:border-[#C6FF00] hover:text-[#C6FF00] rounded-[2px] transition-colors text-left"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(question);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about budget, specs, or bids..."
              className="flex-1 bg-[#09090B] border border-zinc-800 focus:border-[#C6FF00] outline-none px-3 py-2 text-xs text-white rounded-[2px]"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="px-3.5 py-2 bg-[#C6FF00] text-[#09090B] font-semibold text-xs rounded-[2px] disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
