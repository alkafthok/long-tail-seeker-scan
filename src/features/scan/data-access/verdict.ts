// Verdict engine for Seeker Scan — pure functions, no network.
// Rules (also shown in-app and in the README so judges can audit them):
//   RISKY if any:
//     - mint authority still set (supply can be inflated at will)
//     - top-pool liquidity < $10,000
//     - pool age < 24h AND top-pool liquidity < $100,000
//   CAUTION if any:
//     - freeze authority still set (holders' tokens can be frozen)
//     - top-10 holders own > 50% (proxy mode only; keyless has no holder data)
//     - sells are > 70% of recent trades (min 10 trades)
//     - 24h price change < -20%
//   SAFE otherwise.
// Mint/freeze authority unknown (RPC lookup failed) is reported as a
// data gap, not as safe — it adds a caution reason.

import type { TokenScan, VerdictLevel } from "./coingecko";

export interface Verdict {
  level: VerdictLevel;
  reasons: string[];
}

const fmtUsd = (n: number): string =>
  n >= 1_000_000
    ? `$${(n / 1_000_000).toFixed(1)}M`
    : n >= 1_000
      ? `$${(n / 1_000).toFixed(1)}k`
      : `$${n.toFixed(0)}`;

export function computeVerdict(scan: TokenScan): Verdict {
  const reasons: string[] = [];
  let level: VerdictLevel = "safe";

  const topPool = scan.pools[0] ?? null;
  const topLiq = topPool?.liquidityUsd ?? null;

  // --- Risky rules ---
  if (scan.mintAuthority) {
    level = "risky";
    reasons.push("Mint authority is still set — new tokens can be minted at will.");
  }
  if (topLiq !== null && topLiq < 10_000) {
    level = "risky";
    reasons.push(`Top pool liquidity is only ${fmtUsd(topLiq)} — easy to move the price.`);
  }
  if (topPool?.createdAt && topLiq !== null && topLiq < 100_000) {
    const ageMs = Date.now() - new Date(topPool.createdAt).getTime();
    if (ageMs < 24 * 3600 * 1000) {
      level = "risky";
      reasons.push("Top pool is less than 24h old with under $100k liquidity.");
    }
  }

  // --- Caution rules ---
  if (scan.freezeAuthority) {
    if (level === "safe") level = "caution";
    reasons.push("Freeze authority is still set — holder tokens can be frozen.");
  }
  if (scan.holdersTop10Pct !== null && scan.holdersTop10Pct > 50) {
    if (level === "safe") level = "caution";
    reasons.push(
      `Top 10 holders own ${scan.holdersTop10Pct.toFixed(1)}% of supply — concentrated.`,
    );
  }
  if (scan.trades.length >= 10) {
    const sells = scan.trades.filter((t) => t.kind === "sell").length;
    const sellPct = (sells / scan.trades.length) * 100;
    if (sellPct > 70) {
      if (level === "safe") level = "caution";
      reasons.push(
        `${sellPct.toFixed(0)}% of the last ${scan.trades.length} trades are sells — heavy sell pressure.`,
      );
    }
  }
  if (scan.priceChange24hPct !== null && scan.priceChange24hPct < -20) {
    if (level === "safe") level = "caution";
    reasons.push(`Price is down ${scan.priceChange24hPct.toFixed(1)}% in 24h.`);
  }
  if (scan.mintAuthorityUnknown) {
    if (level === "safe") level = "caution";
    reasons.push("Mint/freeze authority could not be verified (network lookup failed).");
  }

  if (reasons.length === 0) {
    reasons.push(
      "Mint and freeze authorities are revoked, pools look liquid, and recent trading looks balanced.",
    );
  }
  return { level, reasons };
}

export const VERDICT_LABEL: Record<VerdictLevel, string> = {
  safe: "SAFE",
  caution: "CAUTION",
  risky: "RISKY",
};

export const VERDICT_COLOR: Record<VerdictLevel, string> = {
  safe: "#16a34a",
  caution: "#d97706",
  risky: "#dc2626",
};
