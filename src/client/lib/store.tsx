import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'
import type { Bootstrap } from './types'

export type Role = 'student' | 'teacher'

type Store = {
  data: Bootstrap | null
  loading: boolean
  error: string | null
  role: Role
  setRole: (r: Role) => void
  studentId: string
  setStudentId: (id: string) => void
  refresh: () => Promise<void>
  me: Bootstrap['students'][number] | null
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Bootstrap | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [role, setRole] = useState<Role>('student')
  const [studentId, setStudentId] = useState('u_hiramatsu')

  const refresh = useCallback(async () => {
    try {
      const d = await api.bootstrap()
      setData(d)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '読み込みに失敗しました')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const me = data?.students.find((s) => s.id === studentId) ?? data?.students[0] ?? null

  return (
    <Ctx.Provider value={{ data, loading, error, role, setRole, studentId, setStudentId, refresh, me }}>
      {children}
    </Ctx.Provider>
  )
}

export function useStore(): Store {
  const v = useContext(Ctx)
  if (!v) throw new Error('StoreProvider missing')
  return v
}

/** bootstrap 済みの画面で使う（non-null を保証） */
export function useData(): Bootstrap {
  const { data } = useStore()
  if (!data) throw new Error('data not ready')
  return data
}
