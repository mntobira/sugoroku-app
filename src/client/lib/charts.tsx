/**
 * 高密度・エディトリアル データビジュアライゼーション群
 * -------------------------------------------------------------------
 * 外部ライブラリ不使用のネイティブSVGビジュアライゼーション。
 * - SkillRadar: 5技能バランス＆クラス平均オーバーレイ（五角形レーダー）
 * - SkillDonut: 5技能の累積時間構成比ドーナツ＋ホバーインスペクタ
 * - StackedTrendChart: 直近14日/28日の日別×技能別 積み上げ棒グラフ＋目標ライン
 * - AccuracyCurve: 演習正答率のベジェ曲線＋合格基準（70%）バンド
 * - SugorokuMiniTrack: 12マスのコンパクト進捗ワーム（1画面俯瞰用）
 * - ActivityHeatmap: 28日×曜日マトリクス＋ホバー詳細
 */
import React, { useState } from 'react'
import { SKILL_JA, SKILL_COLOR, md, mdw, parseKey } from './format'
import type { Skill } from './types'

const SKILLS: Skill[] = ['vocab', 'reading', 'listening', 'writing', 'speaking']

/* ================================================================== */
/* 1. 5技能レーダーチャート (個人スコア vs 目標/クラス基準)            */
/* ================================================================== */

