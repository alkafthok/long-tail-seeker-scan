// Verdict + token detail cards for a completed scan.
// Every data card carries the CoinGecko attribution.
import { useState } from 'react'
import { ActivityIndicator, Image, Text, View } from 'react-native'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Button } from 'heroui-native/button'

import type { TokenScan } from '@/features/scan/data-access/coingecko'
import { computeVerdict, VERDICT_COLOR, VERDICT_LABEL } from '@/features/scan/data-access/verdict'
import { executeWalletSignMessage } from '@/features/wallet/util/execute-wallet-sign-message'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

function fmtUsd(n: number | null): string {
  if (n === null || n === undefined) return '—'
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`
  if (n >= 1) return `$${n.toFixed(2)}`
  return `$${n.toFixed(6)}`
}

function fmtPct(n: number | null): string {
  if (n === null || n === undefined) return '—'
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`
}

function timeAgo(iso: string | null): string {
  if (!iso) return 'unknown'
  const ms = Date.now() - new Date(iso).getTime()
  if (ms < 0) return 'just now'
  const mins = Math.floor(ms / 60000)
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <Text className="text-sm font-bold text-neutral-900 dark:text-neutral-100">{title}</Text>
      {children}
    </View>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between gap-3">
      <Text className="text-sm text-neutral-500 dark:text-neutral-400">{label}</Text>
      <Text className="flex-1 text-right text-sm font-medium text-neutral-900 dark:text-neutral-100">{value}</Text>
    </View>
  )
}

