import React, { useEffect, useMemo, useState } from 'react'
import { useStore } from './store'
import { api } from './api'
import type { GoFn, View } from './nav'

export function ActiveStudyTimerPill() {
  const { studentId } = useStore()
  const [running, setRunning] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [lastActivity, setLastActivity] = useState(Date.now())

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      if (Date.now() - lastActivity > 60_000) {
        setRunning(false)
        return
      }
      setSeconds((s) => s + 1)
    }, 1000)
    return () => window.clearInterval(id)
  }, [running, lastActivity])

  useEffect(() => {
    const touch = () => setLastActivity(Date.now())
    window.addEventListener('pointerdown', touch)
    window.addEventListener('keydown', touch)
    return () => {
      window.removeEventListener('pointerdown', touch)
      window.removeEventListener('keydown', touch)
    }
  }, [])

  const toggle = async () => {
    if (running) {
      const minutes = Math.max(1, Math.round(seconds / 60))
      await api.addLog({ studentId, minutes, skill: 'vocab', content: 'ライブ計測' }).catch(() => {})
      setSeconds(0)
    }
    setRunning((v) => !v)
    setLastActivity(Date.now())
  }

  return (
    <button className="btn btn-ghost btn-sm focusable" onClick={() => void toggle()} title="1分無操作で自動停止">
      <span aria-hidden="true" style={{ color: running ? 'var(--vermillion)' : 'var(--muted)' }}>●</span>
      <span className="tiny num">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
    </button>
  )
}

type Props = { open: boolean; setOpen: (open: boolean) => void; go: GoFn }

export function CommandPalette({ open, setOpen, go }: Props) {
  const { role, setAccountModalOpen } = useStore()
  const [query, setQuery] = useState('')
  const items = useMemo(() => {
    const base: Array<{ label: string; hint: string; action: () => void }> = [
      { label: 'ホーム', hint: '生徒ダッシュボード', action: () => go('home') },
      { label: 'すごろく盤面', hint: '進捗を確認', action: () => go('board') },
      { label: '演習', hint: '5技能の問題へ', action: () => go('practice') },
      { label: 'アカウント切替', hint: 'プロフィール管理', action: () => setAccountModalOpen(true) },
    ]
    if (role === 'teacher') base.push(
      { label: '教室ダッシュボード', hint: 'クラス全体', action: () => go('classroom') },
      { label: '承認・添削', hint: '提出物を確認', action: () => go('approvals') },
    )
    return base.filter((x) => !query || `${x.label} ${x.hint}`.toLowerCase().includes(query.toLowerCase())).slice(0, 10)
  }, [go, query, role, setAccountModalOpen])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(true) }
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setOpen])

  if (!open) return null
  return (
    <div className="modal-backdrop" onMouseDown={() => setOpen(false)}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="コマンドパレット">
        <input autoFocus className="input" placeholder="画面・生徒・単元を検索…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="stack gap-2" style={{ marginTop: 12 }}>
          {items.map((item) => <button key={`${item.label}-${item.hint}`} className="btn btn-ghost row between" onClick={() => { item.action(); setOpen(false); setQuery('') }}><span>{item.label}</span><span className="tiny muted">{item.hint}</span></button>)}
          {!items.length && <div className="muted small">該当する項目がありません</div>}
        </div>
      </div>
    </div>
  )
}
