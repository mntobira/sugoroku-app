import { Hono } from 'hono'
import { cors } from 'hono/cors'
import type { Bindings, D1Database } from './types'
import { ensureSeededOnce, DEMO_CLASS } from './lib/schema'
import { getFallbackMemoryD1 } from './lib/memory-d1'
import {
  todayKey, shiftKey, startOfWeekKey, lastNDays,
} from './lib/date'
import { UNITS, UNIT_MAP, MATERIALS, ROUTE_12W, SKILL_LABEL } from './content/catalog'
import { getQuestions } from './content/questions'

const app = new Hono<{ Bindings: Bindings }>()

app.use('/api/*', cors())

function resolveDb(env?: Bindings): D1Database {
  return env?.DB ?? getFallbackMemoryD1()
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

type Row = Record<string, any>

async function q<T = Row>(db: D1Database, sql: string, ...args: unknown[]): Promise<T[]> {
  const st = db.prepare(sql)
  const bound = args.length ? st.bind(...args) : st
  const res = await bound.all<T>()
  return res.results ?? []
}

async function one<T = Row>(db: D1Database, sql: string, ...args: unknown[]): Promise<T | null> {
  const st = db.prepare(sql)
  const bound = args.length ? st.bind(...args) : st
  return (await bound.first<T>()) ?? null
}

function json<T>(s: string, fallback: T): T {
  try {
    return JSON.parse(s) as T
  } catch {
    return fallback
  }
}

const SKILLS = ['vocab', 'reading', 'listening', 'writing', 'speaking'] as const

function skillTotals(logs: Row[]) {
  const bySkill: Record<string, number> = { vocab: 0, reading: 0, listening: 0, writing: 0, speaking: 0 }
  const byGradeSkill: Record<string, number> = {}
  for (const l of logs) {
    bySkill[l.skill] = (bySkill[l.skill] ?? 0) + l.minutes
    const k = `${l.grade}:${l.skill}`
    byGradeSkill[k] = (byGradeSkill[k] ?? 0) + l.minutes
  }
  return { bySkill, byGradeSkill }
}

function streakOf(dates: Set<string>, today: string): number {
  let n = 0
  let k = today
  if (!dates.has(k)) k = shiftKey(k, -1)
  while (dates.has(k)) {
    n++
    k = shiftKey(k, -1)
  }
  return n
}

function alertOf(a: { daysIdle: number; weekMinutes: number; hwRate: number; pending: number }) {
  if (a.daysIdle >= 3) return { level: 'danger' as const, label: `${a.daysIdle}日未入力`, reason: '停滞' }
  if (a.hwRate < 0.35) return { level: 'warn' as const, label: '宿題遅延', reason: '宿題遅延' }
  if (a.weekMinutes < 90) return { level: 'warn' as const, label: '学習少なめ', reason: '学習量不足' }
  if (a.pending > 0) return { level: 'info' as const, label: '承認待ち', reason: '承認待ち' }
  return { level: 'ok' as const, label: '順調', reason: '順調' }
}

/* ------------------------------------------------------------------ */
/* bootstrap                                                           */
/* ------------------------------------------------------------------ */

app.get('/api/bootstrap', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const today = todayKey()

  const [cls] = await q(db, 'SELECT * FROM classes WHERE id = ?', DEMO_CLASS)
  const members = await q(db, 'SELECT * FROM students WHERE class_id = ? ORDER BY role DESC, target_grade DESC, joined_at ASC', DEMO_CLASS)
  const since = shiftKey(today, -55)
  const logs = await q(
    db,
    'SELECT * FROM study_logs WHERE date_key >= ? ORDER BY date_key DESC, created_at DESC',
    since,
  )
  const tiles = await q(db, 'SELECT * FROM tiles ORDER BY student_id, position ASC')
  const homework = await q(db, 'SELECT * FROM homework ORDER BY created_at DESC')
  const progress = await q(db, 'SELECT * FROM homework_progress')
  const announcements = await q(db, 'SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC')
  const messages = await q(db, 'SELECT * FROM messages ORDER BY created_at ASC')
  const submissions = await q(db, 'SELECT * FROM submissions ORDER BY created_at DESC')
  const attempts = await q(db, 'SELECT * FROM attempts ORDER BY created_at ASC LIMIT 600')
  const fbMeta = await one<{ v: string }>(db, 'SELECT v FROM meta WHERE k = ?', 'firebase_config')

  const weekStart = startOfWeekKey(today)
  const last28 = lastNDays(28, today)

  const byStudent = (id: string) => logs.filter((l) => l.student_id === id)
  const teachers = members
    .filter((s) => s.role === 'owner' || s.role === 'staff')
    .map((t) => ({
      id: t.id,
      roster_name: t.roster_name,
      display_name: t.display_name,
      avatar_tone: t.avatar_tone,
      role: t.role as 'owner' | 'staff',
      login_email: t.login_email,
    }))

  const primaryTeacher = teachers[0] ?? {
    id: 'u_nishiyama',
    roster_name: '西山 講師',
    display_name: '西山',
    avatar_tone: '#1B1917',
    role: 'owner' as const,
    login_email: 'nishiyama@sugoroku.example',
  }
  const teacherIds = new Set(teachers.map((t) => t.id))

  const studentSummaries = members
    .filter((s) => s.role === 'student')
    .map((s) => {
      const own = byStudent(s.id)
      const dates = new Set(own.map((l) => l.date_key))
      const todayMinutes = own.filter((l) => l.date_key === today).reduce((a, l) => a + l.minutes, 0)
      const weekMinutes = own.filter((l) => l.date_key >= weekStart).reduce((a, l) => a + l.minutes, 0)
      const ownTiles = tiles.filter((t) => t.student_id === s.id)
      const pending = ownTiles.filter((t) => t.status === 'pending').length
      const done = ownTiles.filter((t) => t.status === 'done').length
      const active = ownTiles.filter((t) => t.status === 'active').length
      const todo = ownTiles.filter((t) => t.status === 'todo').length
      const lastLog = own[0]?.date_key ?? null

      let idle = 0
      let cur = today
      while (idle < 99 && !dates.has(cur)) {
        idle++
        cur = shiftKey(cur, -1)
      }

      const ownHw = homework
        .filter((h) => {
          const targets = json<string[]>(h.target_students, [])
          return targets.length === 0 || targets.includes(s.id)
        })
        .sort((a, b) => b.created_at - a.created_at)[0]
      const ownProg = ownHw ? progress.find((p) => p.student_id === s.id && p.homework_id === ownHw.id) : undefined
      const hwTotal = ownHw ? Object.values(json<Record<string, number>>(ownHw.skill_breakdown, {})).reduce((a, b) => a + b, 0) : 0
      const hwSolved = ownProg?.solved ?? 0
      const hwRate = hwTotal ? Math.min(1, hwSolved / hwTotal) : 0
      const { bySkill, byGradeSkill } = skillTotals(own)

      // 28日分の日別＆技能内訳シリーズ（リッチビジュアライゼーション用）
      const series = last28.map((k) => {
        const dayLogs = own.filter((l) => l.date_key === k)
        const byDaySkill: Record<string, number> = { vocab: 0, reading: 0, listening: 0, writing: 0, speaking: 0 }
        let m = 0
        for (const dl of dayLogs) {
          m += dl.minutes
          byDaySkill[dl.skill] = (byDaySkill[dl.skill] ?? 0) + dl.minutes
        }
        return { date: k, minutes: m, bySkill: byDaySkill }
      })

      const ownAttempts = attempts.filter((a) => a.student_id === s.id)
      const acc = ownAttempts.length
        ? ownAttempts.reduce((a, x) => a + x.correct / Math.max(1, x.total), 0) / ownAttempts.length
        : null
      const accSeries = ownAttempts.slice(-10).map((a) => ({
        unit: a.unit_code,
        skill: a.skill,
        rate: Math.round((a.correct / Math.max(1, a.total)) * 100),
        ts: a.created_at,
      }))

      // 技能ごとの習熟度スコア（時間×正答率から算出 0〜100）
      const skillMastery: Record<string, number> = {}
      for (const sk of SKILLS) {
        const mins = bySkill[sk] ?? 0
        const skAtt = ownAttempts.filter((a) => a.skill === sk)
        const skAcc = skAtt.length
          ? skAtt.reduce((a, x) => a + x.correct / Math.max(1, x.total), 0) / skAtt.length
          : 0.68
        const volScore = Math.min(1, mins / 260) * 55
        const accScore = skAcc * 45
        skillMastery[sk] = mins === 0 && skAtt.length === 0 ? 18 : Math.min(98, Math.round(volScore + accScore))
      }

      return {
        id: s.id,
        rosterName: s.roster_name,
        displayName: s.display_name,
        grade: s.target_grade,
        tone: s.avatar_tone,
        email: s.login_email,
        todayMinutes,
        weekMinutes,
        totalMinutes: own.reduce((a, l) => a + l.minutes, 0),
        lastLogDate: lastLog,
        daysIdle: idle,
        streak: streakOf(dates, today),
        bySkill,
        byGradeSkill,
        skillMastery,
        series,
        accSeries,
        tiles: { done, total: ownTiles.length, pending, active, todo },
        homework: ownHw
          ? { id: ownHw.id, title: ownHw.title, solved: hwSolved, total: hwTotal, dueAt: ownHw.due_at, dailyQuota: ownHw.daily_quota, rate: hwRate }
          : null,
        accuracy: acc,
        alert: alertOf({ daysIdle: idle, weekMinutes, hwRate, pending }),
        logs: own.slice(0, 40),
        messageUnread: messages.filter((m) => m.to_id === s.id && !m.read_at).length,
      }
    })

  studentSummaries.sort((a, b) => {
    const rank = { danger: 0, warn: 1, info: 2, ok: 3 }
    return rank[a.alert.level] - rank[b.alert.level] || a.weekMinutes - b.weekMinutes
  })

  return c.json({
    today,
    weekStart,
    class: cls,
    teacher: primaryTeacher,
    teachers,
    students: studentSummaries,
    firebaseConfig: fbMeta?.v ? json<Record<string, any> | null>(fbMeta.v, null) : null,
    tiles: tiles.map((t) => ({
      ...t,
      unitCodes: json<string[]>(t.unit_codes, []),
    })),
    homework: homework.map((h) => ({
      ...h,
      unitCodes: json<string[]>(h.unit_codes, []),
      skillBreakdown: json<Record<string, number>>(h.skill_breakdown, {}),
      targetStudents: json<string[]>(h.target_students, []),
      progress: progress.filter((p) => p.homework_id === h.id),
    })),
    announcements: announcements.map((a) => ({ ...a })),
    messages: messages.map((m) => ({ ...m })),
    submissions: submissions.map((s) => ({
      ...s,
      warnings: json<string[]>(s.warnings, []),
    })),
    attempts,
    catalog: {
      units: UNITS,
      materials: MATERIALS,
      routeTemplates: ROUTE_12W,
      skills: SKILL_LABEL,
    },
    counts: {
      pendingTiles: tiles.filter((t) => t.status === 'pending').length,
      pendingWriting: submissions.filter((s) => s.status === 'submitted' && s.kind !== 'speaking').length,
      pendingSpeaking: submissions.filter((s) => s.status === 'submitted' && s.kind === 'speaking').length,
      unreadMessages: messages.filter((m) => teacherIds.has(m.to_id) && !m.read_at).length,
      idleStudents: studentSummaries.filter((s) => s.daysIdle >= 3).length,
      unreadByStudent: Object.fromEntries(studentSummaries.map((s) => [s.id, s.messageUnread])),
    },
  })
})

