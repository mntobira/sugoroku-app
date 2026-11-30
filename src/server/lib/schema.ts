/**
 * スキーマ & シード
 * ---------------------------------------------------------------
 * Cloudflare D1 (SQLite)。初回リクエスト時に自動で構築・シードする。
 * Firestore へ移行する際は、このスキーマのコレクション名をそのまま
 * 流用できるようにパス設計を合わせている（docs/INTEGRATION.md 参照）。
 */
import type { D1Database } from '../types'
import { ROUTE_12W, GRADE_CODE } from '../content/catalog'
import { todayKey, shiftDays } from '../lib/date'

const DDL = `
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY, name TEXT, teacher_name TEXT, invite_code TEXT, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY, class_id TEXT, roster_name TEXT, display_name TEXT,
  target_grade TEXT, role TEXT, avatar_tone TEXT, login_email TEXT,
  joined_at INTEGER, last_seen_at INTEGER
);
CREATE TABLE IF NOT EXISTS study_logs (
  id TEXT PRIMARY KEY, student_id TEXT, date_key TEXT, minutes INTEGER,
  unit_code TEXT, skill TEXT, grade TEXT, content TEXT, memo TEXT,
  tile_id TEXT, status TEXT, created_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_logs_student_date ON study_logs(student_id, date_key);
CREATE TABLE IF NOT EXISTS routes (
  id TEXT PRIMARY KEY, student_id TEXT, name TEXT, template TEXT, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS tiles (
  id TEXT PRIMARY KEY, route_id TEXT, student_id TEXT, position INTEGER,
  title TEXT, subtitle TEXT, unit_codes TEXT, skill TEXT, minutes INTEGER,
  status TEXT, source_type TEXT, approved_by TEXT, approved_at INTEGER,
  completed_at INTEGER, note TEXT
);
CREATE TABLE IF NOT EXISTS homework (
  id TEXT PRIMARY KEY, class_id TEXT, title TEXT, unit_codes TEXT,
  skill_breakdown TEXT, daily_quota INTEGER, start_at INTEGER, due_at INTEGER,
  target_students TEXT, created_at INTEGER, status TEXT, memo TEXT
);
CREATE TABLE IF NOT EXISTS homework_progress (
  homework_id TEXT, student_id TEXT, solved INTEGER, updated_at INTEGER,
  PRIMARY KEY (homework_id, student_id)
);
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY, class_id TEXT, title TEXT, body TEXT, author TEXT,
  created_at INTEGER, pinned INTEGER
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, class_id TEXT, thread_key TEXT, from_id TEXT, to_id TEXT,
  body TEXT, created_at INTEGER, read_at INTEGER, attachment TEXT
);
CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY, student_id TEXT, class_id TEXT, kind TEXT, unit_code TEXT,
  title TEXT, body TEXT, word_count INTEGER, warnings TEXT, status TEXT,
  score REAL, comment TEXT, corrected TEXT, created_at INTEGER, reviewed_at INTEGER
);
CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY, student_id TEXT, unit_code TEXT, skill TEXT,
  total INTEGER, correct INTEGER, seconds INTEGER, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS announcements_read (
  announcement_id TEXT, student_id TEXT, read_at INTEGER,
  PRIMARY KEY (announcement_id, student_id)
);
`

/* deterministic PRNG so the demo is stable across deploys */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

type SeedStudent = {
  id: string
  roster: string
  display: string
  grade: '2級' | '準2級'
  role: 'student' | 'owner' | 'staff'
  tone: string
  email: string
}

