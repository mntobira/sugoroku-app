/**
 * 高精度エディトリアル・データビジュアライゼーション群 (v2.5)
 * -------------------------------------------------------------------
 * - PassReadinessGauge: 英検CSE相当の総合合格可能性セミサークルゲージ＋弱点アドバイス
 * - SkillRadar: 5技能習熟度レーダー（本人 vs クラス平均オーバーレイ＋軸ホバー詳細）
 * - SkillDonut: 5技能累積時間構成ドーナツ（中央ライブインスペクタ）
 * - StackedTrendChart: 日別×5技能 積み上げ推移バー＋目標ペース破線
 * - AccuracyCurve: 演習正答率ベジェ曲線＋合格基準70%帯＋ホバーインスペクタ
 * - SugorokuMiniTrack: 12マス進捗ワームバー
 * - ActivityHeatmap: 28日継続ヒートマップ
 */
import React, { useState } from 'react'
import { SKILL_JA, SKILL_COLOR, md, mdw, parseKey } from './format'
import type { Skill } from './types'

const SKILLS: Skill[] = ['vocab', 'reading', 'listening', 'writing', 'speaking']

/* ================================================================== */
/* 0. 英検 総合合格圏セミサークル・メーター (CSE風予測指標)            */
/* ================================================================== */

export function PassReadinessGauge({
  mastery,
  grade,
  streak,
}: {
  mastery: Record<string, number>
  grade: string
  streak: number
}) {
  // 5技能の平均＋継続ボーナスから合格圏到達度 (0..100) とCSE換算目安を算出
  const vals = SKILLS.map((k) => mastery[k] ?? 40)
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length
  const bonus = Math.min(6, streak * 0.4)
  const score = Math.min(99, Math.max(15, Math.round(avg + bonus)))

  const baseCse = grade === '2級' ? 1520 : 1322 // 一次+二次基準目安の簡易スケール
  const cseEstimate = Math.round(baseCse * (0.72 + (score / 100) * 0.38))
  const passLine = baseCse

  // 一番低い技能を特定して「次の一手」を提案
  let weakest: Skill = 'vocab'
  let minV = 999
  for (const k of SKILLS) {
    const v = mastery[k] ?? 0
    if (v < minV) {
      minV = v
      weakest = k
    }
  }

  const W = 186
  const H = 104
  const cx = W / 2
  const cy = 90
  const r = 70
  const arcLen = Math.PI * r
  const ratio = score / 100
  const passRatio = 0.72

  // 合格ライン(72%)の座標
  const passAngle = Math.PI * (1 - passRatio)
  const px1 = cx + Math.cos(passAngle) * (r - 9)
  const py1 = cy - Math.sin(passAngle) * (r - 9)
  const px2 = cx + Math.cos(passAngle) * (r + 9)
  const py2 = cy - Math.sin(passAngle) * (r + 9)

  const tone = score >= 72 ? '#3E6B57' : score >= 55 ? '#B8894A' : '#C8352B'
  const rankLabel = score >= 82 ? 'A判定（安全圏）' : score >= 72 ? 'B判定（合格圏内）' : score >= 58 ? 'C判定（あと一歩）' : 'D判定（基礎固め）'

  return (
    <div className="row gap-14" style={{ alignItems: 'center' }}>
      <div style={{ position: 'relative', width: W, height: H, flexShrink: 0 }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ overflow: 'visible' }}>
          <defs>
            <linearGradient id="gaugeArc" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#C8352B" />
              <stop offset="55%" stopColor="#B8894A" />
              <stop offset="100%" stopColor="#3E6B57" />
            </linearGradient>
          </defs>
          {/* 背景トラック */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="#EAE3D7"
            strokeWidth={13}
            strokeLinecap="round"
          />
          {/* スコアアーク */}
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="url(#gaugeArc)"
            strokeWidth={13}
            strokeLinecap="round"
            strokeDasharray={`${arcLen * ratio} ${arcLen}`}
            style={{ transition: 'stroke-dasharray 0.7s cubic-bezier(0.16,1,0.3,1)' }}
          />
          {/* 72% 合格基準ティック */}
          <line x1={px1} y1={py1} x2={px2} y2={py2} stroke="#1B1917" strokeWidth={2} />
          <text x={px2 + 4} y={py2 - 2} fontSize={8.5} fontFamily="var(--mono)" fontWeight={700} fill="#1B1917">
            合格圏
          </text>
        </svg>

        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 4,
            textAlign: 'center',
            lineHeight: 1.1,
          }}
        >
          <div className="num" style={{ fontSize: 25, fontWeight: 800, color: tone }}>
            {score}<span style={{ fontSize: 11, fontWeight: 600 }}>pt</span>
          </div>
          <div className="tiny faint" style={{ fontSize: 9.5 }}>総合習熟インデックス</div>
        </div>
      </div>

      <div className="stack gap-4 grow" style={{ minWidth: 0 }}>
        <div className="row gap-6 wrap">
          <span
            className="badge"
            style={{
              background: score >= 72 ? 'var(--moss-soft)' : 'var(--amber-soft)',
              color: tone,
              fontWeight: 800,
            }}
          >
            {grade} {rankLabel}
          </span>
        </div>
        <div className="tiny muted num" style={{ marginTop: 2 }}>
          換算スコア目安: <b style={{ color: 'var(--ink)' }}>{cseEstimate}</b> <span className="faint">(目標 {passLine}+)</span>
        </div>
        <div className="tiny" style={{ color: 'var(--ink-2)', lineHeight: 1.5, marginTop: 2 }}>
          最優先強化: <b style={{ color: SKILL_COLOR[weakest] }}>{SKILL_JA[weakest]} ({minV}pt)</b> を今週+2マス進めると判定が1段階上がります。
        </div>
      </div>
    </div>
  )
}