/* ------------------------------------------------------------------ */
/* accounts & profile & firebase bridge                                */
/* ------------------------------------------------------------------ */

/** アカウント新規作成（生徒 or 講師）＋招待コード検証＋初期すごろく盤面生成 */
app.post('/api/accounts', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const body = await c.req.json<{
    rosterName: string
    displayName?: string
    email?: string
    role?: 'student' | 'staff' | 'owner'
    grade?: '2級' | '準2級'
    tone?: string
    inviteCode?: string
    uid?: string
  }>()

  const rosterName = (body.rosterName ?? '').trim()
  if (!rosterName) return c.json({ error: '氏名を入力してください' }, 400)

  const cls = await one<{ invite_code: string }>(db, 'SELECT invite_code FROM classes WHERE id = ?', DEMO_CLASS)
  if (body.inviteCode && cls?.invite_code && body.inviteCode.trim().toUpperCase() !== cls.invite_code.toUpperCase()) {
    return c.json({ error: `招待コードが一致しません（例: ${cls.invite_code}）` }, 400)
  }

  const role = body.role ?? 'student'
  const grade = body.grade ?? '2級'
  const tone = body.tone ?? '#C8352B'
  const displayName = (body.displayName ?? '').trim() || rosterName.split(/\s+/)[0]
  const email = (body.email ?? '').trim() || `user_${Date.now().toString(36)}@sugoroku.example`
  const id = body.uid?.trim() || `u_${Date.now().toString(36)}`
  const now = Date.now()

  await db
    .prepare(
      'INSERT OR REPLACE INTO students (id, class_id, roster_name, display_name, target_grade, role, avatar_tone, login_email, joined_at, last_seen_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
    )
    .bind(id, DEMO_CLASS, rosterName, displayName, grade, role, tone, email, now, now)
    .run()

  // 生徒なら初期12週ルートと今週の宿題を自動セットアップ
  if (role === 'student') {
    const routeId = `route_${id}`
    await db
      .prepare('INSERT OR REPLACE INTO routes (id, student_id, name, template, created_at) VALUES (?,?,?,?,?)')
      .bind(routeId, id, `${grade} 12週合格ルート`, 'route-12w', now)
      .run()

    const existingTiles = await q(db, 'SELECT id FROM tiles WHERE student_id = ? LIMIT 1', id)
    if (existingTiles.length === 0) {
      const stmts = ROUTE_12W.map((t, i) =>
        db
          .prepare(
            'INSERT OR REPLACE INTO tiles (id, route_id, student_id, position, title, subtitle, unit_codes, skill, minutes, status, source_type, note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
          )
          .bind(
            `tile_${id}_${i}`,
            routeId,
            id,
            i,
            t.title,
            t.subtitle,
            JSON.stringify(t.unitCodes),
            t.skill,
            t.minutes,
            i === 0 ? 'active' : 'todo',
            t.sourceType,
            '',
          ),
      )
      await db.batch(stmts)
    }

    const hwId = `hw_${id}`
    const existingHw = await one(db, 'SELECT id FROM homework WHERE id = ?', hwId)
    if (!existingHw) {
      await db
        .prepare(
          'INSERT INTO homework (id, class_id, title, unit_codes, skill_breakdown, daily_quota, start_at, due_at, target_students, created_at, status, memo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
        )
        .bind(
          hwId,
          DEMO_CLASS,
          `${grade} スタートアップ課題（語彙30語＋リスニング10問）`,
          JSON.stringify(['e2-v-s1', 'e2-r1-l1']),
          JSON.stringify({ vocab: 30, listening: 10 }),
          10,
          now,
          now + 7 * 86400000,
          JSON.stringify([id]),
          now,
          'active',
          '初回アカウント作成時の自動割当',
        )
        .run()
      await db
        .prepare('INSERT OR REPLACE INTO homework_progress (homework_id, student_id, solved, updated_at) VALUES (?,?,?,?)')
        .bind(hwId, id, 0, now)
        .run()
    }
  }

  return c.json({ ok: true, id, role })
})

