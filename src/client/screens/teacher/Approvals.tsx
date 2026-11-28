import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Badge, Avatar, useToast, Empty, Bar } from '../../lib/ui'
import {
  IconCheck, IconAlert, IconPen, IconPrint, IconSpark, IconClock,
} from '../../lib/icons'
import { SKILL_JA, relativeTime } from '../../lib/format'

type Tab = 'tiles' | 'writing'

export function ApprovalsScreen({ go }: { go: GoFn }) {
  const { currentTeacher, refresh } = useStore()
  const data = useData()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('tiles')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null)
  const [score, setScore] = useState(22)
  const [comment, setComment] = useState('')
  const [corrected, setCorrected] = useState('')
  const [copied, setCopied] = useState(false)

  const pendingTiles = useMemo(() => data.tiles.filter((t) => t.status === 'pending'), [data.tiles])
  const allSubs = data.submissions
  const pendingWriting = useMemo(() => allSubs.filter((s) => s.status === 'submitted'), [allSubs])
  const activeSub = allSubs.find((s) => s.id === selectedSubId) ?? pendingWriting[0] ?? allSubs[0] ?? null

  const studentOf = (id: string) => data.students.find((s) => s.id === id)
  const approverId = currentTeacher?.id ?? 'u_nishiyama'

  function selectSub(sub: (typeof allSubs)[number]) {
    setSelectedSubId(sub.id)
    setScore(sub.score ?? 22)
    setComment(sub.comment ?? '')
    setCorrected(sub.corrected ?? '')
    setCopied(false)
  }

  async function approve(tileId: string) {
    setBusyId(tileId)
    try {
      await api.setTileStatus(tileId, 'done', approverId)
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
        await api.setTileStatus(t.id, 'done', approverId)
      }
      await refresh()
      toast(`${pendingTiles.length}件をまとめて承認しました`)
    } catch {
      toast('一部の承認に失敗しました', 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function saveReview() {
    if (!activeSub) return
    try {
      await api.reviewWriting(activeSub.id, { score, comment, corrected: corrected || undefined })
      await refresh()
      toast('添削を生徒へ返却しました')
    } catch {
      toast('返却に失敗しました', 'error')
    }
  }

  function copyPrompt() {
    if (!activeSub) return
    const text = `【英検ライティング添削】\n以下の生徒解答を、英検の4観点（内容・構成・語彙・文法）で採点し、\n① 各観点のスコア ② 良い点 ③ 改善点2つ ④ 修正版英文（80〜100語）を出力してください。\n\n【設問】${activeSub.title}\n【語数】${activeSub.word_count}語\n【生徒解答】\n${activeSub.body}`
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className="fade-in">
      {/* 上段バー */}
      <div className="row gap-10 mb-10 wrap" style={{ justifyContent: 'space-between' }}>
        <div className="seg-tabs">
          <button className={`seg-tab${tab === 'tiles' ? ' active' : ''}`} onClick={() => setTab('tiles')}>
            マス完了承認 ({pendingTiles.length})
          </button>
          <button className={`seg-tab${tab === 'writing' ? ' active' : ''}`} onClick={() => setTab('writing')}>
            英作文ライティング添削 (未添削 {pendingWriting.length} / 全{allSubs.length})
          </button>
        </div>

        {tab === 'tiles' && pendingTiles.length > 0 && (
          <button className="btn btn-primary btn-sm focusable" onClick={approveAll} disabled={busyId !== null}>
            <IconCheck size={13} /> 全{pendingTiles.length}件を一括承認
          </button>
        )}
      </div>

      {/* ---------------- マス承認（高密度3列グリッド） ---------------- */}
      {tab === 'tiles' && (
        pendingTiles.length === 0 ? (
          <Empty icon={<IconCheck size={24} />} title="承認待ちのマスはありません" hint="生徒が学習を記録して完了申請するとここに並びます" />
        ) : (
          <div className="grid grid-3">
            {pendingTiles.map((t) => {
              const st = studentOf(t.student_id)
              return (
                <Card key={t.id} className="card-hover">
                  <div className="row gap-8 mb-8">
                    <Avatar name={st?.rosterName ?? ''} tone={st?.tone ?? '#888'} size="sm" />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="serif clamp-1" style={{ fontSize: 13, fontWeight: 700 }}>{st?.rosterName}</div>
                      <div className="tiny faint">{st?.grade} ・ STEP {t.position + 1}</div>
                    </div>
                    <Badge tone="pending">承認待ち</Badge>
                  </div>

                  <div className="serif clamp-2" style={{ fontSize: 13.5, fontWeight: 700 }}>{t.title}</div>
                  <div className="row gap-6 mt-6">
                    <span className="badge badge-outline">{SKILL_JA[t.skill]}</span>
                    <span className="badge badge-outline"><IconClock size={10} /> {t.minutes}分</span>
                  </div>

                  <div className="row gap-6 mt-10">
                    <button className="btn btn-moss btn-sm grow focusable" onClick={() => approve(t.id)} disabled={busyId !== null}>
                      <IconCheck size={12} /> 承認
                    </button>
                    <button className="btn btn-ghost btn-sm focusable" onClick={() => go('detail', { student: t.student_id })}>
                      カルテ
                    </button>
                  </div>
                </Card>
              )
            })}
          </div>
        )
      )}

      {/* ---------------- ライティング添削（左右2ペイン・モーダルレス） ---------------- */}
      {tab === 'writing' && (
        <div className="master-detail">
          {/* 左：提出一覧 */}
          <Card className="card-flush">
            <div style={{ padding: '9px 12px', borderBottom: '1px solid var(--line)' }}>
              <span className="card-label" style={{ marginBottom: 0 }}>提出答案キュー ({allSubs.length}件)</span>
            </div>
            <div className="list pane-scroll">
              {allSubs.map((sub) => {
                const st = studentOf(sub.student_id)
                const isSel = activeSub?.id === sub.id
                return (
                  <button
                    key={sub.id}
                    className={`list-row focusable${isSel ? ' is-active' : ''}`}
                    onClick={() => selectSub(sub)}
                  >
                    <Avatar name={st?.rosterName ?? ''} tone={st?.tone ?? '#888'} size="sm" />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row gap-6">
                        <span className="serif" style={{ fontSize: 13, fontWeight: 700 }}>{st?.rosterName}</span>
                        <span className="tiny faint">{sub.word_count}語 ・ {relativeTime(sub.created_at)}</span>
                      </div>
                      <div className="tiny muted clamp-1">{sub.title}</div>
                    </div>
                    {sub.status === 'reviewed' ? (
                      <Badge tone="done" led={false}>{sub.score}/28</Badge>
                    ) : (
                      <Badge tone="pending">未添削</Badge>
                    )}
                  </button>
                )
              })}
            </div>
          </Card>

          {/* 右：添削ワークスペース */}
          <Card>
            {activeSub ? (
              <div className="stack gap-10">
                <div className="row gap-8 wrap" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <div className="serif" style={{ fontSize: 14.5, fontWeight: 700 }}>
                      {studentOf(activeSub.student_id)?.rosterName}（{activeSub.word_count}語）
                    </div>
                    <div className="tiny muted">{activeSub.title}</div>
                  </div>
                  <div className="row gap-6">
                    <button className="btn btn-ink btn-sm focusable" onClick={copyPrompt}>
                      <IconSpark size={12} /> {copied ? 'コピー済' : 'AI採点プロンプト'}
                    </button>
                    <button className="btn btn-ghost btn-sm focusable" onClick={() => window.print()}>
                      <IconPrint size={12} /> PDF印刷
                    </button>
                  </div>
                </div>

                {activeSub.warnings.length > 0 && (
                  <div className="row gap-6 wrap">
                    {activeSub.warnings.map((w) => (
                      <span key={w} className="badge badge-pending"><IconAlert size={10} /> {w}</span>
                    ))}
                  </div>
                )}

                <div className="card card-paper" style={{ padding: '10px 12px', maxHeight: 130, overflowY: 'auto' }}>
                  <p className="small" style={{ lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{activeSub.body}</p>
                </div>

                <div className="row gap-12" style={{ alignItems: 'center' }}>
                  <span className="tiny" style={{ fontWeight: 700 }}>スコア（28点満点）</span>
                  <input
                    type="range"
                    min={0}
                    max={28}
                    value={score}
                    onChange={(e) => setScore(Number(e.target.value))}
                    style={{ flex: 1, accentColor: '#C8352B' }}
                  />
                  <span className="num" style={{ fontSize: 18, fontWeight: 700 }}>{score}<span className="tiny faint">/28</span></span>
                </div>

                <div className="grid grid-2">
                  <div className="field">
                    <label>講師フィードバック</label>
                    <textarea
                      className="textarea"
                      style={{ minHeight: 72 }}
                      placeholder="良い点と次に直す1点"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>修正モデル英文（任意）</label>
                    <textarea
                      className="textarea"
                      style={{ minHeight: 72 }}
                      placeholder="模範英文を記入"
                      value={corrected}
                      onChange={(e) => setCorrected(e.target.value)}
                    />
                  </div>
                </div>

                <button className="btn btn-primary btn-block focusable" onClick={saveReview}>
                  <IconPen size={14} /> 添削結果を返却する
                </button>
              </div>
            ) : (
              <Empty icon={<IconPen size={22} />} title="提出答案を選択してください" />
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