const STUDENTS: SeedStudent[] = [
  { id: 'u_hiramatsu', roster: '平松 紘一', display: 'ひらまつ', grade: '2級', role: 'student', tone: '#C8352B', email: 'hiramatsu@sugoroku.example' },
  { id: 'u_minato', roster: '佐藤 湊', display: 'みなと', grade: '2級', role: 'student', tone: '#2F6D5A', email: 'minato@sugoroku.example' },
  { id: 'u_hinata', roster: '鈴木 陽向', display: 'ひなた', grade: '2級', role: 'student', tone: '#3A5C8C', email: 'hinata@sugoroku.example' },
  { id: 'u_ren', roster: '高橋 蓮', display: 'れん', grade: '準2級', role: 'student', tone: '#9A4A6B', email: 'ren@sugoroku.example' },
  { id: 'u_yuna', roster: '田中 結菜', display: 'ゆいな', grade: '2級', role: 'student', tone: '#B8894A', email: 'yuna@sugoroku.example' },
  { id: 'u_yuma', roster: '伊藤 悠真', display: 'ゆうま', grade: '準2級', role: 'student', tone: '#6B7A4A', email: 'yuma@sugoroku.example' },
  { id: 'u_kaede', roster: '渡辺 楓', display: 'かえで', grade: '2級', role: 'student', tone: '#7A4A8A', email: 'kaede@sugoroku.example' },
  { id: 'u_rin', roster: '山本 凛', display: 'りん', grade: '準2級', role: 'student', tone: '#A0522D', email: 'rin@sugoroku.example' },
  { id: 'u_sota', roster: '中村 颯太', display: 'そうた', grade: '2級', role: 'student', tone: '#37524B', email: 'sota@sugoroku.example' },
  // 講師アカウント（オーナー＋講師スタッフ）
  { id: 'u_nishiyama', roster: '西山 講師', display: '西山', grade: '2級', role: 'owner', tone: '#1B1917', email: 'nishiyama@sugoroku.example' },
  { id: 'u_fujisawa', roster: '藤沢 講師', display: '藤沢', grade: '2級', role: 'staff', tone: '#2B3E5C', email: 'fujisawa@sugoroku.example' },
  { id: 'u_isowa', roster: '磯和 講師', display: '磯和', grade: '2級', role: 'staff', tone: '#3E6B57', email: 'isowa@sugoroku.example' },
]

const ALL_SKILLS = ['vocab', 'reading', 'listening', 'writing', 'speaking'] as const
const SKILL_WEIGHTS = [0.32, 0.28, 0.24, 0.09, 0.07]

function pickSkill(r: number): (typeof ALL_SKILLS)[number] {
  let acc = 0
  for (let i = 0; i < ALL_SKILLS.length; i++) {
    acc += SKILL_WEIGHTS[i]
    if (r <= acc) return ALL_SKILLS[i]
  }
  return 'vocab'
}

