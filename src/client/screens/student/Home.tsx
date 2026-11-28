import React, { useMemo } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import {
  Card, Label, Badge, Avatar, Bar, Ring, Sparkline, Stat, SectionHead, Meter, Empty,
} from '../../lib/ui'
import {
  IconArrowRight, IconFlame, IconClock, IconFlag, IconChat, IconAlert,
  IconPen, IconSpark, IconCheck, IconChevron, IconTarget, IconBook,
} from '../../lib/icons'
import {
  mdw, duration, SKILL_JA, SKILL_COLOR, STATUS_JA, relativeTime, pct,
} from '../../lib/format'

const DAILY_GOAL = 5

function greeting(): string {
  const h = new Date(Date.now() + 9 * 3600 * 1000).getUTCHours()
  if (h < 11) return 'おはようございます'
  if (h < 18) return 'こんにちは'
  return 'こんばんは'
}

export function StudentHome({ go }: { go: GoFn }) {
  const { me } = useStore()
  const data = useData()

  const myTiles = useMemo(
    () => data.tiles.filter((t) => t.student_id === me?.id).sort((a, b) => a.position - b.position),
    [data.tiles, me?.id],
  )

  if (!me) return null

  const logsToday = me.logs.filter((l) => l.date_key === data.today)
  const todayMoves = logsToday.length
  const dailyProgress = Math.min(1, todayMoves / DAILY_GOAL)

  const current = myTiles.find((t) => t.status === 'pending')
    ?? myTiles.find((t) => t.status === 'active')
    ?? myTiles.find((t) => t.status === 'todo')
    ?? myTiles[myTiles.length - 1]

  const missions = myTiles.filter((t) => t.status !== 'done').slice(0, 3)
  const doneCount = myTiles.filter((t) => t.status === 'done').length

  const skillEntries = (['vocab', 'reading', 'listening', 'writing', 'speaking'] as const)
    .map((k) => ({ k, v: me.bySkill[k] ?? 0 }))
  const skillMax = Math.max(...skillEntries.map((s) => s.v), 1)

  const hw = me.homework
  const hwRate = hw ? hw.rate : 0

  return (
    <div className="fade-in">
      {/* ============ hero ============ */}
      <section id="hero" className="rise">
        <div className="row gap-12 mb-16" style={{ alignItems: 'flex-start' }}>
          <div className="grow">
            <div className="eyebrow mb-8" style={{ marginBottom: 5 }}>{mdw(data.today)} ・ 今日の学習</div>
            <h1 style={{ fontSize: 25, lineHeight: 1.42 }}>
              {greeting()}、<br className="only-mobile" />
              {me.rosterName}さん
            </h1>
            <p className="small muted" style={{ marginTop: 8, maxWidth: 420, lineHeight: 1.7 }}>
              1マス進むだけで十分。<br />続けた分だけ、ちゃんと力になります。
            </p>
          </div>
          <button className="btn-quiet focusable" onClick={() => go('practice')} aria-label="演習へ" style={{ marginTop: 2 }}>
            <IconBook size={22} />
          </button>
        </div>

        {/* 今日の完了マス */}
        <Card className="card-hover" style={{ padding: '20px 20px 18px' }}>
          <div className="row gap-16" style={{ alignItems: 'center' }}>
            <Ring value={dailyProgress} size={86} stroke={8}>
              <div className="num" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1 }}>
                {Math.round(dailyProgress * 100)}
                <span style={{ fontSize: 11, marginLeft: 1 }}>%</span>
              </div>
              <div className="tiny faint" style={{ marginTop: 2 }}>達成</div>
            </Ring>
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="row gap-8" style={{ justifyContent: 'space-between' }}>
                <Label>今日の完了マス</Label>
                <span className="tiny faint nowrap">{todayMoves} / {DAILY_GOAL} マス</span>
              </div>
              <div className="bar mt-8" style={{ marginTop: 6 }}>
                <i style={{ width: `${dailyProgress * 100}%` }} />
              </div>
              <div className="home-stats">
                <div className="stat">
                  <div className="stat-value" style={{ fontSize: 19 }}>
                    {me.todayMinutes}
                    <span className="stat-unit">分</span>
                  </div>
                  <div className="stat-label">今日</div>
                </div>
                <div className="stat">
                  <div className="stat-value" style={{ fontSize: 19 }}>
                    {me.streak}
                    <span className="stat-unit">日</span>
                  </div>
                  <div className="stat-label">連続</div>
                </div>
                <div className="stat">
                  <div className="stat-value" style={{ fontSize: 19 }}>
                    {doneCount}
                    <span className="stat-unit">/{myTiles.length}</span>
                  </div>
                  <div className="stat-label">クリア</div>
                </div>
              </div>
            </div>
          </div>

          {current && (
            <>
              <div className="rule" />
              <div className="row gap-10">
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="tiny faint mb-8" style={{ marginBottom: 3 }}>次に進むマス</div>
                  <div className="row gap-8">
                    <span className="serif" style={{ fontSize: 14.5, fontWeight: 600 }}>{current.title}</span>
                    <Badge tone={current.status === 'pending' ? 'pending' : current.status === 'active' ? 'active' : 'todo'}>
                      {STATUS_JA[current.status]}
                    </Badge>
                  </div>
                </div>
                <button className="btn btn-ghost btn-sm focusable" onClick={() => go('board')}>
                  盤面で見る
                  <IconArrowRight size={13} />
                </button>
              </div>
            </>
          )}
        </Card>
      </section>

      {/* ============ 今日の宿題（ペースメーカー） ============ */}
      {hw && (
        <section className="mt-16 rise" style={{ animationDelay: '40ms' }}>
          <Card className="card-hover" style={{ borderColor: 'var(--line-strong)' }}>
            <div className="row gap-10 mb-12" style={{ alignItems: 'center' }}>
              <span className="badge badge-danger" style={{ background: 'var(--shu)', color: '#fff' }}>
                <i className="led" />
                今日の宿題
              </span>
              <span className="tiny faint grow" style={{ textAlign: 'right' }}>
                {hw.dueAt ? `期限 ${new Date(hw.dueAt + 9 * 3600 * 1000).getUTCMonth() + 1}/${new Date(hw.dueAt + 9 * 3600 * 1000).getUTCDate()}` : ''}
              </span>
            </div>
            <h3 style={{ fontSize: 15.5, lineHeight: 1.5 }} className="clamp-2">{hw.title}</h3>
            <div className="row gap-10 mt-12" style={{ alignItems: 'center' }}>
              <div className="grow">
                <div className="row gap-8" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <span className="tiny muted">進捗</span>
                  <span className="tiny num" style={{ fontWeight: 600 }}>
                    {hw.solved} / {hw.total} 問
                  </span>
                </div>
                <Bar value={hwRate} tone="shu" thickness="thick" />
              </div>
              <div className="num" style={{ fontSize: 20, fontWeight: 700, color: 'var(--shu)' }}>
                {pct(hwRate)}
              </div>
            </div>
            <p className="tiny muted mt-12" style={{ marginTop: 10, lineHeight: 1.6 }}>
              {hw.total - hw.solved > 0
                ? `残り ${hw.total - hw.solved} 問。1日${Math.max(1, Math.ceil((hw.total - hw.solved) / 5))}問ずつで期限内に終わります。`
                : '今週の宿題は完了です。よく続けました。'}
            </p>
            <button
              className="btn btn-primary btn-block btn-lg mt-16 focusable"
              onClick={() => go('practice', { unit: current?.unitCodes?.[0] ?? null })}
            >
              <IconPen size={16} />
              今すぐ解く
            </button>
          </Card>
        </section>
      )}

      {/* ============ 現在のマス ============ */}
      {current && (
        <section className="mt-16 rise" style={{ animationDelay: '80ms' }}>
          <Card>
            <div className="row gap-8 mb-12" style={{ justifyContent: 'space-between' }}>
              <Label>現在のマス</Label>
              <Badge tone={current.status === 'pending' ? 'pending' : current.status === 'active' ? 'active' : current.status === 'done' ? 'done' : 'todo'}>
                {STATUS_JA[current.status]}
              </Badge>
            </div>
            <h3 style={{ fontSize: 17, lineHeight: 1.5 }}>{current.title}</h3>
            <p className="tiny muted" style={{ marginTop: 5 }}>{current.subtitle || 'すごろくルート'}</p>
            <div className="row gap-8 mt-12 wrap">
              <span className="badge badge-outline"><IconClock size={11} /> {current.minutes}分</span>
              <span className="badge badge-outline">{SKILL_JA[current.skill]}</span>
              {current.source_type === 'manatobi' && <span className="badge badge-outline">マナトビ英検</span>}
              {current.source_type === 'book' && <span className="badge badge-outline">参考書</span>}
              {current.source_type === 'past' && <span className="badge badge-outline">過去問</span>}
              {current.unitCodes.length > 0 && <span className="badge badge-outline">{current.unitCodes.length}単元</span>}
            </div>
            <div className="row gap-8 mt-16" style={{ marginTop: 14 }}>
              <button
                className="btn btn-ink grow focusable"
                onClick={() => go('practice', { unit: current.unitCodes?.[0] ?? null })}
                disabled={!current.unitCodes?.length}
              >
                マスの詳細・演習
              </button>
              <button className="btn btn-ghost focusable" onClick={() => go('board')}>
                盤面で見る
                <IconArrowRight size={14} />
              </button>
            </div>
          </Card>
        </section>
      )}

      {/* ============ デイリーミッション ============ */}
      <section className="mt-24">
        <SectionHead
          eyebrow="Daily missions"
          title="デイリーミッション"
          action={<span className="tiny faint">最大3件</span>}
        />
        {missions.length === 0 ? (
          <Empty icon={<IconCheck size={24} />} title="今日のミッションは完了しています" hint="明日も1マスから。続けることがいちばんの近道です。" />
        ) : (
          <Card className="card-flush">
            <div className="list">
              {missions.map((t) => (
                <button
                  key={t.id}
                  className="list-row press focusable"
                  style={{ padding: '13px 16px' }}
                  onClick={() => go('practice', { unit: t.unitCodes?.[0] ?? null })}
                >
                  <div
                    className="num"
                    style={{
                      width: 30, height: 30, borderRadius: 9, flexShrink: 0,
                      display: 'grid', placeItems: 'center',
                      background: 'var(--paper-2)', color: 'var(--ink-3)',
                      fontSize: 12, fontWeight: 700,
                    }}
                  >
                    {t.position + 1}
                  </div>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="row gap-6" style={{ marginBottom: 2 }}>
                      <span className="serif" style={{ fontSize: 13.5, fontWeight: 600 }}>{t.title}</span>
                    </div>
                    <div className="tiny faint clamp-2">{t.subtitle}</div>
                  </div>
                  <div className="stack" style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Badge tone={t.status === 'pending' ? 'pending' : t.status === 'active' ? 'active' : 'todo'} led={false}>
                      {STATUS_JA[t.status]}
                    </Badge>
                    <span className="tiny faint num">{t.minutes}分</span>
                  </div>
                  <IconChevron size={14} className="faint" />
                </button>
              ))}
            </div>
          </Card>
        )}
        <button className="btn btn-ghost btn-block mt-12 focusable" onClick={() => go('record')}>
          <IconPen size={15} />
          学習を記録する
        </button>
      </section>

      {/* ============ 分野バランス & 直近14日 ============ */}
      <section className="mt-24">
        <div className="split">
          <Card>
            <div className="row gap-8 mb-16" style={{ justifyContent: 'space-between' }}>
              <Label>分野別の学習時間</Label>
              <span className="tiny faint">累計 {duration(me.totalMinutes)}</span>
            </div>
            <div className="stack gap-10">
              {skillEntries.map((s) => (
                <Meter key={s.k} name={SKILL_JA[s.k]} value={s.v} max={skillMax} color={SKILL_COLOR[s.k]} />
              ))}
            </div>
            <p className="tiny muted mt-16" style={{ marginTop: 16, lineHeight: 1.7 }}>
              語彙とリスニングが伸びています。リーディングの長文は1日1題だけ足してみましょう。
            </p>
          </Card>

          <Card>
            <div className="row gap-8 mb-16" style={{ justifyContent: 'space-between' }}>
              <Label>直近14日の記録</Label>
              <span className="tiny faint">今週 {duration(me.weekMinutes)}</span>
            </div>
            <Sparkline data={me.series.slice(-14).map((s) => s.minutes)} height={62} />
            <div className="row gap-8 mt-12" style={{ justifyContent: 'space-between', marginTop: 10 }}>
              <span className="tiny faint">14日前</span>
              <span className="tiny faint">今日</span>
            </div>
            <div className="rule" />
            <div className="row gap-16">
              <Stat value={Math.round(me.weekMinutes / 7)} unit="分" label="1日平均" />
              <div className="divider-v" style={{ height: 30 }} />
              <Stat
                value={me.accuracy != null ? Math.round(me.accuracy * 100) : '—'}
                unit={me.accuracy != null ? '%' : ''}
                label="演習正答率"
              />
            </div>
          </Card>
        </div>
      </section>

      {/* ============ 担当の先生 ============ */}
      <section className="mt-24 mb-28">
        <SectionHead eyebrow="Your teacher" title="担当の先生" />
        <Card className="card-hover">
          <div className="row gap-12">
            <Avatar name={data.teacher.roster_name} tone={data.teacher.avatar_tone} size="lg" />
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="serif" style={{ fontSize: 15.5, fontWeight: 600 }}>
                {data.teacher.roster_name}
              </div>
              <div className="tiny faint" style={{ marginTop: 2 }}>すごろく英検クラス ／ 講師</div>
              <div className="row gap-8 mt-8" style={{ marginTop: 8 }}>
                <Badge tone="done" led={false}>広告非表示</Badge>
                <Badge tone="outline" led={false}>個別指導あり</Badge>
              </div>
            </div>
          </div>
          <div className="row gap-8 mt-16" style={{ marginTop: 14 }}>
            <button
              className="btn btn-primary grow focusable"
              onClick={() => go('messages', { thread: `dm_${me.id}_u_nishiyama` })}
            >
              <IconChat size={15} />
              連絡する
              {!!data.counts.unreadByStudent[me.id] && (
                <span className="badge badge-ink" style={{ padding: '0 6px' }}>
                  {data.counts.unreadByStudent[me.id]}
                </span>
              )}
            </button>
            <button className="btn btn-ghost focusable" onClick={() => go('news')}>
              お知らせ
            </button>
          </div>
        </Card>
      </section>
    </div>
  )
}
