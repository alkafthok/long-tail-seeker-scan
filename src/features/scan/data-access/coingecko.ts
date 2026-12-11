// CoinGecko data layer for Seeker Scan.
// Two modes, both keyless on the device:
//  - Proxy mode (EXPO_PUBLIC_COINGECKO_PROXY_URL set): the app calls our
//    own proxy, which holds the CoinGecko Analyst key server-side and
//    forwards to pro-api.coingecko.com onchain endpoints (token, pools,
//    top_holders, info, trades). Full data, incl. top holders.
//  - Keyless mode (default): CoinGecko Demo API (simple/token_price) +
//    GeckoTerminal public API (CoinGecko's onchain brand: token, pools,
//    trades) + Solana RPC (mint/freeze authority). No key anywhere.
//    Top holders are unavailable keyless and reported honestly as such.
//
// Every screen that shows this data must print "Data: CoinGecko".

export type VerdictLevel = "safe" | "caution" | "risky";

export interface PoolInfo {
  address: string;
  name: string;
  dex: string;
  liquidityUsd: number | null;
  createdAt: string | null;
  priceUsd: number | null;
}

export interface TradeInfo {
  kind: "buy" | "sell";
  priceUsd: number;
  volumeUsd: number;
  timestamp: string;
}

export interface HolderInfo {
  address: string;
  pct: number;
}

export interface TokenScan {
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  decimals: number | null;
  priceUsd: number | null;
  marketCapUsd: number | null;
  fdvUsd: number | null;
  volume24hUsd: number | null;
  priceChange24hPct: number | null;
  totalSupply: number | null;
  mintAuthority: string | null; // null = revoked/none (good)
  freezeAuthority: string | null; // null = revoked/none (good)
  mintAuthorityUnknown: boolean; // true if the RPC lookup failed
  pools: PoolInfo[];
  trades: TradeInfo[];
  holders: HolderInfo[] | null; // null = unavailable in keyless mode
  holdersTop10Pct: number | null;
  source: "proxy" | "keyless";
  fetchedAt: string;
}

const CG_DEMO = "https://api.coingecko.com/api/v3";
const GT = "https://api.geckoterminal.com/api/v2";
const SOLANA_RPC = "https://api.mainnet-beta.solana.com";

const fmtNum = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string, init?: RequestInit): Promise<any> {
  // One retry on rate-limit / transient errors (public APIs are strict).
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, init);
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status >= 500) && attempt === 0) {
      await sleep(2500);
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  throw new Error(`fetch failed for ${url}`);
}

function isBase58Address(a: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a.trim());
}

export function validateTokenAddress(a: string): boolean {
  return isBase58Address(a);
}

/** SPL Mint account -> mint/freeze authority (null = revoked). */
async function fetchMintAuthorities(address: string): Promise<{
  mintAuthority: string | null;
  freezeAuthority: string | null;
  unknown: boolean;
}> {
  try {
    const j = await getJson(SOLANA_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAccountInfo",
        params: [address, { encoding: "jsonParsed" }],
      }),
    });
    const info = j?.result?.value?.data?.parsed?.info;
    if (!info || j?.result?.value?.data?.parsed?.type !== "mint") {
      return { mintAuthority: null, freezeAuthority: null, unknown: true };
    }
    return {
      mintAuthority: info.mintAuthority ?? null,
      freezeAuthority: info.freezeAuthority ?? null,
      unknown: false,
    };
  } catch {
    return { mintAuthority: null, freezeAuthority: null, unknown: true };
  }
}

async function fetchKeyless(address: string): Promise<TokenScan> {
  const [gtToken, gtPools, cgPrice, authorities] = await Promise.all([
    getJson(`${GT}/networks/solana/tokens/${address}`).catch(() => null),
    getJson(`${GT}/networks/solana/tokens/${address}/pools?page=1`).catch(() => null),
    getJson(
      `${CG_DEMO}/simple/token_price/solana?contract_addresses=${address}` +
        `&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true`,
    ).catch(() => null),
    fetchMintAuthorities(address),
  ]);

  const t = gtToken?.data?.attributes ?? {};
  const cg = cgPrice?.[address] ?? {};
  if (!gtToken && !cgPrice) {
    // Both CoinGecko sources failed (usually rate-limited): say so plainly
    // instead of showing a verdict on empty data.
    throw new Error(
      "Couldn't load token data from CoinGecko right now (rate-limited). Wait a few seconds and try again.",
    );
  }
  const pools: PoolInfo[] = (gtPools?.data ?? []).slice(0, 3).map((p: any) => {
    const a = p.attributes ?? {};
    return {
      address: a.address ?? p.id ?? "",
      name: a.name ?? "",
      dex: a.dex_id ?? "",
      liquidityUsd: fmtNum(a.reserve_in_usd),
      createdAt: a.pool_created_at ?? null,
      priceUsd: fmtNum(a.base_token_price_usd),
    };
  });

  // Recent trades from the top pool (GeckoTerminal, keyless).
  let trades: TradeInfo[] = [];
  if (pools[0]?.address) {
    try {
      const tj = await getJson(`${GT}/networks/solana/pools/${pools[0].address}/trades`);
      trades = (tj?.data ?? []).slice(0, 20).map((x: any) => {
        const a = x.attributes ?? {};
        return {
          kind: a.kind === "sell" ? "sell" : "buy",
          priceUsd: fmtNum(a.price_to_in_usd ?? a.price_from_in_usd) ?? 0,
          volumeUsd: fmtNum(a.volume_in_usd) ?? 0,
          timestamp: a.block_timestamp ?? "",
        };
      });
    } catch {
      trades = [];
    }
  }

  return {
    address,
    name: t.name ?? "Unknown token",
    symbol: t.symbol ?? "?",
    imageUrl: t.image_url ?? null,
    decimals: typeof t.decimals === "number" ? t.decimals : null,
    priceUsd: fmtNum(t.price_usd) ?? fmtNum(cg.usd),
    marketCapUsd: fmtNum(t.market_cap_usd) ?? fmtNum(cg.usd_market_cap),
    fdvUsd: fmtNum(t.fdv_usd),
    volume24hUsd: fmtNum(t.volume_usd?.h24) ?? fmtNum(cg.usd_24h_vol),
    priceChange24hPct: fmtNum(cg.usd_24h_change),
    totalSupply: fmtNum(t.normalized_total_supply),
    mintAuthority: authorities.mintAuthority,
    freezeAuthority: authorities.freezeAuthority,
    mintAuthorityUnknown: authorities.unknown,
    pools,
    trades,
    holders: null, // keyless: holder data needs the Analyst key via proxy
    holdersTop10Pct: null,
    source: "keyless",
    fetchedAt: new Date().toISOString(),
  };
}

