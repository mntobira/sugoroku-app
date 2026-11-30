import type { Bootstrap, FirebaseBridgeConfig, Question, Unit } from './types'

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    let msg = text
    try {
      const parsed = JSON.parse(text)
      if (parsed?.error) msg = parsed.error
    } catch {
      /* ignore */
    }
    throw new Error(msg.slice(0, 140) || `${res.status}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  bootstrap: () => req<Bootstrap>('/api/bootstrap'),

  createAccount: (body: {
    rosterName: string
    displayName?: string
    email?: string
    role?: 'student' | 'staff' | 'owner'
    grade?: '2級' | '準2級'
    tone?: string
    inviteCode?: string
    uid?: string
  }) => req<{ ok: boolean; id: string; role: string }>('/api/accounts', {
    method: 'POST',
    body: JSON.stringify(body),
  }),

  updateAccount: (id: string, body: {
    rosterName?: string
    displayName?: string
    grade?: '2級' | '準2級'
    tone?: string
    email?: string
  }) => req<{ ok: boolean }>(`/api/accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  }),

  saveFirebaseConfig: (cfg: FirebaseBridgeConfig) =>
    req<{ ok: boolean }>('/api/firebase/config', {
      method: 'POST',
      body: JSON.stringify(cfg),
    }),

  exportFirebaseSnapshot: () =>
    req<{ ok: boolean; schemaVersion: string; firestoreDocs: Record<string, any> }>('/api/firebase/export'),

  addLog: (body: {
    studentId: string
    minutes: number
    unitCode?: string
    skill?: string
    content?: string
    memo?: string
    tileId?: string | null
    dateKey?: string
    submitForApproval?: boolean
  }) => req<{ ok: boolean }>('/api/logs', { method: 'POST', body: JSON.stringify(body) }),

  setTileStatus: (id: string, status: string, by?: string) =>
    req<{ ok: boolean }>(`/api/tiles/${id}/status`, { method: 'POST', body: JSON.stringify({ status, by }) }),

  addTile: (body: {
    studentId: string
    title: string
    subtitle?: string
    unitCodes?: string[]
    skill?: string
    minutes?: number
    sourceType?: string
  }) => req<{ ok: boolean; tile: any }>('/api/tiles', { method: 'POST', body: JSON.stringify(body) }),

  autoTiles: (studentId: string, text: string) =>
    req<{ ok: boolean; created: any[] }>('/api/tiles/auto', {
      method: 'POST',
      body: JSON.stringify({ studentId, text }),
    }),

  createHomework: (body: {
    title: string
    unitCodes: string[]
    skillBreakdown?: Record<string, number>
    dailyQuota?: number
    dueAt?: number
    targetStudents?: string[]
    memo?: string
    createTiles?: boolean
  }) => req<{ ok: boolean; id: string; students: number }>('/api/homework', {
    method: 'POST',
    body: JSON.stringify(body),
  }),

  setHomeworkProgress: (id: string, studentId: string, solved: number) =>
    req<{ ok: boolean }>(`/api/homework/${id}/progress`, {
      method: 'POST',
      body: JSON.stringify({ studentId, solved }),
    }),

  questions: (unit: string) => req<{ unit: Unit; questions: Question[] }>(`/api/questions?unit=${encodeURIComponent(unit)}`),

  attempt: (body: { studentId: string; unitCode: string; total: number; correct: number; seconds: number }) =>
    req<{ ok: boolean }>('/api/attempts', { method: 'POST', body: JSON.stringify(body) }),

  sendMessage: (body: { threadKey: string; fromId: string; toId: string; body: string }) =>
    req<{ ok: boolean }>('/api/messages', { method: 'POST', body: JSON.stringify(body) }),

  markRead: (threadKey: string, readerId: string) =>
    req<{ ok: boolean }>('/api/messages/read', { method: 'POST', body: JSON.stringify({ threadKey, readerId }) }),

  announce: (body: { title: string; body: string; author?: string; pinned?: boolean }) =>
    req<{ ok: boolean }>('/api/announcements', { method: 'POST', body: JSON.stringify(body) }),

  submitWriting: (body: { studentId: string; unitCode: string; title: string; body: string }) =>
    req<{ ok: boolean; wordCount: number; warnings: string[] }>('/api/submissions', {
      method: 'POST',
      body: JSON.stringify({ ...body, kind: 'writing' }),
    }),

  submitSpeaking: (body: { studentId: string; unitCode: string; title: string; body: string; partCount: number }) =>
    req<{ ok: boolean; id: string }>('/api/submissions', {
      method: 'POST',
      body: JSON.stringify({ ...body, kind: 'speaking' }),
    }),

  reviewWriting: (id: string, body: { score: number; comment: string; corrected?: string }) =>
    req<{ ok: boolean }>(`/api/submissions/${id}/review`, { method: 'POST', body: JSON.stringify(body) }),
}
