export type Skill = 'vocab' | 'reading' | 'listening' | 'writing' | 'speaking'
export type TileStatus = 'todo' | 'active' | 'pending' | 'done'

export type Unit = {
  code: string
  grade: '2級' | '準2級'
  round: number
  part: string
  skill: Skill
  problems: number
  label: string
}

export type Material = {
  id: string
  title: string
  category: 'マナトビ教材' | '過去問' | '市販参考書' | '塾オリジナル'
  grade: '2級' | '準2級'
  pages: number
  description: string
  unitCodes: string[]
  tone: string
}

export type Tile = {
  id: string
  route_id: string
  student_id: string
  position: number
  title: string
  subtitle: string
  unitCodes: string[]
  skill: Skill
  minutes: number
  status: TileStatus
  source_type: string
  approved_by: string | null
  approved_at: number | null
  completed_at: number | null
  note: string
}

export type StudyLog = {
  id: string
  student_id: string
  date_key: string
  minutes: number
  unit_code: string | null
  skill: Skill
  grade: string
  content: string
  memo: string
  status: string
}

export type Homework = {
  id: string
  title: string
  unitCodes: string[]
  skillBreakdown: Record<string, number>
  daily_quota: number
  start_at: number
  due_at: number
  targetStudents: string[]
  memo: string
  progress: { homework_id: string; student_id: string; solved: number }[]
}

export type StudentSummary = {
  id: string
  rosterName: string
  displayName: string
  grade: '2級' | '準2級'
  tone: string
  email: string
  todayMinutes: number
  weekMinutes: number
  totalMinutes: number
  lastLogDate: string | null
  daysIdle: number
  streak: number
  bySkill: Record<string, number>
  byGradeSkill: Record<string, number>
  skillMastery: Record<string, number>
  series: { date: string; minutes: number; bySkill: Record<string, number> }[]
  accSeries: { unit: string; skill: Skill; rate: number; ts: number }[]
  tiles: { done: number; total: number; pending: number; active: number; todo: number }
  homework: { id: string; title: string; solved: number; total: number; dueAt: number; dailyQuota?: number; rate: number } | null
  accuracy: number | null
  alert: { level: 'danger' | 'warn' | 'info' | 'ok'; label: string; reason: string }
  logs: StudyLog[]
  messageUnread: number
}

export type TeacherAccount = {
  id: string
  roster_name: string
  display_name: string
  avatar_tone: string
  role: 'owner' | 'staff'
  login_email: string
}

export type FirebaseBridgeConfig = {
  projectId: string
  apiKey?: string
  authDomain?: string
  storageBucket?: string
  appId?: string
  classId?: string
  mode?: 'd1' | 'hybrid' | 'firestore'
  updatedAt?: number
}

export type Announcement = {
  id: string
  title: string
  body: string
  author: string
  created_at: number
  pinned: number
}

export type Message = {
  id: string
  thread_key: string
  from_id: string
  to_id: string
  body: string
  created_at: number
  read_at: number | null
}

export type Submission = {
  id: string
  student_id: string
  kind: string
  unit_code: string
  title: string
  body: string
  word_count: number
  warnings: string[]
  status: 'submitted' | 'reviewed'
  score: number | null
  comment: string | null
  corrected: string | null
  created_at: number
  reviewed_at: number | null
}

export type Bootstrap = {
  today: string
  weekStart: string
  class: { id: string; name: string; teacher_name: string; invite_code: string }
  teacher: TeacherAccount
  teachers: TeacherAccount[]
  students: StudentSummary[]
  firebaseConfig: FirebaseBridgeConfig | null
  tiles: Tile[]
  homework: Homework[]
  announcements: Announcement[]
  messages: Message[]
  submissions: Submission[]
  attempts: { id: string; student_id: string; unit_code: string; skill: Skill; total: number; correct: number; seconds: number; created_at: number }[]
  catalog: {
    units: Unit[]
    materials: Material[]
    routeTemplates: { week: number; title: string; subtitle: string; sourceType: string; unitCodes: string[]; skill: Skill; minutes: number }[]
    skills: Record<Skill, string>
  }
  counts: {
    pendingTiles: number
    pendingWriting: number
    pendingSpeaking?: number
    unreadMessages: number
    idleStudents: number
    unreadByStudent: Record<string, number>
  }
}

export type Question = {
  id: string
  kind: 'choice' | 'writing' | 'speaking'
  prompt: string
  passage?: string
  script?: string
  audio?: boolean
  choices?: string[]
  answerIndex?: number
  explanation?: string
}
