import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { Card, Label, Badge, Avatar, Bar, Empty } from '../../lib/ui'
import {
  SkillRadar, SkillDonut, StackedTrendChart, SugorokuMiniTrack,
} from '../../lib/charts'
import {
  IconAlert, IconUsers, IconClock, IconTarget, IconChat, IconFlame, IconDownload, IconArrowRight, IconEdit,
} from '../../lib/icons'
import { duration, pct } from '../../lib/format'

type SortKey = 'alert' | 'week' | 'rate' | 'name'

export function ClassroomScreen({ go }: { go: GoFn }) {
  const { currentTeacher, setAccountModalOpen } = useStore()
  const data = useData()
  const [sort, setSort] = useState<SortKey>('alert')
  const [filter, setFilter] = useState<'all' | 'danger' | 'pending'>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [rightTab, setRightTab] = useState<'inspector' | 'classViz'>('inspector')

  const students = data.students
  const totalWeek = students.reduce((a, s) => a + s.weekMinutes, 0)
  const avgWeek = students.length ? Math.round(totalWeek / students.length) : 0
  const activeToday = students.filter((s) => s.todayMinutes > 0).length
  const pendingTiles = data.counts.pendingTiles
  const pendingWriting = data.counts.pendingWriting
  const pendingSpeaking = data.counts.pendingSpeaking ?? 0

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

  const inspected = filtered.find((s) => s.id === selectedId) ?? filtered[0] ?? students[0] ?? null

  const classBySkill = useMemo(() => {
    const agg: Record<string, number> = { vocab: 0, reading: 0, listening: 0, writing: 0, speaking: 0 }
    for (const s of students) {
      for (const k of Object.keys(agg)) agg[k] += s.bySkill[k] ?? 0
    }
    return agg
  }, [students])

  const classSeries = useMemo(() => {
    const ref = students[0]?.series ?? []
    return ref.slice(-14).map((d) => {
      const byS: Record<string, number> = { vocab: 0, reading: 0, listening: 0, writing: 0, speaking: 0 }
      let mins = 0
      for (const s of students) {
        const hit = s.series.find((x) => x.date === d.date)
        if (hit) {
          mins += hit.minutes
          for (const k of Object.keys(byS)) byS[k] += hit.bySkill?.[k] ?? 0
        }
      }
      return { date: d.date, minutes: mins, bySkill: byS }
    })
  }, [students])

  const classMastery = useMemo(() => {
    const out: Record<string, number> = {}
    for (const k of ['vocab', 'reading', 'listening', 'writing', 'speaking']) {
      out[k] = students.length
        ? Math.round(students.reduce((a, s) => a + (s.skillMastery?.[k] ?? 50), 0) / students.length)
        : 60
    }
    return out
  }, [students])

  const inspectedTiles = useMemo(
    () => (inspected ? data.tiles.filter((t) => t.student_id === inspected.id).sort((a, b) => a.position - b.position) : []),
    [data.tiles, inspected],
  )

  return (
    <div className="fade-in">
      {/* 上段バー：クラス名＋講師名切替＋CSV出力 */}
      <div className="row gap-10 mb-10 wrap" style={{ justifyContent: 'space-between' }}>
        <div className="row gap-10">
          <h1 style={{ fontSize: 18 }}>教室コックピット</h1>
          <span className="badge badge-outline">招待コード: {data.class.invite_code}</span>
          <button
            className="btn-quiet focusable"
            style={{ fontSize: 11, padding: '2px 7px' }}
            onClick={() => setAccountModalOpen(true)}
          >
            <IconEdit size={12} /> 担当: {currentTeacher?.roster_name ?? data.teacher.roster_name}（切替・編集）
          </button>
        </div>

        <div className="row gap-6">
          <a className="btn btn-ghost btn-sm focusable" href="/api/export/students.csv" download>
            <IconDownload size={13} /> 面談・保護者報告CSV
          </a>
        </div>
      </div>

      {/* 4 KPI ストリップ（クリックで即フィルタ/遷移） */}
      <div className="kpi-strip mb-12">
        <div className="kpi-tile clickable" onClick={() => go('approvals')}>
          <div>
            <div className="stat-label">承認・添削待ち</div>
            <div className="stat-value" style={{ color: pendingTiles + pendingWriting + pendingSpeaking ? 'var(--amber)' : 'var(--ink)' }}>
              {pendingTiles + pendingWriting + pendingSpeaking}<span className="stat-unit">件</span>
            </div>
            <div className="tiny faint">マス{pendingTiles} ／ 英作文{pendingWriting} ／ 音声{pendingSpeaking}</div>
          </div>
          <IconTarget size={19} style={{ color: 'var(--amber)' }} />
        </div>

        <div className="kpi-tile clickable" onClick={() => setFilter('all')}>
          <div>
            <div className="stat-label">在籍塾生 ／ 本日稼働</div>
            <div className="stat-value">{activeToday}<span className="stat-unit">/ {students.length}名</span></div>
            <div className="tiny faint">稼働率 {students.length ? Math.round((activeToday / students.length) * 100) : 0}%</div>
          </div>
          <IconUsers size={19} className="faint" />
        </div>

        <div className="kpi-tile clickable" onClick={() => setFilter(filter === 'danger' ? 'all' : 'danger')}>
          <div>
            <div className="stat-label">3日以上未入力（停滞）</div>
            <div className="stat-value" style={{ color: data.counts.idleStudents ? 'var(--shu)' : 'var(--ink)' }}>
              {data.counts.idleStudents}<span className="stat-unit">名</span>
            </div>
            <div className="tiny faint">クリックで停滞者のみ抽出</div>
          </div>
          <IconAlert size={19} style={{ color: 'var(--shu)' }} />
        </div>

        <div className="kpi-tile clickable" onClick={() => setRightTab('classViz')}>
          <div>
            <div className="stat-label">今週の教室平均</div>
            <div className="stat-value">{avgWeek}<span className="stat-unit">分/人</span></div>
            <div className="tiny faint">教室計 {duration(totalWeek)}</div>
          </div>
          <IconClock size={19} className="faint" />
        </div>
      </div>

      {/* マスター・ディテール（左：全員が1画面に入る高密度テーブル ／ 右：選択生徒の即時カルテ or 教室全体分析） */}
      <div className="master-detail">
        {/* 左ペイン：生徒一覧 */}
        <Card className="card-flush">
          <div className="row gap-6 wrap" style={{ padding: '9px 12px', borderBottom: '1px solid var(--line)', justifyContent: 'space-between' }}>
            <div className="row gap-4">
              {([
                ['all', `全員 (${students.length})`],
                ['danger', `停滞 (${data.counts.idleStudents})`],
                ['pending', '承認待ち'],
              ] as const).map(([k, l]) => (
                <button
                  key={k}
                  className={`chip${filter === k ? ' on' : ''}`}
                  onClick={() => setFilter(k)}
                  style={{ fontSize: 11, padding: '3px 8px' }}
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="row gap-4">
              <span className="tiny faint">並替:</span>
              {([['alert', '優先順'], ['week', '学習量'], ['rate', '宿題率'], ['name', '氏名']] as const).map(([k, l]) => (
                <button
                  key={k}
                  className={`btn-quiet${sort === k ? ' active' : ''}`}
                  style={{
                    fontSize: 11,
                    padding: '2px 6px',
                    background: sort === k ? 'var(--paper-2)' : 'transparent',
                    color: sort === k ? 'var(--ink)' : 'var(--ink-3)',
                  }}
                  onClick={() => setSort(k)}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="list pane-scroll">
            {filtered.map((s) => {
              const isSel = inspected?.id === s.id
              return (
                <button
                  key={s.id}
                  className={`list-row focusable${isSel ? ' is-active' : ''}`}
                  onClick={() => { setSelectedId(s.id); setRightTab('inspector') }}
                >
                  <Avatar name={s.rosterName} tone={s.tone} size="sm" />

                  <div style={{ width: 112, flexShrink: 0 }}>
                    <div className="row gap-4">
                      <span className="serif clamp-1" style={{ fontSize: 13, fontWeight: 700 }}>{s.rosterName}</span>
                    </div>
                    <div className="row gap-4">
                      <span className="tiny faint">{s.grade}</span>
                      {s.streak >= 3 && (
                        <span className="tiny num" style={{ color: 'var(--shu)', fontWeight: 700, fontSize: 10 }}>
                          <IconFlame size={9} />{s.streak}d
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 今週時間 & 宿題バー */}
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 3 }}>
                      <span className="tiny muted">
                        今週 <b className="num" style={{ color: 'var(--ink)' }}>{s.weekMinutes}m</b>
                        <span className="faint"> (今日{s.todayMinutes}m)</span>
                      </span>
                      <span className="tiny num" style={{ fontWeight: 600 }}>宿題 {pct(s.homework?.rate ?? 0)}</span>
                    </div>
                    <Bar value={s.homework?.rate ?? 0} thickness="thin" tone={(s.homework?.rate ?? 0) >= 0.7 ? 'moss' : 'shu'} />
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0, minWidth: 74 }}>
                    <Badge
                      tone={s.alert.level === 'danger' ? 'danger' : s.alert.level === 'warn' ? 'pending' : s.alert.level === 'info' ? 'active' : 'done'}
                      led={s.alert.level !== 'ok'}
                    >
                      {s.alert.label}
                    </Badge>
                  </div>
                </button>
              )
            })}
            {filtered.length === 0 && (
              <div style={{ padding: 16 }}>
                <Empty icon={<IconUsers size={20} />} title="該当する生徒がいません" />
              </div>
            )}
          </div>
        </Card>

        {/* 右ペイン：選択生徒ライブインスペクタ / 教室全体ビジュアライゼーション */}
        <Card>
          <div className="row gap-8 mb-10" style={{ justifyContent: 'space-between' }}>
            <div className="seg-tabs">
              <button className={`seg-tab${rightTab === 'inspector' ? ' active' : ''}`} onClick={() => setRightTab('inspector')}>
                生徒クイック分析
              </button>
              <button className={`seg-tab${rightTab === 'classViz' ? ' active' : ''}`} onClick={() => setRightTab('classViz')}>
                教室全体グラフ
              </button>
            </div>
            {rightTab === 'inspector' && inspected && (
              <button className="btn btn-ghost btn-sm focusable" onClick={() => go('detail', { student: inspected.id })}>
                詳細カルテ <IconArrowRight size={12} />
              </button>
            )}
          </div>

          {rightTab === 'inspector' && inspected ? (
            <div className="stack gap-10">
              <div className="row gap-10" style={{ padding: '8px 10px', background: 'var(--paper-2)', borderRadius: 10 }}>
                <Avatar name={inspected.rosterName} tone={inspected.tone} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="row gap-6">
                    <span className="serif" style={{ fontSize: 15, fontWeight: 700 }}>{inspected.rosterName}</span>
                    <Badge tone="outline" led={false}>{inspected.grade}</Badge>
                    <span className="tiny faint">({inspected.displayName})</span>
                  </div>
                  <div className="tiny muted">
                    累計 {duration(inspected.totalMinutes)} ・ 正答率 {inspected.accuracy != null ? `${Math.round(inspected.accuracy * 100)}%` : '—'} ・ 盤面 {inspected.tiles.done}/{inspected.tiles.total}
                  </div>
                </div>
                <button
                  className="btn btn-primary btn-sm focusable"
                  onClick={() => go('messages', { thread: `dm_${inspected.id}_${currentTeacher?.id ?? 'u_nishiyama'}` })}
                >
                  <IconChat size={12} /> 声かけ
                </button>
              </div>

              {/* すごろくミニ進捗 */}
              <div>
                <div className="row" style={{ justifyContent: 'space-between', marginBottom: 2 }}>
                  <span className="tiny faint" style={{ fontWeight: 700 }}>すごろく盤面ステータス</span>
                  <span className="tiny num faint">{inspected.tiles.done}/{inspected.tiles.total} マス完了</span>
                </div>
                <SugorokuMiniTrack statuses={inspectedTiles.map((t) => t.status)} />
              </div>

              {/* 5技能レーダー vs 14日積み上げ */}
              <div className="grid grid-2" style={{ alignItems: 'center' }}>
                <div>
                  <div className="tiny faint center" style={{ fontWeight: 700 }}>5技能バランス (vs 教室平均)</div>
                  <SkillRadar values={inspected.skillMastery ?? {}} benchmark={classMastery} size={184} />
                </div>
                <div>
                  <div className="tiny faint" style={{ fontWeight: 700, marginBottom: 4 }}>直近12日 技能別学習量</div>
                  <StackedTrendChart series={inspected.series.slice(-12)} goalMinutes={45} height={126} />
                </div>
              </div>
            </div>
          ) : (
            <div className="stack gap-12">
              <div>
                <Label>教室全体の5技能時間構成比</Label>
                <SkillDonut bySkill={classBySkill} size={142} stroke={18} />
              </div>
              <div className="rule" />
              <div>
                <Label>教室全体の直近14日 積み上げ学習推移</Label>
                <StackedTrendChart series={classSeries} goalMinutes={students.length * 35} height={128} />
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
