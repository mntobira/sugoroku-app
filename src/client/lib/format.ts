export const WEEK_JA = ['日', '月', '火', '水', '木', '金', '土']

/** JST基準の日付キー → getUTC* がそのままJSTの年月日を返す Date */
export function parseKey(key: string): Date {
  return new Date(`${key}T00:00:00Z`)
}

export function md(key: string): string {
  const d = parseKey(key)
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`
}

export function mdw(key: string): string {
  const d = parseKey(key)
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${WEEK_JA[d.getUTCDay()]}）`
}

export function hhmm(ts: number): string {
  const d = new Date(ts + 9 * 3600 * 1000)
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}

export function relativeTime(ts: number): string {
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'たった今'
  if (min < 60) return `${min}分前`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}時間前`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d}日前`
  const dt = new Date(ts + 9 * 3600 * 1000)
  return `${dt.getUTCMonth() + 1}/${dt.getUTCDate()}`
}

export function dueLabel(ts: number): string {
  const d = new Date(ts + 9 * 3600 * 1000)
  const days = Math.ceil((ts - Date.now()) / 86400000)
  const base = `${d.getUTCMonth() + 1}/${d.getUTCDate()}`
  if (days < 0) return `${base}（期限超過）`
  if (days === 0) return `${base}（今日まで）`
  return `${base}（あと${days}日）`
}

/** 分 → 「1時間20分」 */
export function duration(min: number): string {
  if (min < 60) return `${min}分`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}時間${m}分` : `${h}時間`
}

export function pct(v: number): string {
  return `${Math.round(v * 100)}%`
}

export function initial(name: string): string {
  const n = name.replace(/\s/g, '')
  return n.slice(0, 1)
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

export const SKILL_JA: Record<string, string> = {
  vocab: '語彙',
  reading: 'リーディング',
  listening: 'リスニング',
  writing: 'ライティング',
  speaking: 'スピーキング',
}

export const SKILL_COLOR: Record<string, string> = {
  vocab: '#B8894A',
  reading: '#2F6D5A',
  listening: '#3A5C8C',
  writing: '#9A4A6B',
  speaking: '#8A6A3A',
}

export const STATUS_JA: Record<string, string> = {
  todo: '未着手',
  active: '学習中',
  pending: '承認待ち',
  done: '完了',
}

export const ALERT_JA: Record<string, string> = {
  danger: '要注意',
  warn: '確認',
  info: '承認待ち',
  ok: '順調',
}

export function weekBuckets(series: { date: string; minutes: number }[]) {
  return series
}
