import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Avatar, Sheet, useToast, Empty, Bar } from '../../lib/ui'
import {
  IconCheck, IconSpark, IconUsers, IconChevron,
  IconTarget, IconAlert, IconBook,
} from '../../lib/icons'
import { SKILL_JA, mdw, pct, dueLabel } from '../../lib/format'

export function DispatchScreen({ go: _go }: { go: GoFn }) {
  const { refresh } = useStore()
  const data = useData()
  const toast = useToast()

  const [title, setTitle] = useState('')
  const [selectedUnits, setSelectedUnits] = useState<string[]>([])
  const [dailyQuota, setDailyQuota] = useState(10)
  const [days, setDays] = useState(7)
  const [memo, setMemo] = useState('')
  const [targets, setTargets] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [unitOpen, setUnitOpen] = useState(false)
  const [targetOpen, setTargetOpen] = useState(false)

  const units = data.catalog.units
  const templates = data.catalog.routeTemplates

  const selectedUnitObjs = units.filter((u) => selectedUnits.includes(u.code))
  const breakdown = useMemo(() => {
    const b: Record<string, number> = {}
    for (const u of selectedUnitObjs) b[u.skill] = (b[u.skill] ?? 0) + u.problems
    return b
  }, [selectedUnitObjs])

  const totalProblems = Object.values(breakdown).reduce((a, b) => a + b, 0)
  const targetCount = targets ? targets.length : data.students.length

  function applyTemplate(t: (typeof templates)[number]) {
    setTitle(t.title + ' ／ ' + t.subtitle)
    setSelectedUnits(t.unitCodes)
  }

  function toggleUnit(code: string) {
    setSelectedUnits((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]))
  }

  async function dispatch() {
    if (!title.trim() || selectedUnits.length === 0) {
      toast('タイトルと単元を選んでください', 'error')
      return
    }
    setBusy(true)
    try {
      const res = await api.createHomework({
        title: title.trim(),
        unitCodes: selectedUnits,
        skillBreakdown: breakdown,
        dailyQuota,
        dueAt: Date.now() + days * 86400000,
        targetStudents: targets ?? [],
        memo,
        createTiles: true,
      })
      await refresh()
      toast(`${res.students}名に宿題を配信しました（すごろく盤面にも追加）`)
      setTitle('')
      setSelectedUnits([])
      setMemo('')
      setTargets(null)
    } catch {
      toast('配信に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fade-in">
      {/* 12週テンプレート横スクロールピッカー（ワンクリック反映） */}
      <div className="hscroll mb-10">
        {templates.slice(0, 8).map((t) => (
          <button
            key={t.week}
            className="chip focusable"
            style={{ whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 5 }}
            onClick={() => applyTemplate(t)}
          >
            <IconSpark size={11} /> W{t.week}: {t.title}
          </button>
        ))}
      </div>

      <div className="split">
        {/* 左：配信設定フォーム（コンパクト1画面） */}
        <Card>
          <div className="row gap-8 mb-10" style={{ justifyContent: 'space-between' }}>
            <Label>ペースメーカー宿題を作成</Label>
            <button className="btn btn-ghost btn-sm" onClick={() => setTargetOpen(true)}>
              <IconUsers size={12} /> 対象: {targets ? `${targets.length}名個別` : `全員 (${data.students.length}名)`}
              <IconChevron size={11} />
            </button>
          </div>

          <div className="field mb-10">
            <label htmlFor="hw-title">宿題タイトル</label>
            <input
              id="hw-title"
              className="input"
              placeholder="例）2級 第2回 リーディング10問＋リスニング10問"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="mb-10">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
              <span className="tiny" style={{ fontWeight: 700 }}>対象のマナトビ単元 ({selectedUnitObjs.length}件 / {totalProblems}問)</span>
              <button className="btn btn-ink btn-sm" onClick={() => setUnitOpen(true)}>
                <IconBook size={12} /> 単元カタログから選択
              </button>
            </div>
            {selectedUnitObjs.length === 0 ? (
              <div className="empty" style={{ padding: '12px 10px' }}>上のテンプレートまたは単元カタログから選択してください</div>
            ) : (
              <div className="row gap-6 wrap">
                {selectedUnitObjs.map((u) => (
                  <button key={u.code} className="chip on" onClick={() => toggleUnit(u.code)} title="クリックで解除">
                    {u.label} ({u.problems}問) ×
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-2 mb-10">
            <div className="field">
              <label htmlFor="hw-quota">1日の推奨問数（まとめ解き防止）</label>
              <div className="row gap-6">
                <input
                  id="hw-quota"
                  type="number"
                  className="input num"
                  style={{ width: 84 }}
                  min={1}
                  max={100}
                  value={dailyQuota}
                  onChange={(e) => setDailyQuota(Number(e.target.value) || 1)}
                />
                <span className="tiny muted">問 / 日</span>
              </div>
            </div>
            <div className="field">
              <label htmlFor="hw-days">提出期限</label>
              <select id="hw-days" className="select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
                <option value={3}>3日後</option>
                <option value={5}>5日後</option>
                <option value={7}>1週間後</option>
                <option value={14}>2週間後</option>
              </select>
            </div>
          </div>

          <div className="field mb-12">
            <label htmlFor="hw-memo">講師メモ（内部管理用）</label>
            <input
              id="hw-memo"
              className="input"
              placeholder="例）運動部の子は1日10問でOK"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
            />
          </div>

          <button className="btn btn-primary btn-lg btn-block focusable" onClick={dispatch} disabled={busy}>
            <IconCheck size={15} /> {targetCount}名に配信する（生徒ホーム＆すごろく盤面に即時反映）
          </button>
        </Card>

        {/* 右：生徒側プレビュー ＋ 配信中一覧 */}
        <div className="stack gap-12">
          <Card style={{ background: 'var(--paper-2)' }}>
            <Label>生徒画面での表示プレビュー</Label>
            <div className="card" style={{ padding: '10px 12px' }}>
              <div className="row gap-6 mb-6" style={{ justifyContent: 'space-between' }}>
                <span className="badge badge-danger" style={{ background: 'var(--shu)', color: '#fff' }}>今週の宿題</span>
                <span className="tiny faint">{mdw(data.today)}〜</span>
              </div>
              <div className="serif" style={{ fontSize: 13.5, fontWeight: 700 }}>{title || '（タイトル未入力）'}</div>
              <div className="row gap-6 mt-6">
                <IconTarget size={12} className="faint" />
                <span className="tiny muted">
                  全{totalProblems}問 ／ 1日{dailyQuota}問ペースで {totalProblems > 0 ? Math.max(1, Math.ceil(totalProblems / dailyQuota)) : '—'}日分
                </span>
              </div>
              {totalProblems > 0 && Math.ceil(totalProblems / dailyQuota) > days && (
                <div className="row gap-6 mt-4">
                  <IconAlert size={12} style={{ color: 'var(--shu)' }} />
                  <span className="tiny" style={{ color: 'var(--shu)', fontWeight: 600 }}>期限に対して1日問数が不足しています</span>
                </div>
              )}
            </div>
          </Card>

          <Card className="card-flush">
            <div style={{ padding: '9px 12px', borderBottom: '1px solid var(--line)' }}>
              <span className="card-label" style={{ marginBottom: 0 }}>配信中の宿題 ({data.homework.length}件)</span>
            </div>
            <div className="list" style={{ maxHeight: 230, overflowY: 'auto' }}>
              {data.homework.map((h) => {
                const total = Object.values(h.skillBreakdown).reduce((a, b) => a + b, 0)
                const avg = h.progress.length ? h.progress.reduce((a, p) => a + p.solved, 0) / h.progress.length : 0
                return (
                  <div key={h.id} className="list-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 5 }}>
                    <div className="row gap-6" style={{ justifyContent: 'space-between' }}>
                      <span className="serif clamp-1" style={{ fontSize: 12.5, fontWeight: 700 }}>{h.title}</span>
                      <span className="tiny faint nowrap">{dueLabel(h.due_at)}</span>
                    </div>
                    <div className="row gap-8">
                      <div className="grow"><Bar value={total ? avg / total : 0} thickness="thin" /></div>
                      <span className="tiny num" style={{ fontWeight: 700 }}>{pct(total ? avg / total : 0)}</span>
                      <span className="tiny faint">({h.progress.length}名)</span>
                    </div>
                  </div>
                )
              })}
              {data.homework.length === 0 && <Empty title="配信中の宿題はありません" />}
            </div>
          </Card>
        </div>
      </div>

      {/* 単元ピッカー */}
      <Sheet open={unitOpen} onClose={() => setUnitOpen(false)} title="マナトビ英検 単元を選択" wide>
        <div className="grid grid-2" style={{ maxHeight: 360, overflowY: 'auto' }}>
          {(['2級', '準2級'] as const).map((g) => (
            <div key={g}>
              <Label>{g}</Label>
              <div className="stack" style={{ gap: 2 }}>
                {units.filter((u) => u.grade === g).map((u) => {
                  const on = selectedUnits.includes(u.code)
                  return (
                    <button
                      key={u.code}
                      className="row gap-6 focusable"
                      style={{
                        width: '100%', textAlign: 'left', padding: '6px 8px', borderRadius: 7,
                        background: on ? 'var(--ink)' : 'transparent',
                        color: on ? '#fff' : 'var(--ink)',
                      }}
                      onClick={() => toggleUnit(u.code)}
                    >
                      {on && <IconCheck size={12} />}
                      <span className="tiny grow">{u.label}</span>
                      <span className="tiny num" style={{ opacity: 0.65 }}>{u.problems}問</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
        <button className="btn btn-primary btn-block mt-12" onClick={() => setUnitOpen(false)}>
          決定（{selectedUnits.length}単元 / {totalProblems}問）
        </button>
      </Sheet>

      {/* 配信対象ピッカー */}
      <Sheet open={targetOpen} onClose={() => setTargetOpen(false)} title="配信対象の生徒を指定">
        <div className="row gap-6 mb-10">
          <button className={`chip${!targets ? ' on' : ''}`} onClick={() => setTargets(null)}>クラス全員に配信</button>
        </div>
        <div className="account-grid">
          {data.students.map((s) => {
            const on = !!targets?.includes(s.id)
            return (
              <button
                key={s.id}
                className={`account-card focusable${on ? ' is-selected' : ''}`}
                onClick={() => {
                  setTargets((prev) => {
                    const base = prev ?? []
                    return base.includes(s.id) ? base.filter((x) => x !== s.id) : [...base, s.id]
                  })
                }}
              >
                <Avatar name={s.rosterName} tone={s.tone} size="sm" />
                <div className="grow">
                  <div className="serif" style={{ fontSize: 13, fontWeight: 700 }}>{s.rosterName}</div>
                  <div className="tiny faint">{s.grade} ・ 今週 {s.weekMinutes}分</div>
                </div>
                {on && <IconCheck size={15} style={{ color: 'var(--shu)' }} />}
              </button>
            )
          })}
        </div>
        <button className="btn btn-primary btn-block mt-12" onClick={() => setTargetOpen(false)}>決定</button>
      </Sheet>
    </div>
  )
}
