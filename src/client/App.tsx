import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { StoreProvider, useStore, useData, type Role } from './lib/store'
import { ToastProvider, Avatar, useMediaQuery } from './lib/ui'
import {
  IconHome, IconBoard, IconPen, IconUsers, IconBell, IconChat, IconBook,
  IconSwitch, IconTarget, IconGrid, IconDoc, IconAlert,
} from './lib/icons'
import { StudentHome } from './screens/student/Home'
import { BoardScreen } from './screens/student/Board'
import { RecordScreen } from './screens/student/Record'
import { PracticeScreen } from './screens/student/Practice'
import { MessagesScreen } from './screens/Messages'
import { ClassroomScreen } from './screens/teacher/Classroom'
import { ApprovalsScreen } from './screens/teacher/Approvals'
import { StudentDetailScreen } from './screens/teacher/StudentDetail'
import { DispatchScreen } from './screens/teacher/Dispatch'
import { MaterialsScreen } from './screens/teacher/Materials'
import { AnnouncementsScreen } from './screens/Announcements'

import type { View, GoFn } from './lib/nav'

type NavDef = {
  key: View
  label: string
  short: string
  icon: React.ReactNode
  badge?: number
}

function navFor(role: Role, counts: ReturnType<typeof useCounts>): { primary: NavDef[]; secondary: NavDef[] } {
  if (role === 'student') {
    return {
      primary: [
        { key: 'home', label: 'ホーム', short: 'ホーム', icon: <IconHome /> },
        { key: 'board', label: 'すごろく盤面', short: '盤面', icon: <IconBoard /> },
        { key: 'record', label: '学習を記録', short: '記録', icon: <IconPen /> },
        { key: 'practice', label: '演習（マナトビ）', short: '演習', icon: <IconBook /> },
        { key: 'messages', label: '講師と連絡', short: '連絡', icon: <IconChat />, badge: counts.studentUnread },
      ],
      secondary: [{ key: 'news', label: 'お知らせ', short: 'お知らせ', icon: <IconBell /> }],
    }
  }
  return {
    primary: [
      { key: 'classroom', label: '教室の進捗', short: '教室', icon: <IconGrid />, badge: counts.idleStudents },
      { key: 'approvals', label: '承認・添削', short: '承認', icon: <IconTarget />, badge: counts.pendingTotal },
      { key: 'detail', label: '生徒カルテ', short: '生徒', icon: <IconUsers /> },
      { key: 'dispatch', label: '宿題を配信', short: '配信', icon: <IconPen /> },
      { key: 'materials', label: '教材棚', short: '教材', icon: <IconDoc /> },
      { key: 'messages', label: '連絡', short: '連絡', icon: <IconChat />, badge: counts.teacherUnread },
    ],
    secondary: [{ key: 'news', label: 'お知らせ', short: 'お知らせ', icon: <IconBell /> }],
  }
}

function useCounts() {
  const { data, studentId } = useStore()
  return useMemo(() => {
    const c = data?.counts
    return {
      pendingTotal: (c?.pendingTiles ?? 0) + (c?.pendingWriting ?? 0),
      idleStudents: c?.idleStudents ?? 0,
      teacherUnread: c?.unreadMessages ?? 0,
      studentUnread: c?.unreadByStudent?.[studentId] ?? 0,
    }
  }, [data, studentId])
}

