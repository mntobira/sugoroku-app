import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Badge, Avatar, Sheet, useToast, Empty, SectionHead, Bar } from '../../lib/ui'
import {
  IconCheck, IconPlus, IconSpark, IconUsers, IconChevron, IconArrowRight,
  IconClock, IconTarget, IconAlert, IconBook, IconCalendar,
} from '../../lib/icons'
import { SKILL_JA, mdw, pct, duration, dueLabel } from '../../lib/format'

export function DispatchScreen({ go }: { go: GoFn }) {
  const { refresh } = useStore()
  const data = useData()
  const toast = useToast()

  const [title, setTitle] = useState('')
  const [selectedUnits, setSelectedUnits] = useState<string[]>([])
  const [dailyQuota, setDailyQuota] = useState(10)
  const [days, setDays] = useState(7)
  const [memo, setMemo] = useState('')
  const [targets, setTargets] = useState<string[] | null>(null) // null = 全員
  const [busy, setBusy] = useState(false)
  const [templateOpen, setTemplateOpen] = useState(false)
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
    setTemplateOpen(false)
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
      toast(`${res.students}名に宿題を配信しました（盤面にも反映）`)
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
      <div className="row gap-12 mb-16" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <div className="eyebrow" style={{ marginBottom: 4 }}>Pacemaker homework</div>
          <h1 style={{ fontSize: 23 }}>宿題を配信</h1>
          <p className="tiny faint" style={{ marginTop: 5 }}>
            まとめ解きを防ぐ「1日あたりの問数」を必ず設定します。
          </p>
        </div>
      </div>

      <div className="split">
        {/* ---------------- form ---------------- */}
        <div>
          <Card className="mb-16">
            <button
              className="row gap-12 focusable"
              style={{ width: '100%', textAlign: 'left', marginBottom: 16 }}
              onClick={() => setTemplateOpen(true)}
            >
              <div style={{ width: 34, height: 34, borderRadius: 10, background: 'var(--ink)', color: '#fff', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <IconSpark size={16} />
              </div>
              <div className="grow">
                <div className="small" style={{ fontWeight: 600 }}>テンプレートから作成</div>
                <div className="tiny faint">12週ルート・テスト前など</div>
              </div>
              <span className="badge badge-ink">選択</span>
            </button>

            <div className="field">
              <label htmlFor="hw-title">宿題タイトル</label>
              <input
                id="hw-title"
                className="input"
                placeholder="例）2級 第2回 リーディング10問＋リスニング10問"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="mt-16" style={{ marginTop: 14 }}>
              <div className="row gap-8" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <label className="tiny" style={{ fontWeight: 600, color: 'var(--ink-3)', letterSpacing: '0.06em' }}>単元</label>
                <button className="btn btn-quiet btn-sm" onClick={() => setUnitOpen(true)} style={{ fontSize: 11.5 }}>
                  マナトビ単元から選ぶ
                  <IconChevron size={11} />
                </button>
              </div>
              {selectedUnitObjs.length === 0 ? (
                <div className="empty" style={{ padding: '18px 12px', fontSize: 12 }}>
                  単元が未選択です。上のボタンから選んでください。
                </div>
              ) : (
                <div className="stack gap-6" style={{ gap: 6 }}>
                  {selectedUnitObjs.map((u) => (
                    <div key={u.code} className="row gap-8 card card-paper" style={{ padding: '9px 11px' }}>
                      <IconBook size={13} className="faint" />
                      <span className="tiny grow clamp-2">{u.label}</span>
                      <span className="tiny num faint">{u.problems}問</span>
                      <button className="btn-quiet" style={{ padding: 2 }} onClick={() => toggleUnit(u.code)} aria-label="削除">
                        <IconAlert size={12} style={{ opacity: 0.4 }} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="row gap-12 mt-16" style={{ marginTop: 14 }}>
              <div className="field grow">
                <label htmlFor="hw-quota">1日の推奨問数</label>
                <div className="row gap-8">
                  <input
                    id="hw-quota"
                    type="number"
                    className="input"
                    style={{ width: 84 }}
                    min={1}
                    max={100}
                    value={dailyQuota}
                    onChange={(e) => setDailyQuota(Number(e.target.value) || 1)}
                  />
                  <span className="small muted">問 / 日</span>
                </div>
              </div>
              <div className="field grow">
                <label htmlFor="hw-days">期限</label>
                <select id="hw-days" className="select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
                  <option value={3}>3日後</option>
                  <option value={5}>5日後</option>
                  <option value={7}>1週間後</option>
                  <option value={14}>2週間後</option>
                </select>
              </div>
            </div>

            <div className="field mt-12" style={{ marginTop: 12 }}>
              <label htmlFor="hw-memo">講師メモ（生徒には表示されません）</label>
              <textarea
                id="hw-memo"
                className="textarea"
                style={{ minHeight: 60 }}
                placeholder="例）運動部の子は1日10問でOK。まとめ解きをしないこと。"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
              />
            </div>
          </Card>

          <Card className="mb-16">
            <div className="row gap-8" style={{ marginBottom: 10 }}>
              <IconUsers size={15} className="faint" />
              <Label>配信対象</Label>
              <button className="btn btn-quiet btn-sm" style={{ marginLeft: 'auto', fontSize: 11.5 }} onClick={() => setTargetOpen(true)}>
                {targets ? `${targets.length}名を選択中` : '全員'}
                <IconChevron size={11} />
              </button>
            </div>
            <div className="row gap-6 wrap">
              {(targets ?? data.students.map((s) => s.id)).slice(0, 8).map((id) => {
                const s = data.students.find((x) => x.id === id)
                return s ? (
                  <div key={id} className="row gap-4" style={{ padding: '3px 7px', background: 'var(--paper-2)', borderRadius: 999 }}>
                    <Avatar name={s.rosterName} tone={s.tone} size="sm" />
                    <span className="tiny">{s.rosterName.split(' ')[0]}</span>
                  </div>
                ) : null
              })}
              {(targets ?? data.students.map((s) => s.id)).length > 8 && (
                <span className="tiny faint" style={{ alignSelf: 'center' }}>+{(targets ?? data.students).length - 8}名</span>
              )}
            </div>
          </Card>

          <button className="btn btn-primary btn-lg btn-block focusable" onClick={dispatch} disabled={busy}>
            <IconCheck size={16} />
            {targetCount}名に配信する（盤面にも追加）
          </button>
          <p className="tiny faint center mt-12" style={{ lineHeight: 1.7 }}>
            配信すると生徒のホーム最上部に「今日の宿題」として表示され、<br />すごろく盤面にもマスが追加されます。
          </p>
        </div>

        {/* ---------------- preview ---------------- */}
        <div>
          <Card className="mb-16" style={{ background: 'var(--paper-2)' }}>
            <Label>プレビュー</Label>
            <div className="card" style={{ padding: 14, marginTop: 6 }}>
              <div className="row gap-6 mb-12" style={{ marginBottom: 6 }}>
                <span className="badge badge-danger" style={{ background: 'var(--shu)', color: '#fff' }}>
                  <i className="led" /> 今日の宿題
                </span>
                <span className="tiny faint" style={{ marginLeft: 'auto' }}>{mdw(data.today)}〜</span>
              </div>
              <div className="serif" style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.5 }}>
                {title || '（タイトル未入力）'}
              </div>
              <div className="row gap-8 mt-12" style={{ marginTop: 10, marginBottom: 5 }}>
                <span className="tiny muted">進捗</span>
                <span className="tiny num" style={{ marginLeft: 'auto' }}>0 / {totalProblems}問</span>
              </div>
              <Bar value={0} thickness="thin" />
              <div className="row gap-6 mt-12 wrap" style={{ marginTop: 10 }}>
                {Object.entries(breakdown).filter(([, v]) => v > 0).map(([k, v]) => (
                  <span key={k} className="badge badge-outline" style={{ fontSize: 10 }}>
                    {SKILL_JA[k]} {v}
                  </span>
                ))}
                {totalProblems === 0 && <span className="tiny faint">単元を選ぶと内訳が出ます</span>}
              </div>
            </div>

            <div className="row gap-8 mt-12" style={{ marginTop: 12 }}>
              <IconTarget size={13} className="faint" />
              <span className="tiny muted">
                1日 {dailyQuota}問ペースで {totalProblems > 0 ? Math.max(1, Math.ceil(totalProblems / dailyQuota)) : '—'} 日分
              </span>
            </div>
            {totalProblems > 0 && Math.ceil(totalProblems / dailyQuota) > days && (
              <div className="row gap-6 mt-8" style={{ marginTop: 6 }}>
                <IconAlert size={12} style={{ color: 'var(--shu)' }} />
                <span className="tiny" style={{ color: 'var(--shu)' }}>
                  期限に間に合いません。問数を増やすか期限を延ばしてください。
                </span>
              </div>
            )}
          </Card>

          <SectionHead eyebrow="Active" title="配信中の宿題" />
          <div className="stack gap-10">
            {data.homework.map((h) => {
              const total = Object.values(h.skillBreakdown).reduce((a, b) => a + b, 0)
              const avg = h.progress.length
                ? h.progress.reduce((a, p) => a + p.solved, 0) / h.progress.length
                : 0
              return (
                <Card key={h.id} style={{ padding: 14 }}>
                  <div className="serif clamp-2" style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.5 }}>{h.title}</div>
                  <div className="row gap-8 mt-12" style={{ marginTop: 8 }}>
                    <div className="grow"><Bar value={total ? avg / total : 0} thickness="thin" /></div>
                    <span className="tiny num faint">{pct(total ? avg / total : 0)}</span>
                  </div>
                  <div className="row gap-8" style={{ marginTop: 6 }}>
                    <span className="tiny faint">{h.progress.length}名</span>
                    <span className="tiny faint">・</span>
                    <span className="tiny faint">1日{h.daily_quota}問</span>
                    <span className="tiny faint" style={{ marginLeft: 'auto' }}>{dueLabel(h.due_at)}</span>
                  </div>
                </Card>
              )
            })}
            {data.homework.length === 0 && <Empty title="配信中の宿題はありません" />}
          </div>
        </div>
      </div>

      {/* ---------------- templates ---------------- */}
      <Sheet open={templateOpen} onClose={() => setTemplateOpen(false)} title="テンプレート" subtitle="12週ルートの各週をそのまま週次宿題にできます。">
        <div className="stack gap-8">
          {templates.map((t) => (
            <button
              key={t.week}
              className="card card-hover focusable"
              style={{ textAlign: 'left', padding: 13 }}
              onClick={() => applyTemplate(t)}
            >
              <div className="row gap-8" style={{ marginBottom: 4 }}>
                <span className="badge badge-ink" style={{ fontSize: 10 }}>W{t.week}</span>
                <span className="serif small" style={{ fontWeight: 600 }}>{t.title}</span>
                <span className="tiny faint" style={{ marginLeft: 'auto' }}>{SKILL_JA[t.skill]}</span>
              </div>
              <div className="tiny muted">{t.subtitle}</div>
            </button>
          ))}
        </div>
      </Sheet>

      {/* ---------------- unit picker ---------------- */}
      <Sheet open={unitOpen} onClose={() => setUnitOpen(false)} title="単元を選択" subtitle="マナトビ英検の単元IDに紐づきます。" wide>
        <div className="grid grid-2">
          {(['2級', '準2級'] as const).map((g) => (
            <div key={g}>
              <Label>{g}</Label>
              <div className="stack gap-4" style={{ gap: 2 }}>
                {units.filter((u) => u.grade === g).slice(0, 40).map((u) => (
                  <button
                    key={u.code}
                    className="row gap-8 focusable"
                    style={{
                      width: '100%', textAlign: 'left', padding: '7px 8px', borderRadius: 8,
                      background: selectedUnits.includes(u.code) ? 'var(--ink)' : 'transparent',
                      color: selectedUnits.includes(u.code) ? '#fff' : 'var(--ink)',
                    }}
                    onClick={() => toggleUnit(u.code)}
                  >
                    {selectedUnits.includes(u.code) && <IconCheck size={12} />}
                    <span className="tiny grow">{u.label}</span>
                    <span className="tiny" style={{ opacity: 0.55 }}>{u.problems}問</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <button className="btn btn-primary btn-block mt-20 focusable" onClick={() => setUnitOpen(false)}>
          決定（{selectedUnits.length}単元）
        </button>
      </Sheet>

      {/* ---------------- target picker ---------------- */}
      <Sheet open={targetOpen} onClose={() => setTargetOpen(false)} title="配信対象" subtitle="未選択なら全員に配信されます。">
        <div className="list">
          <button
            className="list-row press focusable"
            onClick={() => { setTargets(null); setTargetOpen(false) }}
          >
            <div className="grow"><div className="small" style={{ fontWeight: 600 }}>全員に配信</div></div>
            {!targets && <IconCheck size={16} style={{ color: 'var(--shu)' }} />}
          </button>
          {data.students.map((s) => {
            const on = !!targets?.includes(s.id)
            return (
              <button
                key={s.id}
                className="list-row press focusable"
                style={{ padding: '10px 4px' }}
                onClick={() => {
                  setTargets((prev) => {
                    const base = prev ?? []
                    return base.includes(s.id) ? base.filter((x) => x !== s.id) : [...base, s.id]
                  })
                }}
              >
                <Avatar name={s.rosterName} tone={s.tone} size="sm" />
                <div className="grow">
                  <div className="small" style={{ fontWeight: 600 }}>{s.rosterName}</div>
                  <div className="tiny faint">{s.grade} ・ 今週 {s.weekMinutes}分</div>
                </div>
                {on && <IconCheck size={15} style={{ color: 'var(--shu)' }} />}
              </button>
            )
          })}
        </div>
        <button className="btn btn-primary btn-block mt-20 focusable" onClick={() => setTargetOpen(false)}>
          決定
        </button>
      </Sheet>
    </div>
  )
}