export function SkillRadar({
  values,
  benchmark,
  size = 200,
}: {
  values: Record<string, number>      // 0..100
  benchmark?: Record<string, number>  // 0..100 (比較ライン)
  size?: number
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const cx = size / 2
  const cy = size / 2 + 4
  const R = size * 0.34

  const pt = (idx: number, ratio: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5
    return {
      x: cx + Math.cos(angle) * R * ratio,
      y: cy + Math.sin(angle) * R * ratio,
    }
  }

  const polygonPoints = (vals: Record<string, number>) =>
    SKILLS.map((k, i) => {
      const v = Math.max(8, Math.min(100, vals[k] ?? 0)) / 100
      const p = pt(i, v)
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
    }).join(' ')

  const rings = [0.25, 0.5, 0.75, 1]

  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: 'visible' }}>
        <defs>
          <radialGradient id="radarFill" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#C8352B" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#C8352B" stopOpacity="0.12" />
          </radialGradient>
        </defs>

        {/* 同心五角形グリッド */}
        {rings.map((r) => (
          <polygon
            key={r}
            points={SKILLS.map((_, i) => {
              const p = pt(i, r)
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
            }).join(' ')}
            fill="none"
            stroke={r === 0.75 ? '#D3C9BB' : '#E8E1D6'}
            strokeWidth={r === 0.75 ? 1.1 : 0.8}
            strokeDasharray={r === 0.75 ? '3 2' : undefined}
          />
        ))}

        {/* 放射線 */}
        {SKILLS.map((_, i) => {
          const end = pt(i, 1)
          return <line key={i} x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="#E4DDD2" strokeWidth={0.9} />
        })}

        {/* 比較ベンチマーク（クラス平均 / 合格目安） */}
        {benchmark && (
          <polygon
            points={polygonPoints(benchmark)}
            fill="rgba(43, 62, 92, 0.08)"
            stroke="#2B3E5C"
            strokeWidth={1.2}
            strokeDasharray="3 3"
          />
        )}

        {/* 本人データポリゴン */}
        <polygon
          points={polygonPoints(values)}
          fill="url(#radarFill)"
          stroke="#C8352B"
          strokeWidth={2}
          strokeLinejoin="round"
        />

        {/* 頂点ドット & ラベル */}
        {SKILLS.map((k, i) => {
          const val = Math.round(values[k] ?? 0)
          const p = pt(i, Math.max(8, Math.min(100, val)) / 100)
          const lbl = pt(i, 1.27)
          const active = hoverIdx === i
          return (
            <g
              key={k}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={active ? 5 : 3.5}
                fill={SKILL_COLOR[k]}
                stroke="#fff"
                strokeWidth={1.6}
              />
              <text
                x={lbl.x}
                y={lbl.y - 3}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={10.5}
                fontWeight={active ? 700 : 600}
                fill={active ? '#1B1917' : '#57514B'}
              >
                {SKILL_JA[k]}
              </text>
              <text
                x={lbl.x}
                y={lbl.y + 9}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={9.5}
                fontFamily="var(--mono)"
                fontWeight={700}
                fill={SKILL_COLOR[k]}
              >
                {val}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/* ================================================================== */
/* 2. 5技能 構成比ドーナツチャート                                     */
/* ================================================================== */

export function SkillDonut({
  bySkill,
  size = 144,
  stroke = 18,
}: {
  bySkill: Record<string, number>
  size?: number
  stroke?: number
}) {
  const [hover, setHover] = useState<Skill | null>(null)
  const total = SKILLS.reduce((a, k) => a + (bySkill[k] ?? 0), 0)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r

  let acc = 0
  const arcs = SKILLS.map((k) => {
    const val = bySkill[k] ?? 0
    const frac = total > 0 ? val / total : 0
    const start = acc
    acc += frac
    return { k, val, frac, start }
  })

  const activeArc = hover ? arcs.find((a) => a.k === hover) : null

  return (
    <div className="row gap-14" style={{ alignItems: 'center' }}>
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EDE6DC" strokeWidth={stroke} />
          {arcs.map((a) => {
            if (a.frac <= 0) return null
            const dash = Math.max(0, a.frac * c - 1.5)
            const isHov = hover === a.k
            return (
              <circle
                key={a.k}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={SKILL_COLOR[a.k]}
                strokeWidth={isHov ? stroke + 3 : stroke}
                strokeDasharray={`${dash} ${c - dash}`}
                strokeDashoffset={-a.start * c}
                style={{ transition: 'all 0.25s ease', cursor: 'pointer' }}
                onMouseEnter={() => setHover(a.k)}
                onMouseLeave={() => setHover(null)}
              />
            )
          })}
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            lineHeight: 1.15,
          }}
        >
          <div className="tiny faint" style={{ fontSize: 9.5 }}>
            {activeArc ? SKILL_JA[activeArc.k] : '累計時間'}
          </div>
          <div className="num" style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
            {activeArc ? activeArc.val : Math.round((total / 60) * 10) / 10}
            <span style={{ fontSize: 10, fontWeight: 500, marginLeft: 1 }}>
              {activeArc ? '分' : 'h'}
            </span>
          </div>
          {activeArc && (
            <div className="tiny num" style={{ fontSize: 9.5, color: SKILL_COLOR[activeArc.k], fontWeight: 700 }}>
              {Math.round(activeArc.frac * 100)}%
            </div>
          )}
        </div>
      </div>

      <div className="stack" style={{ gap: 5, flex: 1, minWidth: 0 }}>
        {arcs.map((a) => (
          <div
            key={a.k}
            className="row gap-6"
            onMouseEnter={() => setHover(a.k)}
            onMouseLeave={() => setHover(null)}
            style={{
              padding: '2px 5px',
              borderRadius: 6,
              background: hover === a.k ? 'var(--paper-2)' : 'transparent',
              cursor: 'default',
            }}
          >
            <span style={{ width: 8, height: 8, borderRadius: 2.5, background: SKILL_COLOR[a.k], flexShrink: 0 }} />
            <span className="tiny grow" style={{ fontSize: 11.5 }}>{SKILL_JA[a.k]}</span>
            <span className="tiny num" style={{ fontWeight: 600, fontSize: 11 }}>{a.val}分</span>
            <span className="tiny num faint" style={{ width: 30, textAlign: 'right', fontSize: 10 }}>
              {total ? Math.round(a.frac * 100) : 0}%
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ================================================================== */
/* 3. 日別×5技能 積み上げ推移バーチャート＋目標ペース破線              */
/* ================================================================== */

export function StackedTrendChart({
  series,
  goalMinutes = 45,
  height = 132,
}: {
  series: { date: string; minutes: number; bySkill?: Record<string, number> }[]
  goalMinutes?: number
  height?: number
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const maxVal = Math.max(...series.map((d) => d.minutes), goalMinutes, 60)
  const goalPct = Math.min(100, (goalMinutes / maxVal) * 100)
  const active = hoverIdx != null ? series[hoverIdx] : series[series.length - 1]

  return (
    <div>
      {/* 上部インスペクタ */}
      <div className="row gap-8" style={{ justifyContent: 'space-between', marginBottom: 8, minHeight: 20 }}>
        {active ? (
          <>
            <span className="tiny" style={{ fontWeight: 700 }}>{mdw(active.date)}</span>
            <div className="row gap-8 wrap">
              {active.bySkill &&
                SKILLS.filter((k) => (active.bySkill?.[k] ?? 0) > 0).map((k) => (
                  <span key={k} className="tiny num" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10.5 }}>
                    <i style={{ width: 6, height: 6, borderRadius: 2, background: SKILL_COLOR[k], display: 'inline-block' }} />
                    {SKILL_JA[k].slice(0, 2)} {active.bySkill?.[k]}m
                  </span>
                ))}
              <span className="tiny num" style={{ fontWeight: 700, color: 'var(--shu)' }}>計 {active.minutes}分</span>
            </div>
          </>
        ) : null}
      </div>

      {/* バー領域 */}
      <div style={{ position: 'relative', height, paddingTop: 6 }}>
        {/* 目標ライン */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: `${goalPct}%`,
            borderTop: '1px dashed #C8352B',
            opacity: 0.45,
            pointerEvents: 'none',
            zIndex: 2,
          }}
        >
          <span
            className="num"
            style={{
              position: 'absolute',
              right: 0,
              top: -13,
              fontSize: 9,
              color: 'var(--shu)',
              background: 'rgba(255,255,255,0.85)',
              padding: '0 4px',
              borderRadius: 3,
              fontWeight: 600,
            }}
          >
            目標 {goalMinutes}m
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: '100%' }}>
          {series.map((d, i) => {
            const totalH = (d.minutes / maxVal) * 100
            const isHov = hoverIdx === i
            const byS = d.bySkill ?? { reading: d.minutes }
            return (
              <div
                key={d.date}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                style={{
                  flex: 1,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  alignItems: 'stretch',
                  cursor: 'pointer',
                  opacity: hoverIdx != null && !isHov ? 0.55 : 1,
                  transition: 'opacity 0.15s',
                }}
              >
                {d.minutes > 0 ? (
                  <div
                    style={{
                      height: `${Math.max(5, totalH)}%`,
                      borderRadius: '4px 4px 2px 2px',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column-reverse',
                      boxShadow: isHov ? '0 0 0 1.5px var(--ink)' : 'none',
                    }}
                  >
                    {SKILLS.map((k) => {
                      const v = byS[k] ?? 0
                      if (v <= 0) return null
                      return (
                        <div
                          key={k}
                          style={{
                            height: `${(v / d.minutes) * 100}%`,
                            background: SKILL_COLOR[k],
                            minHeight: 2,
                          }}
                        />
                      )
                    })}
                  </div>
                ) : (
                  <div style={{ height: 3, borderRadius: 2, background: 'var(--paper-3)' }} />
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* X軸目盛 */}
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 5 }}>
        <span className="tiny faint num" style={{ fontSize: 9.5 }}>{series[0] ? md(series[0].date) : ''}</span>
        {series.length >= 7 && (
          <span className="tiny faint num" style={{ fontSize: 9.5 }}>
            {md(series[Math.floor(series.length / 2)].date)}
          </span>
        )}
        <span className="tiny faint num" style={{ fontSize: 9.5 }}>今日</span>
      </div>
    </div>
  )
}

/* ================================================================== */
/* 4. 演習正答率トレンド曲線（合格ライン 70% 帯つき）                   */
/* ================================================================== */

export function AccuracyCurve({
  points,
  height = 104,
}: {
  points: { unit: string; skill: Skill; rate: number; ts: number }[]
  height?: number
}) {
  const W = 320
  const H = height
  const padX = 12
  const padY = 14

  if (!points.length) {
    return (
      <div className="tiny faint center" style={{ padding: '24px 8px' }}>
        演習を解くと正答率推移グラフが描かれます
      </div>
    )
  }

  const pts = points.map((p, i) => {
    const x = points.length === 1 ? W / 2 : padX + (i / (points.length - 1)) * (W - padX * 2)
    const y = padY + (1 - Math.max(0, Math.min(100, p.rate)) / 100) * (H - padY * 2)
    return { ...p, x, y }
  })

  const lineD = pts.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    const prev = pts[i - 1]
    const cx = ((prev.x + p.x) / 2).toFixed(1)
    return `${acc} C ${cx} ${prev.y.toFixed(1)}, ${cx} ${p.y.toFixed(1)}, ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
  }, '')

  const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${H - padY} L ${pts[0].x.toFixed(1)} ${H - padY} Z`
  const passY = padY + (1 - 0.7) * (H - padY * 2)

  return (
    <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3E6B57" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#3E6B57" stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {/* 70% 合格目安ライン */}
      <line x1={0} y1={passY} x2={W} y2={passY} stroke="#3E6B57" strokeWidth={1} strokeDasharray="3 3" opacity={0.55} />
      <text x={W - 2} y={passY - 4} textAnchor="end" fontSize={8.5} fontFamily="var(--mono)" fill="#3E6B57" fontWeight={600}>
        合格圏 70%
      </text>

      <path d={areaD} fill="url(#accGrad)" />
      <path d={lineD} fill="none" stroke="#3E6B57" strokeWidth={2.2} strokeLinecap="round" />

      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={3.6} fill={SKILL_COLOR[p.skill] ?? '#3E6B57'} stroke="#fff" strokeWidth={1.5}>
            <title>{`${p.unit} (${SKILL_JA[p.skill]}): ${p.rate}%`}</title>
          </circle>
        </g>
      ))}
    </svg>
  )
}

/* ================================================================== */
/* 5. すごろくミニトラック（ホームや一覧で盤面全体を1行俯瞰）          */
/* ================================================================== */

export function SugorokuMiniTrack({
  statuses,
  onClick,
}: {
  statuses: ('todo' | 'active' | 'pending' | 'done')[]
  onClick?: () => void
}) {
  const curIdx = (() => {
    const p = statuses.findIndex((s) => s === 'pending')
    if (p >= 0) return p
    const a = statuses.findIndex((s) => s === 'active')
    if (a >= 0) return a
    const t = statuses.findIndex((s) => s === 'todo')
    return t >= 0 ? t : statuses.length - 1
  })()

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        cursor: onClick ? 'pointer' : 'default',
        padding: '4px 0',
      }}
    >
      {statuses.map((st, i) => {
        const isCur = i === curIdx
        const bg =
          st === 'done' ? 'var(--moss)'
            : st === 'pending' ? 'var(--amber)'
            : st === 'active' ? 'var(--ai)'
            : 'var(--paper-3)'
        return (
          <React.Fragment key={i}>
            <div
              title={`STEP ${i + 1}`}
              style={{
                flex: 1,
                height: isCur ? 13 : 9,
                borderRadius: 999,
                background: isCur ? 'var(--shu)' : bg,
                boxShadow: isCur ? '0 0 0 3px rgba(200,53,43,0.18)' : 'none',
                transition: 'all 0.2s',
              }}
            />
          </React.Fragment>
        )
      })}
    </div>
  )
}

