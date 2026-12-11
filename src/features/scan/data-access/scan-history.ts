// Recent-scan history, persisted in MMKV (already a template dependency).
// Stores the last 10 scanned addresses with their verdict, newest first.
import { createMMKV } from 'react-native-mmkv'

import type { VerdictLevel } from '@/features/scan/data-access/coingecko'

export interface RecentScan {
  address: string
  symbol: string;
  name: string;
  verdict: VerdictLevel;
  scannedAt: string;
}

const storage = createMMKV({ id: 'seeker-scan-history' })
const KEY = 'recent-scans-v1'
const MAX_ITEMS = 10

export function getRecentScans(): RecentScan[] {
  try {
    const raw = storage.getString(KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as RecentScan[]) : []
  } catch {
    return []
  }
}

export function addRecentScan(scan: RecentScan): RecentScan[] {
  const next = [scan, ...getRecentScans().filter((s) => s.address !== scan.address)].slice(0, MAX_ITEMS)
  storage.set(KEY, JSON.stringify(next))
  return next
}

export function clearRecentScans(): void {
  storage.remove(KEY)
}
