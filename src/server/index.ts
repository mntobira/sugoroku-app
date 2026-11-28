import { Hono } from 'hono'
import { cors } from 'hono/cors'
import type { Bindings, D1Database } from './types'
import { ensureSeededOnce, DEMO_CLASS } from './lib/schema'
import {
  todayKey, shiftKey, startOfWeekKey, lastNDays, weekdayOf,
} from './lib/date'
import { UNITS, UNIT_MAP, MATERIALS, ROUTE_12W, SKILL_LABEL } from './content/catalog'
import { getQuestions } from './content/questions'

const app = new Hono<{ Bindings: Bindings }>()

app.use('/api/*', cors())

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
  // 今日まだ記録していない場合は昨日から数える
  if (!dates.has(k)) k = shiftKey(k, -1)
  while (dates.has(k)) {
    n++
    k = shiftKey(k, -1)
  }
  return n
}

function alertOf(a: { daysIdle: number; weekMinutes: number; hwRate: number; pending: number }) {
  if (a.daysIdle >= 3) return { level: 'danger' as const, label: `${a.daysIdle}日未入力`, reason: '停滞' }
  if (a.hwRate < 0.35) return { level: 'warn' as const, label: '宿題が遅れています', reason: '宿題遅延' }
  if (a.weekMinutes < 90) return { level: 'warn' as const, label: '今週の学習が少なめ', reason: '学習量不足' }
  if (a.pending > 0) return { level: 'info' as const, label: '承認待ちあり', reason: '承認待ち' }
  return { level: 'ok' as const, label: '順調', reason: '順調' }
}

/* ------------------------------------------------------------------ */
/* bootstrap                                                           */
/* ------------------------------------------------------------------ */