/* ================================================================== */
/* 6. インタラクティブ 28日ヒートマップ                                */
/* ================================================================== */

export function ActivityHeatmap({
  series,
}: {
  series: { date: string; minutes: number }[]
}) {
  const [selected, setSelected] = useState<{ date: string; minutes: number } | null>(null)
  const firstDow = series[0] ? (parseKey(series[0].date).getUTCDay() + 6) % 7 : 0
  const active = selected ?? series[series.length - 1]

  return (
    <div>
      <div className="cal" style={{ marginBottom: 4 }}>
        {['月', '火', '水', '木', '金', '土', '日'].map((w) => (
          <div key={w} className="tiny faint center" style={{ fontSize: 9.5, fontWeight: 600 }}>{w}</div>
        ))}
      </div>
      <div className="cal">
        {Array.from({ length: firstDow }).map((_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {series.map((d) => {
          const lv = d.minutes === 0 ? 0 : d.minutes < 25 ? 1 : d.minutes < 50 ? 2 : d.minutes < 85 ? 3 : 4
          const isSel = active?.date === d.date
          return (
            <button
              key={d.date}
              type="button"
              onMouseEnter={() => setSelected(d)}
              onClick={() => setSelected(d)}
              className={`cal-day${lv ? ` has-${lv}` : ''}`}
              style={{
                outline: isSel ? '2px solid var(--ink)' : 'none',
                outlineOffset: 1,
                fontWeight: lv >= 3 ? 700 : 500,
              }}
            >
              {parseKey(d.date).getUTCDate()}
            </button>
          )
        })}
      </div>
      <div className="row gap-6" style={{ justifyContent: 'space-between', marginTop: 8 }}>
        <span className="tiny muted num" style={{ fontSize: 11 }}>
          {active ? `${mdw(active.date)}: ${active.minutes}分` : ''}
        </span>
        <div className="row gap-4">
          <span className="tiny faint" style={{ fontSize: 9.5 }}>0</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <span
              key={l}
              className={`cal-day${l ? ` has-${l}` : ''}`}
              style={{ width: 10, height: 10, borderRadius: 2.5, aspectRatio: 'auto', display: 'inline-block' }}
            />
          ))}
          <span className="tiny faint" style={{ fontSize: 9.5 }}>90m+</span>
        </div>
      </div>
    </div>
  )
}
