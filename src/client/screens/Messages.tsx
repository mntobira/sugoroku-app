import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, useData } from '../lib/store'
import type { GoFn } from '../lib/nav'
import { api } from '../lib/api'
import { Card, Label, Avatar, Badge, Sheet, useToast, Empty, SectionHead } from '../lib/ui'
import {
  IconChat, IconSend, IconArrowLeft, IconSearch, IconChevron, IconAlert, IconCheck,
} from '../lib/icons'
import { hhmm, relativeTime } from '../lib/format'

const TEACHER_ID = 'u_nishiyama'

export function MessagesScreen({
  go, threadWith, setThreadWith,
}: {
  go: GoFn
  threadWith: string | null
  setThreadWith: (t: string | null) => void
}) {
  const { role, me, studentId, refresh } = useStore()
  const data = useData()
  const toast = useToast()
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [templates, setTemplates] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const isTeacher = role === 'teacher'

  /** 講師: 各生徒とのスレッド / 生徒: 自分と講師のスレッド */
  const threads = useMemo(() => {
    const byKey = new Map<string, { key: string; partnerId: string; partnerName: string; tone: string; grade?: string; last: any; unread: number }>()
    for (const m of data.messages) {
      if (!m.thread_key) continue
      const isMine = isTeacher ? m.from_id === TEACHER_ID || m.to_id === TEACHER_ID : m.from_id === studentId || m.to_id === studentId
      if (!isMine) continue
      const partnerId = isTeacher ? (m.from_id === TEACHER_ID ? m.to_id : m.from_id) : (m.from_id === studentId ? m.to_id : m.from_id)
      if (isTeacher && partnerId === TEACHER_ID) continue
      if (!isTeacher && partnerId !== TEACHER_ID) continue
      const existing = byKey.get(m.thread_key)
      const partner = data.students.find((s) => s.id === partnerId)
      const unreadInc = isTeacher
        ? m.to_id === TEACHER_ID && !m.read_at ? 1 : 0
        : m.to_id === studentId && !m.read_at ? 1 : 0
      if (!existing) {
        byKey.set(m.thread_key, {
          key: m.thread_key,
          partnerId,
          partnerName: partner?.rosterName ?? '講師',
          tone: partner?.tone ?? '#12100E',
          grade: partner?.grade,
          last: m,
          unread: unreadInc,
        })
      } else {
        if (m.created_at > existing.last.created_at) existing.last = m
        existing.unread += unreadInc
      }
    }
    // 講師：まだやり取りのない生徒も一覧に出す
    if (isTeacher) {
      for (const s of data.students) {
        if (s.id === TEACHER_ID) continue
        const key = `dm_${s.id}_${TEACHER_ID}`
        if (!byKey.has(key)) {
          byKey.set(key, {
            key, partnerId: s.id, partnerName: s.rosterName, tone: s.tone, grade: s.grade,
            last: null, unread: 0,
          })
        }
      }
    }
    return [...byKey.values()].sort((a, b) => (b.last?.created_at ?? 0) - (a.last?.created_at ?? 0))
  }, [data.messages, data.students, isTeacher, studentId])

  const activeThread = threads.find((t) => t.key === threadWith) ?? null

  const messages = useMemo(
    () => (threadWith ? data.messages.filter((m) => m.thread_key === threadWith) : []),
    [data.messages, threadWith],
  )

  useEffect(() => {
    if (threadWith && activeThread?.unread) {
      void api.markRead(threadWith, isTeacher ? TEACHER_ID : studentId).then(() => refresh())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadWith])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages.length, threadWith])

  async function send(body?: string) {
    const text = (body ?? draft).trim()
    if (!text || !activeThread) return
    setBusy(true)
    try {
      await api.sendMessage({
        threadKey: activeThread.key,
        fromId: isTeacher ? TEACHER_ID : studentId,
        toId: activeThread.partnerId,
        body: text,
      })
      setDraft('')
      setTemplates(false)
      await refresh()
    } catch {
      toast('送信に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  const quickReplies = isTeacher
    ? [
        '今日は10問だけ、18分でやってみましょう。',
        'その調子です。1マス進めば十分。',
        '明日の21:30までに1マスだけ進めておいてください。',
        '提出ありがとう。添削して返します。',
      ]
    : [
        '了解しました。帰ってからやります。',
        '今日は部活が長引いたので、明日の朝やります。',
        'この問題が難しかったので、解説を見てもいいですか？',
        '録音を提出しました。聞いてもらえますか？',
      ]

  return (
    <div className="fade-in">
      <div className="split-even" style={{ alignItems: 'stretch' }}>
        {/* ---------- thread list ---------- */}
        <div style={{ display: threadWith ? undefined : 'block' }} className={threadWith ? 'hide-on-thread' : ''}>
          <div className="row gap-8 mb-12">
            <div className="grow" style={{ position: 'relative' }}>
              <IconSearch size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', opacity: 0.4 }} />
              <input
                className="input"
                style={{ paddingLeft: 34 }}
                placeholder={isTeacher ? '生徒名で検索' : 'メッセージを検索'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="検索"
              />
            </div>
          </div>

          <Card className="card-flush">
            <div className="list">
              {threads
                .filter((t) => !search || t.partnerName.includes(search))
                .map((t) => (
                  <button
                    key={t.key}
                    className="list-row press focusable"
                    style={{ padding: '13px 15px' }}
                    onClick={() => setThreadWith(t.key)}
                  >
                    <Avatar name={t.partnerName} tone={t.tone} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row gap-6">
                        <span className="serif" style={{ fontSize: 13.5, fontWeight: 600 }}>{t.partnerName}</span>
                        {t.grade && <span className="tiny faint">{t.grade}</span>}
                        <span className="tiny faint" style={{ marginLeft: 'auto' }}>{t.last ? relativeTime(t.last.created_at) : ''}</span>
                      </div>
                      <div className="row gap-6" style={{ marginTop: 2 }}>
                        <span className="tiny muted clamp-2" style={{ lineHeight: 1.5 }}>
                          {t.last ? `${t.last.from_id === (isTeacher ? TEACHER_ID : studentId) ? 'あなた: ' : ''}${t.last.body}` : 'まだメッセージはありません'}
                        </span>
                      </div>
                    </div>
                    {t.unread > 0 && (
                      <span className="badge badge-danger" style={{ padding: '1px 7px' }}>{t.unread}</span>
                    )}
                  </button>
                ))}
              {threads.length === 0 && <Empty icon={<IconChat size={22} />} title="スレッドがありません" />}
            </div>
          </Card>
        </div>

        {/* ---------- chat pane ---------- */}
        <div className={threadWith ? '' : 'hide-chat'}>
          {activeThread ? (
            <Card style={{ padding: 0, display: 'flex', flexDirection: 'column', height: 'min(74vh, 640px)' }}>
              <div
                className="row gap-10"
                style={{ padding: '12px 14px', borderBottom: '1px solid var(--line)', flexShrink: 0 }}
              >
                <button className="btn-quiet show-on-thread" onClick={() => setThreadWith(null)} aria-label="戻る" style={{ padding: 4 }}>
                  <IconArrowLeft size={18} />
                </button>
                <Avatar name={activeThread.partnerName} tone={activeThread.tone} size="sm" />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="serif" style={{ fontSize: 13.5, fontWeight: 600 }}>{activeThread.partnerName}</div>
                  <div className="tiny faint">
                    {isTeacher ? `${activeThread.grade ?? ''} ・ すごろく英検クラス` : 'すごろく英検クラス 講師'}
                  </div>
                </div>
                {isTeacher && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => go('detail', { student: activeThread.partnerId })}
                  >
                    カルテ
                    <IconChevron size={12} />
                  </button>
                )}
              </div>

              <div className="chat-scroll grow" ref={scrollRef} style={{ overflowY: 'auto', padding: '14px 14px 4px' }}>
                {messages.length === 0 && (
                  <Empty title="まだメッセージはありません" hint={isTeacher ? '最初の声かけを送ってみましょう。' : '先生に質問してみましょう。'} />
                )}
                {messages.map((m) => {
                  const mine = m.from_id === (isTeacher ? TEACHER_ID : studentId)
                  return (
                    <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: mine ? 'flex-end' : 'flex-start' }}>
                      <div className={`bubble ${mine ? 'me' : 'them'}${mine && isTeacher ? ' teacher' : ''}`}>
                        {m.body}
                      </div>
                      <div className="bubble-time">{hhmm(m.created_at)}{mine && m.read_at ? ' ・既読' : ''}</div>
                    </div>
                  )
                })}
              </div>

              <div style={{ padding: '0 14px 12px', flexShrink: 0 }}>
                <div className="composer" style={{ position: 'static', background: 'transparent', backdropFilter: 'none', paddingTop: 8 }}>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setTemplates(true)}
                    aria-label="定型文"
                    style={{ padding: '10px 11px' }}
                  >
                    <IconChat size={15} />
                  </button>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 44, maxHeight: 120, padding: '11px 13px' }}
                    placeholder="メッセージを入力"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault()
                        void send()
                      }
                    }}
                  />
                  <button
                    className="btn btn-primary"
                    onClick={() => send()}
                    disabled={busy || !draft.trim()}
                    aria-label="送信"
                    style={{ padding: '11px 14px' }}
                  >
                    <IconSend size={16} />
                  </button>
                </div>
              </div>
            </Card>
          ) : (
            <Card style={{ height: 'min(74vh, 640px)', display: 'grid', placeItems: 'center', background: 'var(--paper-2)' }}>
              <div className="center">
                <IconChat size={30} style={{ opacity: 0.3, marginBottom: 10 }} />
                <div className="small muted">スレッドを選択してください</div>
                <div className="tiny faint mt-8">{isTeacher ? '生徒を選ぶと個別のやり取りができます' : '担当の先生とのやり取りができます'}</div>
              </div>
            </Card>
          )}
        </div>
      </div>

      <Sheet open={templates} onClose={() => setTemplates(false)} title="定型文" subtitle="タップして送信します。">
        <div className="stack gap-8">
          {quickReplies.map((q) => (
            <button
              key={q}
              className="card card-hover focusable"
              style={{ textAlign: 'left', padding: 13, fontSize: 13.5, lineHeight: 1.7 }}
              onClick={() => send(q)}
            >
              {q}
            </button>
          ))}
        </div>
      </Sheet>

      <style>{`
        @media (min-width: 760px) {
          .hide-on-thread { display: block !important; }
          .hide-chat { display: block !important; }
          .show-on-thread { display: none !important; }
        }
        @media (max-width: 759px) {
          .hide-on-thread { display: ${threadWith ? 'none' : 'block'} !important; }
          .hide-chat { display: ${threadWith ? 'block' : 'none'} !important; }
          .show-on-thread { display: inline-flex !important; }
        }
      `}</style>
    </div>
  )
}
