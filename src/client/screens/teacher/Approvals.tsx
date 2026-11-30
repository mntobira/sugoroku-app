import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Badge, Avatar, useToast, Empty } from '../../lib/ui'
import {
  IconCheck, IconAlert, IconPen, IconPrint, IconSpark, IconClock, IconMic, IconPlay,
} from '../../lib/icons'
import { SKILL_JA, relativeTime } from '../../lib/format'

type Tab = 'tiles' | 'writing' | 'speaking'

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

  // スピーキング評価用
  const [selectedSpId, setSelectedSpId] = useState<string | null>(null)
  const [spScore, setSpScore] = useState(26)
  const [spComment, setSpComment] = useState('')
  const [playRate, setPlayRate] = useState<number>(1.0)
  const [simPlayingPart, setSimPlayingPart] = useState<string | null>(null)

  const pendingTiles = useMemo(() => data.tiles.filter((t) => t.status === 'pending'), [data.tiles])
  const writingSubs = useMemo(() => data.submissions.filter((s) => s.kind !== 'speaking'), [data.submissions])
  const speakingSubs = useMemo(() => data.submissions.filter((s) => s.kind === 'speaking'), [data.submissions])

  const pendingWriting = useMemo(() => writingSubs.filter((s) => s.status === 'submitted'), [writingSubs])
  const pendingSpeaking = useMemo(() => speakingSubs.filter((s) => s.status === 'submitted'), [speakingSubs])

  const activeSub = writingSubs.find((s) => s.id === selectedSubId) ?? pendingWriting[0] ?? writingSubs[0] ?? null
  const activeSp = speakingSubs.find((s) => s.id === selectedSpId) ?? pendingSpeaking[0] ?? speakingSubs[0] ?? null

  const studentOf = (id: string) => data.students.find((s) => s.id === id)
  const approverId = currentTeacher?.id ?? 'u_nishiyama'

  function selectSub(sub: (typeof writingSubs)[number]) {
    setSelectedSubId(sub.id)
    setScore(sub.score ?? 22)
    setComment(sub.comment ?? '')
    setCorrected(sub.corrected ?? '')
    setCopied(false)
  }

  function selectSp(sub: (typeof speakingSubs)[number]) {
    setSelectedSpId(sub.id)
    setSpScore(sub.score ?? 26)
    setSpComment(sub.comment ?? '')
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
      toast('英作文添削を生徒へ返却しました')
    } catch {
      toast('返却に失敗しました', 'error')
    }
  }

  async function saveSpeakingReview() {
    if (!activeSp) return
    try {
      await api.reviewWriting(activeSp.id, { score: spScore, comment: spComment })
      await refresh()
      toast('S-CBTスピーキング評価を返却しました')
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

  function simulateListen(partId: string, label: string) {
    setSimPlayingPart(partId)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(
        partId === 'reading_aloud'
          ? 'Many schools have started a no homework day once a month. Students come back more relaxed and ready to learn.'
          : 'I think this program is a good idea for two reasons. First, it helps students manage their study habits effectively.',
      )
      u.lang = 'en-US'
      u.rate = playRate
      u.onend = () => setSimPlayingPart(null)
      u.onerror = () => setSimPlayingPart(null)
      window.speechSynthesis.speak(u)
    } else {
      setTimeout(() => setSimPlayingPart(null), 2000)
    }
    toast(`${label} を ${playRate}x で再生中`)
  }

  const parsedSpParts: { id: string; label: string; sec: number }[] = useMemo(() => {
    if (!activeSp) return []
    try {
      const p = JSON.parse(activeSp.body)
      if (Array.isArray(p?.parts)) return p.parts
    } catch {
      /* ignore */
    }
    return [
      { id: 'reading_aloud', label: '音読パッセージ', sec: 28 },
      { id: 'q1', label: 'No.1 応答', sec: 15 },
      { id: 'q2', label: 'No.2 応答', sec: 22 },
      { id: 'q3', label: 'No.3 意見', sec: 30 },
    ]
  }, [activeSp])

  return (
    <div className="fade-in">
      {/* 上段バー */}
      <div className="row gap-10 mb-10 wrap" style={{ justifyContent: 'space-between' }}>
        <div className="seg-tabs">
          <button className={`seg-tab${tab === 'tiles' ? ' active' : ''}`} onClick={() => setTab('tiles')}>
            マス完了承認 ({pendingTiles.length})
          </button>
          <button className={`seg-tab${tab === 'writing' ? ' active' : ''}`} onClick={() => setTab('writing')}>
            英作文添削 (未添削 {pendingWriting.length} / 全{writingSubs.length})
          </button>
          <button className={`seg-tab${tab === 'speaking' ? ' active' : ''}`} onClick={() => setTab('speaking')}>
            S-CBTスピーキング評価 (未評価 {pendingSpeaking.length} / 全{speakingSubs.length})
          </button>
        </div>

        {tab === 'tiles' && pendingTiles.length > 0 && (
          <button className="btn btn-primary btn-sm focusable" onClick={approveAll} disabled={busyId !== null}>
            <IconCheck size={13} /> 全{pendingTiles.length}件を一括承認
          </button>
        )}
      </div>

      {/* ---------------- 1. マス承認（高密度3列グリッド） ---------------- */}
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

      {/* ---------------- 2. ライティング添削（左右2ペイン・専用A4添削シートPDF出力） ---------------- */}
      {tab === 'writing' && (
        <div className="master-detail">
          <Card className="card-flush">
            <div style={{ padding: '9px 12px', borderBottom: '1px solid var(--line)' }}>
              <span className="card-label" style={{ marginBottom: 0 }}>英作文 提出キュー ({writingSubs.length}件)</span>
            </div>
            <div className="list pane-scroll">
              {writingSubs.map((sub) => {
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
                    <a
                      className="btn btn-ghost btn-sm focusable"
                      href={`/api/submissions/${activeSub.id}/sheet?print=1`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <IconPrint size={12} /> 添削シートA4印刷
                    </a>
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
                  <span className="tiny" style={{ fontWeight: 700 }}>4観点スコア（28点満点）</span>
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
                  <IconPen size={14} /> 添削結果を返却する（A4添削シートにも即時反映）
                </button>
              </div>
            ) : (
              <Empty icon={<IconPen size={22} />} title="提出答案を選択してください" />
            )}
          </Card>
        </div>
      )}

      {/* ---------------- 3. S-CBTスピーキング音声評価（連続聴取・倍速切替・採点返却） ---------------- */}
      {tab === 'speaking' && (
        <div className="master-detail">
          <Card className="card-flush">
            <div style={{ padding: '9px 12px', borderBottom: '1px solid var(--line)' }}>
              <span className="card-label" style={{ marginBottom: 0 }}>S-CBT 録音提出一覧 ({speakingSubs.length}件)</span>
            </div>
            <div className="list pane-scroll">
              {speakingSubs.map((sub) => {
                const st = studentOf(sub.student_id)
                const isSel = activeSp?.id === sub.id
                return (
                  <button
                    key={sub.id}
                    className={`list-row focusable${isSel ? ' is-active' : ''}`}
                    onClick={() => selectSp(sub)}
                  >
                    <Avatar name={st?.rosterName ?? ''} tone={st?.tone ?? '#888'} size="sm" />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row gap-6">
                        <span className="serif" style={{ fontSize: 13, fontWeight: 700 }}>{st?.rosterName}</span>
                        <span className="tiny faint">{sub.word_count}パート ・ {relativeTime(sub.created_at)}</span>
                      </div>
                      <div className="tiny muted clamp-1">{sub.title}</div>
                    </div>
                    {sub.status === 'reviewed' ? (
                      <Badge tone="done" led={false}>{sub.score}/33</Badge>
                    ) : (
                      <Badge tone="pending">未評価</Badge>
                    )}
                  </button>
                )
              })}
            </div>
          </Card>

          <Card>
            {activeSp ? (
              <div className="stack gap-10">
                <div className="row gap-8 wrap" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <div className="serif" style={{ fontSize: 14.5, fontWeight: 700 }}>
                      {studentOf(activeSp.student_id)?.rosterName} — {activeSp.title}
                    </div>
                    <div className="tiny muted">単元ID: {activeSp.unit_code} ・ 倍速再生対応</div>
                  </div>
                  <div className="seg-tabs">
                    {[0.8, 1.0, 1.25, 1.5].map((r) => (
                      <button
                        key={r}
                        className={`seg-tab${playRate === r ? ' active' : ''}`}
                        style={{ padding: '3px 8px', fontSize: 11 }}
                        onClick={() => setPlayRate(r)}
                      >
                        {r}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="stack gap-6">
                  {parsedSpParts.map((pt) => {
                    const playing = simPlayingPart === pt.id
                    return (
                      <div
                        key={pt.id}
                        className="row gap-10 card card-paper"
                        style={{ padding: '8px 11px', borderColor: playing ? 'var(--shu)' : 'var(--line)' }}
                      >
                        <button
                          className="focusable"
                          onClick={() => simulateListen(pt.id, pt.label)}
                          style={{
                            width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                            background: playing ? 'var(--shu)' : 'var(--ink)', color: '#fff',
                            display: 'grid', placeItems: 'center',
                          }}
                        >
                          <IconPlay size={13} />
                        </button>
                        <div className="grow">
                          <div className="small" style={{ fontWeight: 700 }}>{pt.label}</div>
                          <div className="tiny faint">録音時間 {pt.sec}秒 ・ 発音／流暢さチェック</div>
                        </div>
                        <span className="badge badge-outline num">{pt.sec}s</span>
                      </div>
                    )
                  })}
                </div>

                <div className="row gap-12" style={{ alignItems: 'center' }}>
                  <span className="tiny" style={{ fontWeight: 700 }}>二次面接換算（33点満点）</span>
                  <input
                    type="range"
                    min={0}
                    max={33}
                    value={spScore}
                    onChange={(e) => setSpScore(Number(e.target.value))}
                    style={{ flex: 1, accentColor: '#C8352B' }}
                  />
                  <span className="num" style={{ fontSize: 18, fontWeight: 700 }}>{spScore}<span className="tiny faint">/33</span></span>
                </div>

                <div className="field">
                  <label>音声講評コメント（発音・イントネーション・アティチュード）</label>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 68 }}
                    placeholder="例）音読のチャンク区切りが良いです。No.3の2文目の動詞の時制だけ気をつけましょう。"
                    value={spComment}
                    onChange={(e) => setSpComment(e.target.value)}
                  />
                </div>

                <button className="btn btn-primary btn-block focusable" onClick={saveSpeakingReview}>
                  <IconMic size={14} /> スピーキング評価を生徒へ返却する
                </button>
              </div>
            ) : (
              <Empty icon={<IconMic size={22} />} title="スピーキング提出を選択してください" />
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
