import React, { useState } from 'react'
import { useStore, useData } from '../lib/store'
import type { GoFn } from '../lib/nav'
import { api } from '../lib/api'
import { Card, Badge, Sheet, useToast, Empty } from '../lib/ui'
import { IconBell, IconPlus, IconStar, IconCheck, IconChat } from '../lib/icons'
import { relativeTime } from '../lib/format'

export function AnnouncementsScreen({ go }: { go: GoFn }) {
  const { role, currentTeacher, refresh } = useStore()
  const data = useData()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [pinned, setPinned] = useState(false)
  const [busy, setBusy] = useState(false)

  const isTeacher = role === 'teacher'

  async function post() {
    if (!title.trim() || !body.trim()) return
    setBusy(true)
    try {
      await api.announce({
        title: title.trim(),
        body: body.trim(),
        author: currentTeacher?.roster_name ?? '担当講師',
        pinned,
      })
      await refresh()
      toast('お知らせを投稿しました')
      setOpen(false)
      setTitle('')
      setBody('')
      setPinned(false)
    } catch {
      toast('投稿に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fade-in">
      <div className="row gap-12 mb-10" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 18 }}>クラスお知らせ</h1>
          <p className="tiny muted">担当講師からの連絡・配布アナウンス</p>
        </div>
        {isTeacher && (
          <button className="btn btn-primary btn-sm focusable" onClick={() => setOpen(true)}>
            <IconPlus size={14} /> 新規お知らせ投稿
          </button>
        )}
      </div>

      {data.announcements.length === 0 ? (
        <Empty icon={<IconBell size={24} />} title="まだお知らせはありません" />
      ) : (
        <div className="grid grid-2">
          {data.announcements.map((a) => (
            <Card key={a.id} className="card-hover">
              <div className="row gap-6 mb-6">
                {!!a.pinned && <Badge tone="danger"><IconStar size={10} /> 重要ピン留め</Badge>}
                <span className="tiny faint" style={{ marginLeft: 'auto' }}>{relativeTime(a.created_at)}</span>
              </div>
              <h3 style={{ fontSize: 14.5, lineHeight: 1.45 }}>{a.title}</h3>
              <p className="small muted mt-6" style={{ lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{a.body}</p>
              <div className="row gap-8 mt-10" style={{ paddingTop: 8, borderTop: '1px solid var(--line)' }}>
                <span className="tiny faint">投稿者: {a.author}</span>
                {!isTeacher && (
                  <button className="btn-quiet" style={{ marginLeft: 'auto', fontSize: 11 }} onClick={() => go('messages')}>
                    <IconChat size={12} /> 講師へ質問する
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="お知らせを投稿"
        subtitle={`投稿者: ${currentTeacher?.roster_name ?? '担当講師'}`}
        footer={
          <button className="btn btn-primary btn-block" onClick={post} disabled={busy || !title.trim() || !body.trim()}>
            <IconCheck size={14} /> 投稿する
          </button>
        }
      >
        <div className="stack gap-10">
          <div className="field">
            <label htmlFor="an-title">タイトル</label>
            <input id="an-title" className="input" placeholder="例）今週の宿題について" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="an-body">本文</label>
            <textarea id="an-body" className="textarea" style={{ minHeight: 110 }} placeholder="連絡内容を入力" value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          <button type="button" className="row gap-8" onClick={() => setPinned((v) => !v)}>
            <span
              style={{
                width: 18, height: 18, borderRadius: 5,
                border: `1.5px solid ${pinned ? 'var(--shu)' : 'var(--line-strong)'}`,
                background: pinned ? 'var(--shu)' : 'transparent',
                display: 'grid', placeItems: 'center', color: '#fff',
              }}
            >
              {pinned && <IconCheck size={11} />}
            </span>
            <span className="small">重要として上部に固定する</span>
          </button>
        </div>
      </Sheet>
    </div>
  )
}