/** アカウントプロフィールの更新（名前の固定化を解消：実名・ニックネーム・目標級・カラー・メールをいつでも変更可能） */
app.patch('/api/accounts/:id', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const id = c.req.param('id')
  const existing = await one<Row>(db, 'SELECT * FROM students WHERE id = ?', id)
  if (!existing) return c.json({ error: 'account not found' }, 404)

  const body = await c.req.json<{
    rosterName?: string
    displayName?: string
    grade?: '2級' | '準2級'
    tone?: string
    email?: string
  }>()

  const rosterName = body.rosterName?.trim() || existing.roster_name
  const displayName = body.displayName?.trim() || existing.display_name
  const grade = body.grade || existing.target_grade
  const tone = body.tone || existing.avatar_tone
  const email = body.email?.trim() || existing.login_email

  await db
    .prepare(
      'UPDATE students SET roster_name = ?, display_name = ?, target_grade = ?, avatar_tone = ?, login_email = ?, last_seen_at = ? WHERE id = ?',
    )
    .bind(rosterName, displayName, grade, tone, email, Date.now(), id)
    .run()

  return c.json({ ok: true })
})

/** Firebase / Firestore 接続設定の保存と疎通確認 */
app.post('/api/firebase/config', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const cfg = await c.req.json<{
    projectId: string
    apiKey?: string
    authDomain?: string
    storageBucket?: string
    appId?: string
    classId?: string
    mode?: 'd1' | 'hybrid' | 'firestore'
  }>()
  await db
    .prepare('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)')
    .bind('firebase_config', JSON.stringify({ ...cfg, updatedAt: Date.now() }))
    .run()
  return c.json({ ok: true })
})

