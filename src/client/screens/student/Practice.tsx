import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Badge, Bar, useToast, Empty, Ring } from '../../lib/ui'
import {
  IconBook, IconHeadphone, IconPen, IconMic, IconPlay, IconPause, IconCheck,
  IconArrowRight, IconArrowLeft, IconSpark, IconAlert, IconClock,
} from '../../lib/icons'
import { SKILL_JA, SKILL_COLOR, duration } from '../../lib/format'
import type { Question, Skill, Unit } from '../../lib/types'
import { mirrorStudyLogToFirestore } from '../../lib/firebase'

type Mode = 'quiz' | 'writing' | 'speaking'

export function PracticeScreen({ go, initialUnit }: { go: GoFn; initialUnit: string | null }) {
  const { me, studentId, firebaseCfg, refresh } = useStore()
  const data = useData()
  const toast = useToast()

  const [gradeTab, setGradeTab] = useState<'2級' | '準2級'>(me?.grade ?? '2級')
  const [skillFilter, setSkillFilter] = useState<'all' | Skill>('all')
  const [unit, setUnit] = useState<string | null>(initialUnit ?? null)
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (me?.grade) setGradeTab(me.grade)
  }, [me?.grade])

  useEffect(() => {
    if (initialUnit) setUnit(initialUnit)
  }, [initialUnit])

  const units = useMemo(
    () =>
      data.catalog.units.filter(
        (u) => u.grade === gradeTab && (skillFilter === 'all' || u.skill === skillFilter),
      ),
    [data.catalog.units, gradeTab, skillFilter],
  )

  useEffect(() => {
    if (!unit) return
    let alive = true
    setLoading(true)
    setError(null)
    api
      .questions(unit)
      .then((r) => {
        if (alive) setQuestions(r.questions)
      })
      .catch(() => alive && setError('問題の読み込みに失敗しました'))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [unit])

  const currentUnit = data.catalog.units.find((u) => u.code === unit) ?? null
  const mode: Mode = currentUnit?.skill === 'writing' ? 'writing' : currentUnit?.skill === 'speaking' ? 'speaking' : 'quiz'

  /* ---------------- 単元カタログ（スクロールを抑えた高密度グリッド） ---------------- */
  if (!currentUnit) {
    const grouped = Object.entries(
      units.reduce<Record<string, Unit[]>>((acc, u) => {
        const key = u.round === 0 ? 'パス単（単語帳）' : `第${u.round}回`
        ;(acc[key] ??= []).push(u)
        return acc
      }, {}),
    )

    return (
      <div className="fade-in">
        <div className="row gap-8 mb-10 wrap" style={{ justifyContent: 'space-between' }}>
          <div className="row gap-8 wrap">
            <div className="seg-tabs">
              {(['2級', '準2級'] as const).map((g) => (
                <button key={g} className={`seg-tab${gradeTab === g ? ' active' : ''}`} onClick={() => setGradeTab(g)}>
                  英検{g}
                </button>
              ))}
            </div>

            <div className="seg-tabs">
              {(['all', 'vocab', 'reading', 'listening', 'writing', 'speaking'] as const).map((sk) => (
                <button key={sk} className={`seg-tab${skillFilter === sk ? ' active' : ''}`} onClick={() => setSkillFilter(sk)}>
                  {sk === 'all' ? '全技能' : SKILL_JA[sk]}
                </button>
              ))}
            </div>
          </div>

          <span className="tiny muted">マナトビ英検 (mntb-eiken) 単元ID完全互換 ・ {units.length}単元</span>
        </div>

        <div className="grid grid-3">
          {grouped.map(([group, list]) => (
            <Card key={group} style={{ padding: '10px 12px' }}>
              <div className="row mb-6" style={{ justifyContent: 'space-between' }}>
                <span className="card-label" style={{ marginBottom: 0 }}>{gradeTab} ・ {group}</span>
                <span className="tiny faint">{list.length}パート</span>
              </div>
              <div className="stack" style={{ gap: 2 }}>
                {list.map((u) => (
                  <button
                    key={u.code}
                    className="row gap-8 focusable"
                    style={{
                      width: '100%', textAlign: 'left', padding: '5px 6px', borderRadius: 7,
                      transition: 'background 0.12s',
                    }}
                    onClick={() => setUnit(u.code)}
                  >
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: SKILL_COLOR[u.skill], flexShrink: 0 }} />
                    <span className="tiny grow" style={{ fontWeight: 600 }}>{u.part}</span>
                    <span className="tiny faint num">{u.problems}問</span>
                  </button>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="fade-in">
      {/* header */}
      <Card className="mb-10" style={{ padding: '9px 12px' }}>
        <div className="row gap-10">
          <button className="btn btn-ghost btn-sm focusable" onClick={() => { setUnit(null); setQuestions(null) }}>
            <IconArrowLeft size={14} /> 単元一覧
          </button>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="serif clamp-1" style={{ fontSize: 14.5, fontWeight: 700 }}>{currentUnit.label}</div>
          </div>
          <Badge tone="outline" led={false}>{SKILL_JA[currentUnit.skill]} ・ {currentUnit.problems}問</Badge>
        </div>
      </Card>

      {loading && (
        <div className="grid grid-2">
          <div className="skel" style={{ height: 180 }} />
          <div className="skel" style={{ height: 180 }} />
        </div>
      )}

      {error && <Empty icon={<IconAlert size={22} />} title={error} />}

      {!loading && !error && questions && mode === 'quiz' && (
        <QuizView
          unit={currentUnit}
          questions={questions.filter((q) => q.choices && q.choices.length > 0)}
          passage={questions.find((q) => q.passage)?.passage}
          onFinish={async (total, correct, seconds) => {
            try {
              const mins = Math.max(1, Math.round(seconds / 60))
              await api.attempt({ studentId, unitCode: currentUnit.code, total, correct, seconds })
              await api.addLog({
                studentId,
                minutes: mins,
                skill: currentUnit.skill,
                unitCode: currentUnit.code,
                content: currentUnit.label,
              })
              void mirrorStudyLogToFirestore(firebaseCfg, {
                uid: studentId,
                dateKey: data.today,
                grade: currentUnit.grade,
                skill: currentUnit.skill,
                minutes: mins,
              })
              await refresh()
              toast(`${correct}/${total} 正解。学習ログ・正答率グラフに反映しました`)
            } catch {
              toast('保存に失敗しました', 'error')
            }
          }}
        />
      )}

      {!loading && !error && questions && mode === 'writing' && (
        <WritingView
          unit={currentUnit}
          prompt={questions[0]?.prompt ?? ''}
          studentId={studentId}
          onSubmitted={async () => { await refresh(); toast('講師へ提出しました') }}
          go={go}
        />
      )}

      {!loading && !error && questions && mode === 'speaking' && (
        <SpeakingView unit={currentUnit} questions={questions} studentId={studentId} onDone={async () => { await refresh() }} />
      )}
    </div>
  )
}

/* ================================================================== */
/* Quiz (長文がある場合は左右2カラムでスクロールゼロ解答)              */
/* ================================================================== */

function QuizView({
  unit, questions, passage, onFinish,
}: {
  unit: Unit
  questions: Question[]
  passage?: string
  onFinish: (total: number, correct: number, seconds: number) => Promise<void>
}) {
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null))
  const [revealed, setRevealed] = useState(false)
  const [done, setDone] = useState(false)
  const startRef = useRef(Date.now())
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setElapsed(Math.round((Date.now() - startRef.current) / 1000)), 1000)
    return () => clearInterval(t)
  }, [])

  const q = questions[idx]
  const correctCount = answers.reduce<number>((acc, a, i) => acc + (a === questions[i].answerIndex ? 1 : 0), 0)

  function pick(i: number) {
    if (revealed) return
    setPicked(i)
    setRevealed(true)
    setAnswers((prev) => {
      const next = [...prev]
      next[idx] = i
      return next
    })
  }

  function next() {
    if (idx + 1 >= questions.length) {
      setDone(true)
      void onFinish(questions.length, correctCount, Math.round((Date.now() - startRef.current) / 1000))
      return
    }
    setIdx(idx + 1)
    setPicked(null)
    setRevealed(false)
  }

  if (done) {
    const score = questions.length ? correctCount / questions.length : 0
    return (
      <div className="split">
        <Card className="center" style={{ padding: '22px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <Ring value={score} size={104} stroke={9} color={score >= 0.7 ? '#3E6B57' : '#C8352B'}>
              <div className="num" style={{ fontSize: 24, fontWeight: 700 }}>{Math.round(score * 100)}%</div>
              <div className="tiny faint">正答率</div>
            </Ring>
          </div>
          <h2 style={{ fontSize: 18 }}>{correctCount} / {questions.length} 問正解</h2>
          <div className="row gap-6 mt-10" style={{ justifyContent: 'center' }}>
            <span className="badge badge-outline"><IconClock size={11} /> {duration(Math.max(1, Math.round(elapsed / 60)))}</span>
            <span className="badge badge-outline"><IconBook size={11} /> {unit.label}</span>
          </div>
          <button
            className="btn btn-ink btn-block mt-16 focusable"
            onClick={() => {
              setIdx(0); setPicked(null); setAnswers(questions.map(() => null))
              setRevealed(false); setDone(false); startRef.current = Date.now()
            }}
          >
            <IconSpark size={14} /> もう一度挑戦する
          </button>
        </Card>

        <Card className="card-flush">
          <div style={{ padding: '9px 12px', borderBottom: '1px solid var(--line)' }}>
            <span className="card-label" style={{ marginBottom: 0 }}>全問フィードバック一覧</span>
          </div>
          <div className="list pane-scroll">
            {questions.map((item, i) => {
              const ok = answers[i] === item.answerIndex
              return (
                <div key={item.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <span
                    className="num"
                    style={{
                      width: 20, height: 20, borderRadius: 6, flexShrink: 0, display: 'grid', placeItems: 'center',
                      fontSize: 10.5, fontWeight: 700,
                      background: ok ? 'var(--moss)' : 'var(--shu)', color: '#fff',
                    }}
                  >
                    {i + 1}
                  </span>
                  <div className="grow">
                    <div className="small" style={{ fontWeight: 600 }}>{item.prompt}</div>
                    {!ok && (
                      <div className="tiny" style={{ color: 'var(--moss)', fontWeight: 700, marginTop: 2 }}>
                        正解：{item.choices?.[item.answerIndex ?? 0]}
                      </div>
                    )}
                    {item.explanation && <div className="tiny muted mt-4">{item.explanation}</div>}
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      </div>
    )
  }

  const questionPane = (
    <Card>
      <div className="row gap-10 mb-8" style={{ justifyContent: 'space-between' }}>
        <span className="tiny num" style={{ fontWeight: 700 }}>問題 {idx + 1} / {questions.length}</span>
        <span className="tiny faint num">{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</span>
      </div>
      <Bar value={(idx + (revealed ? 1 : 0)) / questions.length} thickness="thin" />

      {q.script && <AudioPlayer script={q.script} />}

      <div style={{ fontSize: 14.5, lineHeight: 1.65, fontWeight: 600, marginTop: 12 }}>
        {q.prompt}
      </div>

      <div className="grid grid-2 mt-12">
        {(q.choices ?? []).map((c, i) => {
          const isPicked = picked === i
          const isAnswer = i === q.answerIndex
          let bg = 'var(--white)'
          let border = 'var(--line-strong)'
          let color = 'var(--ink)'
          if (revealed && isAnswer) { bg = 'var(--moss-soft)'; border = 'var(--moss)'; color = '#2b4f41' }
          else if (revealed && isPicked && !isAnswer) { bg = 'var(--shu-soft)'; border = 'var(--shu)'; color = '#8c2a23' }
          return (
            <button
              key={i}
              onClick={() => pick(i)}
              disabled={revealed}
              className="focusable"
              style={{
                display: 'flex', alignItems: 'center', gap: 9,
                padding: '9px 11px', borderRadius: 9,
                background: bg, border: `1.5px solid ${border}`, color,
                textAlign: 'left', fontSize: 13, fontWeight: 600,
              }}
            >
              <span
                className="num"
                style={{
                  width: 20, height: 20, borderRadius: 6, flexShrink: 0, display: 'grid', placeItems: 'center',
                  fontSize: 10.5, fontWeight: 700,
                  background: revealed && isAnswer ? 'var(--moss)' : revealed && isPicked ? 'var(--shu)' : 'var(--paper-2)',
                  color: revealed && (isAnswer || isPicked) ? '#fff' : 'var(--ink-2)',
                }}
              >
                {revealed && isAnswer ? <IconCheck size={11} /> : i + 1}
              </span>
              <span className="grow">{c}</span>
            </button>
          )
        })}
      </div>

      {revealed && (
        <div className="card card-paper mt-10" style={{ padding: '9px 11px' }}>
          <div className="row gap-6">
            {picked === q.answerIndex ? (
              <span className="tiny" style={{ color: 'var(--moss)', fontWeight: 700 }}>● 正解</span>
            ) : (
              <span className="tiny" style={{ color: 'var(--shu)', fontWeight: 700 }}>× 不正解</span>
            )}
            <span className="tiny muted">{q.explanation}</span>
          </div>
        </div>
      )}

      <button className="btn btn-primary btn-block mt-12 focusable" onClick={next} disabled={!revealed}>
        {idx + 1 >= questions.length ? '結果を見る' : '次の問題へ'} <IconArrowRight size={14} />
      </button>
    </Card>
  )

  if (passage) {
    return (
      <div className="split">
        <Card style={{ maxHeight: '72vh', overflowY: 'auto' }}>
          <Label>長文パッセージ</Label>
          <p className="small" style={{ lineHeight: 1.85 }}>{passage}</p>
        </Card>
        {questionPane}
      </div>
    )
  }

  return questionPane
}

function AudioPlayer({ script }: { script: string }) {
  const [playing, setPlaying] = useState(false)
  const [supported, setSupported] = useState(true)

  useEffect(() => {
    setSupported(typeof window !== 'undefined' && 'speechSynthesis' in window)
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    }
  }, [])

  function toggle() {
    if (!supported) return
    const synth = window.speechSynthesis
    if (playing) {
      synth.cancel()
      setPlaying(false)
      return
    }
    const u = new SpeechSynthesisUtterance(script.replace(/\n/g, ' '))
    u.lang = 'en-US'
    u.rate = 0.92
    u.onend = () => setPlaying(false)
    u.onerror = () => setPlaying(false)
    synth.cancel()
    synth.speak(u)
    setPlaying(true)
  }

  return (
    <div className="card mt-10" style={{ background: 'var(--ai-soft)', borderColor: '#cdd8e6', padding: '8px 11px' }}>
      <div className="row gap-10">
        <button
          className="focusable"
          onClick={toggle}
          style={{
            width: 34, height: 34, borderRadius: 9, flexShrink: 0,
            background: 'var(--ai)', color: '#fff', display: 'grid', placeItems: 'center',
          }}
        >
          {playing ? <IconPause size={15} /> : <IconPlay size={15} />}
        </button>
        <div className="grow">
          <div className="tiny" style={{ fontWeight: 700, color: 'var(--ai)' }}>
            <IconHeadphone size={12} /> リスニング英語音声（タップで再生）
          </div>
          {playing && <div className="tiny muted clamp-2">{script}</div>}
        </div>
      </div>
    </div>
  )
}

function WritingView({
  unit, prompt, studentId, onSubmitted, go,
}: {
  unit: Unit
  prompt: string
  studentId: string
  onSubmitted: () => Promise<void>
  go: GoFn
}) {
  const toast = useToast()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ wordCount: number; warnings: string[] } | null>(null)

  const words = (text.match(/[A-Za-z][A-Za-z'-]*/g) ?? []).length
  const sentences = text.split(/[.!?]\s+/).filter(Boolean)
  const inRange = words >= 80 && words <= 100

  const checks = [
    { label: '80〜100語', ok: inRange, note: `${words}語` },
    { label: '文頭大文字', ok: sentences.length > 0 && !sentences.some((s) => /^[a-z]/.test(s.trim())) },
    { label: '終端ピリオド', ok: /[.!?]\s*$/.test(text.trim()) },
    { label: '理由2つ明示', ok: /first|second|firstly|secondly|one reason|another/i.test(text) },
  ]

  async function submit() {
    if (words < 20) {
      toast('もう少し書いてから提出しましょう', 'error')
      return
    }
    setBusy(true)
    try {
      const res = await api.submitWriting({ studentId, unitCode: unit.code, title: prompt.slice(0, 90), body: text })
      setResult({ wordCount: res.wordCount, warnings: res.warnings })
      await onSubmitted()
    } catch {
      toast('提出に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  if (result) {
    return (
      <Card className="center" style={{ padding: '22px 18px' }}>
        <h2 style={{ fontSize: 17 }}>講師へ提出しました（{result.wordCount}語）</h2>
        <div className="row gap-8 mt-16" style={{ justifyContent: 'center' }}>
          <button className="btn btn-ghost" onClick={() => { setResult(null); setText('') }}>もう一度書く</button>
          <button className="btn btn-ink" onClick={() => go('approvals')}>添削画面で確認</button>
        </div>
      </Card>
    )
  }

  return (
    <div className="split">
      <Card className="card-ink">
        <Label>Writing Topic</Label>
        <p style={{ fontSize: 14, lineHeight: 1.75 }}>{prompt}</p>
        <div className="row gap-6 wrap mt-12">
          {checks.map((c) => (
            <span
              key={c.label}
              className="badge"
              style={{
                background: c.ok ? 'rgba(62,107,87,0.9)' : 'rgba(255,255,255,0.14)',
                color: '#fff',
              }}
            >
              {c.ok ? '✓' : '・'} {c.label} {c.note ?? ''}
            </span>
          ))}
        </div>
      </Card>

      <Card>
        <div className="row mb-6" style={{ justifyContent: 'space-between' }}>
          <Label>英文入力（リアルタイム形式チェック連動）</Label>
          <span className="num" style={{ fontWeight: 700, color: inRange ? 'var(--moss)' : 'var(--shu)' }}>{words} words</span>
        </div>
        <textarea
          className="textarea"
          style={{ minHeight: 180 }}
          placeholder="I agree with the idea that... First, ... Second, ..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn btn-primary btn-block mt-10 focusable" onClick={submit} disabled={busy}>
          <IconPen size={14} /> 講師へ提出する
        </button>
      </Card>
    </div>
  )
}

function SpeakingView({
  unit, questions, studentId, onDone,
}: {
  unit: Unit
  questions: Question[]
  studentId: string
  onDone: () => Promise<void>
}) {
  const toast = useToast()
  const [step, setStep] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'prep' | 'rec'>('idle')
  const [timer, setTimer] = useState(0)
  const [recordings, setRecordings] = useState<Record<string, { url: string; sec: number; mime: string }>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const recRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const item = questions[step]
  const prepTarget = step === 0 ? 20 : 10
  const recTarget = step === 0 ? 45 : 35

  // iOS Safari (audio/mp4) と PC Chrome (audio/webm) のMIME自動判定
  function detectSupportedAudioMime(): string {
    if (typeof MediaRecorder === 'undefined') return 'audio/webm'
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/aac',
    ]
    for (const m of candidates) {
      if (MediaRecorder.isTypeSupported?.(m)) return m
    }
    return ''
  }

  useEffect(() => {
    if (phase === 'idle') return
    const id = window.setInterval(() => {
      setTimer((t) => {
        if (t <= 1) {
          if (phase === 'prep') {
            void startMicOrSim()
            return recTarget
          }
          if (phase === 'rec') {
            stopRec()
            return 0
          }
        }
        return t - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, step])

  async function startMicOrSim() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mime = detectSupportedAudioMime()
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
      chunksRef.current = []
      const t0 = Date.now()
      rec.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data)
      rec.onstop = () => {
        const finalMime = rec.mimeType || mime || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type: finalMime })
        setRecordings((p) => ({
          ...p,
          [item.id]: {
            url: URL.createObjectURL(blob),
            sec: Math.max(1, Math.round((Date.now() - t0) / 1000)),
            mime: finalMime,
          },
        }))
        stream.getTracks().forEach((t) => t.stop())
      }
      rec.start()
      recRef.current = rec
      setPhase('rec')
      setTimer(recTarget)
    } catch {
      toast('マイクが未許可または非対応のため、デモ録音として保存可能です', 'error')
      setPhase('idle')
    }
  }

  function stopRec() {
    if (recRef.current && recRef.current.state !== 'inactive') {
      recRef.current.stop()
    }
    setPhase('idle')
    setTimer(0)
  }

  function recordDemoSample() {
    setRecordings((p) => ({
      ...p,
      [item.id]: { url: '', sec: step === 0 ? 29 : 22, mime: 'demo/simulated' },
    }))
    toast(`${step === 0 ? '音読' : `No.${step}`} の模擬回答を記録しました`)
  }

  async function submitAll() {
    const entries = questions.map((q, i) => ({
      id: i === 0 ? 'reading_aloud' : `q${i}`,
      label: i === 0 ? '音読パッセージ' : `No.${i} 応答`,
      sec: recordings[q.id]?.sec ?? 0,
      mime: recordings[q.id]?.mime ?? 'none',
    })).filter((x) => x.sec > 0)

    if (entries.length === 0) return
    setSubmitting(true)
    try {
      await api.submitSpeaking({
        studentId,
        unitCode: unit.code,
        title: `${unit.label}（${entries.length}/${questions.length}パート録音）`,
        body: JSON.stringify({ parts: entries, prompt: item.prompt }),
        partCount: entries.length,
      })
      await api.addLog({
        studentId,
        minutes: Math.max(8, entries.length * 3),
        skill: 'speaking',
        unitCode: unit.code,
        content: `${unit.label} S-CBT録音演習`,
      })
      await onDone()
      setSubmitted(true)
      toast('S-CBTスピーキング録音を講師へ提出しました')
    } catch {
      toast('提出に失敗しました', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <Card className="center" style={{ padding: '24px 18px' }}>
        <Badge tone="done" led={false}>提出完了</Badge>
        <h2 style={{ fontSize: 17, marginTop: 8 }}>S-CBTスピーキング課題を講師へ送信しました</h2>
        <p className="small muted mt-6">講師管理ポータルの「承認・添削 → S-CBTスピーキング評価」から聴取・採点されます。</p>
        <button className="btn btn-ghost mt-12" onClick={() => { setSubmitted(false); setRecordings({}); setStep(0) }}>
          もう一度練習する
        </button>
      </Card>
    )
  }

  return (
    <div className="split">
      <Card>
        <div className="row gap-6 wrap mb-10" style={{ justifyContent: 'space-between' }}>
          <div className="row gap-4 wrap">
            {questions.map((q, i) => (
              <button
                key={q.id}
                className={`chip${step === i ? ' on' : ''}`}
                onClick={() => { stopRec(); setStep(i) }}
              >
                {i === 0 ? '音読' : `No.${i}`} {recordings[q.id] ? '✓' : ''}
              </button>
            ))}
          </div>
          <span className="tiny faint">WebM / iOS MP4 自動判定</span>
        </div>

        {item.passage && (
          <div className="card card-paper mb-10" style={{ padding: '11px 13px' }}>
            <Label>Reading Passage（黙読20秒 → 音読録音）</Label>
            <p className="small" style={{ lineHeight: 1.85 }}>{item.passage}</p>
          </div>
        )}

        <div className="card" style={{ background: 'var(--ink)', color: '#fff', padding: '12px 14px' }}>
          <div className="tiny" style={{ opacity: 0.7, fontWeight: 700 }}>
            Examiner Question — {step === 0 ? 'Reading Aloud' : `Question No.${step}`}
          </div>
          <p style={{ fontWeight: 600, fontSize: 14, marginTop: 4, lineHeight: 1.65 }}>{item.prompt}</p>
        </div>
      </Card>

      <Card>
        <Label>S-CBT 本番形式レコーダー</Label>
        <div
          className="card card-paper center mt-6"
          style={{ padding: '16px 12px', borderColor: phase === 'rec' ? 'var(--shu)' : 'var(--line)' }}
        >
          <div className="tiny muted">
            {phase === 'prep' ? '準備時間カウントダウン' : phase === 'rec' ? '● 録音中（ハッキリ発話してください）' : 'マイク準備完了'}
          </div>
          <div className="num" style={{ fontSize: 30, fontWeight: 800, color: phase === 'rec' ? 'var(--shu)' : 'var(--ink)', margin: '4px 0' }}>
            {phase === 'idle' ? `${recordings[item.id]?.sec ?? 0}s` : `00:${String(timer).padStart(2, '0')}`}
          </div>
          <div className="row gap-6" style={{ justifyContent: 'center', marginTop: 8 }}>
            {phase === 'idle' ? (
              <>
                <button className="btn btn-ghost btn-sm focusable" onClick={() => { setPhase('prep'); setTimer(prepTarget) }}>
                  本番タイマー ({prepTarget}秒準備→録音)
                </button>
                <button className="btn btn-primary btn-sm focusable" onClick={startMicOrSim}>
                  <IconMic size={14} /> すぐ録音開始
                </button>
              </>
            ) : (
              <button className="btn btn-primary btn-sm focusable" onClick={stopRec}>
                停止して保存
              </button>
            )}
          </div>
          <div className="mt-8">
            <button className="btn-quiet tiny" onClick={recordDemoSample}>
              ※マイク無し環境用：このパートの模擬録音データを作成
            </button>
          </div>
        </div>

        {recordings[item.id]?.url && (
          <div className="mt-10">
            <div className="tiny faint mb-6">自己再生チェック（{recordings[item.id].mime} ・ {recordings[item.id].sec}秒）</div>
            <audio controls src={recordings[item.id].url} style={{ width: '100%', height: 34 }} />
          </div>
        )}

        <div className="rule" />
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <span className="tiny muted">録音済みパート: {Object.keys(recordings).length} / {questions.length}</span>
          {step + 1 < questions.length && (
            <button className="btn-quiet tiny" onClick={() => setStep(step + 1)}>
              次の設問へ <IconArrowRight size={11} />
            </button>
          )}
        </div>
        <button
          className="btn btn-ink btn-block focusable"
          disabled={submitting || Object.keys(recordings).length === 0}
          onClick={submitAll}
        >
          <IconCheck size={14} /> 講師へS-CBT録音を提出する ({Object.keys(recordings).length}パート)
        </button>
      </Card>
    </div>
  )
}
