import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Badge, Avatar, Sheet, useToast, Empty, SectionHead, Bar } from '../../lib/ui'
import {
  IconCheck, IconAlert, IconPen, IconDoc, IconPrint, IconDownload, IconClose,
  IconArrowRight, IconChevron, IconSpark, IconTarget, IconClock, IconMic,
} from '../../lib/icons'
import { SKILL_JA, relativeTime, duration } from '../../lib/format'
import type { Submission } from '../../lib/types'

type Tab = 'tiles' | 'writing'

export function ApprovalsScreen({ go }: { go: GoFn }) {
  const { refresh } = useStore()
  const data = useData()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('tiles')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [reviewing, setReviewing] = useState<Submission | null>(null)
  const [score, setScore] = useState(20)
  const [comment, setComment] = useState('')
  const [corrected, setCorrected] = useState('')
  const [copied, setCopied] = useState(false)

  const pendingTiles = useMemo(() => data.tiles.filter((t) => t.status === 'pending'), [data.tiles])
  const pendingWriting = useMemo(() => data.submissions.filter((s) => s.status === 'submitted'), [data.submissions])
  const reviewedWriting = useMemo(() => data.submissions.filter((s) => s.status === 'reviewed'), [data.submissions])

  const studentOf = (id: string) => data.students.find((s) => s.id === id)

  async function approve(tileId: string) {
    setBusyId(tileId)
    try {
      await api.setTileStatus(tileId, 'done', 'u_nishiyama')
      await refresh()
      toast('マスを承認しました')
    } catch {
      toast('承認に失敗しました', 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function approveAll() {
    setBusyId('all')
    try {
      for (const t of pendingTiles) {
        await api.setTileStatus(t.id, 'done', 'u_nishiyama')
      }
      await refresh()
      toast(`${pendingTiles.length}件をまとめて承認しました`)
    } catch {
      toast('一部の承認に失敗しました', 'error')
    } finally {
      setBusyId(null)
    }
  }

  function openReview(sub: Submission) {
    setReviewing(sub)
    setScore(sub.score ?? 20)
    setComment(sub.comment ?? '')
    setCorrected(sub.corrected ?? '')
    setCopied(false)
  }

  async function saveReview() {
    if (!reviewing) return
    try {
      await api.reviewWriting(reviewing.id, { score, comment, corrected: corrected || undefined })
      await refresh()
      toast('添削を返却しました')
      setReviewing(null)
    } catch {
      toast('返却に失敗しました', 'error')
    }
  }

  function copyPrompt() {
    if (!reviewing) return
    const text = `【英検ライティング添削】\n以下の生徒解答を、英検の4観点（内容・構成・語彙・文法）で採点し、\n① 各観点のスコア（各4点/16点満点）② 良い点 ③ 改善点2つ ④ 修正版英文（80〜100語）を出力してください。\n\n【設問】${reviewing.title}\n【語数】${reviewing.word_count}語\n【生徒解答】\n${reviewing.body}`
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const s = reviewing ? studentOf(reviewing.student_id) : null

  return (
    <div className="fade-in">
      <div className="row gap-12 mb-16" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <div className="eyebrow" style={{ marginBottom: 4 }}>Review queue</div>
          <h1 style={{ fontSize: 23 }}>承認・添削</h1>
          <p className="tiny faint" style={{ marginTop: 5 }}>
            生徒の一歩を認めると、盤面がひとつ進みます。
          </p>
        </div>
        {tab === 'tiles' && pendingTiles.length > 0 && (
          <button className="btn btn-primary btn-sm focusable" onClick={approveAll} disabled={busyId !== null}>
            <IconCheck size={14} />
            まとめて承認
          </button>
        )}
      </div>

      <div className="row gap-6 mb-16">
        <button className={`chip${tab === 'tiles' ? ' on' : ''}`} onClick={() => setTab('tiles')}>
          マス承認 {pendingTiles.length > 0 && <span className="badge badge-danger" style={{ padding: '0 5px', marginLeft: 4 }}>{pendingTiles.length}</span>}
        </button>
        <button className={`chip${tab === 'writing' ? ' on' : ''}`} onClick={() => setTab('writing')}>
          ライティング添削 {pendingWriting.length > 0 && <span className="badge badge-danger" style={{ padding: '0 5px', marginLeft: 4 }}>{pendingWriting.length}</span>}
        </button>
      </div>

      {/* ---------------- マス承認 ---------------- */}
      {tab === 'tiles' && (
        <section>
          {pendingTiles.length === 0 ? (
            <Empty icon={<IconCheck size={26} />} title="承認待ちはありません" hint="生徒が学習を記録して完了を申請すると、ここに並びます。" />
          ) : (
            <div className="grid grid-2">
              {pendingTiles.map((t) => {
                const st = studentOf(t.student_id)
                return (
                  <Card key={t.id} className="card-hover" style={{ padding: 16 }}>
                    <div className="row gap-10 mb-12" style={{ marginBottom: 10 }}>
                      <Avatar name={st?.rosterName ?? ''} tone={st?.tone ?? '#888'} size="sm" />
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="serif" style={{ fontSize: 13, fontWeight: 600 }}>{st?.rosterName}</div>
                        <div className="tiny faint">{st?.grade} ・ STEP {t.position + 1}</div>
                      </div>
                      <Badge tone="pending">承認待ち</Badge>
                    </div>

                    <div className="serif" style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.5 }}>{t.title}</div>
                    <div className="row gap-6 wrap mt-8" style={{ marginTop: 6 }}>
                      <span className="badge badge-outline" style={{ fontSize: 10 }}>{SKILL_JA[t.skill]}</span>
                      <span className="badge badge-outline" style={{ fontSize: 10 }}><IconClock size={9} /> {t.minutes}分</span>
                      {t.unitCodes.slice(0, 1).map((c) => (
                        <span key={c} className="badge badge-outline" style={{ fontSize: 10 }}>
                          {data.catalog.units.find((u) => u.code === c)?.part ?? c}
                        </span>
                      ))}
                    </div>

                    {(() => {
                      const logs = st?.logs.filter((l) => l.date_key === data.today) ?? []
                      return logs.length > 0 ? (
                        <div className="card card-paper mt-12" style={{ padding: 10, marginTop: 10 }}>
                          <div className="tiny faint mb-8" style={{ marginBottom: 4 }}>今日の記録</div>
                          {logs.slice(0, 2).map((l) => (
                            <div key={l.id} className="row gap-6" style={{ padding: '2px 0' }}>
                              <span className="tiny grow clamp-2">{l.content || SKILL_JA[l.skill]}</span>
                              <span className="tiny num faint">{l.minutes}分</span>
                            </div>
                          ))}
                        </div>
                      ) : null
                    })()}

                    <div className="row gap-8 mt-16" style={{ marginTop: 12 }}>
                      <button
                        className="btn btn-moss grow btn-sm focusable"
                        onClick={() => approve(t.id)}
                        disabled={busyId !== null}
                      >
                        <IconCheck size={13} />
                        承認する
                      </button>
                      <button
                        className="btn btn-ghost btn-sm focusable"
                        onClick={() => go('detail', { student: t.student_id })}
                      >
                        カルテ
                      </button>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* ---------------- ライティング添削 ---------------- */}
      {tab === 'writing' && (
        <section>
          <SectionHead eyebrow="Writing submissions" title="提出された答案" action={<span className="tiny faint">{pendingWriting.length}件</span>} />
          {pendingWriting.length === 0 ? (
            <Empty icon={<IconPen size={24} />} title="未添削の提出はありません" hint="生徒がライティングを提出すると、ここに並びます。" />
          ) : (
            <div className="stack gap-12">
              {pendingWriting.map((sub) => {
                const st = studentOf(sub.student_id)
                return (
                  <Card key={sub.id} className="card-hover" style={{ padding: 16 }}>
                    <div className="row gap-10 mb-12" style={{ marginBottom: 8 }}>
                      <Avatar name={st?.rosterName ?? ''} tone={st?.tone ?? '#888'} size="sm" />
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="serif" style={{ fontSize: 13, fontWeight: 600 }}>{st?.rosterName}</div>
                        <div className="tiny faint">{relativeTime(sub.created_at)} ・ {sub.word_count}語</div>
                      </div>
                      <Badge tone="pending">未添削</Badge>
                    </div>
                    <div className="small" style={{ fontWeight: 600, lineHeight: 1.55 }}>{sub.title}</div>
                    <p className="tiny muted clamp-2" style={{ marginTop: 6, lineHeight: 1.7 }}>{sub.body}</p>
                    {sub.warnings.length > 0 && (
                      <div className="row gap-6 wrap mt-8" style={{ marginTop: 8 }}>
                        {sub.warnings.map((w) => (
                          <span key={w} className="badge badge-pending" style={{ fontSize: 10 }}>
                            <IconAlert size={9} /> {w}
                          </span>
                        ))}
                      </div>
                    )}
                    <button className="btn btn-ink btn-sm btn-block mt-12 focusable" style={{ marginTop: 10 }} onClick={() => openReview(sub)}>
                      <IconPen size={13} />
                      添削する
                    </button>
                  </Card>
                )
              })}
            </div>
          )}

          {reviewedWriting.length > 0 && (
            <>
              <SectionHead eyebrow="Returned" title="返却済み" />
              <Card className="card-flush">
                <div className="list">
                  {reviewedWriting.map((sub) => {
                    const st = studentOf(sub.student_id)
                    return (
                      <button key={sub.id} className="list-row press focusable" style={{ padding: '12px 15px' }} onClick={() => openReview(sub)}>
                        <Avatar name={st?.rosterName ?? ''} tone={st?.tone ?? '#888'} size="sm" />
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="serif" style={{ fontSize: 13, fontWeight: 600 }}>{st?.rosterName}</div>
                          <div className="tiny faint clamp-2">{sub.title}</div>
                        </div>
                        <div className="num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--moss)' }}>{sub.score}</div>
                        <span className="tiny faint">/28</span>
                        <IconChevron size={13} className="faint" />
                      </button>
                    )
                  })}
                </div>
              </Card>
            </>
          )}
        </section>
      )}

      {/* ---------------- 添削シート ---------------- */}
      <Sheet
        open={!!reviewing}
        onClose={() => setReviewing(null)}
        title="ライティング添削"
        subtitle={s ? `${s.rosterName} ・ ${reviewing?.word_count}語` : undefined}
        wide
        footer={
          <div className="row gap-8">
            <button className="btn btn-ghost focusable" onClick={() => window.print()}>
              <IconPrint size={15} />
              PDFで出力
            </button>
            <button className="btn btn-primary grow focusable" onClick={saveReview}>
              <IconCheck size={15} />
              生徒に返却する
            </button>
          </div>
        }
      >
        {reviewing && s && (
          <div id="review-sheet">
            <div
              className="card"
              style={{ background: 'var(--paper-2)', padding: 14, marginBottom: 16 }}
            >
              <div className="row gap-10">
                <Avatar name={s.rosterName} tone={s.tone} size="sm" />
                <div className="grow">
                  <div className="serif" style={{ fontSize: 13, fontWeight: 600 }}>{s.rosterName}</div>
                  <div className="tiny faint">{s.grade} ・ {reviewing.title.slice(0, 46)}</div>
                </div>
                <button className="btn btn-ink btn-sm focusable" onClick={copyPrompt}>
                  <IconSpark size={13} />
                  {copied ? 'コピーしました' : '採点プロンプトをコピー'}
                </button>
              </div>
            </div>

            <Label>設問</Label>
            <p className="small mb-16" style={{ lineHeight: 1.75 }}>{reviewing.title}</p>

            <Label>生徒の解答</Label>
            <div className="card" style={{ padding: 14, marginBottom: 16, marginTop: 6 }}>
              <p className="small" style={{ lineHeight: 1.95, whiteSpace: 'pre-wrap' }}>{reviewing.body}</p>
            </div>

            {reviewing.warnings.length > 0 && (
              <div className="card mb-16" style={{ background: 'var(--amber-soft)', borderColor: 'var(--amber)', padding: 12 }}>
                <div className="row gap-6 mb-8" style={{ marginBottom: 4 }}>
                  <IconAlert size={13} style={{ color: 'var(--amber)' }} />
                  <span className="tiny" style={{ fontWeight: 700, color: '#8a6415' }}>形式チェック</span>
                </div>
                {reviewing.warnings.map((w) => (
                  <div key={w} className="tiny muted">・{w}</div>
                ))}
              </div>
            )}

            <div className="grid grid-2" style={{ gap: 14 }}>
              <div className="field">
                <label htmlFor="rv-score">スコア（28点満点）</label>
                <div className="row gap-8">
                  <input
                    id="rv-score"
                    type="range"
                    min={0}
                    max={28}
                    value={score}
                    onChange={(e) => setScore(Number(e.target.value))}
                    style={{ flex: 1, accentColor: '#C8352B' }}
                  />
                  <span className="num" style={{ fontSize: 19, fontWeight: 700, minWidth: 34, textAlign: 'right' }}>{score}</span>
                </div>
              </div>
              <div className="field">
                <label>4観点の目安</label>
                <div className="stack gap-4" style={{ gap: 3 }}>
                  {['内容', '構成', '語彙', '文法'].map((g) => (
                    <div key={g} className="row gap-6">
                      <span className="tiny faint" style={{ width: 34 }}>{g}</span>
                      <div style={{ width: 52 }}>
                        <Bar value={score / 28} thickness="thin" tone="moss" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="field mt-16" style={{ marginTop: 14 }}>
              <label htmlFor="rv-comment">講師コメント</label>
              <textarea
                id="rv-comment"
                className="textarea"
                placeholder="良い点と、次に直す1点を書きます。"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </div>

            <div className="field mt-12" style={{ marginTop: 12 }}>
              <label htmlFor="rv-corrected">修正版（任意）</label>
              <textarea
                id="rv-corrected"
                className="textarea"
                style={{ minHeight: 120 }}
                placeholder="模範解答として生徒に返す英文"
                value={corrected}
                onChange={(e) => setCorrected(e.target.value)}
              />
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}
