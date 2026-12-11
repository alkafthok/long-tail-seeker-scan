// CoinGecko proxy for the Seeker Scan app.
// Zero dependencies — plain Node.js http.
// The CoinGecko API key lives ONLY in the server environment
// (COINGECKO_API_KEY). It is never committed, never sent to the app,
// and never shipped in the APK. The app calls this proxy; the proxy
// adds the key server-side and forwards to pro-api.coingecko.com.
//
// Run:  COINGECKO_API_KEY=xxx node server.mjs   (PORT env, default 3000)
// Deploy: any free Node host (Render, Fly.io, Railway). Set the env var
// COINGECKO_API_KEY to the CoinGecko Analyst key, then point the app at
// the proxy URL via EXPO_PUBLIC_COINGECKO_PROXY_URL.

import http from "http";

const API_KEY = process.env.COINGECKO_API_KEY || "";
const PORT = Number(process.env.PORT || 3000);
const UPSTREAM = "https://pro-api.coingecko.com/api/v3";

// Whitelisted upstream paths (Solana onchain only). No arbitrary proxying.
const ROUTES = [
  [/^\/api\/token\/([1-9A-HJ-NP-Za-km-z]{32,44})$/, (m) => `/onchain/networks/solana/tokens/${m[1]}`],
  [/^\/api\/token\/([1-9A-HJ-NP-Za-km-z]{32,44})\/pools$/, (m) => `/onchain/networks/solana/tokens/${m[1]}/pools`],
  [/^\/api\/token\/([1-9A-HJ-NP-Za-km-z]{32,44})\/top_holders$/, (m) => `/onchain/networks/solana/tokens/${m[1]}/top_holders`],
  [/^\/api\/token\/([1-9A-HJ-NP-Za-km-z]{32,44})\/info$/, (m) => `/onchain/networks/solana/tokens/${m[1]}/info`],
  [/^\/api\/pools\/([1-9A-HJ-NP-Za-km-z]{32,44})\/trades$/, (m) => `/onchain/networks/solana/pools/${m[1]}/trades`],
];

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url, "http://localhost");
  if (req.method === "GET" && url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, keyConfigured: Boolean(API_KEY) }));
    return;
  }

  if (req.method !== "GET") {
    res.writeHead(405, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "method not allowed" }));
    return;
  }

  let upstreamPath = null;
  for (const [re, build] of ROUTES) {
    const m = url.pathname.match(re);
    if (m) { upstreamPath = build(m); break; }
  }
  if (!upstreamPath) {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
    return;
  }
  if (!API_KEY) {
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "proxy has no COINGECKO_API_KEY configured" }));
    return;
  }

  try {
    const upstream = await fetch(`${UPSTREAM}${upstreamPath}${url.search}`, {
      headers: { "x-cg-pro-api-key": API_KEY, Accept: "application/json" },
    });
    const body = await upstream.text();
    res.writeHead(upstream.status, { "Content-Type": "application/json" });
    res.end(body);
  } catch (e) {
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "upstream failed", detail: String(e.message || e) }));
  }
});

server.listen(PORT, () => {
  console.log(`coingecko proxy listening on :${PORT} (key configured: ${Boolean(API_KEY)})`);
});
