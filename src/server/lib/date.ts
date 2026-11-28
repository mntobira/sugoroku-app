/** 日本時間の日付ユーティリティ（Workers は UTC で動くため JST 固定で扱う） */
const JST = 9 * 60 * 60 * 1000

export function jstDateKey(d: Date = new Date()): string {
  return new Date(d.getTime() + JST).toISOString().slice(0, 10)
}

export function todayKey(): string {
  return jstDateKey()
}

export function keyToDate(key: string): Date {
  // getUTC* が JST の年月日を返すようにする
  return new Date(`${key}T00:00:00Z`)
}

export function shiftKey(key: string, days: number): string {
  return jstDateKey(new Date(keyToDate(key).getTime() + days * 86400000))
}

export function shiftDays(days: number, from: Date = new Date()): string {
  return jstDateKey(new Date(from.getTime() + days * 86400000))
}

export function weekdayOf(key: string): number {
  // 0=日 … 6=土
  return keyToDate(key).getUTCDay()
}

export function startOfWeekKey(key: string = todayKey()): string {
  const dow = weekdayOf(key)
  return shiftKey(key, -((dow + 6) % 7))
}

export function lastNDays(n: number, endKey: string = todayKey()): string[] {
  return Array.from({ length: n }, (_, i) => shiftKey(endKey, -(n - 1 - i)))
}

export function jstHour(): number {
  return new Date(Date.now() + JST).getUTCHours()
}

export function formatJaDate(key: string): string {
  const d = keyToDate(key)
  const w = ['日', '月', '火', '水', '木', '金', '土'][d.getUTCDay()]
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${w}）`
}
