import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { Card, Label, Badge, Avatar, Bar, Sparkline, Stat, SectionHead, Empty, Meter } from '../../lib/ui'
import {
  IconAlert, IconUsers, IconClock, IconTarget, IconChevron, IconChat, IconFlame, IconDownload,
} from '../../lib/icons'
import { duration, pct, SKILL_JA, SKILL_COLOR } from '../../lib/format'

type SortKey = 'alert' | 'week' | 'rate' | 'name'

export function ClassroomScreen({ go }: { go: GoFn }) {
  const data = useData()
  const [sort, setSort] = useState<SortKey>('alert')
  const [filter, setFilter] = useState<'all' | 'danger' | 'pending'>('all')

  const students = data.students
  const totalWeek = students.reduce((a, s) => a + s.weekMinutes, 0)
  const avgWeek = students.length ? Math.round(totalWeek / students.length) : 0
  const activeToday = students.filter((s) => s.todayMinutes > 0).length
  const pendingTiles = data.counts.pendingTiles
  const pendingWriting = data.counts.pendingWriting

  const filtered = useMemo(() => {
    let list = [...students]
    if (filter === 'danger') list = list.filter((s) => s.alert.level === 'danger' || s.daysIdle >= 3)
    if (filter === 'pending') list = list.filter((s) => s.tiles.pending > 0)
    const rank = { danger: 0, warn: 1, info: 2, ok: 3 }
    if (sort === 'alert') list.sort((a, b) => rank[a.alert.level] - rank[b.alert.level] || a.weekMinutes - b.weekMinutes)
    if (sort === 'week') list.sort((a, b) => b.weekMinutes - a.weekMinutes)
    if (sort === 'rate') list.sort((a, b) => (a.homework?.rate ?? 1) - (b.homework?.rate ?? 1))
    if (sort === 'name') list.sort((a, b) => a.rosterName.localeCompare(b.rosterName, 'ja'))
    return list
  }, [students, sort, filter])

  const needsAttention = students.filter((s) => s.alert.level === 'danger' || s.alert.level === 'warn')
  const skillAgg = (['vocab', 'reading', 'listening', 'writing', 'speaking'] as const).map((k) => ({
    k,
    v: students.reduce((a, s) => a + (s.bySkill[k] ?? 0), 0),
  }))
  const skillMax = Math.max(...skillAgg.map((s) => s.v), 1)

  return (
    <div className="fade-in">
      {/* ---------- KPI ---------- */}
      <section className="mb-20">
        <div className="row gap-12 mb-16" style={{ alignItems: 'flex-start' }}>
          <div className="grow">
            <div className="eyebrow" style={{ marginBottom: 4 }}>Class overview</div>
            <h1 style={{ fontSize: 23 }}>教室の進捗</h1>
            <p className="tiny faint" style={{ marginTop: 5 }}>
              承認待ちのマスを確認して、生徒の一歩を認めてあげましょう。
            </p>
          </div>
          <a className="btn btn-ghost btn-sm focusable" href="/api/export/students.csv" download>
            <IconDownload size={14} />
            CSV
          </a>
        </div>

        <div className="grid grid-4">
          <Card className="rise" style={{ padding: '15px 16px', borderColor: pendingTiles ? 'var(--amber)' : undefined }}>
            <div className="row gap-8" style={{ marginBottom: 6 }}>
              <IconTarget size={14} style={{ color: 'var(--amber)' }} />
              <span className="stat-label">承認待ち</span>
            </div>
            <div className="num" style={{ fontSize: 27, fontWeight: 700, lineHeight: 1.1, color: pendingTiles ? 'var(--amber)' : 'var(--ink)' }}>
              {pendingTiles + pendingWriting}
            </div>
            <div className="tiny faint" style={{ marginTop: 2 }}>
              マス{pendingTiles} ／ 添削{pendingWriting}
            </div>
          </Card>

          <Card className="rise" style={{ padding: '15px 16px', animationDelay: '50ms' }}>
            <div className="row gap-8" style={{ marginBottom: 6 }}>
              <IconUsers size={14} className="faint" />
              <span className="stat-label">生徒</span>
            </div>
            <div className="num" style={{ fontSize: 27, fontWeight: 700, lineHeight: 1.1 }}>{students.length}</div>
            <div className="tiny faint" style={{ marginTop: 2 }}>今日 {activeToday}名が学習</div>
          </Card>

          <Card className="rise" style={{ padding: '15px 16px', animationDelay: '100ms' }}>
            <div className="row gap-8" style={{ marginBottom: 6 }}>
              <IconAlert size={14} style={{ color: data.counts.idleStudents ? 'var(--shu)' : 'var(--ink-4)' }} />
              <span className="stat-label">3日以上未入力</span>
            </div>
            <div className="num" style={{ fontSize: 27, fontWeight: 700, lineHeight: 1.1, color: data.counts.idleStudents ? 'var(--shu)' : 'var(--ink)' }}>
              {data.counts.idleStudents}
            </div>
            <div className="tiny faint" style={{ marginTop: 2 }}>
              {needsAttention.length}名が要フォロー
            </div>
          </Card>

          <Card className="rise" style={{ padding: '15px 16px', animationDelay: '150ms' }}>
            <div className="row gap-8" style={{ marginBottom: 6 }}>
              <IconClock size={14} className="faint" />
              <span className="stat-label">今週の平均</span>
            </div>
            <div className="num" style={{ fontSize: 27, fontWeight: 700, lineHeight: 1.1 }}>{avgWeek}</div>
            <div className="tiny faint" style={{ marginTop: 2 }}>分 / 人（合計 {duration(totalWeek)}）</div>
          </Card>
        </div>
      </section>

      {/* ---------- 要フォロー ---------- */}
      {needsAttention.length > 0 && (
        <section className="mb-20">
          <Card style={{ borderColor: 'var(--line-strong)', background: 'linear-gradient(160deg,#fffdfa,#faf5ec)' }}>
            <div className="row gap-8 mb-12" style={{ marginBottom: 10 }}>
              <IconAlert size={16} style={{ color: 'var(--shu)' }} />
              <span className="small" style={{ fontWeight: 700 }}>今日フォローしたい生徒</span>
              <span className="badge badge-danger" style={{ marginLeft: 'auto' }}>{needsAttention.length}名</span>
            </div>
            <div className="stack gap-8">
              {needsAttention.slice(0, 3).map((s) => (
                <div key={s.id} className="row gap-10" style={{ padding: '8px 0', borderTop: '1px solid var(--line)' }}>
                  <Avatar name={s.rosterName} tone={s.tone} size="sm" />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="row gap-6">
                      <span className="serif" style={{ fontSize: 13, fontWeight: 600 }}>{s.rosterName}</span>
                      <Badge tone={s.alert.level === 'danger' ? 'danger' : 'pending'} led={false}>{s.alert.label}</Badge>
                    </div>
                    <div className="tiny faint">
                      今週 {duration(s.weekMinutes)} ・ 宿題 {pct(s.homework?.rate ?? 0)}
                    </div>
                  </div>
                  <button className="btn btn-ghost btn-sm focusable" onClick={() => go('messages', { thread: `dm_${s.id}_u_nishiyama` })}>
                    <IconChat size={13} />
                    連絡
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </section>
      )}

      {/* ---------- 生徒一覧 ---------- */}
      <section>
        <SectionHead
          eyebrow="Students"
          title="生徒一覧"
          action={
            <div className="row gap-6">
              <button
                className={`chip${filter === 'all' ? ' on' : ''}`}
                onClick={() => setFilter('all')}
                style={{ fontSize: 11.5, padding: '4px 10px' }}
              >
                全員
              </button>
              <button
                className={`chip${filter === 'danger' ? ' on' : ''}`}
                onClick={() => setFilter('danger')}
                style={{ fontSize: 11.5, padding: '4px 10px' }}
              >
                停滞
              </button>
              <button
                className={`chip${filter === 'pending' ? ' on' : ''}`}
                onClick={() => setFilter('pending')}
                style={{ fontSize: 11.5, padding: '4px 10px' }}
              >
                承認待ち
              </button>
            </div>
          }
        />

        <div className="row gap-6 mb-12" style={{ overflowX: 'auto', paddingBottom: 2 }}>
          <span className="tiny faint nowrap">並び替え:</span>
          {([['alert', '要フォロー順'], ['week', '学習時間'], ['rate', '宿題消化'], ['name', '名前']] as const).map(([k, l]) => (
            <button
              key={k}
              className={`chip${sort === k ? ' on' : ''}`}
              onClick={() => setSort(k)}
              style={{ fontSize: 11, padding: '3px 9px' }}
            >
              {l}
            </button>
          ))}
        </div>

        <Card className="card-flush">
          <div className="list">
            {filtered.map((s) => (
              <button
                key={s.id}
                className="list-row press focusable"
                style={{ padding: '14px 15px', alignItems: 'flex-start' }}
                onClick={() => go('detail', { student: s.id })}
              >
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <Avatar name={s.rosterName} tone={s.tone} />
                  {s.alert.level === 'danger' && (
                    <span
                      style={{
                        position: 'absolute', top: -2, right: -2, width: 9, height: 9,
                        borderRadius: '50%', background: 'var(--shu)', border: '2px solid #fff',
                      }}
                    />
                  )}
                </div>

                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="row gap-6 wrap" style={{ marginBottom: 3 }}>
                    <span className="serif" style={{ fontSize: 14, fontWeight: 600 }}>{s.rosterName}</span>
                    <span className="tiny faint">{s.grade}</span>
                    {s.streak >= 3 && (
                      <span className="badge badge-outline" style={{ padding: '0 6px', fontSize: 10 }}>
                        <IconFlame size={9} /> {s.streak}日
                      </span>
                    )}
                  </div>

                  <div className="row gap-10 wrap" style={{ marginBottom: 6 }}>
                    <span className="tiny muted nowrap">今週 <b className="num" style={{ color: 'var(--ink)' }}>{s.weekMinutes}</b>分</span>
                    <span className="tiny faint nowrap">今日 {s.todayMinutes}分</span>
                    <span className="tiny faint nowrap">宿題 {pct(s.homework?.rate ?? 0)}</span>
                  </div>

                  <div className="row gap-8" style={{ alignItems: 'center' }}>
                    <div style={{ width: 96 }}>
                      <Bar value={s.homework?.rate ?? 0} thickness="thin" tone={(s.homework?.rate ?? 0) >= 0.7 ? 'moss' : 'shu'} />
                    </div>
                    <div className="grow" style={{ maxWidth: 84 }}>
                      <Sparkline data={s.series.slice(-10).map((d) => d.minutes)} height={16} />
                    </div>
                  </div>
                </div>

                <div className="stack" style={{ alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
                  <Badge
                    tone={s.alert.level === 'danger' ? 'danger' : s.alert.level === 'warn' ? 'pending' : s.alert.level === 'info' ? 'active' : 'done'}
                    led={s.alert.level !== 'ok'}
                  >
                    {s.alert.level === 'ok' ? '順調' : s.alert.label}
                  </Badge>
                  <span className="tiny faint">{s.tiles.pending > 0 ? `承認待ち ${s.tiles.pending}` : ''}</span>
                </div>
                <IconChevron size={14} className="faint" style={{ marginTop: 6 }} />
              </button>
            ))}
            {filtered.length === 0 && (
              <div style={{ padding: 20 }}>
                <Empty icon={<IconUsers size={22} />} title="該当する生徒がいません" hint="フィルタを変更してください。" />
              </div>
            )}
          </div>
        </Card>
      </section>

      {/* ---------- 分野別（教室全体） ---------- */}
      <section className="mt-24 mb-28">
        <SectionHead eyebrow="Class totals" title="教室全体の分野別学習" />
        <div className="split">
          <Card>
            <div className="stack gap-10">
              {skillAgg.map((s) => (
                <Meter key={s.k} name={SKILL_JA[s.k]} value={s.v} max={skillMax} color={SKILL_COLOR[s.k]} />
              ))}
            </div>
            <p className="tiny muted mt-16" style={{ marginTop: 14, lineHeight: 1.7 }}>
              ライティングとスピーキングはまだ薄めです。面接対策の週を1回挟むと伸びます。
            </p>
          </Card>
          <Card>
            <Label>直近14日の教室合計</Label>
            <Sparkline
              data={Array.from({ length: 14 }, (_, i) => {
                const key = data.students[0]?.series[data.students[0].series.length - 14 + i]?.date
                if (!key) return 0
                return data.students.reduce((a, s) => a + (s.series.find((d) => d.date === key)?.minutes ?? 0), 0)
              })}
              height={70}
            />
            <div className="rule" />
            <div className="row gap-16">
              <Stat value={Math.round(totalWeek / Math.max(1, students.length) / 7)} unit="分" label="1日平均 / 人" />
              <div className="divider-v" style={{ height: 30 }} />
              <Stat value={activeToday} unit={`/${students.length}`} label="今日学習した生徒" />
            </div>
          </Card>
        </div>
      </section>
    </div>
  )
}
