export type D1Result<T = unknown> = {
  results: T[]
  success: boolean
  meta: { last_row_id?: number; changes?: number; duration?: number }
}

export type D1PreparedStatement = {
  bind(...values: unknown[]): D1PreparedStatement
  first<T = unknown>(colName?: string): Promise<T | null>
  all<T = unknown>(): Promise<D1Result<T>>
  run<T = unknown>(): Promise<D1Result<T>>
}

export type D1Database = {
  prepare(query: string): D1PreparedStatement
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>
  exec(query: string): Promise<{ count: number; duration: number }>
}

export type Bindings = {
  DB: D1Database
  ASSETS?: { fetch(req: Request): Promise<Response> }
}

export type Env = { Bindings: Bindings }
