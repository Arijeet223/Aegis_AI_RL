import type { RiskTier } from "@/types";

const STYLES: Record<RiskTier, string> = {
  Safe: "bg-teal-50 text-teal-800 border-teal-200",
  Watchlist: "bg-amber-50 text-amber-800 border-amber-200",
  "High Risk": "bg-rose-50 text-rose-800 border-rose-200",
};

export function RiskBadge({
  tier,
  pct,
}: {
  tier: RiskTier;
  pct?: number;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${STYLES[tier]}`}
    >
      <span>{tier}</span>
      {pct !== undefined && (
        <span className="font-mono tabular-nums">{pct.toFixed(0)}%</span>
      )}
    </span>
  );
}