async function fetchViaProxy(proxyUrl: string, address: string): Promise<TokenScan> {
  const base = proxyUrl.replace(/\/$/, "");
  const [tok, poolsJson, holders, info] = await Promise.all([
    getJson(`${base}/api/token/${address}`).catch(() => null),
    getJson(`${base}/api/token/${address}/pools`).catch(() => null),
    getJson(`${base}/api/token/${address}/top_holders`).catch(() => null),
    getJson(`${base}/api/token/${address}/info`).catch(() => null),
    // NOTE: info is fetched for attribution completeness; its fields are
    // optional and unused in the verdict.
  ]);
  void info;

  const t = tok?.data?.attributes ?? {};
  const pools: PoolInfo[] = (poolsJson?.data ?? []).slice(0, 3).map((p: any) => {
    const a = p.attributes ?? {};
    return {
      address: a.address ?? "",
      name: a.name ?? "",
      dex: a.dex_id ?? "",
      liquidityUsd: fmtNum(a.reserve_in_usd),
      createdAt: a.pool_created_at ?? null,
      priceUsd: fmtNum(a.base_token_price_usd),
    };
  });

  let trades: TradeInfo[] = [];
  if (pools[0]?.address) {
    try {
      const tj = await getJson(`${base}/api/pools/${pools[0].address}/trades`);
      trades = (tj?.data ?? []).slice(0, 20).map((x: any) => {
        const a = x.attributes ?? {};
        return {
          kind: a.kind === "sell" ? "sell" : "buy",
          priceUsd: fmtNum(a.price_to_in_usd ?? a.price_from_in_usd) ?? 0,
          volumeUsd: fmtNum(a.volume_in_usd) ?? 0,
          timestamp: a.block_timestamp ?? "",
        };
      });
    } catch {
      trades = [];
    }
  }

  const authorities = await fetchMintAuthorities(address);
  const holderRows: HolderInfo[] = (holders?.data ?? []).map((h: any) => ({
    address: h.attributes?.address ?? "",
    pct: fmtNum(h.attributes?.percentage) ?? 0,
  }));
  const top10 = holderRows
    .slice(0, 10)
    .reduce((s, h) => s + (h.pct || 0), 0);

  return {
    address,
    name: t.name ?? "Unknown token",
    symbol: t.symbol ?? "?",
    imageUrl: t.image_url ?? null,
    decimals: typeof t.decimals === "number" ? t.decimals : null,
    priceUsd: fmtNum(t.price_usd),
    marketCapUsd: fmtNum(t.market_cap_usd),
    fdvUsd: fmtNum(t.fdv_usd),
    volume24hUsd: fmtNum(t.volume_usd?.h24),
    priceChange24hPct: fmtNum(t.price_change_percentage?.h24),
    totalSupply: fmtNum(t.normalized_total_supply),
    mintAuthority: authorities.mintAuthority,
    freezeAuthority: authorities.freezeAuthority,
    mintAuthorityUnknown: authorities.unknown,
    pools,
    trades,
    holders: holderRows.length ? holderRows.slice(0, 10) : null,
    holdersTop10Pct: holderRows.length ? top10 : null,
    source: "proxy",
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchTokenScan(
  address: string,
  opts: { proxyUrl?: string } = {},
): Promise<TokenScan> {
  const clean = address.trim();
  if (!isBase58Address(clean)) throw new Error("Not a valid Solana token address.");
  if (opts.proxyUrl) {
    try {
      return await fetchViaProxy(opts.proxyUrl, clean);
    } catch {
      // Proxy down/misconfigured: fall back to keyless instead of failing.
      return fetchKeyless(clean);
    }
  }
  return fetchKeyless(clean);
}