/* ================================================================== */
/* 1. 5技能レーダーチャート (個人スコア vs 目標/クラス基準)            */
/* ================================================================== */

export function SkillRadar({
  values,
  benchmark,
  size = 200,
}: {
  values: Record<string, number>
  benchmark?: Record<string, number>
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
  const hoveredSkill = hoverIdx != null ? SKILLS[hoverIdx] : null

  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: 'visible' }}>
        <defs>
          <radialGradient id="radarFill" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#C8352B" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#C8352B" stopOpacity="0.12" />
          </radialGradient>
        </defs>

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

        {SKILLS.map((_, i) => {
          const end = pt(i, 1)
          return <line key={i} x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="#E4DDD2" strokeWidth={0.9} />
        })}

        {benchmark && (
          <polygon
            points={polygonPoints(benchmark)}
            fill="rgba(43, 62, 92, 0.08)"
            stroke="#2B3E5C"
            strokeWidth={1.3}
            strokeDasharray="3 3"
          />
        )}

        <polygon
          points={polygonPoints(values)}
          fill="url(#radarFill)"
          stroke="#C8352B"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />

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
                r={active ? 5.5 : 3.8}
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
                fontWeight={active ? 800 : 600}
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
                {benchmark ? ` (${benchmark[k] ?? 0})` : ''}
              </text>
            </g>
          )
        })}
      </svg>

      {hoveredSkill && benchmark && (
        <div
          className="tiny num"
          style={{
            position: 'absolute',
            bottom: -4,
            background: 'var(--ink)',
            color: '#fff',
            padding: '2px 9px',
            borderRadius: 999,
            fontSize: 10,
          }}
        >
          {SKILL_JA[hoveredSkill]}: 本人 {values[hoveredSkill] ?? 0}pt ／ 教室平均 {benchmark[hoveredSkill] ?? 0}pt
        </div>
      )}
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

      <div style={{ position: 'relative', height, paddingTop: 6 }}>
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
/* 4. 演習正答率トレンド曲線（ホバーツールチップ＋合格ライン70%帯）     */
/* ================================================================== */

export function AccuracyCurve({
  points,
  height = 104,
}: {
  points: { unit: string; skill: Skill; rate: number; ts: number }[]
  height?: number
}) {
  const [hov, setHov] = useState<number | null>(null)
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
  const activePt = hov != null ? pts[hov] : pts[pts.length - 1]

  return (
    <div>
      {activePt && (
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 3 }}>
          <span className="tiny muted num">{activePt.unit} ({SKILL_JA[activePt.skill]})</span>
          <span className="tiny num" style={{ fontWeight: 700, color: activePt.rate >= 70 ? 'var(--moss)' : 'var(--shu)' }}>
            {activePt.rate}%
          </span>
        </div>
      )}
      <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3E6B57" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#3E6B57" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        <line x1={0} y1={passY} x2={W} y2={passY} stroke="#3E6B57" strokeWidth={1} strokeDasharray="3 3" opacity={0.55} />
        <text x={W - 2} y={passY - 4} textAnchor="end" fontSize={8.5} fontFamily="var(--mono)" fill="#3E6B57" fontWeight={600}>
          合格圏 70%
        </text>

        <path d={areaD} fill="url(#accGrad)" />
        <path d={lineD} fill="none" stroke="#3E6B57" strokeWidth={2.2} strokeLinecap="round" />

        {pts.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={hov === i ? 5 : 3.6}
            fill={SKILL_COLOR[p.skill] ?? '#3E6B57'}
            stroke="#fff"
            strokeWidth={1.5}
            style={{ cursor: 'pointer' }}
            onMouseEnter={() => setHov(i)}
            onMouseLeave={() => setHov(null)}
          />
        ))}
      </svg>
    </div>
  )
}

/* ================================================================== */
/* 5. すごろくミニトラック（1行進捗ワーム）                            */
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
          <div
            key={i}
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
