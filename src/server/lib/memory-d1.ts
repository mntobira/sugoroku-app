import type { D1Database, D1PreparedStatement, D1Result } from '../types'

type Row = Record<string, any>
const tables = new Map<string, Row[]>()
const tableColumns = new Map<string, string[]>()
const result = <T>(rows: T[] = []): D1Result<T> => ({ results: rows, success: true, meta: {} })

function normalize(sql: string) { return sql.replace(/\s+/g, ' ').trim() }
function tableOf(sql: string): string {
  return (sql.match(/(?:FROM|INTO|UPDATE|TABLE(?: IF NOT EXISTS)?)\s+([\w]+)/i)?.[1] ?? '').toLowerCase()
}
function conditions(sql: string, args: unknown[], rows: Row[]) {
  const where = sql.match(/\bWHERE\b(.+?)(?:\s+ORDER BY|\s+LIMIT|$)/i)?.[1]
  if (!where) return rows
  const parts = where.split(/\s+AND\s+/i).map((x) => x.trim())
  let i = 0
  return rows.filter((row) => parts.every((part) => {
    const m = part.match(/^([\w]+)\s*(=|>=|<=|>|<|LIKE)\s*(\?|\d+|'[^']*')/i)
    if (!m) return true
    const value = m[3] === '?' ? args[i++] : m[3].replace(/^'|'$/g, '')
    const actual = row[m[1]]
    if (m[2].toUpperCase() === 'LIKE') return String(actual ?? '').includes(String(value).replace(/%/g, ''))
    if (m[2] === '=') return String(actual ?? '') === String(value ?? '')
    const left = String(actual ?? '')
    const right = String(value ?? '')
    return m[2] === '>=' ? left >= right : m[2] === '<=' ? left <= right : m[2] === '>' ? left > right : left < right
  }))
}

function execute(sqlRaw: string, args: unknown[]): Row[] {
  const sql = normalize(sqlRaw)
  const table = tableOf(sql)
  if (!table) return []
  if (/^CREATE TABLE/i.test(sql)) { if (!tables.has(table)) tables.set(table, []); return [] }
  if (/^CREATE INDEX/i.test(sql)) return []
  if (/^INSERT/i.test(sql)) {
    const columns = sql.match(/\(([^)]+)\)\s+VALUES/i)?.[1]?.split(',').map((x) => x.trim()) ?? []
    const row: Row = Object.fromEntries(columns.map((c, i) => [c, args[i] ?? null]))
    const rows = tables.get(table) ?? []
    const key = row.id != null ? 'id' : columns[0]
    const index = key ? rows.findIndex((r) => r[key] === row[key]) : -1
    if (index >= 0 && /REPLACE/i.test(sql)) rows[index] = row
    else rows.push(row)
    tables.set(table, rows)
    return []
  }
  if (/^UPDATE/i.test(sql)) {
    const rows = tables.get(table) ?? []
    const set = sql.match(/\bSET\s+(.+?)\s+WHERE\s+/i)?.[1]?.split(',').map((x) => x.trim()) ?? []
    const where = sql.match(/\bWHERE\s+([\w]+)\s*=\s*\?/i)?.[1]
    const whereValue = args[set.length]
    rows.filter((r) => !where || String(r[where]) === String(whereValue)).forEach((r) => set.forEach((s, i) => { const k = s.split('=')[0].trim(); r[k] = args[i] }))
    return []
  }
  if (/^DELETE/i.test(sql)) { tables.set(table, (tables.get(table) ?? []).filter((r) => !conditions(sql, args, [r]).length)); return [] }
  if (/^SELECT/i.test(sql)) {
    let rows = conditions(sql, args, [...(tables.get(table) ?? [])])
    const order = sql.match(/ORDER BY\s+([\w]+)(?:\s+(ASC|DESC))?/i)
    if (order) rows.sort((a, b) => { const av = a[order[1]], bv = b[order[1]]; const n = av > bv ? 1 : av < bv ? -1 : 0; return order[2]?.toUpperCase() === 'DESC' ? -n : n })
    const limit = sql.match(/LIMIT\s+(\d+)/i); if (limit) rows = rows.slice(0, Number(limit[1]))
    return rows
  }
  return []
}

export function getFallbackMemoryD1(): D1Database {
  return {
    prepare(sql: string): D1PreparedStatement {
      let args: unknown[] = []
      return {
        bind(...values: unknown[]) { args = values; return this },
        async first<T>() { return (execute(sql, args)[0] as T) ?? null },
        async all<T>() { return result(execute(sql, args) as T[]) },
        async run<T>() { execute(sql, args); return result<T>([]) },
      }
    },
    async batch(statements) { for (const statement of statements) await statement.run(); return statements.map(() => result()) },
    async exec(sql) { execute(sql, []); return { count: 0, duration: 0 } },
  }
}
