# Seeker Scan — Scan before you buy

A native Android app for the [Long Tail hackathon](https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data)
(CoinGecko API × Superteam, Seeker Mobile Apps track).

Paste a Solana token address and get a plain-language verdict — **Safe / Caution /
Risky** — from CoinGecko market data, with the numbers behind it. Then connect your
wallet and sign a message to prove you ran the check. The app scans — it does not
trade. No swap, no transaction, no funds move.

## Download the APK

**[Download Seeker Scan v0.1.0 (APK, ~137 MB)](https://github.com/alkafthok/long-tail-seeker-scan/releases/download/v0.1.0/app-release.apk)**

Install on any Android phone (Seeker or regular Android): allow install from
unknown sources, open the APK, then paste a token address to scan. No Seeker
device needed for the demo — wallet connect/sign works with the Fake Wallet.

## What it checks

| Signal | Source |
| --- | --- |
| Price, market cap, FDV, 24h volume & change | CoinGecko |
| Token name, symbol, image, supply | CoinGecko (GeckoTerminal) |
| Mint & freeze authority (revoked = good) | Solana RPC, live mint account |
| Top pools: liquidity, age, DEX | CoinGecko (GeckoTerminal) |
| Recent trades: buy/sell split, sell pressure | CoinGecko (GeckoTerminal) |
| Top holders & concentration | CoinGecko Pro API via proxy (see below) |

## Verdict rules (transparent)

- **Risky** if: mint authority still set (supply can be inflated) · top-pool
  liquidity under $10,000 · top pool under 24h old with under $100k liquidity.
- **Caution** if: freeze authority still set · top 10 holders own over 50% ·
  sells over 70% of recent trades · price down over 20% in 24h.
- **Safe** otherwise: authorities revoked, pools liquid, trading balanced.

Every rule cites the exact number shown in the app. The verdict is a risk
signal, not financial advice.

## How CoinGecko API is used

CoinGecko data is at the core of the product: every number on the result screen
comes from CoinGecko, and every card is attributed with "Data: CoinGecko".

CoinGecko's **onchain** endpoints require an API key, so the app has two modes:

- **Proxy mode (full data).** Set `EXPO_PUBLIC_COINGECKO_PROXY_URL` to your
  deployed proxy (see [`proxy/`](proxy/)). The proxy holds your CoinGecko
  Analyst key server-side and forwards to `pro-api.coingecko.com` onchain
  endpoints (token, pools, top holders, info, trades). The key never ships in
  the APK or the repo.
- **Keyless mode (default).** With no proxy configured, the app uses CoinGecko
  public APIs that need no key: the Demo API (`simple/token_price`) and
  GeckoTerminal — CoinGecko's onchain data brand — for token, pools and trades,
  plus Solana RPC for mint/freeze authority. Everything works except top
  holders, which the app honestly reports as unavailable without the key.

## How Solana Mobile is used

- Built from the official Solana Mobile Expo template (`expo-kit-wallet`).
- **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit`): connect your
  wallet and sign a verification message ("Seeker Scan: I checked …") after a
  scan. Signing only — no transaction is ever built or sent.
- Works on devnet or mainnet; the demo uses the Fake Wallet on any Android
  device or emulator (no Seeker device needed).

## Setup

```bash
npm install
cp .env.example .env   # optional: set EXPO_PUBLIC_COINGECKO_PROXY_URL
npm start              # Expo dev server
npm run android:build  # prebuild Android (needs Android SDK locally)
```

The APK is built in the cloud by GitHub Actions (`.github/workflows/build-apk.yml`):
every push to `main` runs `expo prebuild` + Gradle `assembleRelease` and uploads
the APK as an artifact. Download it from the Actions run, or from the
[latest release](https://github.com/alkafthok/long-tail-seeker-scan/releases/latest).

## Proxy server

See [`proxy/README.md`](proxy/README.md). Zero-dependency Node server. Deploy to
any free Node host, set `COINGECKO_API_KEY` there, point the app at it. The key
never leaves the server.

## Demo

See [`DEMO-SCRIPT.md`](DEMO-SCRIPT.md) for the ≤3-minute video shot list
(wallet flow with Fake Wallet on a real Android device).

## Attribution

Market data: [CoinGecko](https://www.coingecko.com/en/api). CoinGecko is a
trademark of CoinGecko. This project is not affiliated with or endorsed by
CoinGecko, Solana Mobile, or Superteam.
