# CoinGecko proxy for Seeker Scan

The app needs CoinGecko **onchain** data (token, pools, top holders, info,
trades). Those endpoints require a CoinGecko API key — and a key must never
ship inside the APK or the repo. This tiny zero-dependency Node server holds
the key **server-side**: the app calls the proxy, the proxy adds the key and
forwards the request to `pro-api.coingecko.com`.

## Run

```bash
COINGECKO_API_KEY=your_analyst_key node server.mjs
# PORT env, default 3000
```

## Deploy

Any free Node host works (Render, Fly.io, Railway). Set the environment
variable `COINGECKO_API_KEY` to the CoinGecko Analyst key, deploy, then set
the app's `EXPO_PUBLIC_COINGECKO_PROXY_URL` to the proxy URL
(e.g. `https://your-proxy.onrender.com`).

## Endpoints

| App call | Upstream |
| --- | --- |
| `GET /api/token/:address` | `onchain/networks/solana/tokens/:address` |
| `GET /api/token/:address/pools` | `onchain/networks/solana/tokens/:address/pools` |
| `GET /api/token/:address/top_holders` | `onchain/networks/solana/tokens/:address/top_holders` |
| `GET /api/token/:address/info` | `onchain/networks/solana/tokens/:address/info` |
| `GET /api/pools/:pool/trades` | `onchain/networks/solana/pools/:pool/trades` |
| `GET /health` | `{ ok, keyConfigured }` |

Only these Solana onchain paths are proxied — no arbitrary forwarding.
Without `COINGECKO_API_KEY` the API routes answer 503 and the app falls
back to its keyless mode (CoinGecko Demo API + GeckoTerminal + Solana RPC).

## Security notes

- Never commit a key. `.env` files are git-ignored; use `.env.example` (no
  real keys) as the template.
- The proxy never logs the key and never returns it to callers.
