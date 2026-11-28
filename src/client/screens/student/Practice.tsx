import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { api } from '../../lib/api'
import { Card, Label, Badge, Bar, Sheet, useToast, SectionHead, Empty, Ring } from '../../lib/ui'
import {
  IconBook, IconHeadphone, IconPen, IconMic, IconPlay, IconPause, IconCheck,
  IconArrowRight, IconArrowLeft, IconSpark, IconAlert, IconClock, IconTarget, IconDownload,
} from '../../lib/icons'
import { SKILL_JA, duration, mdw } from '../../lib/format'
import type { Question, Unit } from '../../lib/types'

type Mode = 'quiz' | 'writing' | 'speaking'

export function PracticeScreen({ go, initialUnit }: { go: GoFn; initialUnit: string | null }) {
  const { me, studentId, refresh } = useStore()
  const data = useData()
  const toast = useToast()

  const units = useMemo(
    () => data.catalog.units.filter((u) => u.grade === (me?.grade ?? '2級')),
    [data.catalog.units, me?.grade],
  )

  const [unit, setUnit] = useState<string | null>(initialUnit ?? null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (initialUnit) setUnit(initialUnit)
  }, [initialUnit])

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

  /* ---------------- unit selector ---------------- */
  if (!currentUnit) {
    return (
      <div className="fade-in">
        <Card className="mb-16">
          <div className="row gap-12">
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--ink)', color: '#fff', display: 'grid', placeItems: 'center' }}>
              <IconBook size={18} />
            </div>
            <div className="grow">
              <div className="serif" style={{ fontSize: 15, fontWeight: 600 }}>マナトビ英検の単元から選ぶ</div>
              <div className="tiny faint">同じ単元IDで学習時間・宿題・盤面が連動します</div>
            </div>
          </div>
        </Card>

        <SectionHead eyebrow="Manatobi Eiken" title={`${me?.grade ?? ''} の単元`} action={<span className="tiny faint">{units.length}単元</span>} />
        <div className="grid grid-2">
          {Object.entries(
            units.reduce<Record<string, Unit[]>>((acc, u) => {
              const key = u.round === 0 ? 'パス単（単語帳）' : `第${u.round}回`
              ;(acc[key] ??= []).push(u)
              return acc
            }, {}),
          ).map(([group, list]) => (
            <Card key={group} className="card-hover" style={{ padding: 16 }}>
              <Label>{group}</Label>
              <div className="stack gap-4" style={{ gap: 2 }}>
                {list.map((u) => (
                  <button
                    key={u.code}
                    className="row gap-10 focusable"
                    style={{ width: '100%', textAlign: 'left', padding: '8px 6px', borderRadius: 8 }}
                    onClick={() => setUnit(u.code)}
                  >
                    {u.skill === 'listening' ? <IconHeadphone size={14} className="faint" />
                      : u.skill === 'writing' ? <IconPen size={14} className="faint" />
                      : u.skill === 'speaking' ? <IconMic size={14} className="faint" />
                      : <IconBook size={14} className="faint" />}
                    <span className="small grow">{u.part}</span>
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
      <Card className="mb-16" style={{ padding: '14px 16px' }}>
        <div className="row gap-10">
          <button className="btn-quiet focusable" onClick={() => { setUnit(null); setQuestions(null) }} aria-label="単元一覧へ" style={{ padding: 4 }}>
            <IconArrowLeft size={18} />
          </button>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="tiny faint">{currentUnit.grade} ・ {SKILL_JA[currentUnit.skill]}</div>
            <div className="serif" style={{ fontSize: 14.5, fontWeight: 600 }}>{currentUnit.label}</div>
          </div>
          <span className="badge badge-outline nowrap">{currentUnit.problems}問</span>
        </div>
      </Card>

      {loading && (
        <div className="stack gap-12">
          <div className="skel" style={{ height: 110 }} />
          <div className="skel" style={{ height: 110 }} />
          <div className="skel" style={{ height: 110 }} />
        </div>
      )}

      {error && <Empty icon={<IconAlert size={22} />} title={error} hint="通信状況を確認して、もう一度お試しください。" />}

      {!loading && !error && questions && mode === 'quiz' && (
        <QuizView
          unit={currentUnit}
          questions={questions.filter((q) => q.choices && q.choices.length > 0)}
          studentId={studentId}
          passage={questions.find((q) => q.passage)?.passage}
          onFinish={async (total, correct, seconds) => {
            try {
              await api.attempt({ studentId, unitCode: currentUnit.code, total, correct, seconds })
              await api.addLog({
                studentId,
                minutes: Math.max(1, Math.round(seconds / 60)),
                unitCode: currentUnit.code,
                content: currentUnit.label,
              })
              await refresh()
              toast(`${correct}/${total} 正解。学習時間に反映しました`)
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
/* Quiz                                                                */
/* ================================================================== */

function QuizView({
  unit, questions, passage, studentId, onFinish,
}: {
  unit: Unit
  questions: Question[]
  passage?: string
  studentId: string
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
      <Card className="center" style={{ padding: '28px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
          <Ring value={score} size={116} stroke={9} color={score >= 0.7 ? '#3E6B57' : '#C8352B'}>
            <div className="num" style={{ fontSize: 27, fontWeight: 700 }}>
              {Math.round(score * 100)}
              <span style={{ fontSize: 12 }}>%</span>
            </div>
            <div className="tiny faint">正答率</div>
          </Ring>
        </div>
        <h2 style={{ fontSize: 19 }}>{correctCount} / {questions.length} 問正解</h2>
        <p className="small muted mt-8" style={{ lineHeight: 1.7 }}>
          {score >= 0.8 ? 'よくできています。この調子で次のマスへ。'
            : score >= 0.5 ? 'あと少し。間違えた問題の解説を読んでから、もう一度挑戦しましょう。'
            : '難しかったようです。解説を読んで、1問ずつ確認しましょう。'}
        </p>
        <div className="row gap-8 mt-20" style={{ justifyContent: 'center' }}>
          <span className="badge badge-outline"><IconClock size={11} /> {duration(Math.max(1, Math.round(elapsed / 60)))}</span>
          <span className="badge badge-outline"><IconBook size={11} /> {unit.label}</span>
        </div>

        <div className="mt-20" style={{ textAlign: 'left' }}>
          <Label>復習</Label>
          <div className="stack gap-8" style={{ marginTop: 8 }}>
            {questions.map((item, i) => {
              const ok = answers[i] === item.answerIndex
              return (
                <div key={item.id} className="card card-paper" style={{ padding: 12 }}>
                  <div className="row gap-8" style={{ alignItems: 'flex-start' }}>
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
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="small" style={{ lineHeight: 1.6 }}>{item.prompt}</div>
                      {!ok && (
                        <div className="tiny mt-8" style={{ marginTop: 6, color: 'var(--moss)', fontWeight: 600 }}>
                          正解：{item.choices?.[item.answerIndex ?? 0]}
                        </div>
                      )}
                      {item.explanation && (
                        <div className="tiny muted mt-8" style={{ marginTop: 5, lineHeight: 1.6 }}>{item.explanation}</div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <button
          className="btn btn-ink btn-block mt-20 focusable"
          onClick={() => {
            setIdx(0); setPicked(null); setAnswers(questions.map(() => null))
            setRevealed(false); setDone(false); startRef.current = Date.now()
          }}
        >
          <IconSpark size={15} />
          もう一度挑戦する
        </button>
      </Card>
    )
  }

  return (
    <div>
      <div className="row gap-10 mb-12" style={{ justifyContent: 'space-between' }}>
        <span className="tiny faint num">問題 {idx + 1} / {questions.length}</span>
        <span className="tiny faint num">{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</span>
      </div>
      <Bar value={(idx + (revealed ? 1 : 0)) / questions.length} thickness="thin" />

      {passage && (
        <Card className="mt-16" style={{ background: 'var(--white)' }}>
          <Label>本文</Label>
          <p className="small" style={{ lineHeight: 1.95, letterSpacing: '0.01em' }}>{passage}</p>
        </Card>
      )}

      {q.script && <AudioPlayer script={q.script} />}

      <Card className="mt-16">
        <div style={{ fontFamily: 'var(--sans)', fontSize: 15, lineHeight: 1.8, fontWeight: 500 }}>
          {q.prompt}
        </div>

        <div className="stack gap-8 mt-16" style={{ marginTop: 14 }}>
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
                  display: 'flex', alignItems: 'center', gap: 11,
                  padding: '12px 14px', borderRadius: 11,
                  background: bg, border: `1.5px solid ${border}`, color,
                  textAlign: 'left', fontSize: 14, lineHeight: 1.6,
                  transition: 'all .18s',
                }}
              >
                <span
                  className="num"
                  style={{
                    width: 22, height: 22, borderRadius: 7, flexShrink: 0, display: 'grid', placeItems: 'center',
                    fontSize: 11, fontWeight: 700,
                    background: revealed && isAnswer ? 'var(--moss)' : revealed && isPicked ? 'var(--shu)' : 'var(--paper-2)',
                    color: revealed && (isAnswer || isPicked) ? '#fff' : 'var(--ink-3)',
                  }}
                >
                  {revealed && isAnswer ? <IconCheck size={12} /> : i + 1}
                </span>
                <span className="grow">{c}</span>
              </button>
            )
          })}
        </div>

        {revealed && (
          <div className="card card-paper mt-16" style={{ padding: 13, marginTop: 14 }}>
            <div className="row gap-6 mb-8" style={{ marginBottom: 4 }}>
              {picked === q.answerIndex ? (
                <><IconCheck size={13} style={{ color: 'var(--moss)' }} /><span className="tiny" style={{ color: 'var(--moss)', fontWeight: 700 }}>正解</span></>
              ) : (
                <><IconAlert size={13} style={{ color: 'var(--shu)' }} /><span className="tiny" style={{ color: 'var(--shu)', fontWeight: 700 }}>不正解</span></>
              )}
            </div>
            <p className="tiny muted" style={{ lineHeight: 1.75 }}>{q.explanation}</p>
          </div>
        )}

        <button
          className="btn btn-primary btn-lg btn-block mt-16 focusable"
          onClick={next}
          disabled={!revealed}
          style={{ marginTop: 16 }}
        >
          {idx + 1 >= questions.length ? '結果を見る' : '次の問題'}
          <IconArrowRight size={15} />
        </button>
      </Card>
    </div>
  )
}

/* ================================================================== */
/* Audio player (Web Speech API)                                       */
/* ================================================================== */

function AudioPlayer({ script }: { script: string }) {
  const [playing, setPlaying] = useState(false)
  const [supported, setSupported] = useState(true)
  const uttRef = useRef<SpeechSynthesisUtterance | null>(null)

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
    uttRef.current = u
    synth.cancel()
    synth.speak(u)
    setPlaying(true)
  }

  return (
    <Card className="mt-16" style={{ background: 'var(--ai-soft)', borderColor: '#cdd8e6' }}>
      <div className="row gap-12">
        <button
          className="focusable"
          onClick={toggle}
          aria-label={playing ? '停止' : '音声を再生'}
          style={{
            width: 44, height: 44, borderRadius: 13, flexShrink: 0,
            background: 'var(--ai)', color: '#fff', display: 'grid', placeItems: 'center',
            boxShadow: '0 4px 12px rgba(43,62,92,0.24)',
          }}
        >
          {playing ? <IconPause size={18} /> : <IconPlay size={18} />}
        </button>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="row gap-6">
            <IconHeadphone size={13} style={{ color: 'var(--ai)' }} />
            <span className="tiny" style={{ fontWeight: 700, color: 'var(--ai)' }}>リスニング音声</span>
          </div>
          <div className="tiny muted mt-8" style={{ marginTop: 3 }}>
            {supported ? 'タップで再生（英語音声・0.92倍速）' : 'この環境では音声再生に対応していません'}
          </div>
        </div>
      </div>
      {playing && (
        <p className="tiny mt-12" style={{ marginTop: 10, lineHeight: 1.8, color: 'var(--ink-2)', fontStyle: 'italic', opacity: 0.85 }}>
          {script.split('\n').map((l, i) => <span key={i}>{l}<br /></span>)}
        </p>
      )}
    </Card>
  )
}

/* ================================================================== */
/* Writing                                                             */
/* ================================================================== */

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
    { label: '語数 80〜100語', ok: inRange, note: `${words}語` },
    { label: '文頭は大文字', ok: sentences.length > 0 && !sentences.some((s) => /^[a-z]/.test(s.trim())), note: '' },
    { label: '終端に . がある', ok: /[.!?]\s*$/.test(text.trim()), note: '' },
    { label: '理由が2つ書かれている', ok: /first|second|firstly|secondly|one reason|another/i.test(text), note: '' },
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
      <Card className="center" style={{ padding: '28px 20px' }}>
        <div style={{ width: 54, height: 54, borderRadius: 16, background: 'var(--moss-soft)', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
          <IconCheck size={26} style={{ color: 'var(--moss)' }} />
        </div>
        <h2 style={{ fontSize: 18 }}>講師へ提出しました</h2>
        <p className="small muted mt-8" style={{ lineHeight: 1.7 }}>
          {result.wordCount}語。添削後にここへ返却されます。返却時は通知が届きます。
        </p>
        {result.warnings.length > 0 && (
          <div className="card card-paper mt-16" style={{ padding: 13, textAlign: 'left' }}>
            <Label>形式チェック</Label>
            {result.warnings.map((w) => (
              <div key={w} className="row gap-6" style={{ padding: '3px 0' }}>
                <IconAlert size={12} style={{ color: 'var(--amber)' }} />
                <span className="tiny muted">{w}</span>
              </div>
            ))}
          </div>
        )}
        <div className="row gap-8 mt-20">
          <button className="btn btn-ghost grow focusable" onClick={() => { setResult(null); setText('') }}>
            もう一度書く
          </button>
          <button className="btn btn-ink grow focusable" onClick={() => go('approvals')}>
            添削を見る
          </button>
        </div>
      </Card>
    )
  }

  return (
    <div>
      <Card style={{ background: 'var(--ink)', borderColor: 'var(--ink)', color: '#fff' }}>
        <div className="card-label" style={{ color: 'rgba(255,255,255,.6)' }}>Writing task</div>
        <p style={{ fontSize: 14.5, lineHeight: 1.8, fontWeight: 500 }}>{prompt}</p>
        <div className="row gap-6 mt-12" style={{ marginTop: 12 }}>
          <span className="badge" style={{ background: 'rgba(255,255,255,.14)', color: '#fff' }}>80〜100語</span>
          <span className="badge" style={{ background: 'rgba(255,255,255,.14)', color: '#fff' }}>理由2つ</span>
          <span className="badge" style={{ background: 'rgba(255,255,255,.14)', color: '#fff' }}>目安15分</span>
        </div>
      </Card>

      <Card className="mt-16">
        <div className="row gap-8 mb-12" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <Label>あなたの解答</Label>
          <span
            className="num"
            style={{ fontSize: 13, fontWeight: 700, color: inRange ? 'var(--moss)' : words > 100 ? 'var(--shu)' : 'var(--ink-3)' }}
          >
            {words} 語
          </span>
        </div>
        <textarea
          className="textarea"
          style={{ minHeight: 230, fontFamily: 'var(--sans)', fontSize: 14.5, lineHeight: 2 }}
          placeholder="I agree with this idea. There are two reasons..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="row gap-6 wrap mt-12" style={{ marginTop: 10 }}>
          {checks.map((c) => (
            <span
              key={c.label}
              className="badge"
              style={{
                background: c.ok ? 'var(--moss-soft)' : 'var(--paper-2)',
                color: c.ok ? 'var(--moss)' : 'var(--ink-4)',
              }}
            >
              {c.ok ? <IconCheck size={10} /> : <span style={{ width: 5, height: 5, borderRadius: 3, background: 'currentColor' }} />}
              {c.label}
              {c.note && <span className="num" style={{ opacity: 0.65 }}> {c.note}</span>}
            </span>
          ))}
        </div>
      </Card>

      <button className="btn btn-primary btn-lg btn-block mt-16 focusable" onClick={submit} disabled={busy}>
        <IconPen size={16} />
        講師へ提出する
      </button>
      <p className="tiny faint center mt-12" style={{ lineHeight: 1.7 }}>
        提出後、講師が4観点（内容・構成・語彙・文法）で添削し、PDFでも返却できます。
      </p>
    </div>
  )
}

/* ================================================================== */
/* Speaking (S-CBT: 音読 → No.1〜4, MediaRecorder)                      */
/* ================================================================== */

type RecState = 'idle' | 'prep' | 'recording' | 'recorded'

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
  const [recState, setRecState] = useState<RecState>('idle')
  const [countdown, setCountdown] = useState(0)
  const [recordings, setRecordings] = useState<Record<string, { url: string; sec: number }>>({})
  const [micError, setMicError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const recRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)

  const item = questions[step]
  const total = questions.length
  const isReadingAloud = step === 0

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current)
    recRef.current?.state === 'recording' && recRef.current.stop()
  }, [])

  function beginPrep() {
    setMicError(null)
    setRecState('prep')
    const secs = isReadingAloud ? 20 : 30
    setCountdown(secs)
    let c = secs
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = window.setInterval(() => {
      c -= 1
      setCountdown(c)
      if (c <= 0) {
        window.clearInterval(timerRef.current!)
        timerRef.current = null
        setRecState('idle')
      }
    }, 1000)
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : ''
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      chunksRef.current = []
      const started = Date.now()
      rec.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data)
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mime || 'audio/webm' })
        const url = URL.createObjectURL(blob)
        const sec = Math.round((Date.now() - started) / 1000)
        setRecordings((prev) => ({ ...prev, [item.id]: { url, sec } }))
        setRecState('recorded')
        stream.getTracks().forEach((t) => t.stop())
      }
      rec.start()
      recRef.current = rec
      setRecState('recording')
    } catch {
      setMicError('マイクを使用できませんでした。ブラウザの設定で許可してください。')
      setRecState('idle')
    }
  }

  function stopRecording() {
    if (recRef.current && recRef.current.state === 'recording') recRef.current.stop()
  }

  function retry() {
    const prev = recordings[item.id]
    if (prev) URL.revokeObjectURL(prev.url)
    setRecordings((p) => {
      const n = { ...p }
      delete n[item.id]
      return n
    })
    setRecState('idle')
  }

  async function submitAll() {
    try {
      await api.addLog({
        studentId,
        minutes: Math.max(3, Math.round(Object.values(recordings).reduce((a, r) => a + r.sec, 0) / 60) + 5),
        unitCode: unit.code,
        content: `${unit.label}（S-CBT録音提出）`,
        memo: `録音${Object.keys(recordings).length}件`,
      })
      await onDone()
      setSubmitted(true)
      toast('録音を講師へ提出しました')
    } catch {
      toast('提出に失敗しました', 'error')
    }
  }

  if (submitted) {
    return (
      <Card className="center" style={{ padding: '28px 20px' }}>
        <div style={{ width: 54, height: 54, borderRadius: 16, background: 'var(--moss-soft)', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
          <IconMic size={24} style={{ color: 'var(--moss)' }} />
        </div>
        <h2 style={{ fontSize: 18 }}>録音を提出しました</h2>
        <p className="small muted mt-8" style={{ lineHeight: 1.7 }}>
          講師が聴いて、発音・流暢さ・内容のフィードバックを返します。
        </p>
        <button className="btn btn-ghost btn-block mt-20 focusable" onClick={() => { setSubmitted(false); setStep(0); setRecordings({}); setRecState('idle') }}>
          もう一度練習する
        </button>
      </Card>
    )
  }

  return (
    <div>
      {/* step tabs */}
      <div className="hscroll mb-16" style={{ gap: 6 }}>
        {questions.map((q, i) => {
          const hasRec = !!recordings[q.id]
          return (
            <button
              key={q.id}
              className={`chip${step === i ? ' on' : ''}`}
              onClick={() => { setStep(i); setRecState(recordings[q.id] ? 'recorded' : 'idle') }}
              style={{ display: 'flex', alignItems: 'center', gap: 5 }}
            >
              {i === 0 ? '音読' : `No.${i}`}
              {hasRec && <IconCheck size={11} />}
            </button>
          )
        })}
      </div>

      <Card>
        <div className="row gap-8 mb-12" style={{ justifyContent: 'space-between' }}>
          <Label>{isReadingAloud ? '音読（20秒準備 → 45秒）' : `質問 No.${step}`}</Label>
          <span className="tiny faint num">{step + 1} / {total}</span>
        </div>

        {item.passage && (
          <div className="card card-paper mb-12" style={{ padding: 14, background: 'var(--paper-2)' }}>
            <p className="small" style={{ lineHeight: 1.95 }}>{item.passage}</p>
          </div>
        )}

        <p style={{ fontSize: 14.5, lineHeight: 1.8, fontWeight: 500, marginTop: item.passage ? 12 : 0 }}>{item.prompt}</p>

        {micError && (
          <div className="card mt-16" style={{ background: 'var(--shu-soft)', borderColor: 'var(--shu)', padding: 12, marginTop: 12 }}>
            <div className="row gap-8"><IconAlert size={14} style={{ color: 'var(--shu)' }} /><span className="tiny" style={{ color: '#8c2a23' }}>{micError}</span></div>
          </div>
        )}

        {/* recorder */}
        <div className="mt-20" style={{ marginTop: 18 }}>
          {recState === 'prep' && (
            <div className="center card card-paper" style={{ padding: '22px 16px' }}>
              <div className="eyebrow mb-8">準備時間</div>
              <div className="num" style={{ fontSize: 44, fontWeight: 700, color: 'var(--ai)', lineHeight: 1 }}>
                {Math.max(0, countdown)}
              </div>
              <div className="tiny faint mt-8">秒後に録音を開始できます</div>
            </div>
          )}

          {recState === 'idle' && (
            <div className="stack gap-8">
              <button className="btn btn-ghost btn-block focusable" onClick={beginPrep}>
                <IconClock size={15} />
                準備タイマーを開始（{isReadingAloud ? 20 : 30}秒）
              </button>
              <button className="btn btn-primary btn-lg btn-block focusable" onClick={startRecording}>
                <IconMic size={17} />
                録音を開始
              </button>
            </div>
          )}

          {recState === 'recording' && (
            <button
              className="btn btn-block btn-lg focusable"
              style={{ background: 'var(--shu)', color: '#fff' }}
              onClick={stopRecording}
            >
              <span
                style={{
                  width: 11, height: 11, borderRadius: 3, background: '#fff',
                  animation: 'tokenPulse 1.4s ease-in-out infinite',
                }}
              />
              録音中… タップで停止
            </button>
          )}

          {recState === 'recorded' && recordings[item.id] && (
            <div className="card card-paper" style={{ padding: 13 }}>
              <div className="row gap-10">
                <div style={{ width: 32, height: 32, borderRadius: 9, background: 'var(--moss)', color: '#fff', display: 'grid', placeItems: 'center' }}>
                  <IconCheck size={16} />
                </div>
                <div className="grow">
                  <div className="small" style={{ fontWeight: 600 }}>録音済み（{recordings[item.id].sec}秒）</div>
                  <audio controls src={recordings[item.id].url} style={{ width: '100%', height: 32, marginTop: 6 }} />
                </div>
              </div>
              <button className="btn btn-quiet btn-sm mt-8" onClick={retry} style={{ marginTop: 8 }}>
                録り直す
              </button>
            </div>
          )}
        </div>

        <div className="row gap-8 mt-20" style={{ marginTop: 18 }}>
          <button className="btn btn-ghost focusable" disabled={step === 0} onClick={() => { setStep(step - 1); setRecState(recordings[questions[step - 1].id] ? 'recorded' : 'idle') }}>
            <IconArrowLeft size={14} />
            前へ
          </button>
          <div className="grow" />
          {step + 1 < total ? (
            <button className="btn btn-ink focusable" onClick={() => { setStep(step + 1); setRecState(recordings[questions[step + 1].id] ? 'recorded' : 'idle') }}>
              次へ
              <IconArrowRight size={14} />
            </button>
          ) : (
            <button
              className="btn btn-primary focusable"
              onClick={submitAll}
              disabled={Object.keys(recordings).length === 0}
            >
              講師へ提出
            </button>
          )}
        </div>
      </Card>

      <p className="tiny faint center mt-16" style={{ lineHeight: 1.7 }}>
        本番（S-CBT）と同じ流れです。音声はこの端末内でのみ再生され、提出した録音は講師だけが聴けます。
      </p>
    </div>
  )
}