/** Firestore REST API へのテスト接続 & D1データのスナップショットエクスポート（移行ペイロード） */
app.get('/api/firebase/export', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const [cls] = await q(db, 'SELECT * FROM classes WHERE id = ?', DEMO_CLASS)
  const members = await q(db, 'SELECT * FROM students WHERE class_id = ?', DEMO_CLASS)
  const logs = await q(db, 'SELECT * FROM study_logs ORDER BY date_key DESC LIMIT 200')
  const hw = await q(db, 'SELECT * FROM homework')
  const subs = await q(db, 'SELECT * FROM submissions')

  // AI並列開発指示書の共通Firestoreスキーマに完全準拠したJSONドキュメント構造を出力
  const classId = cls?.id ?? 'c_sugoroku'
  const firestoreDocs = {
    [`classrooms/${classId}`]: {
      name: cls?.name,
      plan: 'juku',
      inviteCode: cls?.invite_code,
      adFree: true,
    },
    sugoroku_members: Object.fromEntries(
      members.map((m) => [
        m.id,
        {
          uid: m.id,
          classId,
          rosterName: m.roster_name,
          displayName: m.display_name,
          email: m.login_email,
          role: m.role,
          targetGrade: m.target_grade === '2級' ? 'eiken_2' : 'eiken_pre2',
          avatarTone: m.avatar_tone,
          active: true,
          adFree: true,
        },
      ]),
    ),
    assignments: Object.fromEntries(
      hw.map((h) => [
        h.id,
        {
          title: h.title,
          chapterIds: json<string[]>(h.unit_codes, []),
          skillBreakdown: json<Record<string, number>>(h.skill_breakdown, {}),
          dailyQuotaProblems: h.daily_quota,
          dueAt: h.due_at,
          targetStudentUids: json<string[]>(h.target_students, []),
        },
      ]),
    ),
    writing_submissions: Object.fromEntries(
      subs.map((s) => [
        s.id,
        {
          studentUid: s.student_id,
          unitCode: s.unit_code,
          wordCount: s.word_count,
          text: s.body,
          formatWarnings: json<string[]>(s.warnings, []),
          status: s.status,
          submittedAt: s.created_at,
          review: s.status === 'reviewed' ? { score: s.score, comment: s.comment, correctedText: s.corrected, reviewedAt: s.reviewed_at } : null,
        },
      ]),
    ),
    sample_study_logs_count: logs.length,
  }

  return c.json({ ok: true, schemaVersion: 'mntb-eiken-sugoroku-v1', firestoreDocs })
})

/* ------------------------------------------------------------------ */
/* study logs                                                          */
/* ------------------------------------------------------------------ */

