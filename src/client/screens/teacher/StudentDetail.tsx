import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { Card, Label, Badge, Avatar, Bar, Sheet } from '../../lib/ui'
import {
  SkillRadar, SkillDonut, StackedTrendChart, AccuracyCurve, ActivityHeatmap, SugorokuMiniTrack,
} from '../../lib/charts'
import {
  IconAlert, IconChat, IconFlame, IconCheck, IconPen,
} from '../../lib/icons'
import { duration, pct, mdw, SKILL_JA, SKILL_COLOR, STATUS_JA, relativeTime, parseKey } from '../../lib/format'

export function StudentDetailScreen({ go, studentId }: { go: GoFn; studentId: string | null }) {
  const { currentTeacher } = useStore()
  const data = useData()
  const [picker, setPicker] = useState(false)
  const [subTab, setSubTab] = useState<'analytics' | 'logs' | 'board'>('analytics')

  const student = data.students.find((s) => s.id === studentId) ?? data.students[0]

  const tiles = useMemo(
    () => data.tiles.filter((t) => t.student_id === student?.id).sort((a, b) => a.position - b.position),
    [data.tiles, student?.id],
  )
  const subs = data.submissions.filter((s) => s.student_id === student?.id)

  const classMastery = useMemo(() => {
    const out: Record<string, number> = {}
    for (const k of ['vocab', 'reading', 'listening', 'writing', 'speaking']) {
      out[k] = data.students.length
        ? Math.round(data.students.reduce((a, s) => a + (s.skillMastery?.[k] ?? 50), 0) / data.students.length)
        : 60
    }
    return out
  }, [data.students])

  if (!student) return null

  const doneTiles = tiles.filter((t) => t.status === 'done').length
  const gradeSkill = Object.entries(student.byGradeSkill).sort((a, b) => b[1] - a[1])

  return (
    <div className="fade-in">
      {/* 上部バー：生徒プロフィール＋クイック切替チップ＋アクション */}
      <div className="row gap-10 mb-10 wrap" style={{ justifyContent: 'space-between' }}>
        <div className="row gap-10">
          <Avatar name={student.rosterName} tone={student.tone} size="lg" ring />
          <div>
            <div className="row gap-6 wrap">
              <h1 style={{ fontSize: 18 }}>{student.rosterName}</h1>
              <Badge tone="ink" led={false}>{student.grade}目標</Badge>
              {student.streak > 0 && (
                <Badge tone="danger" led={false}><IconFlame size={10} /> {student.streak}日連続</Badge>
              )}
              {student.alert.level !== 'ok' && (
                <Badge tone={student.alert.level === 'danger' ? 'danger' : 'pending'}>{student.alert.label}</Badge>
              )}
            </div>
            <div className="tiny muted">
              表示名: {student.displayName} ・ {student.email} ・ 最終記録: {student.lastLogDate ? relativeTime(parseKey(student.lastLogDate).getTime()) : 'なし'}
            </div>
          </div>
        </div>

        <div className="row gap-6 wrap">
          <button className="btn btn-ghost btn-sm focusable" onClick={() => setPicker(true)}>
            別の生徒を選択 ({data.students.length})
          </button>
          <button className="btn btn-ghost btn-sm focusable" onClick={() => go('dispatch', { student: student.id })}>
            <IconPen size={12} /> 個別宿題
          </button>
          <button
            className="btn btn-primary btn-sm focusable"
            onClick={() => go('messages', { thread: `dm_${student.id}_${currentTeacher?.id ?? 'u_nishiyama'}` })}
          >
            <IconChat size={12} /> メッセージ送信
          </button>
        </div>
      </div>

      {/* 4 KPI ストリップ */}
      <div className="kpi-strip mb-10">
        <div className="kpi-tile">
          <div>
            <div className="stat-label">今週の学習時間</div>
            <div className="stat-value">{student.weekMinutes}<span className="stat-unit">分 (今日 {student.todayMinutes}分)</span></div>
          </div>
        </div>
        <div className="kpi-tile">
          <div>
            <div className="stat-label">累計学習時間</div>
            <div className="stat-value">{Math.round((student.totalMinutes / 60) * 10) / 10}<span className="stat-unit">時間 ({student.logs.length}回)</span></div>
          </div>
        </div>
        <div className="kpi-tile">
          <div>
            <div className="stat-label">すごろくクリア率</div>
            <div className="stat-value">{doneTiles}<span className="stat-unit">/ {tiles.length}マス</span></div>
          </div>
          {student.tiles.pending > 0 && <Badge tone="pending">承認待{student.tiles.pending}</Badge>}
        </div>
        <div className="kpi-tile">
          <div>
            <div className="stat-label">宿題消化 ／ 正答率</div>
            <div className="stat-value" style={{ color: (student.homework?.rate ?? 0) >= 0.7 ? 'var(--moss)' : 'var(--shu)' }}>
              {pct(student.homework?.rate ?? 0)}
              <span className="stat-unit">／ 正答 {student.accuracy != null ? `${Math.round(student.accuracy * 100)}%` : '—'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* サブタブ（縦長スクロールを完全に廃止し、3ビューに整理） */}
      <div className="row gap-8 mb-10" style={{ justifyContent: 'space-between' }}>
        <div className="seg-tabs">
          <button className={`seg-tab${subTab === 'analytics' ? ' active' : ''}`} onClick={() => setSubTab('analytics')}>
            多角データ分析（グラフ4種）
          </button>
          <button className={`seg-tab${subTab === 'board' ? ' active' : ''}`} onClick={() => setSubTab('board')}>
            すごろく盤面・宿題・提出物
          </button>
          <button className={`seg-tab${subTab === 'logs' ? ' active' : ''}`} onClick={() => setSubTab('logs')}>
            学習ログ履歴 & 級×技能内訳
          </button>
        </div>
      </div>

      {/* ============ TAB 1: 多角データ分析（1画面4パネルBento） ============ */}
      {subTab === 'analytics' && (
        <div className="grid grid-2">
          <Card>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <Label>5技能習熟度レーダー（朱＝本人 ／ 破線＝教室平均）</Label>
            </div>
            <SkillRadar values={student.skillMastery ?? {}} benchmark={classMastery} size={196} />
          </Card>

          <Card>
            <Label>直近14日 5技能積み上げ学習時間（目標45分ライン）</Label>
            <StackedTrendChart series={student.series.slice(-14)} goalMinutes={45} height={152} />
          </Card>

          <Card>
            <Label>累計時間の5技能構成比</Label>
            <SkillDonut bySkill={student.bySkill} size={138} stroke={18} />
          </Card>

          <Card>
            <div className="grid grid-2" style={{ alignItems: 'center' }}>
              <div>
                <Label>28日継続ヒートマップ</Label>
                <ActivityHeatmap series={student.series} />
              </div>
              <div>
                <Label>演習正答率トレンド</Label>
                <AccuracyCurve points={student.accSeries ?? []} height={120} />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* ============ TAB 2: 盤面・宿題・提出物 ============ */}
      {subTab === 'board' && (
        <div className="split">
          <Card>
            <div className="row mb-8" style={{ justifyContent: 'space-between' }}>
              <Label>すごろく盤面一覧 ({doneTiles}/{tiles.length} 完了)</Label>
            </div>
            <SugorokuMiniTrack statuses={tiles.map((t) => t.status)} />
            <div className="list mt-8" style={{ maxHeight: 280, overflowY: 'auto' }}>
              {tiles.map((t) => (
                <div key={t.id} className="list-row" style={{ padding: '7px 6px' }}>
                  <span className="num badge badge-outline">#{t.position + 1}</span>
                  <span className="small grow clamp-1" style={{ fontWeight: 600 }}>{t.title}</span>
                  <span className="tiny faint">{SKILL_JA[t.skill]}</span>
                  <Badge tone={t.status === 'done' ? 'done' : t.status === 'pending' ? 'pending' : t.status === 'active' ? 'active' : 'todo'} led={false}>
                    {STATUS_JA[t.status]}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          <div className="stack gap-12">
            {student.homework && (
              <Card>
                <Label>配信中のペースメーカー宿題</Label>
                <div className="serif" style={{ fontSize: 14, fontWeight: 700 }}>{student.homework.title}</div>
                <div className="row gap-8 mt-8">
                  <div className="grow"><Bar value={student.homework.rate} thickness="thick" /></div>
                  <span className="num" style={{ fontWeight: 700 }}>{student.homework.solved}/{student.homework.total}問 ({pct(student.homework.rate)})</span>
                </div>
              </Card>
            )}

            <Card>
              <div className="row mb-8" style={{ justifyContent: 'space-between' }}>
                <Label>ライティング・音声提出物 ({subs.length}件)</Label>
                <button className="btn-quiet" style={{ fontSize: 11 }} onClick={() => go('approvals')}>添削画面へ</button>
              </div>
              {subs.length === 0 ? (
                <div className="tiny faint">まだ提出物はありません</div>
              ) : (
                <div className="stack gap-6">
                  {subs.map((s) => (
                    <div key={s.id} className="card card-paper" style={{ padding: '9px 11px' }}>
                      <div className="row gap-8">
                        <span className="small grow clamp-1" style={{ fontWeight: 600 }}>{s.title}</span>
                        {s.status === 'reviewed' ? (
                          <Badge tone="done" led={false}>{s.score}/28点</Badge>
                        ) : (
                          <Badge tone="pending">未添削</Badge>
                        )}
                      </div>
                      {s.comment && <div className="tiny muted mt-4">{s.comment}</div>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* ============ TAB 3: 学習ログ履歴 & 級×技能内訳 ============ */}
      {subTab === 'logs' && (
        <div className="split">
          <Card className="card-flush">
            <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--line)' }}>
              <span className="card-label" style={{ marginBottom: 0 }}>直近の学習タイムライン ({student.logs.length}件)</span>
            </div>
            <div className="list" style={{ maxHeight: 330, overflowY: 'auto' }}>
              {student.logs.map((l) => (
                <div key={l.id} className="list-row" style={{ padding: '8px 14px' }}>
                  <span style={{ width: 4, height: 24, borderRadius: 3, background: SKILL_COLOR[l.skill] ?? 'var(--ink-4)' }} />
                  <div className="grow">
                    <div className="small" style={{ fontWeight: 600 }}>{l.content || SKILL_JA[l.skill]}</div>
                    <div className="tiny faint">{mdw(l.date_key)} ・ {l.grade} {SKILL_JA[l.skill]}</div>
                  </div>
                  <span className="num" style={{ fontWeight: 700 }}>{l.minutes}分</span>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <Label>級 × 技能別 累積時間</Label>
            <div className="stack gap-8 mt-8">
              {gradeSkill.map(([key, min]) => {
                const [grade, skill] = key.split(':')
                const maxG = gradeSkill[0]?.[1] || 1
                return (
                  <div key={key} className="row gap-8">
                    <span className="tiny" style={{ width: 102, fontWeight: 600 }}>{grade} {SKILL_JA[skill] ?? skill}</span>
                    <div className="grow"><Bar value={min / maxG} thickness="thin" tone="ai" /></div>
                    <span className="tiny num" style={{ width: 52, textAlign: 'right', fontWeight: 700 }}>{min}分</span>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      )}

      <Sheet open={picker} onClose={() => setPicker(false)} title="分析する生徒を切り替え">
        <div className="account-grid">
          {data.students.map((s) => (
            <button
              key={s.id}
              className={`account-card focusable${s.id === student.id ? ' is-selected' : ''}`}
              onClick={() => { setPicker(false); go('detail', { student: s.id }) }}
            >
              <Avatar name={s.rosterName} tone={s.tone} size="sm" />
              <div className="grow">
                <div className="serif" style={{ fontSize: 13, fontWeight: 700 }}>{s.rosterName}</div>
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
