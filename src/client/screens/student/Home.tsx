import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Badge, Avatar, Bar, Ring, useToast } from '../../lib/ui'
import {
  SkillRadar, SkillDonut, StackedTrendChart, AccuracyCurve, SugorokuMiniTrack,
} from '../../lib/charts'
import {
  IconArrowRight, IconFlame, IconClock, IconChat,
  IconPen, IconCheck, IconChevron, IconBook, IconEdit,
} from '../../lib/icons'
import {
  mdw, duration, SKILL_JA, STATUS_JA, pct,
} from '../../lib/format'
import { mirrorStudyLogToFirestore } from '../../lib/firebase'

const DAILY_GOAL = 45 // 1日45分目安

function greeting(): string {
  const h = new Date(Date.now() + 9 * 3600 * 1000).getUTCHours()
  if (h < 11) return 'おはようございます'
  if (h < 18) return 'こんにちは'
  return 'こんばんは'
}

export function StudentHome({ go }: { go: GoFn }) {
  const { me, setAccountModalOpen, firebaseCfg, refresh } = useStore()
  const data = useData()
  const toast = useToast()

  // 右ペインのビジュアライゼーション切替タブ（スクロール不要で4種の分析を切り替える）
  const [vizTab, setVizTab] = useState<'radar' | 'trend' | 'donut' | 'acc'>('radar')
  const [quickBusy, setQuickBusy] = useState(false)

  const myTiles = useMemo(
    () => data.tiles.filter((t) => t.student_id === me?.id).sort((a, b) => a.position - b.position),
    [data.tiles, me?.id],
  )

  // クラス平均の習熟度ベンチマーク（レーダー比較用）
  const classBenchmark = useMemo(() => {
    const out: Record<string, number> = {}
    for (const sk of ['vocab', 'reading', 'listening', 'writing', 'speaking']) {
      const vals = data.students.map((s) => s.skillMastery?.[sk] ?? 50)
      out[sk] = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 60
    }
    return out
  }, [data.students])

  if (!me) return null

  const dailyProgress = Math.min(1, me.todayMinutes / DAILY_GOAL)

  const current = myTiles.find((t) => t.status === 'pending')
    ?? myTiles.find((t) => t.status === 'active')
    ?? myTiles.find((t) => t.status === 'todo')
    ?? myTiles[myTiles.length - 1]

  const missions = myTiles.filter((t) => t.status !== 'done').slice(0, 3)
  const doneCount = myTiles.filter((t) => t.status === 'done').length
  const hw = me.homework
  const hwRate = hw ? hw.rate : 0

  async function quickLog(mins: number) {
    if (!me) return
    setQuickBusy(true)
    try {
      await api.addLog({
        studentId: me.id,
        minutes: mins,
        unitCode: current?.unitCodes?.[0],
        content: current?.title ?? `${me.grade} 自習`,
        tileId: current?.id ?? null,
        submitForApproval: false,
      })
      void mirrorStudyLogToFirestore(firebaseCfg, {
        uid: me.id,
        dateKey: data.today,
        grade: me.grade,
        skill: current?.skill ?? 'reading',
        minutes: mins,
      })
      await refresh()
      toast(`+${mins}分を記録しました`)
    } catch {
      toast('記録に失敗しました', 'error')
    } finally {
      setQuickBusy(false)
    }
  }

  return (
    <div className="fade-in">
      {/* ============ 上段コンパクトヘッダー＋4KPIストリップ ============ */}
      <div className="row gap-10 mb-10 wrap" style={{ justifyContent: 'space-between' }}>
        <div className="row gap-10">
          <Avatar name={me.rosterName} tone={me.tone} ring />
          <div>
            <div className="row gap-6">
              <h1 style={{ fontSize: 18 }}>
                {greeting()}、{me.rosterName}さん
              </h1>
              <span className="badge badge-ink">{me.grade}目標</span>
              <button
                className="btn-quiet focusable"
                style={{ fontSize: 11, padding: '2px 7px' }}
                onClick={() => setAccountModalOpen(true)}
                title="アカウント切替・名前変更"
              >
                <IconEdit size={12} /> 切替・名前変更
              </button>
            </div>
            <div className="tiny muted">{mdw(data.today)} ・ 1日1マス進めば合格ラインに届きます</div>
          </div>
        </div>

        {/* ワンタップクイック記録バー（別画面へ行かなくても1秒で記録可能） */}
        <div className="row gap-6">
          <span className="tiny faint">クイック記録:</span>
          {[15, 30].map((m) => (
            <button
              key={m}
              className="chip focusable"
              disabled={quickBusy}
              onClick={() => quickLog(m)}
              style={{ padding: '4px 9px', fontSize: 11 }}
            >
              +{m}分
            </button>
          ))}
          <button className="btn btn-ghost btn-sm focusable" onClick={() => go('messages', { thread: `dm_${me.id}_${data.teacher.id}` })}>
            <IconChat size={13} />
            先生へ連絡
            {!!data.counts.unreadByStudent[me.id] && (
              <span className="badge badge-danger" style={{ padding: '0 5px' }}>
                {data.counts.unreadByStudent[me.id]}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 4 KPI タイル */}
      <div className="kpi-strip mb-12">
        <div className="kpi-tile clickable" onClick={() => go('record')}>
          <div>
            <div className="stat-label">今日の学習</div>
            <div className="stat-value">{me.todayMinutes}<span className="stat-unit">/ {DAILY_GOAL}分</span></div>
          </div>
          <Ring value={dailyProgress} size={42} stroke={4.5}>
            <span className="num" style={{ fontSize: 10, fontWeight: 700 }}>{Math.round(dailyProgress * 100)}%</span>
          </Ring>
        </div>

        <div className="kpi-tile clickable" onClick={() => go('board')}>
          <div>
            <div className="stat-label">すごろく進捗</div>
            <div className="stat-value">{doneCount}<span className="stat-unit">/ {myTiles.length}マス</span></div>
          </div>
          <Badge tone="done" led={false}>{myTiles.length ? Math.round((doneCount / myTiles.length) * 100) : 0}%</Badge>
        </div>

        <div className="kpi-tile">
          <div>
            <div className="stat-label">連続学習ストリーク</div>
            <div className="stat-value" style={{ color: 'var(--shu)' }}>{me.streak}<span className="stat-unit">日連続</span></div>
          </div>
          <IconFlame size={20} style={{ color: 'var(--shu)', opacity: 0.85 }} />
        </div>

        <div className="kpi-tile clickable" onClick={() => go('practice')}>
          <div>
            <div className="stat-label">今週計 ／ 正答率</div>
            <div className="stat-value">
              {me.weekMinutes}<span className="stat-unit">分</span>
              <span className="tiny muted num" style={{ marginLeft: 6 }}>
                ({me.accuracy != null ? `${Math.round(me.accuracy * 100)}%` : '—'})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ============ 2カラム Bento コックピット（スクロール不要） ============ */}
      <div className="bento-student">
        {/* 左カラム：今日の宿題（最優先）＋ すごろくミニワーム＆直近ミッション */}
        <div className="stack gap-12">
          {hw && (
            <Card style={{ borderColor: 'var(--shu)', background: 'linear-gradient(155deg, #ffffff 60%, #fdf4f2 100%)' }}>
              <div className="row gap-8 mb-6" style={{ justifyContent: 'space-between' }}>
                <span className="badge badge-danger" style={{ background: 'var(--shu)', color: '#fff' }}>
                  <i className="led" /> 今週のペースメーカー宿題
                </span>
                <span className="tiny muted num">
                  {hw.dueAt ? `締切 ${new Date(hw.dueAt + 9 * 3600 * 1000).getUTCMonth() + 1}/${new Date(hw.dueAt + 9 * 3600 * 1000).getUTCDate()}` : ''}
                </span>
              </div>
              <h2 style={{ fontSize: 15, lineHeight: 1.4 }} className="clamp-1">{hw.title}</h2>

              <div className="row gap-10 mt-8">
                <div className="grow">
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                    <span className="tiny muted">
                      消化 {hw.solved} / {hw.total}問（推奨 1日{hw.dailyQuota ?? 10}問）
                    </span>
                    <span className="tiny num" style={{ fontWeight: 700, color: 'var(--shu)' }}>{pct(hwRate)}</span>
                  </div>
                  <Bar value={hwRate} tone="shu" thickness="thick" />
                </div>
                <button
                  className="btn btn-primary focusable"
                  onClick={() => go('practice', { unit: current?.unitCodes?.[0] ?? null })}
                >
                  <IconBook size={14} />
                  今すぐ解く
                </button>
              </div>
            </Card>
          )}

          {/* すごろくミニ俯瞰 ＋ 次の3ミッション統合カード */}
          <Card>
            <div className="row gap-8 mb-6" style={{ justifyContent: 'space-between' }}>
              <Label>すごろく現在地 & 次のミッション</Label>
              <button className="btn-quiet" onClick={() => go('board')} style={{ padding: '2px 6px', fontSize: 11 }}>
                盤面全体を開く <IconArrowRight size={12} />
              </button>
            </div>

            {/* 12マスの進捗バーワーム */}
            <SugorokuMiniTrack statuses={myTiles.map((t) => t.status)} onClick={() => go('board')} />
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <span className="tiny faint">START</span>
              <span className="tiny muted">赤丸＝現在地（完了 {doneCount}/{myTiles.length}）</span>
              <span className="tiny faint">GOAL</span>
            </div>

            <div className="list" style={{ borderTop: '1px solid var(--line)' }}>
              {missions.map((t) => (
                <button
                  key={t.id}
                  className="list-row focusable"
                  style={{ padding: '8px 6px' }}
                  onClick={() => go('practice', { unit: t.unitCodes?.[0] ?? null })}
                >
                  <span
                    className="num"
                    style={{
                      width: 24, height: 24, borderRadius: 7, display: 'grid', placeItems: 'center',
                      background: t.id === current?.id ? 'var(--shu)' : 'var(--paper-2)',
                      color: t.id === current?.id ? '#fff' : 'var(--ink-2)',
                      fontSize: 11, fontWeight: 700, flexShrink: 0,
                    }}
                  >
                    {t.position + 1}
                  </span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="serif clamp-1" style={{ fontSize: 12.5, fontWeight: 700 }}>{t.title}</div>
                    <div className="tiny faint">{SKILL_JA[t.skill]} ・ 目安{t.minutes}分</div>
                  </div>
                  <Badge tone={t.status === 'pending' ? 'pending' : t.status === 'active' ? 'active' : 'todo'} led={false}>
                    {STATUS_JA[t.status]}
                  </Badge>
                  <IconChevron size={13} className="faint" />
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* 右カラム：タブ切替式 マルチデータビジュアライゼーション */}
        <Card>
          <div className="row gap-8 wrap mb-10" style={{ justifyContent: 'space-between' }}>
            <div>
              <Label>学習データ・ビジュアライゼーション</Label>
              <div className="tiny muted">累計 {duration(me.totalMinutes)} ・ 5技能バランス分析</div>
            </div>
            <div className="seg-tabs">
              <button className={`seg-tab${vizTab === 'radar' ? ' active' : ''}`} onClick={() => setVizTab('radar')}>5技能レーダー</button>
              <button className={`seg-tab${vizTab === 'trend' ? ' active' : ''}`} onClick={() => setVizTab('trend')}>14日推移</button>
              <button className={`seg-tab${vizTab === 'donut' ? ' active' : ''}`} onClick={() => setVizTab('donut')}>時間構成</button>
              <button className={`seg-tab${vizTab === 'acc' ? ' active' : ''}`} onClick={() => setVizTab('acc')}>正答率</button>
            </div>
          </div>

          {vizTab === 'radar' && (
            <div>
              <SkillRadar values={me.skillMastery ?? {}} benchmark={classBenchmark} size={215} />
              <div className="row gap-12 center" style={{ justifyContent: 'center', marginTop: 4 }}>
                <span className="tiny" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <i style={{ width: 10, height: 3, background: '#C8352B', display: 'inline-block', borderRadius: 2 }} />
                  あなた ({me.displayName})
                </span>
                <span className="tiny muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <i style={{ width: 10, height: 2, borderTop: '2px dashed #2B3E5C', display: 'inline-block' }} />
                  クラス平均
                </span>
              </div>
            </div>
          )}

          {vizTab === 'trend' && (
            <div style={{ paddingTop: 4 }}>
              <StackedTrendChart series={me.series.slice(-14)} goalMinutes={DAILY_GOAL} height={160} />
            </div>
          )}

          {vizTab === 'donut' && (
            <div style={{ padding: '14px 4px' }}>
              <SkillDonut bySkill={me.bySkill} size={156} stroke={20} />
            </div>
          )}

          {vizTab === 'acc' && (
            <div style={{ paddingTop: 6 }}>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <span className="tiny muted">直近の演習スコア推移（ドットにカーソルで詳細）</span>
                <span className="tiny num" style={{ fontWeight: 700, color: 'var(--moss)' }}>
                  平均 {me.accuracy != null ? `${Math.round(me.accuracy * 100)}%` : '—'}
                </span>
              </div>
              <AccuracyCurve points={me.accSeries ?? []} height={148} />
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