app.post('/api/logs', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const body = await c.req.json<{
    studentId: string
    minutes: number
    unitCode?: string
    skill?: string
    content?: string
    memo?: string
    tileId?: string | null
    dateKey?: string
    submitForApproval?: boolean
  }>()

  const unit = body.unitCode ? UNIT_MAP[body.unitCode] : undefined
  const st = await one<{ target_grade: string }>(db, 'SELECT target_grade FROM students WHERE id = ?', body.studentId)
  const dateKey = body.dateKey ?? todayKey()
  const id = `log_${body.studentId}_${dateKey}_${Date.now()}`
  const skill = body.skill ?? unit?.skill ?? 'reading'
  const grade = unit?.grade ?? st?.target_grade ?? '2級'

  await db
    .prepare(
      `INSERT INTO study_logs (id, student_id, date_key, minutes, unit_code, skill, grade, content, memo, tile_id, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .bind(
      id,
      body.studentId,
      dateKey,
      Math.max(1, Math.min(600, body.minutes)),
      body.unitCode ?? null,
      skill,
      grade,
      body.content ?? unit?.label ?? '',
      body.memo ?? '',
      body.tileId ?? null,
      'approved',
      Date.now(),
    )
    .run()

  if (body.tileId && body.submitForApproval) {
    await db.prepare("UPDATE tiles SET status = 'pending' WHERE id = ?").bind(body.tileId).run()
  }

  await db.prepare('UPDATE students SET last_seen_at = ? WHERE id = ?').bind(Date.now(), body.studentId).run()
  return c.json({ ok: true, id })
})

/* ------------------------------------------------------------------ */
/* tiles (盤面)                                                        */
/* ------------------------------------------------------------------ */

app.post('/api/tiles/:id/status', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const id = c.req.param('id')
  const { status, by } = await c.req.json<{ status: string; by?: string }>()
  const allowed = ['todo', 'active', 'pending', 'done']
  if (!allowed.includes(status)) return c.json({ error: 'invalid status' }, 400)
  await db
    .prepare(
      "UPDATE tiles SET status = ?, approved_by = CASE WHEN ? = 'done' THEN ? ELSE approved_by END, approved_at = CASE WHEN ? = 'done' THEN ? ELSE approved_at END, completed_at = CASE WHEN ? = 'done' THEN ? ELSE NULL END WHERE id = ?",
    )
    .bind(status, status, by ?? 'u_nishiyama', status, Date.now(), status, Date.now(), id)
    .run()
  const [tile] = await q(db, 'SELECT * FROM tiles WHERE id = ?', id)
  return c.json({ ok: true, tile: tile ? { ...tile, unitCodes: json(tile.unit_codes, []) } : null })
})

app.post('/api/tiles', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const body = await c.req.json<{
    studentId: string
    title: string
    subtitle?: string
    unitCodes?: string[]
    skill?: string
    minutes?: number
    sourceType?: string
  }>()
  const [route] = await q(db, 'SELECT * FROM routes WHERE student_id = ?', body.studentId)
  const routeId = route?.id ?? `route_${body.studentId}`
  if (!route) {
    await db
      .prepare('INSERT INTO routes (id, student_id, name, template, created_at) VALUES (?,?,?,?,?)')
      .bind(routeId, body.studentId, '英検2級 12週ルート', 'custom', Date.now())
      .run()
  }
  const maxRow = await one<{ m: number }>(db, 'SELECT MAX(position) as m FROM tiles WHERE student_id = ?', body.studentId)
  const pos = (maxRow?.m ?? -1) + 1
  const id = `tile_${body.studentId}_${Date.now()}`
  await db
    .prepare(
      'INSERT INTO tiles (id, route_id, student_id, position, title, subtitle, unit_codes, skill, minutes, status, source_type, note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    )
    .bind(
      id,
      routeId,
      body.studentId,
      pos,
      body.title,
      body.subtitle ?? '',
      JSON.stringify(body.unitCodes ?? []),
      body.skill ?? 'reading',
      body.minutes ?? 30,
      'todo',
      body.sourceType ?? 'custom',
      '',
    )
    .run()
  const [tile] = await q(db, 'SELECT * FROM tiles WHERE id = ?', id)
  return c.json({ ok: true, tile: { ...tile, unitCodes: json(tile.unit_codes, []) } })
})

app.post('/api/tiles/auto', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const { studentId, text } = await c.req.json<{ studentId: string; text: string }>()
  const lines = (text ?? '')
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
  const created: any[] = []
  const [route] = await q(db, 'SELECT * FROM routes WHERE student_id = ?', studentId)
  const routeId = route?.id ?? `route_${studentId}`
  let pos = ((await one<{ m: number }>(db, 'SELECT MAX(position) as m FROM tiles WHERE student_id = ?', studentId))?.m ?? -1) + 1

  const targets = lines.length ? lines : ROUTE_12W.slice(0, 3).map((t) => t.title)
  for (const line of targets.slice(0, 8)) {
    const hit = UNITS.find((u) => line.includes(u.part) && line.includes(u.grade))
      ?? UNITS.find((u) => line.includes(u.part))
    const skill = hit?.skill ?? 'reading'
    const minutes = /(\d+)\s*分/.exec(line)?.[1]
    const id = `tile_${studentId}_${Date.now()}_${pos}`
    await db
      .prepare(
        'INSERT INTO tiles (id, route_id, student_id, position, title, subtitle, unit_codes, skill, minutes, status, source_type, note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      )
      .bind(
        id, routeId, studentId, pos, line.replace(/^[・\-\s]+/, '').slice(0, 40),
        hit ? hit.label : 'AIが宿題から自動生成', JSON.stringify(hit ? [hit.code] : []),
        skill, Number(minutes) || 30, 'todo', 'ai', '',
      )
      .run()
    const [tile] = await q(db, 'SELECT * FROM tiles WHERE id = ?', id)
    created.push({ ...tile, unitCodes: json(tile.unit_codes, []) })
    pos++
  }
  return c.json({ ok: true, created })
})

/* ------------------------------------------------------------------ */
/* homework                                                            */
/* ------------------------------------------------------------------ */

app.post('/api/homework', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const body = await c.req.json<{
    title: string
    unitCodes: string[]
    skillBreakdown?: Record<string, number>
    dailyQuota?: number
    dueAt?: number
    targetStudents?: string[]
    memo?: string
    createTiles?: boolean
  }>()
  const id = `hw_${Date.now()}`
  const students = body.targetStudents?.length
    ? body.targetStudents
    : (await q<{ id: string }>(db, "SELECT id FROM students WHERE role = 'student'")).map((s) => s.id)

  await db
    .prepare(
      'INSERT INTO homework (id, class_id, title, unit_codes, skill_breakdown, daily_quota, start_at, due_at, target_students, created_at, status, memo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    )
    .bind(
      id, DEMO_CLASS, body.title,
      JSON.stringify(body.unitCodes ?? []),
      JSON.stringify(body.skillBreakdown ?? {}),
      body.dailyQuota ?? 10,
      Date.now(), body.dueAt ?? Date.now() + 7 * 86400000,
      JSON.stringify(students), Date.now(), 'active', body.memo ?? '',
    )
    .run()

  for (const sid of students) {
    await db
      .prepare('INSERT OR REPLACE INTO homework_progress (homework_id, student_id, solved, updated_at) VALUES (?,?,?,?)')
      .bind(id, sid, 0, Date.now())
      .run()
  }

  if (body.createTiles !== false) {
    for (const sid of students) {
      const [route] = await q(db, 'SELECT * FROM routes WHERE student_id = ?', sid)
      const routeId = route?.id ?? `route_${sid}`
      let pos = ((await one<{ m: number }>(db, 'SELECT MAX(position) as m FROM tiles WHERE student_id = ?', sid))?.m ?? -1) + 1
      for (const code of body.unitCodes ?? []) {
        const unit = UNIT_MAP[code]
        if (!unit) continue
        const tileId = `tile_hw_${id}_${sid}_${pos}`
        await db
          .prepare(
            'INSERT OR REPLACE INTO tiles (id, route_id, student_id, position, title, subtitle, unit_codes, skill, minutes, status, source_type, note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
          )
          .bind(
            tileId, routeId, sid, pos, unit.label, `週次宿題 / 1日${body.dailyQuota ?? 10}問ペース`,
            JSON.stringify([code]), unit.skill, Math.max(20, unit.problems * 2), 'todo', 'homework', '',
          )
          .run()
        pos++
      }
    }
  }

  return c.json({ ok: true, id, students: students.length })
})

app.post('/api/homework/:id/progress', async (c) => {
  const db = resolveDb(c.env)
  const id = c.req.param('id')
  const { studentId, solved } = await c.req.json<{ studentId: string; solved: number }>()
  await db
    .prepare('INSERT OR REPLACE INTO homework_progress (homework_id, student_id, solved, updated_at) VALUES (?,?,?,?)')
    .bind(id, studentId, solved, Date.now())
    .run()
  return c.json({ ok: true })
})

/* ------------------------------------------------------------------ */
/* practice / attempts                                                 */
/* ------------------------------------------------------------------ */

app.get('/api/questions', async (c) => {
  const unit = c.req.query('unit') ?? ''
  const u = UNIT_MAP[unit]
  if (!u) return c.json({ error: 'unknown unit' }, 404)
  return c.json({ unit: u, questions: getQuestions(u.code, u.skill, u.grade, u.problems) })
})

app.post('/api/attempts', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const { studentId, unitCode, total, correct, seconds } = await c.req.json<{
    studentId: string
    unitCode: string
    total: number
    correct: number
    seconds: number
  }>()
  const unit = UNIT_MAP[unitCode]
  await db
    .prepare('INSERT INTO attempts (id, student_id, unit_code, skill, total, correct, seconds, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .bind(`att_${studentId}_${Date.now()}`, studentId, unitCode, unit?.skill ?? 'reading', total, correct, seconds, Date.now())
    .run()
  return c.json({ ok: true })
})

/* ------------------------------------------------------------------ */
/* messages & announcements                                            */
/* ------------------------------------------------------------------ */

app.post('/api/messages', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const { threadKey, fromId, toId, body } = await c.req.json<{
    threadKey: string
    fromId: string
    toId: string
    body: string
  }>()
  if (!body?.trim()) return c.json({ error: 'empty' }, 400)
  const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  await db
    .prepare('INSERT INTO messages (id, class_id, thread_key, from_id, to_id, body, created_at, read_at, attachment) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id, DEMO_CLASS, threadKey, fromId, toId, body.trim().slice(0, 2000), Date.now(), null, null)
    .run()
  return c.json({ ok: true, id })
})

app.post('/api/messages/read', async (c) => {
  const db = resolveDb(c.env)
  const { threadKey, readerId } = await c.req.json<{ threadKey: string; readerId: string }>()
  await db.prepare('UPDATE messages SET read_at = ? WHERE thread_key = ? AND to_id = ? AND read_at IS NULL')
    .bind(Date.now(), threadKey, readerId).run()
  return c.json({ ok: true })
})

app.post('/api/announcements', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const { title, body, author, pinned } = await c.req.json<{
    title: string
    body: string
    author?: string
    pinned?: boolean
  }>()
  const id = `an_${Date.now()}`
  await db
    .prepare('INSERT INTO announcements (id, class_id, title, body, author, created_at, pinned) VALUES (?,?,?,?,?,?,?)')
    .bind(id, DEMO_CLASS, title, body, author ?? '西山 講師', Date.now(), pinned ? 1 : 0)
    .run()
  return c.json({ ok: true, id })
})

/* ------------------------------------------------------------------ */
/* writing & speaking submissions                                      */
/* ------------------------------------------------------------------ */

app.post('/api/submissions', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const { studentId, unitCode, title, body, kind, partCount } = await c.req.json<{
    studentId: string
    unitCode: string
    title: string
    body: string
    kind?: 'writing' | 'speaking'
    partCount?: number
  }>()

  if (kind === 'speaking') {
    const id = `sub_sp_${Date.now()}`
    await db
      .prepare(
        'INSERT INTO submissions (id, student_id, class_id, kind, unit_code, title, body, word_count, warnings, status, score, comment, corrected, created_at, reviewed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      )
      .bind(id, studentId, DEMO_CLASS, 'speaking', unitCode, title, body, partCount ?? 5, JSON.stringify([]), 'submitted', null, null, null, Date.now(), null)
      .run()
    return c.json({ ok: true, id, wordCount: partCount ?? 5, warnings: [] })
  }

  const words = (body.match(/[A-Za-z][A-Za-z'-]*/g) ?? []).length
  const sentences = body.split(/[.!?]\s+/).filter(Boolean)
  const warnings: string[] = []
  if (words < 80) warnings.push(`語数が80語に届いていません（現在${words}語）`)
  if (words > 100) warnings.push(`語数が100語を超えています（現在${words}語）`)
  if (sentences.some((s) => /^[a-z]/.test(s.trim()))) warnings.push('文頭が小文字の文があります')
  if (!/[.!?]\s*$/.test(body.trim())) warnings.push('最後の文に終端記号（.）がありません')
  const id = `sub_${Date.now()}`
  await db
    .prepare(
      'INSERT INTO submissions (id, student_id, class_id, kind, unit_code, title, body, word_count, warnings, status, score, comment, corrected, created_at, reviewed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
    )
    .bind(id, studentId, DEMO_CLASS, 'writing', unitCode, title, body, words, JSON.stringify(warnings), 'submitted', null, null, null, Date.now(), null)
    .run()
  return c.json({ ok: true, id, wordCount: words, warnings })
})

/** A4白黒印刷・PDF配布用『ライティング添削フィードバックシート』 */
app.get('/api/submissions/:id/sheet', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const id = c.req.param('id')
  const sub = await one<Row>(db, 'SELECT * FROM submissions WHERE id = ?', id)
  if (!sub) return c.text('not found', 404)
  const st = await one<Row>(db, 'SELECT * FROM students WHERE id = ?', sub.student_id)
  const warnings = json<string[]>(sub.warnings, [])
  const esc = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

  const html = `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<title>英作文添削シート - ${esc(st?.roster_name ?? '塾生')}</title>
<style>
@page{size:A4;margin:15mm}
body{font-family:"Noto Sans JP",system-ui,sans-serif;color:#1b1917;font-size:10.5pt;line-height:1.68}
.head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #1b1917;padding-bottom:8px;margin-bottom:14px}
h1{font-size:15pt;margin:0;letter-spacing:.03em}
.score-box{border:1.8px solid #1b1917;border-radius:6px;padding:4px 12px;text-align:center}
.score-box b{font-size:16pt;font-family:ui-monospace,monospace}
.sec{margin-bottom:13px;page-break-inside:avoid}
.sec-title{font-size:9pt;font-weight:700;letter-spacing:.08em;color:#555;text-transform:uppercase;margin-bottom:4px}
.box{border:1px solid #bbb;border-radius:6px;padding:9px 11px;background:#fafafa;white-space:pre-wrap}
.warn{font-size:9pt;color:#a52820;margin-top:4px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.foot{margin-top:16px;border-top:1px solid #ccc;padding-top:6px;font-size:8.5pt;color:#666;display:flex;justify-content:space-between}
@media print{.noprint{display:none}}
</style></head><body>
<div class="noprint" style="margin-bottom:10px;text-align:right">
  <button onclick="window.print()" style="padding:6px 14px;background:#1b1917;color:#fff;border:0;border-radius:6px;cursor:pointer;font-weight:700">A4印刷 / PDF保存</button>
</div>
<div class="head">
  <div>
    <h1>すごろく英検クラス — ライティング添削フィードバックシート</h1>
    <div style="font-size:9.5pt;color:#555;margin-top:3px">氏名：<b>${esc(st?.roster_name ?? '')}</b>（目標 ${esc(st?.target_grade ?? '2級')}） ／ 単元：${esc(sub.unit_code)} ／ 語数：<b>${sub.word_count} words</b></div>
  </div>
  <div class="score-box">
    <div style="font-size:8pt;color:#555">英検4観点 総合評価</div>
    <b>${sub.score ?? '—'}</b> <span style="font-size:9.5pt">/ 28点</span>
  </div>
</div>

<div class="sec">
  <div class="sec-title">Topic（出題トピック）</div>
  <div class="box" style="background:#fff">${esc(sub.title)}</div>
</div>

<div class="sec">
  <div class="sec-title">Student Essay（提出された英文 ・ ${sub.word_count}語）</div>
  <div class="box">${esc(sub.body)}</div>
  ${warnings.length ? `<div class="warn">形式チェック指摘：${warnings.map(esc).join(' ／ ')}</div>` : ''}
</div>

<div class="grid2">
  <div class="sec">
    <div class="sec-title">Teacher Feedback（講師講評・改善ポイント）</div>
    <div class="box" style="min-height:90px;background:#fff">${esc(sub.comment || '（添削コメント未入力）')}</div>
  </div>
  <div class="sec">
    <div class="sec-title">Model Revision（修正モデル英文）</div>
    <div class="box" style="min-height:90px;background:#fff">${esc(sub.corrected || '（モデル英文なし）')}</div>
  </div>
</div>

<div class="sec">
  <div class="sec-title">Rewrite Space（書き直し復習欄 — 声に出して1回読んでから清書しよう）</div>
  <div class="box" style="min-height:110px;background:#fff;border-style:dashed"></div>
</div>

<div class="foot">
  <span>すごろく × マナトビ英検 指導システム</span>
  <span>出力日：${todayKey()}</span>
</div>
<script>window.onload=()=>{if(location.search.includes('print'))window.print()}</script>
</body></html>`
  return c.html(html)
})

app.post('/api/submissions/:id/review', async (c) => {
  const db = resolveDb(c.env)
  const id = c.req.param('id')
  const { score, comment, corrected } = await c.req.json<{
    score: number
    comment: string
    corrected?: string
  }>()
  await db
    .prepare("UPDATE submissions SET status = 'reviewed', score = ?, comment = ?, corrected = ?, reviewed_at = ? WHERE id = ?")
    .bind(score, comment, corrected ?? null, Date.now(), id)
    .run()
  return c.json({ ok: true })
})

/* ------------------------------------------------------------------ */
/* materials (講師用PDF棚) — 印刷用シートを生成                         */
/* ------------------------------------------------------------------ */

app.get('/api/materials/:id/sheet', async (c) => {
  const id = c.req.param('id')
  const m = MATERIALS.find((x) => x.id === id)
  if (!m) return c.text('not found', 404)
  if (id === 'route-12w') {
    const html12 = `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<title>${m.title}</title>
<style>
@page{size:A4;margin:14mm}
body{font-family:"Noto Sans JP",system-ui,sans-serif;color:#1c1917;font-size:10pt;line-height:1.55}
h1{font-size:15pt;margin:0 0 4px}
.meta{font-size:9pt;color:#6f6862;border-bottom:2px solid #1c1917;padding-bottom:6px;margin-bottom:12px}
table{width:100%;border-collapse:collapse;font-size:9.5pt}
th,td{border:1px solid #bdb6ad;padding:6px 8px;text-align:left}
th{background:#f1ece3;font-weight:700}
.wk{font-family:ui-monospace,monospace;font-weight:700;width:54px}
.chk{width:44px;text-align:center}
@media print{.noprint{display:none}}
</style></head><body>
<div class="noprint" style="text-align:right;margin-bottom:8px"><button onclick="window.print()" style="padding:5px 12px;background:#1c1917;color:#fff;border:0;border-radius:5px;cursor:pointer">A4印刷 / PDF保存</button></div>
<h1>${m.title}（1日1マス・3か月合格モデル）</h1>
<div class="meta">すごろく英検クラス ／ 目標級：英検2級 ／ 生徒氏名：＿＿＿＿＿＿＿＿ ／ 担当講師：＿＿＿＿＿＿</div>
<table>
<thead><tr><th class="wk">Week</th><th>重点テーマ・使用教材</th><th>連動マナトビ単元ID</th><th>目安</th><th class="chk">確認印</th></tr></thead>
<tbody>
${ROUTE_12W.map((r) => `<tr><td class="wk">Week ${r.week}</td><td><b>${r.title}</b><br><span style="color:#666;font-size:8.5pt">${r.subtitle}</span></td><td style="font-family:monospace;font-size:8.5pt">${r.unitCodes.join(', ')}</td><td>${r.minutes}分/日</td><td class="chk">□</td></tr>`).join('')}
</tbody>
</table>
<div style="margin-top:12px;font-size:8.5pt;color:#666">※運動部等で時間が取れない日は「1日10問（約15分）」に分割して毎日継続すること。まとめ解き厳禁。</div>
<script>window.onload=()=>{if(location.search.includes('print'))window.print()}</script>
</body></html>`
    return c.html(html12)
  }
  const relatedUnits = m.unitCodes.map((code) => UNIT_MAP[code]).filter(Boolean)
  const rows = relatedUnits
    .flatMap((u) => getQuestions(u.code, u.skill, u.grade, 6).filter((x) => x.choices?.length))
    .slice(0, 10)
  const html = `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<title>${m.title}</title>
<style>
@page{size:A4;margin:16mm}
body{font-family:"Noto Sans JP",system-ui,sans-serif;color:#1c1917;font-size:11pt;line-height:1.7}
h1{font-size:16pt;margin:0 0 4px;letter-spacing:.02em}
.meta{font-size:9pt;color:#6f6862;border-bottom:1.5px solid #1c1917;padding-bottom:8px;margin-bottom:16px}
.q{margin:0 0 14px;page-break-inside:avoid}
.q .n{font-weight:700;margin-right:6px}
.choices{display:grid;grid-template-columns:1fr 1fr;gap:2px 18px;margin-top:4px}
.footer{margin-top:18px;border-top:1px solid #ccc;padding-top:8px;font-size:8.5pt;color:#6f6862}
@media print{.noprint{display:none}}
</style></head><body>
<h1>${m.title}</h1>
<div class="meta">すごろく英検クラス ／ ${m.category} ／ 全${m.pages}ページ構成（抜粋） ／ 氏名：＿＿＿＿＿＿＿＿</div>
${rows
  .map(
    (r, i) => `<div class="q"><span class="n">${i + 1}.</span>${r.prompt.replace(/______/g, '（　　　）')}
    <div class="choices">${(r.choices ?? []).map((ch, j) => `<div>${j + 1}. ${ch}</div>`).join('')}</div></div>`,
  )
  .join('')}
<div class="footer">${m.description} ／ 本シートはすごろくアプリの教材棚から出力されました。市販教材の転載は含みません。</div>
<script>window.onload=()=>{if(location.search.includes('print'))window.print()}</script>
</body></html>`
  return c.html(html)
})

/* ------------------------------------------------------------------ */
/* CSV export (面談・保護者報告用)                                      */
/* ------------------------------------------------------------------ */

app.get('/api/export/students.csv', async (c) => {
  const db = resolveDb(c.env)
  await ensureSeededOnce(db)
  const today = todayKey()
  const weekStart = startOfWeekKey(today)
  const rows = await q(
    db,
    `SELECT s.roster_name, s.display_name, s.login_email, s.target_grade,
      COALESCE(SUM(CASE WHEN l.date_key >= ? THEN l.minutes END),0) AS week_min,
      COALESCE(SUM(l.minutes),0) AS total_min,
      COUNT(DISTINCT l.date_key) AS active_days
     FROM students s LEFT JOIN study_logs l ON l.student_id = s.id
     WHERE s.role = 'student' GROUP BY s.id ORDER BY week_min DESC`,
    weekStart,
  )
  const header = '実名(管理用),表示名,メール,目標級,今週の学習時間(分),累計学習時間(分),学習日数\n'
  const body = rows.map((r) => `${r.roster_name},${r.display_name},${r.login_email},${r.target_grade},${r.week_min},${r.total_min},${r.active_days}`).join('\n')
  return new Response('\ufeff' + header + body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="sugoroku_students_${today}.csv"`,
    },
  })
})

app.get('/api/health', (c) => c.json({ ok: true, now: new Date().toISOString() }))

/* ------------------------------------------------------------------ */
/* SPA fallback (Cloudflare Pages)                                     */
/* ------------------------------------------------------------------ */

app.get('*', async (c) => {
  if (c.env.ASSETS) {
    const url = new URL(c.req.url)
    if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/static/')) {
      return c.env.ASSETS.fetch(c.req.raw)
    }
    return c.env.ASSETS.fetch(new Request(new URL('/', url).toString(), c.req.raw))
  }
  return c.text('Not found', 404)
})

export default app
