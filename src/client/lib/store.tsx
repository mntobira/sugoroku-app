import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'
import type { Bootstrap, FirebaseBridgeConfig, TeacherAccount } from './types'
import {
  loadSavedSession,
  saveSession,
  clearSavedSession,
  loadLocalFirebaseConfig,
  saveLocalFirebaseConfig,
  type AccountSession,
} from './firebase'

export type Role = 'student' | 'teacher'

type Store = {
  data: Bootstrap | null
  loading: boolean
  error: string | null
  role: Role
  setRole: (r: Role) => void
  studentId: string
  setStudentId: (id: string) => void
  teacherId: string
  setTeacherId: (id: string) => void
  session: AccountSession | null
  signInAs: (s: Partial<AccountSession> & { accountId: string; role: Role }) => void
  signOut: () => void
  accountModalOpen: boolean
  setAccountModalOpen: (open: boolean) => void
  firebaseModalOpen: boolean
  setFirebaseModalOpen: (open: boolean) => void
  firebaseCfg: FirebaseBridgeConfig | null
  updateFirebaseCfg: (cfg: FirebaseBridgeConfig | null) => Promise<void>
  refresh: () => Promise<void>
  me: Bootstrap['students'][number] | null
  currentTeacher: TeacherAccount | null
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Bootstrap | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const initialSession = typeof window !== 'undefined' ? loadSavedSession() : null
  const [session, setSession] = useState<AccountSession | null>(initialSession)
  const [role, setRoleState] = useState<Role>(initialSession?.role ?? 'student')
  const [studentId, setStudentIdState] = useState<string>(
    initialSession?.role === 'student' ? initialSession.accountId : 'u_hiramatsu',
  )
  const [teacherId, setTeacherIdState] = useState<string>(
    initialSession?.teacherId ?? (initialSession?.role === 'teacher' ? initialSession.accountId : 'u_nishiyama'),
  )

  const [accountModalOpen, setAccountModalOpen] = useState(false)
  const [firebaseModalOpen, setFirebaseModalOpen] = useState(false)
  const [firebaseCfg, setFirebaseCfg] = useState<FirebaseBridgeConfig | null>(() =>
    typeof window !== 'undefined' ? loadLocalFirebaseConfig() : null,
  )

  const refresh = useCallback(async () => {
    try {
      const d = await api.bootstrap()
      setData(d)
      if (!loadLocalFirebaseConfig() && d.firebaseConfig?.projectId) {
        setFirebaseCfg(d.firebaseConfig)
      }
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

  const persist = useCallback((next: AccountSession) => {
    setSession(next)
    saveSession(next)
  }, [])

  const setRole = useCallback(
    (r: Role) => {
      setRoleState(r)
      const next: AccountSession = {
        accountId: r === 'student' ? studentId : teacherId,
        role: r,
        teacherId,
        authProvider: session?.authProvider ?? 'demo',
        email: session?.email,
        firebaseUid: session?.firebaseUid,
      }
      persist(next)
    },
    [studentId, teacherId, session, persist],
  )

  const setStudentId = useCallback(
    (id: string) => {
      setStudentIdState(id)
      setRoleState('student')
      persist({
        accountId: id,
        role: 'student',
        teacherId,
        authProvider: session?.authProvider ?? 'demo',
      })
    },
    [teacherId, session, persist],
  )

  const setTeacherId = useCallback(
    (id: string) => {
      setTeacherIdState(id)
      setRoleState('teacher')
      persist({
        accountId: id,
        role: 'teacher',
        teacherId: id,
        authProvider: session?.authProvider ?? 'demo',
      })
    },
    [session, persist],
  )

  const signInAs = useCallback(
    (s: Partial<AccountSession> & { accountId: string; role: Role }) => {
      const nextTeacher = s.role === 'teacher' ? s.accountId : s.teacherId ?? teacherId
      if (s.role === 'student') setStudentIdState(s.accountId)
      else setTeacherIdState(s.accountId)
      setRoleState(s.role)
      persist({
        accountId: s.accountId,
        role: s.role,
        teacherId: nextTeacher,
        authProvider: s.authProvider ?? 'email',
        firebaseUid: s.firebaseUid,
        email: s.email,
      })
    },
    [teacherId, persist],
  )

  const signOut = useCallback(() => {
    clearSavedSession()
    setSession(null)
    setAccountModalOpen(true)
  }, [])

  const updateFirebaseCfg = useCallback(
    async (cfg: FirebaseBridgeConfig | null) => {
      setFirebaseCfg(cfg)
      saveLocalFirebaseConfig(cfg)
      if (cfg) {
        await api.saveFirebaseConfig(cfg).catch(() => {})
      }
    },
    [],
  )

  const me = data?.students.find((s) => s.id === studentId) ?? data?.students[0] ?? null
  const currentTeacher =
    data?.teachers.find((t) => t.id === teacherId) ?? data?.teachers[0] ?? data?.teacher ?? null

  return (
    <Ctx.Provider
      value={{
        data,
        loading,
        error,
        role,
        setRole,
        studentId,
        setStudentId,
        teacherId,
        setTeacherId,
        session,
        signInAs,
        signOut,
        accountModalOpen,
        setAccountModalOpen,
        firebaseModalOpen,
        setFirebaseModalOpen,
        firebaseCfg,
        updateFirebaseCfg,
        refresh,
        me,
        currentTeacher,
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

export function useStore(): Store {
  const v = useContext(Ctx)
  if (!v) throw new Error('StoreProvider missing')
  return v
}

export function useData(): Bootstrap {
  const { data } = useStore()
  if (!data) throw new Error('data not ready')
  return data
}
