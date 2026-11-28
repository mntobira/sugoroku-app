import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, useData } from '../lib/store'
import type { GoFn } from '../lib/nav'
import { api } from '../lib/api'
import { Card, Avatar, Sheet, useToast, Empty } from '../lib/ui'
import {
  IconChat, IconSend, IconArrowLeft, IconSearch, IconChevron,
} from '../lib/icons'
import { hhmm, relativeTime } from '../lib/format'

export function MessagesScreen({
  go, threadWith, setThreadWith,
}: {
  go: GoFn
  threadWith: string | null
  setThreadWith: (t: string | null) => void
}) {
  const { role, studentId, currentTeacher, refresh } = useStore()
  const data = useData()
  const toast = useToast()
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [templates, setTemplates] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const isTeacher = role === 'teacher'
  const activeTeacherId = currentTeacher?.id ?? 'u_nishiyama'

  const threads = useMemo(() => {
    const byKey = new Map<string, { key: string; partnerId: string; partnerName: string; tone: string; grade?: string; last: any; unread: number }>()
    for (const m of data.messages) {
      if (!m.thread_key) continue
      const isMine = isTeacher
        ? m.from_id === activeTeacherId || m.to_id === activeTeacherId
        : m.from_id === studentId || m.to_id === studentId
      if (!isMine) continue
      const partnerId = isTeacher
        ? (m.from_id === activeTeacherId ? m.to_id : m.from_id)
        : (m.from_id === studentId ? m.to_id : m.from_id)
      if (isTeacher && partnerId === activeTeacherId) continue
      const existing = byKey.get(m.thread_key)
      const partnerStudent = data.students.find((s) => s.id === partnerId)
      const partnerTeacher = data.teachers.find((t) => t.id === partnerId)
      const partnerName = partnerStudent?.rosterName ?? partnerTeacher?.roster_name ?? '担当講師'
      const tone = partnerStudent?.tone ?? partnerTeacher?.avatar_tone ?? '#1B1917'
      const unreadInc = isTeacher
        ? m.to_id === activeTeacherId && !m.read_at ? 1 : 0
        : m.to_id === studentId && !m.read_at ? 1 : 0
      if (!existing) {
        byKey.set(m.thread_key, {
          key: m.thread_key,
          partnerId,
          partnerName,
          tone,
          grade: partnerStudent?.grade,
          last: m,
          unread: unreadInc,
        })
      } else {
        if (m.created_at > existing.last.created_at) existing.last = m
        existing.unread += unreadInc
      }
    }

    if (isTeacher) {
      for (const s of data.students) {
        const key = `dm_${s.id}_${activeTeacherId}`
        if (!byKey.has(key)) {
          byKey.set(key, {
            key, partnerId: s.id, partnerName: s.rosterName, tone: s.tone, grade: s.grade,
            last: null, unread: 0,
          })
        }
      }
    } else {
      for (const t of data.teachers) {
        const key = `dm_${studentId}_${t.id}`
        if (!byKey.has(key)) {
          byKey.set(key, {
            key, partnerId: t.id, partnerName: t.roster_name, tone: t.avatar_tone,
            last: null, unread: 0,
          })
        }
      }
    }
    return [...byKey.values()].sort((a, b) => (b.last?.created_at ?? 0) - (a.last?.created_at ?? 0))
  }, [data.messages, data.students, data.teachers, isTeacher, studentId, activeTeacherId])

  const activeThread = threads.find((t) => t.key === threadWith) ?? threads[0] ?? null

  const messages = useMemo(
    () => (activeThread ? data.messages.filter((m) => m.thread_key === activeThread.key) : []),
    [data.messages, activeThread],
  )

  useEffect(() => {
    if (activeThread && activeThread.unread > 0) {
      void api.markRead(activeThread.key, isTeacher ? activeTeacherId : studentId).then(() => refresh())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeThread?.key])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages.length, activeThread?.key])

  async function send(body?: string) {
    const text = (body ?? draft).trim()
    if (!text || !activeThread) return
    setBusy(true)
    try {
      await api.sendMessage({
        threadKey: activeThread.key,
        fromId: isTeacher ? activeTeacherId : studentId,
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
      <div className="master-detail">
        {/* 左：スレッド一覧 */}
        <Card className="card-flush">
          <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--line)' }}>
            <div style={{ position: 'relative' }}>
              <IconSearch size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', opacity: 0.45 }} />
              <input
                className="input"
                style={{ paddingLeft: 30, paddingTop: 6, paddingBottom: 6 }}
                placeholder={isTeacher ? '生徒を検索...' : '講師を検索...'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="list pane-scroll">
            {threads
              .filter((t) => !search || t.partnerName.includes(search))
              .map((t) => {
                const isSel = activeThread?.key === t.key
                return (
                  <button
                    key={t.key}
                    className={`list-row focusable${isSel ? ' is-active' : ''}`}
                    onClick={() => setThreadWith(t.key)}
                  >
                    <Avatar name={t.partnerName} tone={t.tone} size="sm" />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row gap-6">
                        <span className="serif" style={{ fontSize: 13, fontWeight: 700 }}>{t.partnerName}</span>
                        {t.grade && <span className="tiny faint">{t.grade}</span>}
                        <span className="tiny faint" style={{ marginLeft: 'auto' }}>{t.last ? relativeTime(t.last.created_at) : ''}</span>
                      </div>
                      <div className="tiny muted clamp-1">
                        {t.last ? t.last.body : 'メッセージを開始'}
                      </div>
                    </div>
                    {t.unread > 0 && <span className="badge badge-danger">{t.unread}</span>}
                  </button>
                )
              })}
          </div>
        </Card>

        {/* 右：チャットパネル */}
        <Card style={{ padding: 0, display: 'flex', flexDirection: 'column', height: 'min(74vh, 560px)' }}>
          {activeThread ? (
            <>
              <div className="row gap-8" style={{ padding: '10px 14px', borderBottom: '1px solid var(--line)' }}>
                <button className="btn-quiet show-mobile-only" onClick={() => setThreadWith(null)} aria-label="戻る">
                  <IconArrowLeft size={16} />
                </button>
                <Avatar name={activeThread.partnerName} tone={activeThread.tone} size="sm" />
                <div className="grow">
                  <div className="serif" style={{ fontSize: 13.5, fontWeight: 700 }}>{activeThread.partnerName}</div>
                  <div className="tiny faint">
                    {isTeacher ? `${activeThread.grade ?? ''} ・ すごろく英検クラス` : 'すごろく英検クラス 担当講師'}
                  </div>
                </div>
                {isTeacher && (
                  <button className="btn btn-ghost btn-sm" onClick={() => go('detail', { student: activeThread.partnerId })}>
                    カルテ <IconChevron size={11} />
                  </button>
                )}
              </div>

              <div className="chat-scroll grow" ref={scrollRef} style={{ overflowY: 'auto', padding: '12px 14px 6px' }}>
                {messages.length === 0 && (
                  <Empty title="まだメッセージはありません" hint="下の定型文や入力欄から送信できます" />
                )}
                {messages.map((m) => {
                  const mine = m.from_id === (isTeacher ? activeTeacherId : studentId)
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

              <div style={{ padding: '8px 12px 10px', borderTop: '1px solid var(--line)', display: 'flex', gap: 6, alignItems: 'center' }}>
                <button className="btn btn-ghost btn-sm" onClick={() => setTemplates(true)} title="定型文">
                  <IconChat size={14} /> 定型
                </button>
                <input
                  className="input grow"
                  placeholder="メッセージを入力（Enterで送信）"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      void send()
                    }
                  }}
                />
                <button className="btn btn-primary btn-sm" onClick={() => send()} disabled={busy || !draft.trim()} style={{ padding: '8px 12px' }}>
                  <IconSend size={14} />
                </button>
              </div>
            </>
          ) : (
            <div style={{ display: 'grid', placeItems: 'center', flex: 1 }}>
              <Empty title="スレッドを選択してください" />
            </div>
          )}
        </Card>
      </div>

      <Sheet open={templates} onClose={() => setTemplates(false)} title="ワンタップ定型文">
        <div className="stack gap-6">
          {quickReplies.map((q) => (
            <button key={q} className="card card-hover focusable" style={{ textAlign: 'left', padding: '10px 12px' }} onClick={() => send(q)}>
              {q}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
