import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { Card, Label, Badge, Avatar, Bar, Ring, Sparkline, Stat, SectionHead, Empty, Meter, Sheet, useToast } from '../../lib/ui'
import {
  IconAlert, IconChat, IconChevron, IconClock, IconFlame, IconCheck,
  IconArrowLeft, IconTarget, IconTrend, IconPen, IconMic, IconBook, IconArrowRight,
} from '../../lib/icons'
import { duration, pct, mdw, SKILL_JA, SKILL_COLOR, STATUS_JA, relativeTime, parseKey, WEEK_JA } from '../../lib/format'

export function StudentDetailScreen({ go, studentId }: { go: GoFn; studentId: string | null }) {
  const data = useData()
  const [picker, setPicker] = useState(false)
  const [heat, setHeat] = useState(false)

  const student = data.students.find((s) => s.id === studentId) ?? data.students[0]

  const tiles = useMemo(
    () => data.tiles.filter((t) => t.student_id === student?.id).sort((a, b) => a.position - b.position),
    [data.tiles, student?.id],
  )

  const subs = data.submissions.filter((s) => s.student_id === student?.id)

  if (!student) return null

  const doneTiles = tiles.filter((t) => t.status === 'done').length
  const skillEntries = (['vocab', 'reading', 'listening', 'writing', 'speaking'] as const).map((k) => ({
    k, v: student.bySkill[k] ?? 0,
  }))
  const skillMax = Math.max(...skillEntries.map((x) => x.v), 1)

  const gradeSkill = Object.entries(student.byGradeSkill).sort((a, b) => b[1] - a[1])

  const max = Math.max(...student.series.map((s) => s.minutes), 1)

  return (
    <div className="fade-in">
      {/* ---------- header ---------- */}
      <div className="row gap-12 mb-16" style={{ alignItems: 'center' }}>
        <Avatar name={student.rosterName} tone={student.tone} size="lg" ring />
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="row gap-8 wrap">
            <h1 style={{ fontSize: 21 }}>{student.rosterName}</h1>
            <Badge tone="outline" led={false}>{student.grade}</Badge>
          </div>
          <div className="row gap-8 wrap" style={{ marginTop: 4 }}>
            <span className="tiny faint">
              最終入力 {student.lastLogDate ? relativeTime(parseKey(student.lastLogDate).getTime()) : '記録なし'}
            </span>
            {student.streak > 0 && (
              <span className="badge badge-outline" style={{ padding: '0 6px', fontSize: 10 }}>
                <IconFlame size={9} /> {student.streak}日連続
              </span>
            )}
          </div>
        </div>
        <button className="btn btn-ghost btn-sm focusable" onClick={() => setPicker(true)}>
          切替
        </button>
      </div>

      {/* ---------- alert ---------- */}
      {student.alert.level !== 'ok' && (
        <Card
          className="mb-16"
          style={{
            borderColor: student.alert.level === 'danger' ? 'var(--shu)' : 'var(--amber)',
            background: student.alert.level === 'danger' ? 'var(--shu-soft)' : 'var(--amber-soft)',
            padding: '14px 16px',
          }}
        >
          <div className="row gap-10">
            <IconAlert size={17} style={{ color: student.alert.level === 'danger' ? 'var(--shu)' : 'var(--amber)', flexShrink: 0 }} />
            <div className="grow">
              <div className="small" style={{ fontWeight: 700 }}>{student.alert.label}</div>
              <div className="tiny muted">
                {student.alert.level === 'danger'
                  ? '3日以上入力がありません。まずは短い声かけを。'
                  : student.alert.reason === '宿題遅延'
                    ? `宿題の消化率が ${pct(student.homework?.rate ?? 0)} です。1日あたりの問数を下げる提案を。`
                    : student.alert.reason === '学習量不足'
                      ? `今週は ${duration(student.weekMinutes)}。まず1マスに絞りましょう。`
                      : '承認待ちのマスがあります。'}
              </div>
            </div>
            <button
              className="btn btn-primary btn-sm focusable"
              onClick={() => go('messages', { thread: `dm_${student.id}_u_nishiyama` })}
            >
              <IconChat size={13} />
              連絡
            </button>
          </div>
        </Card>
      )}

      {/* ---------- KPI ---------- */}
      <div className="grid grid-4 mb-20">
        <Card style={{ padding: '14px 15px' }}>
          <div className="stat-label mb-12" style={{ marginBottom: 4 }}>今週</div>
          <div className="num" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1 }}>{student.weekMinutes}<span className="stat-unit">分</span></div>
          <div className="tiny faint" style={{ marginTop: 2 }}>今日 {student.todayMinutes}分</div>
        </Card>
        <Card style={{ padding: '14px 15px' }}>
          <div className="stat-label mb-12" style={{ marginBottom: 4 }}>累計</div>
          <div className="num" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1 }}>{Math.round(student.totalMinutes / 60)}<span className="stat-unit">時間</span></div>
          <div className="tiny faint" style={{ marginTop: 2 }}>{student.logs.length}回の記録</div>
        </Card>
        <Card style={{ padding: '14px 15px' }}>
          <div className="stat-label mb-12" style={{ marginBottom: 4 }}>盤面</div>
          <div className="num" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1 }}>{doneTiles}<span className="stat-unit">/{tiles.length}</span></div>
          <div className="tiny faint" style={{ marginTop: 2 }}>承認待ち {student.tiles.pending}</div>
        </Card>
        <Card style={{ padding: '14px 15px' }}>
          <div className="stat-label mb-12" style={{ marginBottom: 4 }}>宿題消化</div>
          <div className="num" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1, color: (student.homework?.rate ?? 0) >= 0.7 ? 'var(--moss)' : 'var(--shu)' }}>
            {pct(student.homework?.rate ?? 0)}
          </div>
          <div className="tiny faint" style={{ marginTop: 2 }}>{student.homework?.solved ?? 0}/{student.homework?.total ?? 0}問</div>
        </Card>
      </div>

      <div className="split">
        <div>
          {/* ---------- calendar heatmap ---------- */}
          <Card className="mb-16">
            <div className="row gap-8 mb-16" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <Label>日別の学習時間（28日）</Label>
              <span className="tiny faint">{duration(student.series.reduce((a, s) => a + s.minutes, 0))}</span>
            </div>
            <div className="cal" style={{ marginBottom: 5 }}>
              {['月', '火', '水', '木', '金', '土', '日'].map((w) => (
                <div key={w} className="tiny faint center" style={{ fontSize: 9 }}>{w}</div>
              ))}
            </div>
            <div className="cal">
              {/* 月初めの空白 */}
              {Array.from({ length: (parseKey(student.series[0]?.date ?? data.today).getUTCDay() + 6) % 7 }).map((_, i) => (
                <div key={`e${i}`} />
              ))}
              {student.series.map((d) => {
                const lv = d.minutes === 0 ? 0 : d.minutes < 30 ? 1 : d.minutes < 60 ? 2 : d.minutes < 100 ? 3 : 4
                return (
                  <div
                    key={d.date}
                    className={`cal-day${lv ? ` has-${lv}` : ''}`}
                    title={`${mdw(d.date)} ${d.minutes}分`}
                  >
                    {parseKey(d.date).getUTCDate()}
                  </div>
                )
              })}
            </div>
            <div className="row gap-6 mt-12" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
              <span className="tiny faint">少</span>
              {[0, 1, 2, 3, 4].map((l) => (
                <div key={l} className={`cal-day${l ? ` has-${l}` : ''}`} style={{ width: 11, height: 11, borderRadius: 3, aspectRatio: 'auto' }} />
              ))}
              <span className="tiny faint">多</span>
            </div>
          </Card>

          {/* ---------- skill breakdown ---------- */}
          <Card className="mb-16">
            <Label>級×技能の内訳</Label>
            <div className="stack gap-8" style={{ marginTop: 8 }}>
              {gradeSkill.length === 0 && <span className="tiny faint">記録がありません</span>}
              {gradeSkill.slice(0, 7).map(([key, min]) => {
                const [grade, skill] = key.split(':')
                const maxG = gradeSkill[0][1]
                return (
                  <div key={key} className="row gap-10">
                    <span className="tiny" style={{ width: 92, flexShrink: 0 }}>
                      {grade} {SKILL_JA[skill] ?? skill}
                    </span>
                    <div className="grow">
                      <Bar value={min / maxG} thickness="thin" tone="ai" />
                    </div>
                    <span className="tiny num" style={{ width: 52, textAlign: 'right' }}>{min}分</span>
                  </div>
                )
              })}
            </div>
            <div className="rule" />
            <div className="stack gap-8">
              {skillEntries.map((s) => (
                <Meter key={s.k} name={SKILL_JA[s.k]} value={s.v} max={skillMax} color={SKILL_COLOR[s.k]} />
              ))}
            </div>
          </Card>

          {/* ---------- tiles ---------- */}
          <Card className="mb-16">
            <div className="row gap-8 mb-12" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <Label>盤面の進捗</Label>
              <span className="tiny faint num">{doneTiles}/{tiles.length}</span>
            </div>
            <Bar value={tiles.length ? doneTiles / tiles.length : 0} thickness="thin" tone="moss" />
            <div className="stack gap-4 mt-12" style={{ marginTop: 10, gap: 1 }}>
              {tiles.slice(0, 8).map((t) => (
                <div key={t.id} className="row gap-8" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                  <span
                    className="num"
                    style={{
                      width: 20, height: 20, borderRadius: 6, flexShrink: 0, display: 'grid', placeItems: 'center',
                      fontSize: 9.5, fontWeight: 700,
                      background: t.status === 'done' ? 'var(--moss)' : t.status === 'pending' ? 'var(--amber)' : 'var(--paper-2)',
                      color: t.status === 'done' || t.status === 'pending' ? '#fff' : 'var(--ink-4)',
                    }}
                  >
                    {t.status === 'done' ? <IconCheck size={10} /> : t.position + 1}
                  </span>
                  <span className="tiny grow clamp-2" style={{ lineHeight: 1.5 }}>{t.title}</span>
                  <span className="tiny faint nowrap">{STATUS_JA[t.status]}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* ---------- submissions ---------- */}
          <Card>
            <div className="row gap-8 mb-12" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <Label>提出物</Label>
              <span className="tiny faint">{subs.length}件</span>
            </div>
            {subs.length === 0 ? (
              <div className="tiny faint" style={{ padding: '10px 0' }}>まだ提出はありません</div>
            ) : (
              <div className="stack gap-8">
                {subs.slice(0, 4).map((s) => (
                  <div key={s.id} className="card card-paper" style={{ padding: 11 }}>
                    <div className="row gap-8">
                      <IconPen size={13} className="faint" />
                      <span className="tiny grow clamp-2" style={{ lineHeight: 1.5 }}>{s.title.slice(0, 50)}</span>
                      {s.status === 'reviewed' ? (
                        <span className="badge badge-done" style={{ fontSize: 10 }}>{s.score}点</span>
                      ) : (
                        <span className="badge badge-pending" style={{ fontSize: 10 }}>未添削</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* ---------- right column ---------- */}
        <div>
          <Card className="mb-16">
            <Label>直近14日</Label>
            <Sparkline data={student.series.slice(-14).map((s) => s.minutes)} height={64} />
            <div className="rule" />
            <div className="row gap-16">
              <Stat value={Math.round(student.weekMinutes / 7)} unit="分" label="1日平均" />
              <div className="divider-v" style={{ height: 30 }} />
              <Stat value={student.accuracy != null ? Math.round(student.accuracy * 100) : '—'} unit={student.accuracy != null ? '%' : ''} label="演習正答率" />
            </div>
          </Card>

          {student.homework && (
            <Card className="mb-16">
              <Label>今週の宿題</Label>
              <div className="small" style={{ fontWeight: 600, lineHeight: 1.55, marginTop: 4 }}>{student.homework.title}</div>
              <div className="row gap-8 mt-12" style={{ marginTop: 10 }}>
                <div className="grow"><Bar value={student.homework.rate} thickness="thin" /></div>
                <span className="tiny num" style={{ fontWeight: 700 }}>{pct(student.homework.rate)}</span>
              </div>
            </Card>
          )}

          <Card>
            <Label>記録タイムライン</Label>
            <div className="stack" style={{ marginTop: 6, maxHeight: 300, overflowY: 'auto' }}>
              {student.logs.slice(0, 12).map((l) => (
                <div key={l.id} className="row gap-8" style={{ padding: '7px 0', borderBottom: '1px solid var(--line)', alignItems: 'flex-start' }}>
                  <div style={{ width: 3, alignSelf: 'stretch', borderRadius: 3, background: SKILL_COLOR[l.skill] ?? 'var(--ink-4)', flexShrink: 0 }} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="tiny" style={{ fontWeight: 600 }}>{l.content || SKILL_JA[l.skill]}</div>
                    <div className="tiny faint">{mdw(l.date_key)} ・ {SKILL_JA[l.skill]}</div>
                  </div>
                  <span className="tiny num faint nowrap">{l.minutes}分</span>
                </div>
              ))}
              {student.logs.length === 0 && <div className="tiny faint" style={{ padding: 8 }}>記録なし</div>}
            </div>
          </Card>

          <div className="stack gap-8 mt-16">
            <button className="btn btn-primary btn-block focusable" onClick={() => go('messages', { thread: `dm_${student.id}_u_nishiyama` })}>
              <IconChat size={15} />
              連絡する
            </button>
            <button className="btn btn-ghost btn-block focusable" onClick={() => go('dispatch', { student: student.id })}>
              <IconPen size={15} />
              この生徒に宿題を出す
            </button>
          </div>
        </div>
      </div>

      <Sheet open={picker} onClose={() => setPicker(false)} title="生徒を選択">
        <div className="list">
          {data.students.map((s) => (
            <button
              key={s.id}
              className="list-row press focusable"
              style={{ padding: '11px 4px' }}
              onClick={() => { setPicker(false); go('detail', { student: s.id }) }}
            >
              <Avatar name={s.rosterName} tone={s.tone} size="sm" />
              <div className="grow">
                <div className="small" style={{ fontWeight: 600 }}>{s.rosterName}</div>
                <div className="tiny faint">{s.grade} ・ 今週 {s.weekMinutes}分</div>
              </div>
              {s.id === student.id && <IconCheck size={15} style={{ color: 'var(--shu)' }} />}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
