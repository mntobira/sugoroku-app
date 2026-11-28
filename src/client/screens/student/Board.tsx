import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Badge, Sheet, useToast, Bar } from '../../lib/ui'
import {
  IconPlus, IconSpark, IconCheck, IconArrowRight, IconPen, IconBook,
} from '../../lib/icons'
import { SKILL_JA, SKILL_COLOR, STATUS_JA } from '../../lib/format'
import type { Tile, TileStatus } from '../../lib/types'

const GAP = 10
const rowHeightFor = (cols: number) => (cols <= 2 ? 96 : cols === 3 ? 90 : 86)

function useBoardSize(ref: React.RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState({ width: 640, cols: 4 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth
      const cols = w >= 720 ? 4 : w >= 480 ? 3 : 2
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

  const currentIdx = (() => {
    const p = tiles.findIndex((t) => t.status === 'pending')
    if (p >= 0) return p
    const a = tiles.findIndex((t) => t.status === 'active')
    if (a >= 0) return a
    const td = tiles.findIndex((t) => t.status === 'todo')
    return td >= 0 ? td : tiles.length - 1
  })()

  // 初期選択は現在地のマス
  const activeTile = selected ?? tiles[currentIdx] ?? tiles[0] ?? null

  const cellW = Math.max(80, (width - GAP * (cols - 1)) / cols)
  const ROW_H = rowHeightFor(cols)

  const placed: Placed[] = useMemo(() => {
    return tiles.map((tile, i) => {
      const row = Math.floor(i / cols)
      const idxInRow = i % cols
      const col = row % 2 === 0 ? idxInRow : cols - 1 - idxInRow
      return { tile, x: col * (cellW + GAP), y: row * (ROW_H + GAP), w: cellW }
    })
  }, [tiles, cellW, cols, ROW_H])

  const rows = Math.ceil(tiles.length / cols)
  const height = Math.max(ROW_H, rows * (ROW_H + GAP) - GAP)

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
        d += ` Q ${a.x} ${midY} ${(a.x + b.x) / 2} ${midY}`
        d += ` T ${b.x} ${b.y}`
      }
    }
    return d
  }, [centers])

  const done = tiles.filter((t) => t.status === 'done').length
  const rate = tiles.length ? done / tiles.length : 0

  async function setStatus(tile: Tile, status: TileStatus) {
    setBusy(true)
    try {
      await api.setTileStatus(tile.id, status)
      await refresh()
      toast(status === 'done' ? 'マスを完了にしました' : status === 'pending' ? '完了承認を申請しました' : '状態を更新しました')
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
      toast(`${res.created.length}マスを自動生成しました`)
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
      {/* 上部バー：進捗＋アクション1行集約 */}
      <Card className="mb-12" style={{ padding: '10px 14px' }}>
        <div className="row gap-10 wrap" style={{ justifyContent: 'space-between' }}>
          <div className="row gap-10">
            <h2 style={{ fontSize: 15.5 }}>{me?.rosterName} ・ {me?.grade ?? '2級'} 合格ルート</h2>
            <span className="badge badge-done" style={{ fontWeight: 700 }}>{done} / {tiles.length} クリア ({Math.round(rate * 100)}%)</span>
          </div>
          <div className="row gap-6">
            <button className="btn btn-ghost btn-sm focusable" onClick={() => setAutoOpen(true)}>
              <IconSpark size={13} /> 宿題テキストからAI変換
            </button>
            <button className="btn btn-ink btn-sm focusable" onClick={() => setAddOpen(true)}>
              <IconPlus size={13} /> マス追加
            </button>
          </div>
        </div>
        <div className="mt-8">
          <Bar value={rate} tone="moss" thickness="thin" />
        </div>
      </Card>

      {/* マスターディテール：左＝すごろく盤面（全12マスが1画面に収まる）、右＝選択マスの詳細インスペクタ */}
      <div className="master-detail">
        <Card style={{ padding: '12px 14px' }}>
          <div className="row gap-6 wrap mb-10">
            {(['todo', 'active', 'pending', 'done'] as TileStatus[]).map((s) => (
              <Badge key={s} tone={s === 'todo' ? 'todo' : s === 'active' ? 'active' : s === 'pending' ? 'pending' : 'done'}>
                {STATUS_JA[s]}
              </Badge>
            ))}
            <span className="tiny faint" style={{ marginLeft: 'auto' }}>蛇行ルート（タップで右パネル切替）</span>
          </div>

          <div className="board-scroll">
            <div className="board-canvas" ref={canvasRef} style={{ height, position: 'relative', minWidth: '100%' }}>
              <svg width="100%" height={height} style={{ position: 'absolute', inset: 0, overflow: 'visible' }} aria-hidden>
                <defs>
                  <linearGradient id="routeGrad2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3E6B57" />
                    <stop offset="55%" stopColor="#B8894A" />
                    <stop offset="100%" stopColor="#C8352B" />
                  </linearGradient>
                </defs>
                {pathD && (
                  <>
                    <path d={pathD} fill="none" stroke="var(--line-strong)" strokeWidth={8} strokeLinecap="round" strokeDasharray="1 12" />
                    <path d={pathD} fill="none" stroke="url(#routeGrad2)" strokeWidth={3} strokeLinecap="round" opacity={0.8} />
                  </>
                )}
              </svg>

              {placed.map(({ tile, x, y }, i) => {
                const isCurrent = i === currentIdx
                const isInspected = activeTile?.id === tile.id
                return (
                  <div key={tile.id} style={{ position: 'absolute', left: x, top: y, width: cellW, height: ROW_H }}>
                    <button
                      className={`tile focusable is-${tile.status}${isCurrent ? ' is-current' : ''}`}
                      style={{
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        outline: isInspected && !isCurrent ? '2px solid var(--ink)' : undefined,
                      }}
                      onClick={() => setSelected(tile)}
                    >
                      <div className="row gap-4" style={{ justifyContent: 'space-between' }}>
                        <span className="tile-step">
                          {i === 0 ? '⚑ START' : i === tiles.length - 1 ? '★ GOAL' : `#${i + 1}`}
                        </span>
                        <span
                          style={{
                            width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
                            background: SKILL_COLOR[tile.skill] ?? 'var(--ink-4)',
                          }}
                          title={SKILL_JA[tile.skill]}
                        />
                      </div>
                      <div className="tile-title clamp-2" style={{ flex: 1 }}>{tile.title}</div>
                      <div className="row" style={{ justifyContent: 'space-between', marginTop: 2 }}>
                        <span className="tiny faint" style={{ fontSize: 9.5 }}>{SKILL_JA[tile.skill]}</span>
                        <span className="tiny faint num" style={{ fontSize: 9.5 }}>{tile.minutes}m</span>
                      </div>
                    </button>
                    {isCurrent && <div className="token" style={{ left: '50%', top: -2 }} title="現在地" />}
                  </div>
                )
              })}
            </div>
          </div>
        </Card>

        {/* 右サイド固定インスペクタ（モーダルを開かずにその場で演習・申請） */}
        <Card>
          {activeTile ? (
            <div className="stack gap-10">
              <div className="row gap-6 wrap" style={{ justifyContent: 'space-between' }}>
                <Label>STEP {activeTile.position + 1} インスペクタ</Label>
                <Badge tone={activeTile.status === 'done' ? 'done' : activeTile.status === 'pending' ? 'pending' : activeTile.status === 'active' ? 'active' : 'todo'}>
                  {STATUS_JA[activeTile.status]}
                </Badge>
              </div>

              <h3 style={{ fontSize: 16 }}>{activeTile.title}</h3>
              <p className="tiny muted">{activeTile.subtitle || 'このマスに取り組んだら学習記録または完了申請を行います。'}</p>

              <div className="row gap-6 wrap">
                <span className="badge badge-outline">{SKILL_JA[activeTile.skill]}</span>
                <span className="badge badge-outline">目安 {activeTile.minutes}分</span>
                <span className="badge badge-outline">
                  {activeTile.source_type === 'manatobi' ? 'マナトビ英検' : activeTile.source_type === 'homework' ? '週次宿題' : 'カスタム'}
                </span>
              </div>

              {activeTile.unitCodes.length > 0 && (
                <div className="card card-paper" style={{ padding: '9px 11px' }}>
                  <div className="tiny faint" style={{ fontWeight: 700, marginBottom: 4 }}>連動するマナトビ単元</div>
                  {activeTile.unitCodes.map((c) => {
                    const u = data.catalog.units.find((x) => x.code === c)
                    return (
                      <div key={c} className="row gap-6" style={{ padding: '3px 0' }}>
                        <IconBook size={13} className="faint" />
                        <span className="tiny grow">{u?.label ?? c}</span>
                        <span className="tiny num faint">{u ? `${u.problems}問` : ''}</span>
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="stack gap-6 mt-4">
                {activeTile.unitCodes[0] && (
                  <button
                    className="btn btn-primary btn-block focusable"
                    onClick={() => go('practice', { unit: activeTile.unitCodes[0] })}
                  >
                    この単元を演習する <IconArrowRight size={14} />
                  </button>
                )}
                {activeTile.status !== 'done' && activeTile.status !== 'pending' && (
                  <button
                    className="btn btn-ink btn-block focusable"
                    disabled={busy}
                    onClick={() => setStatus(activeTile, 'pending')}
                  >
                    <IconCheck size={14} /> 講師へ完了を申請する
                  </button>
                )}
                <div className="row gap-6">
                  <button className="btn btn-ghost btn-sm grow focusable" onClick={() => go('record')}>
                    <IconPen size={13} /> 時間を記録
                  </button>
                  {activeTile.status !== 'active' && activeTile.status !== 'done' && (
                    <button className="btn btn-ghost btn-sm grow focusable" disabled={busy} onClick={() => setStatus(activeTile, 'active')}>
                      学習中にする
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="tiny faint center">マスを選択してください</div>
          )}
        </Card>
      </div>

      {/* AI自動変換モーダル */}
      <Sheet
        open={autoOpen}
        onClose={() => setAutoOpen(false)}
        title="宿題テキストからAIすごろく作成"
        subtitle="1行＝1マスで自動分割し、マナトビ単元IDに自動紐付けします"
        footer={
          <div className="row gap-8">
            <button className="btn btn-ghost grow" onClick={() => setAutoOpen(false)}>キャンセル</button>
            <button className="btn btn-primary grow" onClick={runAuto} disabled={busy}>
              <IconSpark size={14} /> 自動変換する
            </button>
          </div>
        }
      >
        <textarea
          className="textarea"
          style={{ minHeight: 120 }}
          placeholder={'パス単 Section 2 を50語\nマナトビ 2級 筆記 第2回 大問1\nリスニング 第1部 10問（20分）'}
          value={autoText}
          onChange={(e) => setAutoText(e.target.value)}
        />
        <div className="row gap-6 mt-8">
          <button
            className="chip"
            onClick={() => setAutoText('パス単 Section 2 を50語\nマナトビ 2級 筆記 第2回 大問1\nリスニング 第1部 10問（20分）')}
          >
            サンプル入力：標準1週間
          </button>
        </div>
      </Sheet>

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
      footer={
        <button className="btn btn-primary btn-block" onClick={submit} disabled={busy || !title.trim()}>
          <IconPlus size={14} /> このマスを追加
        </button>
      }
    >
      <div className="stack gap-10">
        <div className="field">
          <label htmlFor="tile-title">マスのタイトル</label>
          <input id="tile-title" className="input" placeholder="例）市販参考書 第3章" value={title} onChange={(e) => setTitle(e.target.value)} />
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
          <div className="row gap-6 wrap">
            {[15, 30, 45, 60, 90].map((m) => (
              <button key={m} className={`chip${minutes === m ? ' on' : ''}`} onClick={() => setMinutes(m)}>{m}分</button>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  )
}
