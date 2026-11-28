import React, { useState } from 'react'
import { useStore, useData } from '../lib/store'
import type { GoFn } from '../lib/nav'
import { api } from '../lib/api'
import { Card, Label, Badge, Sheet, useToast, Empty, SectionHead } from '../lib/ui'
import { IconBell, IconPlus, IconStar, IconCheck, IconChat } from '../lib/icons'
import { relativeTime, mdw } from '../lib/format'

export function AnnouncementsScreen({ go }: { go: GoFn }) {
  const { role, refresh } = useStore()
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
      await api.announce({ title: title.trim(), body: body.trim(), author: '西山', pinned })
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
      <div className="row gap-12 mb-16">
        <div className="grow">
          <div className="eyebrow" style={{ marginBottom: 4 }}>From your teacher</div>
          <h1 style={{ fontSize: 22 }}>お知らせ</h1>
          <p className="tiny faint" style={{ marginTop: 4 }}>
            {isTeacher ? '生徒全員に届きます。' : '担当の先生からの連絡です。'}
          </p>
        </div>
        {isTeacher && (
          <button className="btn btn-primary focusable" onClick={() => setOpen(true)}>
            <IconPlus size={15} />
            投稿
          </button>
        )}
      </div>

      {data.announcements.length === 0 ? (
        <Empty icon={<IconBell size={26} />} title="まだお知らせはありません" hint="先生からの連絡がここに表示されます。" />
      ) : (
        <div className="stack gap-12">
          {data.announcements.map((a) => (
            <Card key={a.id} className="card-hover" style={{ padding: '18px 18px 16px' }}>
              <div className="row gap-8 mb-12" style={{ alignItems: 'center', marginBottom: 8 }}>
                {!!a.pinned && (
                  <Badge tone="danger"><IconStar size={10} /> 重要</Badge>
                )}
                <span className="tiny faint" style={{ marginLeft: 'auto' }}>{relativeTime(a.created_at)}</span>
              </div>
              <h3 style={{ fontSize: 16, lineHeight: 1.55 }}>{a.title}</h3>
              <p className="small muted" style={{ marginTop: 8, lineHeight: 1.9, whiteSpace: 'pre-wrap' }}>{a.body}</p>
              <div className="row gap-8 mt-16" style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
                <span className="tiny faint">by {a.author}</span>
                {!isTeacher && (
                  <button
                    className="btn btn-quiet btn-sm"
                    style={{ marginLeft: 'auto' }}
                    onClick={() => go('messages')}
                  >
                    <IconChat size={13} />
                    質問する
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
        subtitle="クラスの全生徒に届きます。"
        footer={
          <button className="btn btn-primary btn-block focusable" onClick={post} disabled={busy || !title.trim() || !body.trim()}>
            <IconCheck size={15} />
            投稿する
          </button>
        }
      >
        <div className="stack gap-16">
          <div className="field">
            <label htmlFor="an-title">タイトル</label>
            <input id="an-title" className="input" placeholder="例）今週の宿題について" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="an-body">本文</label>
            <textarea id="an-body" className="textarea" style={{ minHeight: 150 }} placeholder="連絡内容を入力" value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          <button className="row gap-10 focusable" style={{ padding: '4px 0' }} onClick={() => setPinned((v) => !v)}>
            <span
              style={{
                width: 20, height: 20, borderRadius: 6, flexShrink: 0,
                border: `1.5px solid ${pinned ? 'var(--shu)' : 'var(--line-strong)'}`,
                background: pinned ? 'var(--shu)' : 'transparent',
                display: 'grid', placeItems: 'center', color: '#fff',
              }}
            >
              {pinned && <IconCheck size={12} />}
            </span>
            <span className="small">重要として上部に固定する</span>
          </button>
        </div>
      </Sheet>
    </div>
  )
}