export async function ensureSeeded(db: D1Database): Promise<void> {
  const statements = DDL.split(';')
    .map((q) => q.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  for (const sql of statements) {
    await db.prepare(sql).run()
  }
  const row = await db.prepare('SELECT v FROM meta WHERE k = ?').bind('seeded').first<{ v: string }>()
  if (row?.v === 'v4') return

  const now = Date.now()
  const stmts: { sql: string; args: unknown[] }[] = []
  const add = (sql: string, args: unknown[]) => stmts.push({ sql, args })

  add('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)', ['seeded', 'v4'])
  add('INSERT OR REPLACE INTO classes (id, name, teacher_name, invite_code, created_at) VALUES (?, ?, ?, ?, ?)', [
    'c_sugoroku', 'すごろく英検クラス（2026 前期）', '西山 講師', 'SUGO-2026', now,
  ])

  for (const s of STUDENTS) {
    add(
      'INSERT OR REPLACE INTO students (id, class_id, roster_name, display_name, target_grade, role, avatar_tone, login_email, joined_at, last_seen_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [s.id, 'c_sugoroku', s.roster, s.display, s.grade, s.role, s.tone, s.email, now - 90 * 86400000, now],
    )
  }

  const rand = rng(20260301)
  const studentsOnly = STUDENTS.filter((s) => s.role === 'student')

  studentsOnly.forEach((s, idx) => {
    // ---- 学習ログ 28日分（5技能すべてがグラフに出るようシード） ----
    for (let d = 27; d >= 0; d--) {
      const key = shiftDays(-d)
      const gap = (idx === 3 && d <= 4) || (idx === 6 && d >= 1 && d <= 5)
      const weekend = [0, 6].includes(new Date(`${key}T00:00:00Z`).getUTCDay())
      if (gap || (weekend && rand() < 0.45) || rand() < 0.1) continue

      const sessions = rand() > 0.55 ? 2 : 1
      for (let sess = 0; sess < sessions; sess++) {
        const base = 18 + Math.floor(rand() * 48)
        const skill = pickSkill(rand())
        const gradeCode = GRADE_CODE[s.grade]
        const round = 1 + Math.floor(rand() * 5)
        const suffix =
          skill === 'listening' ? 'l1'
            : skill === 'reading' ? 'w2'
            : skill === 'writing' ? 'wr'
            : skill === 'speaking' ? 'l2'
            : 'w1'
        const unit = `${gradeCode}-r${round}-${suffix}`
        const titleMap: Record<string, string> = {
          vocab: '語彙 大問1・パス単',
          reading: '長文読解 大問2・3',
          listening: 'リスニング 第1・2部',
          writing: '英作文 80〜100語演習',
          speaking: 'S-CBT 音読・応答練習',
        }
        add(
          'INSERT OR REPLACE INTO study_logs (id, student_id, date_key, minutes, unit_code, skill, grade, content, memo, tile_id, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
          [
            `log_${s.id}_${key}_${sess}`,
            s.id,
            key,
            base,
            unit,
            skill,
            s.grade,
            `${s.grade} 第${round}回 ${titleMap[skill]}`,
            '',
            null,
            'approved',
            new Date(`${key}T${sess === 0 ? '19' : '21'}:15:00+09:00`).getTime(),
          ],
        )
      }
    }

    // ---- 演習正答率ログ (attempts) ----
    for (let a = 0; a < 6; a++) {
      const sk = ALL_SKILLS[a % 3]
      const total = sk === 'reading' ? 6 : 10
      const baseAcc = [0.78, 0.85, 0.68, 0.58, 0.88, 0.72, 0.81, 0.66, 0.84][idx] ?? 0.75
      const drift = (a / 6) * 0.12 - 0.04
      const correct = Math.max(1, Math.min(total, Math.round(total * (baseAcc + drift))))
      add(
        'INSERT OR REPLACE INTO attempts (id, student_id, unit_code, skill, total, correct, seconds, created_at) VALUES (?,?,?,?,?,?,?,?)',
        [
          `att_${s.id}_${a}`,
          s.id,
          `${GRADE_CODE[s.grade]}-r${(a % 5) + 1}-${sk === 'listening' ? 'l1' : sk === 'reading' ? 'w2' : 'w1'}`,
          sk,
          total,
          correct,
          420 + a * 35,
          now - (6 - a) * 3 * 86400000,
        ],
      )
    }

    // ---- ルート & マス ----
    const routeId = `route_${s.id}`
    add('INSERT OR REPLACE INTO routes (id, student_id, name, template, created_at) VALUES (?,?,?,?,?)', [
      routeId,
      s.id,
      `${s.grade} 12週合格ルート`,
      'route-12w',
      now - 20 * 86400000,
    ])

    const done = [4, 6, 3, 1, 7, 2, 6, 4, 5][idx] ?? 3
    const pending = idx % 3 === 0 ? 1 : 0
    ROUTE_12W.forEach((t, i) => {
      let status: string = 'todo'
      if (i < done) status = 'done'
      else if (i === done && pending) status = 'pending'
      else if (i === done) status = 'active'
      else if (i === done + 1 && idx % 2 === 0) status = 'active'
      add(
        'INSERT OR REPLACE INTO tiles (id, route_id, student_id, position, title, subtitle, unit_codes, skill, minutes, status, source_type, approved_by, approved_at, completed_at, note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [
          `tile_${s.id}_${i}`,
          routeId,
          s.id,
          i,
          t.title,
          t.subtitle,
          JSON.stringify(t.unitCodes),
          t.skill,
          t.minutes,
          status,
          t.sourceType,
          status === 'done' ? 'u_nishiyama' : null,
          status === 'done' ? now - (done - i) * 2 * 86400000 : null,
          status === 'done' ? now - (done - i) * 2 * 86400000 : null,
          '',
        ],
      )
    })

    // ---- 今週の宿題 ----
    const hwId = `hw_${s.id}`
    add(
      'INSERT OR REPLACE INTO homework (id, class_id, title, unit_codes, skill_breakdown, daily_quota, start_at, due_at, target_students, created_at, status, memo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [
        hwId,
        'c_sugoroku',
        `${s.grade} 第${2 + (idx % 3)}回 リーディング10問＋リスニング10問＋単語30語`,
        JSON.stringify(['e2-r2-w1', 'e2-r2-l1', 'e2-v-s2']),
        JSON.stringify({ reading: 10, listening: 10, vocab: 30 }),
        10,
        now - 2 * 86400000,
        now + 5 * 86400000,
        JSON.stringify([s.id]),
        now - 2 * 86400000,
        'active',
        '運動部の子は1日10問でOK。まとめ解きをしないこと。',
      ],
    )
    add('INSERT OR REPLACE INTO homework_progress (homework_id, student_id, solved, updated_at) VALUES (?,?,?,?)', [
      hwId,
      s.id,
      [32, 42, 18, 6, 50, 14, 34, 24, 45][idx] ?? 20,
      now,
    ])

    // ---- ライティング提出 ----
    if (idx % 2 === 0) {
      add(
        'INSERT OR REPLACE INTO submissions (id, student_id, class_id, kind, unit_code, title, body, word_count, warnings, status, score, comment, corrected, created_at, reviewed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [
          `sub_w_${s.id}`,
          s.id,
          'c_sugoroku',
          'writing',
          'e2-r4-wr',
          'Agree or disagree: Students should study abroad.',
          'I agree with the idea that students should study abroad. There are two reasons. First, they can learn English faster because they have to use it every day. Second, they can understand other cultures. However, studying abroad is expensive. In conclusion, I think studying abroad is good for students who want to improve their English.',
          58,
          JSON.stringify(['語数が80語に届いていません']),
          idx === 0 ? 'submitted' : 'reviewed',
          idx === 0 ? null : 22,
          idx === 0 ? null : '理由が2つ明示されていて型は良い。具体例を1文足すと23点台に乗ります。',
          idx === 0 ? null : 'I agree with the idea that students should study abroad. There are two reasons. First, they can learn English faster because they have to use it every day. For example, my friend became able to speak without hesitation after six months. Second, they can understand other cultures. However, studying abroad is expensive. In conclusion, I think studying abroad is good for students who want to improve their English.',
          now - (idx + 1) * 86400000,
          idx === 0 ? null : now - idx * 86400000,
        ],
      )
    }

    // ---- S-CBTスピーキング模擬提出 ----
    if (idx === 0 || idx === 2 || idx === 4) {
      add(
        'INSERT OR REPLACE INTO submissions (id, student_id, class_id, kind, unit_code, title, body, word_count, warnings, status, score, comment, corrected, created_at, reviewed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [
          `sub_sp_${s.id}`,
          s.id,
          'c_sugoroku',
          'speaking',
          'e2-r2-sp',
          'S-CBT スピーキング模擬（音読＋No.1〜No.4 全5パート）',
          JSON.stringify({
            parts: [
              { id: 'reading_aloud', label: '音読パッセージ', sec: 28 },
              { id: 'q1', label: 'No.1 パッセージ質問', sec: 14 },
              { id: 'q2', label: 'No.2 イラスト描写', sec: 24 },
              { id: 'q3', label: 'No.3 受験者自身の意見', sec: 31 },
              { id: 'q4', label: 'No.4 社会トピック意見', sec: 34 },
            ],
            note: 'S-CBT本番形式カウントダウン演習で録音提出',
          }),
          5,
          JSON.stringify([]),
          idx === 4 ? 'reviewed' : 'submitted',
          idx === 4 ? 27 : null,
          idx === 4 ? '音読の区切り（チャンク）が明確で聞き取りやすいです。No.3は2文目をもう少しゆっくり話すと満点圏です。' : null,
          null,
          now - (idx + 1) * 43200000,
          idx === 4 ? now - 18000000 : null,
        ],
      )
    }

    // ---- 連絡（チャット） ----
    add('INSERT OR REPLACE INTO messages (id, class_id, thread_key, from_id, to_id, body, created_at, read_at, attachment) VALUES (?,?,?,?,?,?,?,?,?)', [
      `msg_${s.id}_1`,
      'c_sugoroku',
      `dm_${s.id}_u_nishiyama`,
      'u_nishiyama',
      s.id,
      `${s.roster.split(' ')[0]}さん、先週のリスニング第1部よくなってきました。今日は10問だけ、18分でやってみましょう。`,
      now - 3600000 * 20,
      now - 3600000 * 19,
      null,
    ])
    add('INSERT OR REPLACE INTO messages (id, class_id, thread_key, from_id, to_id, body, created_at, read_at, attachment) VALUES (?,?,?,?,?,?,?,?,?)', [
      `msg_${s.id}_2`,
      'c_sugoroku',
      `dm_${s.id}_u_nishiyama`,
      s.id,
      'u_nishiyama',
      idx === 0 ? '了解しました。部活が20時まであるので、帰ってからやります。' : 'ありがとうございます。やってみます。',
      now - 3600000 * 18,
      now - 3600000 * 17,
      null,
    ])
    if (idx === 0) {
      add('INSERT OR REPLACE INTO messages (id, class_id, thread_key, from_id, to_id, body, created_at, read_at, attachment) VALUES (?,?,?,?,?,?,?,?,?)', [
        'msg_u_hiramatsu_3',
        'c_sugoroku',
        'dm_u_hiramatsu_u_nishiyama',
        'u_nishiyama',
        'u_hiramatsu',
        'そのペースで大丈夫。21:30までに1マスだけ進めれば今日は合格です。',
        now - 3600000 * 3,
        null,
        null,
      ])
    }
  })

  // ---- お知らせ ----
  add('INSERT OR REPLACE INTO announcements (id, class_id, title, body, author, created_at, pinned) VALUES (?,?,?,?,?,?,?)', [
    'an_1',
    'c_sugoroku',
    '2月開講にあたって：1日1マスの約束',
    'すごろく英検クラスを開始します。大事なのは「1日1マス」。まとめて10マスより、毎日1マスです。記録は10秒で終わるので、部活から帰ったらまず記録してください。',
    '西山 講師',
    now - 2 * 86400000,
    1,
  ])
  add('INSERT OR REPLACE INTO announcements (id, class_id, title, body, author, created_at, pinned) VALUES (?,?,?,?,?,?,?)', [
    'an_2',
    'c_sugoroku',
    '12週ルート表を配布しました（教材棚）',
    '面談用の12週ルート表と、週次語彙小テスト12回分を教材棚に置きました。印刷してそのまま使えます。',
    '藤沢 講師',
    now - 5 * 86400000,
    0,
  ])
  add('INSERT OR REPLACE INTO announcements (id, class_id, title, body, author, created_at, pinned) VALUES (?,?,?,?,?,?,?)', [
    'an_3',
    'c_sugoroku',
    'S-CBT形式の録音練習を追加',
    '音読→No.1〜4の順で、本番と同じ流れで録音できます。提出した音声は講師が速度を変えて聴けます。',
    '磯和 講師',
    now - 8 * 86400000,
    0,
  ])

  for (let i = 0; i < stmts.length; i += 50) {
    const chunk = stmts.slice(i, i + 50)
    await db.batch(chunk.map((s) => db.prepare(s.sql).bind(...s.args)))
  }
}

let seedPromise: Promise<void> | null = null
export function ensureSeededOnce(db: D1Database): Promise<void> {
  if (!seedPromise) {
    seedPromise = ensureSeeded(db).catch((e) => {
      seedPromise = null
      throw e
    })
  }
  return seedPromise
}

export const DEMO_CLASS = 'c_sugoroku'
export const DEMO_STUDENTS = STUDENTS
export const TODAY = todayKey()
