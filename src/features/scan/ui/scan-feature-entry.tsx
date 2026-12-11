// Seeker Scan — home screen.
// Paste a Solana token address (long-press to paste) or tap an example,
// then get a plain-language Safe / Caution / Risky verdict from CoinGecko
// market data. QR camera scanning is planned once the expo-camera package
// is installed (see DESIGN.md); the brief is fully covered by paste +
// examples — the listing says the ideas are prompts, not requirements.
import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native'
import { Button } from 'heroui-native/button'

import { fetchTokenScan, validateTokenAddress, type TokenScan } from '@/features/scan/data-access/coingecko'
import { addRecentScan, getRecentScans, type RecentScan } from '@/features/scan/data-access/scan-history'
import { computeVerdict, VERDICT_COLOR, VERDICT_LABEL } from '@/features/scan/data-access/verdict'
import { ScanResult } from '@/features/scan/ui/scan-result'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'

const EXAMPLES = [
  { label: 'BONK', address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'USDC', address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
  { label: 'SOL (wrapped)', address: 'So11111111111111111111111111111111111111112' },
]

const PROXY_URL = process.env.EXPO_PUBLIC_COINGECKO_PROXY_URL || undefined

export function ScanFeatureEntry() {
  const [address, setAddress] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [scan, setScan] = useState<TokenScan | null>(null)
  const [history, setHistory] = useState<RecentScan[]>([])

  useEffect(() => {
    setHistory(getRecentScans())
  }, [])

  const runScan = useCallback(async (addr: string) => {
    const clean = addr.trim()
    if (!validateTokenAddress(clean)) {
      setError('That does not look like a Solana token address (Base58, 32–44 chars).')
      return
    }
    setLoading(true)
    setError(null)
    setScan(null)
    try {
      const result = await fetchTokenScan(clean, { proxyUrl: PROXY_URL })
      setScan(result)
      setHistory(
        addRecentScan({
          address: result.address,
          symbol: result.symbol,
          name: result.name,
          verdict: computeVerdict(result).level,
          scannedAt: new Date().toISOString(),
        }),
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Scan failed. Try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  return (
    <ShellUiPage>
      <View className="gap-1">
        <Text className="text-2xl font-black text-neutral-900 dark:text-neutral-100">Scan before you buy</Text>
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          Paste a Solana token address. CoinGecko data returns a plain-language verdict — Safe,
          Caution or Risky — with the numbers behind it.
        </Text>
      </View>

      <View className="gap-3">
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          className="rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-base text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
          onChangeText={(t) => {
            setAddress(t)
            setError(null)
          }}
          placeholder="Token address… (long-press to paste)"
          placeholderTextColor="#9CA3AF"
          value={address}
        />
        <Button isDisabled={loading || !address.trim()} onPress={() => void runScan(address)}>
          {loading ? <ActivityIndicator /> : 'Scan token'}
        </Button>
        {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
      </View>

      <View className="gap-2">
        <Text className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Try an example</Text>
        <View className="flex-row flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <Pressable
              key={ex.label}
              className="rounded-full border border-neutral-300 px-4 py-2 dark:border-neutral-700"
              onPress={() => {
                setAddress(ex.address)
                void runScan(ex.address)
              }}
            >
              <Text className="text-sm font-medium text-neutral-900 dark:text-neutral-100">{ex.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">
          QR camera scanning arrives once the expo-camera package is installed. Paste works fully
          today — long-press the field to paste an address.
        </Text>
      </View>

      {scan ? <ScanResult scan={scan} /> : null}

      {history.length > 0 && !scan ? (
        <View className="gap-2">
          <Text className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Recent scans</Text>
          {history.map((h) => (
            <Pressable
              key={h.address}
              className="flex-row items-center justify-between rounded-2xl border border-neutral-200 p-3 dark:border-neutral-800"
              onPress={() => {
                setAddress(h.address)
                void runScan(h.address)
              }}
            >
              <View>
                <Text className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                  {h.name} ({h.symbol})
                </Text>
                <Text className="text-xs text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
                  {h.address}
                </Text>
              </View>
              <Text className="text-sm font-bold" style={{ color: VERDICT_COLOR[h.verdict] }}>
                {VERDICT_LABEL[h.verdict]}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Text className="text-center text-xs text-neutral-500 dark:text-neutral-400">
        Data: CoinGecko • This app scans — it does not trade. No swap, no transaction.
      </Text>
    </ShellUiPage>
  )
}