function Shell() {
  const { role, setRole, loading, error, data, studentId, setStudentId, me } = useStore()
  const [view, setView] = useState<View>('home')
  const [detailId, setDetailId] = useState<string | null>(null)
  const [practiceUnit, setPracticeUnit] = useState<string | null>(null)
  const [threadWith, setThreadWith] = useState<string | null>(null)
  const counts = useCounts()
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const nav = navFor(role, counts)

  // ロール切替時に初期画面へ
  useEffect(() => {
    setView(role === 'student' ? 'home' : 'classroom')
    setDetailId(null)
  }, [role])

  const go: GoFn = useCallback((v: View, opts) => {
    if (opts?.student) setDetailId(opts.student)
    if (opts?.unit !== undefined) setPracticeUnit(opts.unit)
    if (opts?.thread !== undefined) setThreadWith(opts.thread)
    setView(v)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  if (loading) return <BootSkeleton />
  if (error || !data) return <BootError message={error ?? 'unknown'} />

  const title =
    view === 'home' ? 'ホーム'
    : view === 'board' ? 'すごろく盤面'
    : view === 'record' ? '学習を記録'
    : view === 'practice' ? '演習'
    : view === 'classroom' ? '教室の進捗'
    : view === 'approvals' ? '承認・添削'
    : view === 'detail' ? '生徒カルテ'
    : view === 'dispatch' ? '宿題を配信'
    : view === 'materials' ? '教材棚'
    : view === 'messages' ? '連絡'
    : 'お知らせ'

  return (
    <div className="app">
      {/* ---------- desktop rail ---------- */}
      <aside className="rail">
        <div className="rail-brand">
          <div className="rail-mark">す</div>
          <div className="rail-brand-text">
            <strong>すごろく</strong>
            <span>Eiken Class</span>
          </div>
        </div>

        <div className="rail-group">生徒画面</div>
        {navFor('student', counts).primary.map((n) => (
          <button
            key={n.key}
            className={`nav-item focusable${role === 'student' && view === n.key ? ' active' : ''}`}
            onClick={() => { setRole('student'); go(n.key) }}
          >
            {n.icon}
            <span>{n.label}</span>
            {!!n.badge && <span className="pill">{n.badge}</span>}
          </button>
        ))}

        <div className="rail-group" style={{ marginTop: 18 }}>講師画面</div>
        {navFor('teacher', counts).primary.map((n) => (
          <button
            key={n.key}
            className={`nav-item focusable${role === 'teacher' && view === n.key ? ' active' : ''}`}
            onClick={() => { setRole('teacher'); go(n.key) }}
          >
            {n.icon}
            <span>{n.label}</span>
            {!!n.badge && <span className="pill">{n.badge}</span>}
          </button>
        ))}

        <button
          className={`nav-item focusable${view === 'news' ? ' active' : ''}`}
          onClick={() => go('news')}
          style={{ marginTop: 6 }}
        >
          <IconBell />
          <span>お知らせ</span>
        </button>

        <div className="rail-foot">
          <div className="row gap-10" style={{ padding: '0 4px' }}>
            <Avatar
              name={role === 'teacher' ? data.teacher.roster_name : me?.rosterName ?? ''}
              tone={role === 'teacher' ? data.teacher.avatar_tone : me?.tone ?? '#C8352B'}
              size="sm"
            />
            <div className="grow" style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {role === 'teacher' ? `${data.teacher.roster_name}（講師）` : me?.rosterName}
              </div>
              <div className="tiny faint">
                {role === 'teacher' ? 'すごろく英検クラス' : `目標 ${me?.grade}`}
              </div>
            </div>
          </div>
          <button
            className="btn btn-ghost btn-sm btn-block mt-12 focusable"
            onClick={() => setRole(role === 'student' ? 'teacher' : 'student')}
          >
            <IconSwitch size={14} />
            {role === 'student' ? '講師画面へ' : '生徒画面へ'}
          </button>
        </div>
      </aside>

      {/* ---------- main ---------- */}
      <main className="main">
        <header className="topbar">
          <div className="mobile-brand">
            <div className="rail-mark">す</div>
          </div>
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="topbar-title">{title}</div>
            <div className="topbar-sub">
              {role === 'student' ? `${me?.rosterName} ／ 目標 ${me?.grade}` : 'すごろく英検クラス ／ 講師'}
            </div>
          </div>

          {role === 'teacher' && isDesktop && (
            <div className="row gap-8">
              <span className="badge badge-outline">DEMO</span>
            </div>
          )}

          {role === 'student' && !isDesktop && (
            <button
              className="btn btn-ghost btn-sm focusable"
              onClick={() => setRole('teacher')}
              aria-label="講師画面へ"
            >
              <IconSwitch size={14} />
              講師
            </button>
          )}
          {role === 'teacher' && !isDesktop && (
            <button
              className="btn btn-ghost btn-sm focusable"
              onClick={() => setRole('student')}
              aria-label="生徒画面へ"
            >
              <IconSwitch size={14} />
              生徒
            </button>
          )}
        </header>

        <div className="content">
          {view === 'home' && <StudentHome go={go} />}
          {view === 'board' && <BoardScreen go={go} />}
          {view === 'record' && <RecordScreen go={go} />}
          {view === 'practice' && <PracticeScreen go={go} initialUnit={practiceUnit} />}
          {view === 'classroom' && <ClassroomScreen go={go} />}
          {view === 'approvals' && <ApprovalsScreen go={go} />}
          {view === 'detail' && <StudentDetailScreen go={go} studentId={detailId} />}
          {view === 'dispatch' && <DispatchScreen go={go} />}
          {view === 'materials' && <MaterialsScreen go={go} />}
          {view === 'messages' && <MessagesScreen go={go} threadWith={threadWith} setThreadWith={setThreadWith} />}
          {view === 'news' && <AnnouncementsScreen go={go} />}
        </div>

        {/* ---------- mobile tabbar ---------- */}
        <nav className="tabbar" aria-label="メインナビゲーション">
          {nav.primary.map((n) => (
            <button
              key={n.key}
              className={`tab focusable${view === n.key ? ' active' : ''}`}
              onClick={() => go(n.key)}
            >
              {n.icon}
              <span>{n.short}</span>
              {!!n.badge && <i className="dot" />}
            </button>
          ))}
        </nav>
      </main>

      {role === 'student' && !isDesktop && (
        <button
          className="sr-only"
          onClick={() => { setRole('teacher'); go('classroom') }}
        >
          講師画面
        </button>
      )}
    </div>
  )
}

function BootSkeleton() {
  return (
    <div style={{ padding: 32, maxWidth: 900, margin: '0 auto' }}>
      <div className="skel" style={{ height: 42, width: 180, marginBottom: 24 }} />
      <div className="skel" style={{ height: 150, marginBottom: 16 }} />
      <div className="grid grid-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skel" style={{ height: 100 }} />
        ))}
      </div>
      <div className="skel mt-16" style={{ height: 220 }} />
    </div>
  )
}

function BootError({ message }: { message: string }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="card" style={{ maxWidth: 420 }}>
        <div className="row gap-10 mb-12">
          <IconAlert size={20} />
          <h2 style={{ fontSize: 17 }}>読み込みに失敗しました</h2>
        </div>
        <p className="small muted">{message}</p>
        <button className="btn btn-primary btn-block mt-16" onClick={() => location.reload()}>
          再読み込み
        </button>
      </div>
    </div>
  )
}

export function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </StoreProvider>
  )
}
