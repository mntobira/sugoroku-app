import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Badge, Bar, Sheet, useToast, SectionHead, Empty } from '../../lib/ui'
import {
  IconClock, IconCheck, IconPen, IconCalendar, IconFlame, IconBook, IconPlus, IconChevron,
} from '../../lib/icons'
import { SKILL_JA, SKILL_COLOR, duration, mdw, hhmm, STATUS_JA } from '../../lib/format'

const PRESETS = [15, 30, 45, 60, 90]

export function RecordScreen({ go }: { go: GoFn }) {
  const { me, studentId, refresh } = useStore()
  const data = useData()
  const toast = useToast()

  const tiles = useMemo(
    () => data.tiles.filter((t) => t.student_id === studentId).sort((a, b) => a.position - b.position),
    [data.tiles, studentId],
  )
  const openTiles = tiles.filter((t) => t.status !== 'done')
  const current = openTiles[0] ?? tiles[tiles.length - 1]

  const [minutes, setMinutes] = useState(30)
  const [content, setContent] = useState('')
  const [memo, setMemo] = useState('')
  const [tileId, setTileId] = useState<string>(current?.id ?? '')
  const [unitCode, setUnitCode] = useState<string>(current?.unitCodes?.[0] ?? '')
  const [dateKey, setDateKey] = useState<string>(data.today)
  const [submitApproval, setSubmitApproval] = useState(true)
  const [busy, setBusy] = useState(false)
  const [tilePicker, setTilePicker] = useState(false)

  const selectedTile = tiles.find((t) => t.id === tileId)
  const selectedUnit = data.catalog.units.find((u) => u.code === unitCode)
  const units = data.catalog.units.filter((u) => u.grade === (me?.grade ?? '2級'))

  const todayLogs = me?.logs.filter((l) => l.date_key === data.today) ?? []

  async function save() {
    if (!me) return
    setBusy(true)
    try {
      await api.addLog({
        studentId,
        minutes,
        unitCode: unitCode || undefined,
        content: content || selectedUnit?.label || selectedTile?.title,
        memo,
        tileId: tileId || null,
        dateKey,
        submitForApproval: submitApproval,
      })
      await refresh()
      toast(`${duration(minutes)}を記録しました`)
      setContent('')
      setMemo('')
      setMinutes(30)
    } catch {
      toast('記録に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fade-in">
      <div className="split">
        <div>
          <Card className="mb-16">
            <div className="row gap-8 mb-12" style={{ justifyContent: 'space-between' }}>
              <Label>10秒で記録</Label>
              <span className="badge badge-outline"><IconClock size={11} /> 今日 {me?.todayMinutes ?? 0}分</span>
            </div>

            {/* いまのマス */}
            <button
              className="row gap-10 focusable"
              style={{
                width: '100%', textAlign: 'left', padding: '12px 13px',
                background: 'var(--paper-2)', borderRadius: 12, border: '1px solid var(--line)',
              }}
              onClick={() => setTilePicker(true)}
            >
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="tiny faint" style={{ marginBottom: 2 }}>いまのマス</div>
                <div className="row gap-6">
                  <span className="serif" style={{ fontSize: 13.5, fontWeight: 600 }}>
                    {selectedTile?.title ?? 'マスを選択'}
                  </span>
                  {selectedTile && (
                    <Badge tone={selectedTile.status === 'pending' ? 'pending' : selectedTile.status === 'active' ? 'active' : 'todo'} led={false}>
                      {STATUS_JA[selectedTile.status]}
                    </Badge>
                  )}
                </div>
              </div>
              <IconChevron size={15} className="faint" />
            </button>

            {/* 日付 */}
            <div className="row gap-10 mt-16" style={{ marginTop: 14 }}>
              <div className="field grow">
                <label htmlFor="log-date">日付</label>
                <input
                  id="log-date"
                  type="date"
                  className="input"
                  value={dateKey}
                  max={data.today}
                  onChange={(e) => setDateKey(e.target.value)}
                />
              </div>
              <div className="field grow">
                <label htmlFor="log-unit">単元（任意）</label>
                <select id="log-unit" className="select" value={unitCode} onChange={(e) => setUnitCode(e.target.value)}>
                  <option value="">紐づけない</option>
                  {units.map((u) => (
                    <option key={u.code} value={u.code}>{u.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* 学習時間 */}
            <div className="mt-16" style={{ marginTop: 16 }}>
              <label className="small" style={{ fontWeight: 600, color: 'var(--ink-3)', fontSize: 11.5, letterSpacing: '0.06em' }}>
                学習時間（分）
              </label>
              <div className="row gap-8 mt-8 wrap" style={{ marginTop: 8 }}>
                {PRESETS.map((m) => (
                  <button
                    key={m}
                    className={`chip shu${minutes === m ? ' on' : ''}`}
                    onClick={() => setMinutes(m)}
                  >
                    {m}分
                  </button>
                ))}
              </div>
              <div className="row gap-10 mt-12" style={{ marginTop: 10 }}>
                <input
                  type="number"
                  className="input"
                  style={{ width: 110 }}
                  min={1}
                  max={600}
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value) || 0)}
                  aria-label="学習時間（分）"
                />
                <span className="small muted">分</span>
                <div className="grow" />
                <span className="tiny faint num">{duration(minutes)}</span>
              </div>
            </div>

            <div className="field mt-16" style={{ marginTop: 16 }}>
              <label htmlFor="log-content">内容</label>
              <input
                id="log-content"
                className="input"
                placeholder="例）パス単 Section 2 を 50語"
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>

            <div className="field mt-12" style={{ marginTop: 12 }}>
              <label htmlFor="log-memo">メモ（任意）</label>
              <textarea
                id="log-memo"
                className="textarea"
                style={{ minHeight: 64 }}
                placeholder="例）覚えにくい単語が3つあった"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
              />
            </div>

            <button
              className="row gap-10 mt-16 focusable"
              style={{ width: '100%', padding: '11px 4px' }}
              onClick={() => setSubmitApproval((v) => !v)}
            >
              <span
                style={{
                  width: 20, height: 20, borderRadius: 6, flexShrink: 0,
                  border: `1.5px solid ${submitApproval ? 'var(--shu)' : 'var(--line-strong)'}`,
                  background: submitApproval ? 'var(--shu)' : 'transparent',
                  display: 'grid', placeItems: 'center', color: '#fff',
                  transition: 'all .16s',
                }}
              >
                {submitApproval && <IconCheck size={12} />}
              </span>
              <span className="small grow" style={{ textAlign: 'left' }}>
                マスの完了も同時に申請する
              </span>
            </button>

            <button className="btn btn-primary btn-lg btn-block mt-16 focusable" onClick={save} disabled={busy}>
              <IconCheck size={16} />
              記録する
            </button>
          </Card>

          <p className="tiny faint center" style={{ lineHeight: 1.7 }}>
            記録は講師のダッシュボードにすぐ反映されます。<br />
            1分以上で自動的に学習時間として集計されます。
          </p>
        </div>

        {/* ---------- 今日の履歴 ---------- */}
        <div>
          <SectionHead
            eyebrow="Today"
            title="今日の記録"
            action={<span className="tiny faint">{todayLogs.length}件</span>}
          />
          {todayLogs.length === 0 ? (
            <Empty icon={<IconPen size={22} />} title="まだ今日の記録がありません" hint="10秒で終わります。まずは1マス分だけ記録してみましょう。" />
          ) : (
            <Card className="card-flush">
              <div className="list">
                {todayLogs.map((l) => (
                  <div key={l.id} className="list-row" style={{ padding: '12px 16px' }}>
                    <div
                      style={{
                        width: 4, alignSelf: 'stretch', borderRadius: 4,
                        background: SKILL_COLOR[l.skill] ?? 'var(--ink-4)',
                      }}
                    />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="serif" style={{ fontSize: 13.5, fontWeight: 600 }}>{l.content || SKILL_JA[l.skill]}</div>
                      <div className="row gap-6 mt-8" style={{ marginTop: 4 }}>
                        <span className="tiny faint">{SKILL_JA[l.skill]}</span>
                        <span className="tiny faint">・</span>
                        <span className="tiny faint">{l.grade}</span>
                        {l.memo && <span className="tiny faint clamp-2">・{l.memo}</span>}
                      </div>
                    </div>
                    <div className="stack" style={{ alignItems: 'flex-end' }}>
                      <span className="num" style={{ fontSize: 15, fontWeight: 700 }}>{l.minutes}<span className="tiny faint">分</span></span>
                      <span className="tiny faint">承認済</span>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ padding: '12px 16px', borderTop: '1px solid var(--line)', background: 'var(--paper-2)' }}>
                <div className="row gap-8" style={{ justifyContent: 'space-between' }}>
                  <span className="small muted">今日の合計</span>
                  <span className="num" style={{ fontWeight: 700 }}>{duration(me?.todayMinutes ?? 0)}</span>
                </div>
              </div>
            </Card>
          )}

          <Card className="mt-16" style={{ background: 'var(--paper-2)' }}>
            <div className="row gap-10">
              <IconFlame size={18} style={{ color: 'var(--shu)' }} />
              <div className="grow">
                <div className="small" style={{ fontWeight: 600 }}>連続 {me?.streak ?? 0} 日</div>
                <div className="tiny faint">1マスでも続ければ記録は途切れません</div>
              </div>
            </div>
            <div className="row gap-4 mt-12" style={{ marginTop: 12 }}>
              {me?.series.slice(-14).map((d) => (
                <div
                  key={d.date}
                  title={`${mdw(d.date)} ${d.minutes}分`}
                  style={{
                    flex: 1, height: 8, borderRadius: 4,
                    background: d.minutes > 0 ? 'var(--shu)' : 'var(--line-strong)',
                    opacity: d.minutes > 0 ? Math.min(1, 0.35 + d.minutes / 120) : 1,
                  }}
                />
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* ---------- マス選択シート ---------- */}
      <Sheet open={tilePicker} onClose={() => setTilePicker(false)} title="いまのマスを選択" subtitle="記録する対象のマスを選んでください。">
        <div className="list">
          {openTiles.length === 0 && <Empty title="進行中のマスがありません" hint="盤面からマスを追加できます。" />}
          {openTiles.map((t) => (
            <button
              key={t.id}
              className="list-row press focusable"
              style={{ padding: '12px 4px' }}
              onClick={() => {
                setTileId(t.id)
                setUnitCode(t.unitCodes?.[0] ?? '')
                setTilePicker(false)
              }}
            >
              <div
                className="num"
                style={{
                  width: 28, height: 28, borderRadius: 8, display: 'grid', placeItems: 'center',
                  background: 'var(--paper-2)', fontSize: 11, fontWeight: 700, color: 'var(--ink-3)',
                }}
              >
                {t.position + 1}
              </div>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="serif" style={{ fontSize: 13.5, fontWeight: 600 }}>{t.title}</div>
                <div className="tiny faint">{SKILL_JA[t.skill]} ・ 目安{t.minutes}分</div>
              </div>
              {t.id === tileId && <IconCheck size={16} style={{ color: 'var(--shu)' }} />}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
