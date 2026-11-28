import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Badge, Sheet, useToast, Empty } from '../../lib/ui'
import { ActivityHeatmap, StackedTrendChart } from '../../lib/charts'
import {
  IconClock, IconCheck, IconPen, IconFlame, IconChevron,
} from '../../lib/icons'
import { SKILL_JA, SKILL_COLOR, duration, STATUS_JA } from '../../lib/format'
import { mirrorStudyLogToFirestore } from '../../lib/firebase'
import type { Skill } from '../../lib/types'

const PRESETS = [15, 30, 45, 60, 90]
const SKILLS: Skill[] = ['vocab', 'reading', 'listening', 'writing', 'speaking']

export function RecordScreen({ go: _go }: { go: GoFn }) {
  const { me, studentId, firebaseCfg, refresh } = useStore()
  const data = useData()
  const toast = useToast()

  const tiles = useMemo(
    () => data.tiles.filter((t) => t.student_id === studentId).sort((a, b) => a.position - b.position),
    [data.tiles, studentId],
  )
  const openTiles = tiles.filter((t) => t.status !== 'done')
  const current = openTiles[0] ?? tiles[tiles.length - 1]

  const [minutes, setMinutes] = useState(30)
  const [skill, setSkill] = useState<Skill>(current?.skill ?? 'vocab')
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
        skill,
        unitCode: unitCode || undefined,
        content: content || selectedUnit?.label || selectedTile?.title || `${me.grade} ${SKILL_JA[skill]}`,
        memo,
        tileId: tileId || null,
        dateKey,
        submitForApproval: submitApproval,
      })
      void mirrorStudyLogToFirestore(firebaseCfg, {
        uid: studentId,
        dateKey,
        grade: me.grade,
        skill,
        minutes,
      })
      await refresh()
      toast(`${duration(minutes)}を記録しました`)
      setContent('')
      setMemo('')
    } catch {
      toast('記録に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fade-in">
      <div className="split">
        {/* 左ペイン：1画面に凝縮した10秒入力パネル */}
        <Card>
          <div className="row gap-8 mb-10" style={{ justifyContent: 'space-between' }}>
            <div>
              <Label>10秒クイック学習記録</Label>
              <div className="tiny muted">{me?.rosterName} ・ 記録と同時にFirestore同期＆承認申請も可能</div>
            </div>
            <span className="badge badge-outline"><IconClock size={11} /> 今日 {me?.todayMinutes ?? 0}分</span>
          </div>

          {/* 対象マス選択 */}
          <button
            className="row gap-8 focusable"
            style={{
              width: '100%', textAlign: 'left', padding: '9px 11px',
              background: 'var(--paper-2)', borderRadius: 10, border: '1px solid var(--line)',
            }}
            onClick={() => setTilePicker(true)}
          >
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="tiny faint">対象のすごろくマス</div>
              <div className="row gap-6">
                <span className="serif clamp-1" style={{ fontSize: 13, fontWeight: 700 }}>
                  {selectedTile?.title ?? 'マスを選択（任意）'}
                </span>
                {selectedTile && (
                  <Badge tone={selectedTile.status === 'pending' ? 'pending' : selectedTile.status === 'active' ? 'active' : 'todo'} led={false}>
                    {STATUS_JA[selectedTile.status]}
                  </Badge>
                )}
              </div>
            </div>
            <IconChevron size={14} className="faint" />
          </button>

          {/* 5技能チップ直接指定 */}
          <div className="mt-10">
            <label className="tiny" style={{ fontWeight: 700, color: 'var(--ink-2)' }}>分野（技能）</label>
            <div className="row gap-6 wrap mt-4">
              {SKILLS.map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`chip${skill === k ? ' on' : ''}`}
                  onClick={() => setSkill(k)}
                  style={skill === k ? { background: SKILL_COLOR[k], borderColor: SKILL_COLOR[k] } : undefined}
                >
                  {SKILL_JA[k]}
                </button>
              ))}
            </div>
          </div>

          {/* 学習時間プリセット＋数値 */}
          <div className="mt-10">
            <label className="tiny" style={{ fontWeight: 700, color: 'var(--ink-2)' }}>学習時間（分）</label>
            <div className="row gap-6 wrap mt-4">
              {PRESETS.map((m) => (
                <button key={m} type="button" className={`chip shu${minutes === m ? ' on' : ''}`} onClick={() => setMinutes(m)}>
                  {m}分
                </button>
              ))}
              <input
                type="number"
                className="input num"
                style={{ width: 78, padding: '5px 8px' }}
                min={1}
                max={600}
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value) || 0)}
              />
            </div>
          </div>

          {/* 日付 & マナトビ単元 横並び */}
          <div className="grid grid-2 mt-10">
            <div className="field">
              <label htmlFor="log-date">日付</label>
              <input id="log-date" type="date" className="input" value={dateKey} max={data.today} onChange={(e) => setDateKey(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="log-unit">マナトビ単元（任意）</label>
              <select
                id="log-unit"
                className="select"
                value={unitCode}
                onChange={(e) => {
                  setUnitCode(e.target.value)
                  const u = units.find((x) => x.code === e.target.value)
                  if (u) setSkill(u.skill)
                }}
              >
                <option value="">指定なし</option>
                {units.map((u) => (
                  <option key={u.code} value={u.code}>{u.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* 内容 & メモ 横並びで縦幅節約 */}
          <div className="grid grid-2 mt-10">
            <div className="field">
              <label htmlFor="log-content">学習内容タイトル</label>
              <input id="log-content" className="input" placeholder="例）パス単 Section 2 を50語" value={content} onChange={(e) => setContent(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="log-memo">ひとことメモ（任意）</label>
              <input id="log-memo" className="input" placeholder="例）熟語が3つ曖昧だった" value={memo} onChange={(e) => setMemo(e.target.value)} />
            </div>
          </div>

          <div className="row gap-10 mt-12" style={{ justifyContent: 'space-between' }}>
            <button
              type="button"
              className="row gap-8 focusable"
              onClick={() => setSubmitApproval((v) => !v)}
            >
              <span
                style={{
                  width: 18, height: 18, borderRadius: 5,
                  border: `1.5px solid ${submitApproval ? 'var(--shu)' : 'var(--line-strong)'}`,
                  background: submitApproval ? 'var(--shu)' : 'transparent',
                  display: 'grid', placeItems: 'center', color: '#fff',
                }}
              >
                {submitApproval && <IconCheck size={11} />}
              </span>
              <span className="tiny" style={{ fontWeight: 600 }}>マスの完了も同時に申請</span>
            </button>

            <button className="btn btn-primary btn-lg focusable" onClick={save} disabled={busy}>
              <IconCheck size={15} /> {duration(minutes)}を記録する
            </button>
          </div>
        </Card>

        {/* 右ペイン：28日ヒートマップ＋今日の履歴ログ */}
        <div className="stack gap-12">
          <Card>
            <div className="row gap-8 mb-8" style={{ justifyContent: 'space-between' }}>
              <Label>28日アクティビティ & 連続記録</Label>
              <span className="badge badge-danger"><IconFlame size={11} /> {me?.streak ?? 0}日連続</span>
            </div>
            <div className="grid grid-2" style={{ alignItems: 'center' }}>
              <ActivityHeatmap series={me?.series ?? []} />
              <StackedTrendChart series={(me?.series ?? []).slice(-10)} goalMinutes={45} height={116} />
            </div>
          </Card>

          <Card className="card-flush">
            <div className="row" style={{ padding: '10px 14px', borderBottom: '1px solid var(--line)', justifyContent: 'space-between' }}>
              <span className="card-label" style={{ marginBottom: 0 }}>本日の記録ログ ({todayLogs.length}件)</span>
              <span className="tiny num" style={{ fontWeight: 700 }}>計 {duration(me?.todayMinutes ?? 0)}</span>
            </div>
            {todayLogs.length === 0 ? (
              <div style={{ padding: 14 }}>
                <Empty icon={<IconPen size={20} />} title="まだ今日の記録がありません" />
              </div>
            ) : (
              <div className="list" style={{ maxHeight: 165, overflowY: 'auto' }}>
                {todayLogs.map((l) => (
                  <div key={l.id} className="list-row" style={{ padding: '8px 14px' }}>
                    <span style={{ width: 4, height: 24, borderRadius: 3, background: SKILL_COLOR[l.skill] ?? 'var(--ink-4)' }} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="serif clamp-1" style={{ fontSize: 12.5, fontWeight: 700 }}>{l.content || SKILL_JA[l.skill]}</div>
                      <div className="tiny faint">{SKILL_JA[l.skill]} ・ {l.grade}</div>
                    </div>
                    <span className="num" style={{ fontSize: 13.5, fontWeight: 700 }}>{l.minutes}分</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Sheet open={tilePicker} onClose={() => setTilePicker(false)} title="対象のマスを選択">
        <div className="list">
          {openTiles.map((t) => (
            <button
              key={t.id}
              className="list-row focusable"
              onClick={() => {
                setTileId(t.id)
                setUnitCode(t.unitCodes?.[0] ?? '')
                setSkill(t.skill)
                setTilePicker(false)
              }}
            >
              <span className="num badge badge-outline">#{t.position + 1}</span>
              <div className="grow">
                <div className="serif" style={{ fontSize: 13, fontWeight: 700 }}>{t.title}</div>
                <div className="tiny faint">{SKILL_JA[t.skill]} ・ 目安{t.minutes}分</div>
              </div>
              {t.id === tileId && <IconCheck size={15} style={{ color: 'var(--shu)' }} />}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