export function ScanResult({ scan }: { scan: TokenScan }) {
  const verdict = computeVerdict(scan)
  const color = VERDICT_COLOR[verdict.level]
  const wallet = useMobileWallet()
  const [signing, setSigning] = useState(false)
  const [signed, setSigned] = useState<string | null>(null)
  const [signError, setSignError] = useState<string | null>(null)

  const sells = scan.trades.filter((t) => t.kind === 'sell').length
  const sellPct = scan.trades.length > 0 ? Math.round((sells / scan.trades.length) * 100) : null

  async function handleSign() {
    setSigning(true)
    setSignError(null)
    try {
      const text =
        `Seeker Scan: I checked ${scan.symbol} (${scan.address}) — ` +
        `verdict ${VERDICT_LABEL[verdict.level]} — ${new Date().toISOString()}`
      const payload = await executeWalletSignMessage({ text, signMessages: wallet.signMessages })
      setSigned(payload)
    } catch (e) {
      setSignError(e instanceof Error ? e.message : 'Signing failed.')
    } finally {
      setSigning(false)
    }
  }

  return (
    <View className="gap-4">
      {/* Verdict banner */}
      <View className="gap-2 rounded-2xl p-4" style={{ backgroundColor: `${color}22`, borderWidth: 1, borderColor: color }}>
        <Text className="text-2xl font-black" style={{ color }}>
          {VERDICT_LABEL[verdict.level]}
        </Text>
        {verdict.reasons.map((r) => (
          <Text key={r} className="text-sm text-neutral-900 dark:text-neutral-100">
            • {r}
          </Text>
        ))}
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">
          Verdict rules are transparent — see README. This is not financial advice.
        </Text>
      </View>

      {/* Token header */}
      <Card title="Token">
        <View className="flex-row items-center gap-3">
          {scan.imageUrl ? (
            <Image source={{ uri: scan.imageUrl }} style={{ width: 44, height: 44, borderRadius: 22 }} />
          ) : null}
          <View className="flex-1">
            <Text className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
              {scan.name} ({scan.symbol})
            </Text>
            <Text className="text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
              {scan.address}
            </Text>
          </View>
        </View>
        <Row label="Price" value={fmtUsd(scan.priceUsd)} />
        <Row label="Market cap" value={fmtUsd(scan.marketCapUsd)} />
        <Row label="FDV" value={fmtUsd(scan.fdvUsd)} />
        <Row label="24h volume" value={fmtUsd(scan.volume24hUsd)} />
        <Row label="24h change" value={fmtPct(scan.priceChange24hPct)} />
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">Data: CoinGecko</Text>
      </Card>

      {/* Security */}
      <Card title="Security — mint & freeze authority">
        <Row
          label="Mint authority"
          value={scan.mintAuthorityUnknown ? 'Could not verify' : (scan.mintAuthority ?? 'Revoked ✓')}
        />
        <Row
          label="Freeze authority"
          value={scan.mintAuthorityUnknown ? 'Could not verify' : (scan.freezeAuthority ?? 'Revoked ✓')}
        />
        {scan.mintAuthority ? (
          <Text className="text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
            Mint authority: {scan.mintAuthority}
          </Text>
        ) : null}
        {scan.freezeAuthority ? (
          <Text className="text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
            Freeze authority: {scan.freezeAuthority}
          </Text>
        ) : null}
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">
          Authorities read live from Solana. Data: CoinGecko + Solana RPC.
        </Text>
      </Card>

      {/* Pools */}
      <Card title="Top pools — liquidity & age">
        {scan.pools.length === 0 ? (
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">No pools found for this token.</Text>
        ) : (
          scan.pools.map((p) => (
            <View key={p.address} className="gap-1 border-b border-neutral-200 pb-2 dark:border-neutral-800">
              <Row label={p.name || p.address.slice(0, 8)} value={fmtUsd(p.liquidityUsd)} />
              <Row label="DEX" value={p.dex || '—'} />
              <Row label="Pool age" value={timeAgo(p.createdAt)} />
            </View>
          ))
        )}
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">Data: CoinGecko</Text>
      </Card>

      {/* Trades */}
      <Card title="Recent trades — sell pressure">
        {scan.trades.length === 0 ? (
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">No recent trades found.</Text>
        ) : (
          <>
            <Row label="Trades checked" value={String(scan.trades.length)} />
            <Row label="Sells" value={sellPct === null ? '—' : `${sells} (${sellPct}%)`} />
            <Row label="Buys" value={`${scan.trades.length - sells} (${100 - (sellPct ?? 0)}%)`} />
          </>
        )}
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">Data: CoinGecko</Text>
      </Card>

      {/* Holders */}
      <Card title="Top holders — concentration">
        {scan.holders === null ? (
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">
            Holder data needs the CoinGecko Analyst key via the proxy server (see README). The verdict above
            was computed without it.
          </Text>
        ) : (
          <>
            <Row
              label="Top 10 holders own"
              value={scan.holdersTop10Pct === null ? '—' : `${scan.holdersTop10Pct.toFixed(1)}%`}
            />
            {scan.holders.slice(0, 5).map((h) => (
              <Row key={h.address} label={`${h.address.slice(0, 6)}…${h.address.slice(-4)}`} value={`${h.pct.toFixed(2)}%`} />
            ))}
          </>
        )}
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">Data: CoinGecko</Text>
      </Card>

      {/* Wallet verify */}
      <Card title="Verify with your wallet">
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          Connect your wallet and sign a message to prove you ran this check. No transaction, no
          funds move — signing only.
        </Text>
        {wallet.account ? (
          <>
            <Text className="text-sm text-neutral-900 dark:text-neutral-100" numberOfLines={1}>
              Connected: {wallet.account.address.slice(0, 6)}…{wallet.account.address.slice(-4)}
            </Text>
            <Button onPress={() => void handleSign()} isDisabled={signing}>
              {signing ? <ActivityIndicator /> : 'Sign verification'}
            </Button>
            {signed ? (
              <Text className="text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={2}>
                Signed: {signed.slice(0, 80)}…
              </Text>
            ) : null}
            {signError ? <Text className="text-sm text-red-600">{signError}</Text> : null}
          </>
        ) : (
          <WalletUiConnectButton connect={wallet.connect} size="lg">
            Connect Wallet
          </WalletUiConnectButton>
        )}
      </Card>

      <Text className="text-center text-xs text-neutral-500 dark:text-neutral-400">
        Data: CoinGecko • Fetched {new Date(scan.fetchedAt).toLocaleTimeString()} • Source:{' '}
        {scan.source === 'proxy' ? 'CoinGecko Pro API via proxy' : 'CoinGecko public APIs (no key)'}
      </Text>
    </View>
  )
}