app.get('/api/bootstrap', async (c) => {
  const db = c.env.DB
  await ensureSeededOnce(db)
  const today = todayKey()

  const [cls] = await q(db, 'SELECT * FROM classes WHERE id = ?', DEMO_CLASS)
  const students = await q(db, 'SELECT * FROM students WHERE class_id = ? ORDER BY role DESC, target_grade DESC, id ASC', DEMO_CLASS)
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
  const attempts = await q(db, 'SELECT * FROM attempts ORDER BY created_at DESC LIMIT 400')

  const weekStart = startOfWeekKey(today)
  const last28 = lastNDays(28, today)

  const byStudent = (id: string) => logs.filter((l) => l.student_id === id)

  const studentSummaries = students
    .filter((s) => s.role === 'student')
    .map((s) => {
      const own = byStudent(s.id)
      const dates = new Set(own.map((l) => l.date_key))
      const todayMinutes = own.filter((l) => l.date_key === today).reduce((a, l) => a + l.minutes, 0)
      const weekMinutes = own.filter((l) => l.date_key >= weekStart).reduce((a, l) => a + l.minutes, 0)
      const ownTiles = tiles.filter((t) => t.student_id === s.id)
      const pending = ownTiles.filter((t) => t.status === 'pending').length
      const done = ownTiles.filter((t) => t.status === 'done').length
      const lastLog = own[0]?.date_key ?? null

      // 未入力日数（今日から遡って連続して記録がない日数）
      let idle = 0
      let cur = today
      while (idle < 99 && !dates.has(cur)) {
        idle++
        cur = shiftKey(cur, -1)
      }

      // その生徒に配信されている宿題（個別配信 or クラス全員配信）を最新優先で選ぶ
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
      const series = last28.map((k) => ({ date: k, minutes: own.filter((l) => l.date_key === k).reduce((a, l) => a + l.minutes, 0) }))
      const ownAttempts = attempts.filter((a) => a.student_id === s.id)
      const acc = ownAttempts.length
        ? ownAttempts.reduce((a, x) => a + x.correct / Math.max(1, x.total), 0) / ownAttempts.length
        : null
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
        series,
        tiles: { done, total: ownTiles.length, pending },
        homework: ownHw
          ? { id: ownHw.id, title: ownHw.title, solved: hwSolved, total: hwTotal, dueAt: ownHw.due_at, rate: hwRate }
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

  const teacherId = 'u_nishiyama'

  return c.json({
    today,
    weekStart,
    class: cls,
    teacher: students.find((s) => s.id === teacherId),
    students: studentSummaries,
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
      pendingWriting: submissions.filter((s) => s.status === 'submitted').length,
      unreadMessages: messages.filter((m) => m.to_id === teacherId && !m.read_at).length,
      idleStudents: studentSummaries.filter((s) => s.daysIdle >= 3).length,
      unreadByStudent: Object.fromEntries(studentSummaries.map((s) => [s.id, s.messageUnread])),
    },
  })
})

/* ------------------------------------------------------------------ */
/* study logs                                                          */
/* ------------------------------------------------------------------ */

app.post('/api/logs', async (c) => {
  const db = c.env.DB
  await ensureSeededOnce(db)
  const body = await c.req.json<{
    studentId: string
    minutes: number
    unitCode?: string
    content?: string
    memo?: string
    tileId?: string | null
    dateKey?: string
    submitForApproval?: boolean
  }>()

  const unit = body.unitCode ? UNIT_MAP[body.unitCode] : undefined
  const dateKey = body.dateKey ?? todayKey()
  const id = `log_${body.studentId}_${dateKey}_${Date.now()}`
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
      unit?.skill ?? 'reading',
      unit?.grade ?? '2級',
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
  const db = c.env.DB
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
  const db = c.env.DB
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

/** 1週間の宿題テキスト → すごろくのマスに自動変換 */
app.post('/api/tiles/auto', async (c) => {
  const db = c.env.DB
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
    // 単元コードをタイトルから推定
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
  const db = c.env.DB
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

  // 週次宿題をそのまま盤面のマスとして配信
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
  const db = c.env.DB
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
  const db = c.env.DB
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
  const db = c.env.DB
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
  const db = c.env.DB
  const { threadKey, readerId } = await c.req.json<{ threadKey: string; readerId: string }>()
  await db.prepare('UPDATE messages SET read_at = ? WHERE thread_key = ? AND to_id = ? AND read_at IS NULL')
    .bind(Date.now(), threadKey, readerId).run()
  return c.json({ ok: true })
})

app.post('/api/announcements', async (c) => {
  const db = c.env.DB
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
    .bind(id, DEMO_CLASS, title, body, author ?? '西山', Date.now(), pinned ? 1 : 0)
    .run()
  return c.json({ ok: true, id })
})

/* ------------------------------------------------------------------ */
/* writing submissions                                                 */
/* ------------------------------------------------------------------ */

app.post('/api/submissions', async (c) => {
  const db = c.env.DB
  await ensureSeededOnce(db)
  const { studentId, unitCode, title, body } = await c.req.json<{
    studentId: string
    unitCode: string
    title: string
    body: string
  }>()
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

app.post('/api/submissions/:id/review', async (c) => {
  const db = c.env.DB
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
  const db = c.env.DB
  await ensureSeededOnce(db)
  const today = todayKey()
  const weekStart = startOfWeekKey(today)
  const rows = await q(
    db,
    `SELECT s.roster_name, s.target_grade,
      COALESCE(SUM(CASE WHEN l.date_key >= ? THEN l.minutes END),0) AS week_min,
      COALESCE(SUM(l.minutes),0) AS total_min,
      COUNT(DISTINCT l.date_key) AS active_days
     FROM students s LEFT JOIN study_logs l ON l.student_id = s.id
     WHERE s.role = 'student' GROUP BY s.id ORDER BY week_min DESC`,
    weekStart,
  )
  const header = '氏名,目標級,今週の学習時間(分),累計学習時間(分),学習日数\n'
  const body = rows.map((r) => `${r.roster_name},${r.target_grade},${r.week_min},${r.total_min},${r.active_days}`).join('\n')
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
