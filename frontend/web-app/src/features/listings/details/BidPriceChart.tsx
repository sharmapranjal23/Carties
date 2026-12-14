"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Bid } from "@/lib/types";
import { formatInrCompact } from "@/lib/utils";

type Props = {
  bids: Bid[];
  reservePrice: number;
};

export default function BidPriceChart({ bids, reservePrice }: Props) {
  const accepted = bids
    .filter((b) => b.bidStatus.includes("Accepted"))
    .slice()
    .reverse();

  if (accepted.length === 0) {
    return (
      <div className="p-4 bg-[#09090B] border border-zinc-800 rounded-[2px] text-xs text-zinc-500 text-center">
        Bid progression chart will populate once accepted bids are placed.
      </div>
    );
  }

  const data = accepted.map((b, i) => ({
    step: `#${i + 1}`,
    amount: b.amount,
    bidder: b.bidder,
  }));

  return (
    <div className="p-4 bg-[#09090B] border border-zinc-800 rounded-[2px] space-y-2">
      <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-400">
        <span>Bid Escalation Curve</span>
        {reservePrice > 0 && (
          <span className="font-mono text-amber-400">Reserve: {formatInrCompact(reservePrice)}</span>
        )}
      </div>
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="apexLimeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#C6FF00" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#C6FF00" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
            <XAxis dataKey="step" stroke="#71717a" fontSize={10} />
            <YAxis
              stroke="#71717a"
              fontSize={10}
              width={64}
              tickFormatter={(v) => formatInrCompact(Number(v))}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#121316",
                borderColor: "#27272a",
                fontSize: "12px",
                color: "#f4f4f5",
              }}
              formatter={(value: unknown) => [formatInrCompact(Number(value)), "Bid"]}
            />
            {reservePrice > 0 && (
              <ReferenceLine y={reservePrice} stroke="#f59e0b" strokeDasharray="4 4" />
            )}
            <Area
              type="monotone"
              dataKey="amount"
              stroke="#C6FF00"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#apexLimeGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
