# Demo video script — Seeker Scan (≤ 3 minutes)

Record on a real Android phone (Oppo A18) with the Fake Wallet installed.
Speak plainly; show the screen, don't just describe it.

## Shot list

### 0:00–0:20 — Hook
- Phone on home screen, open Seeker Scan.
- Say: "Seeker Scan — scan before you buy. Paste any Solana token address,
  get a plain-language verdict from CoinGecko data."

### 0:20–1:20 — Scan a token (BONK example)
- Tap the BONK example chip (or paste `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263`).
- Show the loading state, then the result screen. Walk through it:
  - Verdict banner (SAFE) and the reasons listed under it.
  - Token card: price, market cap, 24h change. Point at "Data: CoinGecko".
  - Security card: mint authority revoked, freeze authority revoked.
  - Pools card: top pool liquidity and age.
  - Trades card: buy/sell split.
  - Holders card: note it says holder data needs the proxy key (honest gap).
- Say: "Every number comes from CoinGecko, and the rules behind the verdict
  are in the README."

### 1:20–2:00 — Scan a second token (USDC example)
- Go back, tap the USDC example.
- Show the RISKY verdict and read the reasons out loud: mint and freeze
  authorities still set. Explain: "For a stablecoin that's by design — the
  app shows you who holds the authority, so you can judge."

### 2:00–2:45 — Wallet flow
- On a result screen, tap "Connect Wallet".
- Fake Wallet opens — approve the connection.
- Tap "Sign verification", approve the sign in Fake Wallet.
- Show the signed payload confirmation on screen.
- Say: "Connect and sign through Mobile Wallet Adapter. No transaction, no
  funds move — signing only."

### 2:45–3:00 — Close
- Show the Recent scans list (both scans saved).
- Say: "Seeker Scan. Built for the Long Tail hackathon — CoinGecko API at its
  core, Solana Mobile wallet flow, native Android."

## Recording tips
- Record in portrait, phone brightness up, no notifications showing.
- Keep the Fake Wallet installed and set as the active wallet before recording.
- If a scan is slow (public APIs rate-limit), wait — don't cut mid-load; the
  loading state is part of the demo.
- Upload to YouTube / Loom / X as unlisted-or-public and link it in the
  Superteam Earn submission.
