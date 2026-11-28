import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Badge, Sheet, useToast, Bar } from '../../lib/ui'
import {
  IconPlus, IconSpark, IconFlag, IconCheck, IconArrowRight, IconPen, IconBook,
} from '../../lib/icons'
import { SKILL_JA, STATUS_JA } from '../../lib/format'
import type { Tile, TileStatus } from '../../lib/types'

const GAP = 14
const rowHeightFor = (cols: number) => (cols <= 2 ? 136 : cols === 3 ? 126 : 118)

function useBoardSize(ref: React.RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState({ width: 560, cols: 2 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth
      const cols = w >= 980 ? 4 : w >= 640 ? 3 : 2
      setSize({ width: w, cols })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return size
}

type Placed = { tile: Tile; x: number; y: number; w: number }

export function BoardScreen({ go }: { go: GoFn }) {
  const { me, studentId, refresh } = useStore()
  const data = useData()
  const toast = useToast()
  const canvasRef = useRef<HTMLDivElement>(null)
  const { width, cols } = useBoardSize(canvasRef)
  const [selected, setSelected] = useState<Tile | null>(null)
  const [autoOpen, setAutoOpen] = useState(false)
  const [autoText, setAutoText] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const tiles = useMemo(
    () => data.tiles.filter((t) => t.student_id === studentId).sort((a, b) => a.position - b.position),
    [data.tiles, studentId],
  )

  const cellW = Math.max(80, (width - GAP * (cols - 1)) / cols)
  const ROW_H = rowHeightFor(cols)

  const placed: Placed[] = useMemo(() => {
    return tiles.map((tile, i) => {
      const row = Math.floor(i / cols)
      const idxInRow = i % cols
      const col = row % 2 === 0 ? idxInRow : cols - 1 - idxInRow
      return { tile, x: col * (cellW + GAP), y: row * (ROW_H + GAP), w: cellW }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiles, cellW, cols, ROW_H])

  const rows = Math.ceil(tiles.length / cols)
  const height = Math.max(ROW_H, rows * (ROW_H + GAP))

  const centers = placed.map((p) => ({ x: p.x + p.w / 2, y: p.y + ROW_H / 2 }))
  const pathD = useMemo(() => {
    if (centers.length < 2) return ''
    let d = `M ${centers[0].x} ${centers[0].y}`
    for (let i = 1; i < centers.length; i++) {
      const a = centers[i - 1]
      const b = centers[i]
      const midY = (a.y + b.y) / 2
      if (Math.abs(a.y - b.y) < 1) {
        d += ` L ${b.x} ${b.y}`
      } else {
        // 行が変わる：縦に降りてから横へ
        d += ` Q ${a.x} ${midY} ${(a.x + b.x) / 2} ${midY}`
        d += ` T ${b.x} ${b.y}`
      }
    }
    return d
  }, [centers])

  const currentIdx = (() => {
    const p = tiles.findIndex((t) => t.status === 'pending')
    if (p >= 0) return p
    const a = tiles.findIndex((t) => t.status === 'active')
    if (a >= 0) return a
    const td = tiles.findIndex((t) => t.status === 'todo')
    return td >= 0 ? td : tiles.length - 1
  })()

  const done = tiles.filter((t) => t.status === 'done').length
  const rate = tiles.length ? done / tiles.length : 0

  async function setStatus(tile: Tile, status: TileStatus) {
    setBusy(true)
    try {
      await api.setTileStatus(tile.id, status)
      await refresh()
      toast(status === 'done' ? 'マスを完了にしました' : status === 'pending' ? '承認を申請しました' : '状態を更新しました')
      setSelected(null)
    } catch {
      toast('更新に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function runAuto() {
    setBusy(true)
    try {
      const res = await api.autoTiles(studentId, autoText)
      await refresh()
      toast(`${res.created.length}マスを追加しました`)
      setAutoOpen(false)
      setAutoText('')
    } catch {
      toast('生成に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fade-in">
      <Card className="mb-16" style={{ padding: '16px 18px' }}>
        <div className="row gap-12" style={{ alignItems: 'center' }}>
          <div className="grow">
            <div className="eyebrow" style={{ marginBottom: 4 }}>Learning route</div>
            <div className="row gap-8">
              <h2 style={{ fontSize: 17 }}>{me?.grade ?? '英検'} 学習ルート</h2>
              <span className="badge badge-outline">{done} / {tiles.length} 完了</span>
            </div>
          </div>
          <div className="num" style={{ fontSize: 26, fontWeight: 700, color: 'var(--shu)', letterSpacing: '-0.04em' }}>
            {Math.round(rate * 100)}
            <span style={{ fontSize: 12 }}>%</span>
          </div>
        </div>
        <Bar value={rate} thickness="thin" />
      </Card>

      {/* AI変換バナー */}
      <button
        className="card card-hover"
        style={{
          width: '100%', textAlign: 'left', marginBottom: 14,
          background: 'linear-gradient(135deg, #f7f4ee, #efe9df)',
          borderColor: 'var(--line-strong)',
        }}
        onClick={() => setAutoOpen(true)}
      >
        <div className="row gap-12">
          <div
            style={{
              width: 34, height: 34, borderRadius: 10, background: 'var(--ink)', color: '#fff',
              display: 'grid', placeItems: 'center', flexShrink: 0,
            }}
          >
            <IconSpark size={17} />
          </div>
          <div className="grow">
            <div style={{ fontSize: 13.5, fontWeight: 600 }}>1週間の宿題からAIすごろく作成</div>
            <div className="tiny faint">宿題のテキストを貼ると、マスに自動変換します</div>
          </div>
          <span className="badge badge-ink">自動変換</span>
        </div>
      </button>

      {/* 凡例 */}
      <div className="row gap-8 wrap mb-12">
        {(['todo', 'active', 'pending', 'done'] as TileStatus[]).map((s) => (
          <Badge key={s} tone={s === 'todo' ? 'todo' : s === 'active' ? 'active' : s === 'pending' ? 'pending' : 'done'}>
            {STATUS_JA[s]}
          </Badge>
        ))}
        <span className="tiny faint" style={{ marginLeft: 'auto' }}>マスをタップして詳細</span>
      </div>

      {/* 盤面 */}
      <div className="board-scroll">
        <div
          className="board-canvas"
          ref={canvasRef}
          style={{ height, position: 'relative', minWidth: '100%' }}
        >
          <svg width="100%" height={height} style={{ position: 'absolute', inset: 0, overflow: 'visible' }} aria-hidden>
            <defs>
              <linearGradient id="routeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3E6B57" />
                <stop offset="55%" stopColor="#B8894A" />
                <stop offset="100%" stopColor="#C8352B" />
              </linearGradient>
            </defs>
            {pathD && (
              <>
                <path d={pathD} fill="none" stroke="var(--line-strong)" strokeWidth={9} strokeLinecap="round" strokeDasharray="1 13" />
                <path d={pathD} fill="none" stroke="url(#routeGrad)" strokeWidth={3} strokeLinecap="round" opacity={0.75} />
              </>
            )}
          </svg>

          {placed.map(({ tile, x, y }, i) => {
            const isCurrent = i === currentIdx
            return (
              <div
                key={tile.id}
                style={{
                  position: 'absolute', left: x, top: y, width: cellW, height: ROW_H,
                }}
              >
                <button
                  className={`tile focusable is-${tile.status}${isCurrent ? ' is-current' : ''}`}
                  style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
                  onClick={() => setSelected(tile)}
                >
                  <div className="row gap-6" style={{ justifyContent: 'space-between' }}>
                    <span className="tile-step">
                      {i === 0 ? '⚑ START' : `STEP ${i + 1}`}
                    </span>
                    <span
                      className="ln"
                      style={{
                        width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
                        background: tile.status === 'done' ? 'var(--moss)'
                          : tile.status === 'pending' ? 'var(--amber)'
                          : tile.status === 'active' ? 'var(--ai)' : 'var(--ink-4)',
                      }}
                    />
                  </div>
                  <div className="tile-title clamp-2" style={{ flex: 1, marginTop: 4 }}>{tile.title}</div>
                  <div className="row gap-4" style={{ justifyContent: 'space-between', marginTop: 4 }}>
                    <span className="tiny faint" style={{ fontSize: 9.5 }}>{STATUS_JA[tile.status]}</span>
                    <span className="tiny faint num" style={{ fontSize: 9.5 }}>{tile.minutes}分</span>
                  </div>
                </button>
                {isCurrent && (
                  <div className="token" style={{ left: '50%', top: -2 }} title="現在地" />
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* ゴール */}
      <div className="row gap-8 mt-12" style={{ justifyContent: 'space-between' }}>
        <span className="flag"><IconFlag size={14} /> スタート</span>
        <div style={{ flex: 1, borderTop: '2px dashed var(--line-strong)', margin: '0 10px' }} />
        <span className="flag">ゴール <IconFlag size={14} /></span>
      </div>

      <div className="row gap-8 mt-16">
        <button className="btn btn-ghost grow focusable" onClick={() => setAddOpen(true)}>
          <IconPlus size={15} />
          マスを追加
        </button>
        <button className="btn btn-ink grow focusable" onClick={() => go('record')}>
          <IconPen size={15} />
          学習を記録
        </button>
      </div>

      <p className="tiny faint center mt-16" style={{ lineHeight: 1.7 }}>
        マスをタップして詳細・承認操作ができます。<br />
        完了したマスは講師が承認すると確定します。
      </p>

      {/* ---------------- マス詳細 ---------------- */}
      <Sheet
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title}
        subtitle={selected ? `STEP ${(selected.position + 1)} ・ ${SKILL_JA[selected.skill]} ・ 目安 ${selected.minutes}分` : ''}
      >
        {selected && (
          <div>
            <div className="row gap-8 mb-16">
              <Badge tone={selected.status === 'done' ? 'done' : selected.status === 'pending' ? 'pending' : selected.status === 'active' ? 'active' : 'todo'}>
                {STATUS_JA[selected.status]}
              </Badge>
              <span className="badge badge-outline">{SKILL_JA[selected.skill]}</span>
              {selected.source_type === 'manatobi' && <span className="badge badge-outline">マナトビ英検</span>}
              {selected.source_type === 'homework' && <span className="badge badge-outline">週次宿題</span>}
              {selected.source_type === 'ai' && <span className="badge badge-outline">AI生成</span>}
            </div>

            <p className="small muted" style={{ lineHeight: 1.75 }}>
              {selected.subtitle || 'このマスに取り組んだら、学習時間を記録して完了を申請します。'}
            </p>

            {selected.unitCodes.length > 0 && (
              <div className="card card-paper mt-16" style={{ padding: 14 }}>
                <Label>連動する単元</Label>
                {selected.unitCodes.map((c) => {
                  const u = data.catalog.units.find((x) => x.code === c)
                  return (
                    <div key={c} className="row gap-8" style={{ padding: '5px 0' }}>
                      <IconBook size={14} className="faint" />
                      <span className="small grow">{u?.label ?? c}</span>
                      <span className="tiny faint num">{u ? `${u.problems}問` : ''}</span>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="stack gap-8 mt-20">
              {selected.unitCodes[0] && (
                <button
                  className="btn btn-primary btn-lg btn-block focusable"
                  onClick={() => { const u = selected.unitCodes[0]; setSelected(null); go('practice', { unit: u }) }}
                >
                  この単元を演習する
                  <IconArrowRight size={15} />
                </button>
              )}
              {selected.status !== 'done' && (
                <button
                  className="btn btn-ink btn-block focusable"
                  disabled={busy}
                  onClick={() => setStatus(selected, 'pending')}
                >
                  <IconCheck size={15} />
                  完了を申請する
                </button>
              )}
              {selected.status !== 'todo' && (
                <button className="btn btn-ghost btn-block focusable" disabled={busy} onClick={() => setStatus(selected, 'active')}>
                  学習中に戻す
                </button>
              )}
              <button
                className="btn btn-quiet btn-block focusable"
                onClick={() => { setSelected(null); go('record') }}
              >
                <IconPen size={14} />
                学習時間を記録する
              </button>
            </div>
          </div>
        )}
      </Sheet>

      {/* ---------------- AI自動変換 ---------------- */}
      <Sheet
        open={autoOpen}
        onClose={() => setAutoOpen(false)}
        title="宿題からすごろくを作成"
        subtitle="塾から出された1週間の宿題をそのまま貼り付けてください。"
        footer={
          <div className="row gap-8">
            <button className="btn btn-ghost grow focusable" onClick={() => setAutoOpen(false)}>キャンセル</button>
            <button className="btn btn-primary grow focusable" onClick={runAuto} disabled={busy}>
              <IconSpark size={15} />
              自動変換する
            </button>
          </div>
        }
      >
        <div className="field">
          <label htmlFor="auto-text">宿題テキスト</label>
          <textarea
            id="auto-text"
            className="textarea"
            style={{ minHeight: 160 }}
            placeholder={'例）\nパス単 Section 2 を50語\nマナトビ 2級 筆記 第2回 大問1\nリスニング 第1部 10問（20分）'}
            value={autoText}
            onChange={(e) => setAutoText(e.target.value)}
          />
        </div>
        <p className="tiny faint mt-12" style={{ lineHeight: 1.7 }}>
          行ごとに1マスとして変換します。単元名（例：「筆記 第2回 大問1」）が含まれていると、マナトビ英検の単元に自動で紐づきます。
        </p>
        <div className="row gap-8 mt-12 wrap">
          <span className="tiny faint">クイック入力：</span>
          <button
            className="chip"
            onClick={() => setAutoText('パス単 Section 2 を50語\nマナトビ 2級 筆記 第2回 大問1\nリスニング 第1部 10問（20分）')}
          >
            標準1週間
          </button>
          <button
            className="chip"
            onClick={() => setAutoText('ライティング 80〜100語 1題（30分）\n英検2級 過去問 大問2（30分）')}
          >
            テスト前
          </button>
        </div>
      </Sheet>

      {/* ---------------- マス追加 ---------------- */}
      <AddTileSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        studentId={studentId}
        onDone={async () => { await refresh(); toast('マスを追加しました'); setAddOpen(false) }}
      />
    </div>
  )
}

function AddTileSheet({
  open, onClose, studentId, onDone,
}: {
  open: boolean
  onClose: () => void
  studentId: string
  onDone: () => void
}) {
  const data = useData()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [unit, setUnit] = useState('')
  const [minutes, setMinutes] = useState(30)
  const [busy, setBusy] = useState(false)

  const gradeUnits = data.catalog.units.filter((u) => u.grade === (data.students.find((s) => s.id === studentId)?.grade ?? '2級'))

  async function submit() {
    if (!title.trim()) return
    setBusy(true)
    try {
      const u = data.catalog.units.find((x) => x.code === unit)
      await api.addTile({
        studentId,
        title: title.trim(),
        subtitle: u?.label ?? 'オリジナルのマス',
        unitCodes: unit ? [unit] : [],
        skill: u?.skill ?? 'reading',
        minutes,
        sourceType: 'custom',
      })
      setTitle('')
      onDone()
    } catch {
      toast('追加に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="マスを追加"
      subtitle="自分で決めた課題も盤面に追加できます。"
      footer={
        <button className="btn btn-primary btn-block focusable" onClick={submit} disabled={busy || !title.trim()}>
          <IconPlus size={15} />
          このマスを追加
        </button>
      }
    >
      <div className="stack gap-16">
        <div className="field">
          <label htmlFor="tile-title">マスのタイトル</label>
          <input
            id="tile-title"
            className="input"
            placeholder="例）竹岡の英検2級マスター 第3章"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="tile-unit">連動する単元（任意）</label>
          <select id="tile-unit" className="select" value={unit} onChange={(e) => setUnit(e.target.value)}>
            <option value="">紐づけない</option>
            {gradeUnits.map((u) => (
              <option key={u.code} value={u.code}>{u.label}（{u.problems}問）</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>目安時間</label>
          <div className="row gap-8 wrap">
            {[15, 30, 45, 60, 90].map((m) => (
              <button key={m} className={`chip${minutes === m ? ' on' : ''}`} onClick={() => setMinutes(m)}>{m}分</button>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  )
}
