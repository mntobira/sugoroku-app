import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { StoreProvider, useStore, type Role } from './lib/store'
import { ToastProvider, Avatar, useMediaQuery } from './lib/ui'
import { AccountHubModal, FirebaseConfigModal } from './lib/account-modal'
import { ActiveStudyTimerPill, CommandPalette } from './lib/command-bar'
import {
  IconHome, IconBoard, IconPen, IconUsers, IconBell, IconChat, IconBook,
  IconTarget, IconGrid, IconDoc, IconAlert, IconLink, IconEdit, IconSearch,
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
        { key: 'home', label: 'ダッシュボード', short: 'ホーム', icon: <IconHome /> },
        { key: 'board', label: 'すごろく盤面', short: '盤面', icon: <IconBoard /> },
        { key: 'practice', label: '演習（マナトビ）', short: '演習', icon: <IconBook /> },
        { key: 'record', label: '学習を記録', short: '記録', icon: <IconPen /> },
        { key: 'messages', label: '講師と連絡', short: '連絡', icon: <IconChat />, badge: counts.studentUnread },
      ],
      secondary: [{ key: 'news', label: 'お知らせ', short: 'お知らせ', icon: <IconBell /> }],
    }
  }
  return {
    primary: [
      { key: 'classroom', label: '教室コックピット', short: '教室', icon: <IconGrid />, badge: counts.idleStudents },
      { key: 'approvals', label: '承認・添削', short: '承認', icon: <IconTarget />, badge: counts.pendingTotal },
      { key: 'detail', label: '生徒カルテ分析', short: 'カルテ', icon: <IconUsers /> },
      { key: 'dispatch', label: '宿題を配信', short: '配信', icon: <IconPen /> },
      { key: 'materials', label: 'PDF教材棚', short: '教材', icon: <IconDoc /> },
      { key: 'messages', label: '生徒と連絡', short: '連絡', icon: <IconChat />, badge: counts.teacherUnread },
    ],
    secondary: [{ key: 'news', label: 'お知らせ配信', short: 'お知らせ', icon: <IconBell /> }],
  }
}

function useCounts() {
  const { data, studentId } = useStore()
  return useMemo(() => {
    const c = data?.counts
    return {
      pendingTotal: (c?.pendingTiles ?? 0) + (c?.pendingWriting ?? 0) + (c?.pendingSpeaking ?? 0),
      idleStudents: c?.idleStudents ?? 0,
      teacherUnread: c?.unreadMessages ?? 0,
      studentUnread: c?.unreadByStudent?.[studentId] ?? 0,
    }
  }, [data, studentId])
}

function Shell() {
  const {
    role, setRole, loading, error, data,
    me, currentTeacher,
    setAccountModalOpen, setFirebaseModalOpen, firebaseCfg,
  } = useStore()
  const [view, setView] = useState<View>(() => (role === 'student' ? 'home' : 'classroom'))
  const [detailId, setDetailId] = useState<string | null>(null)
  const [practiceUnit, setPracticeUnit] = useState<string | null>(null)
  const [threadWith, setThreadWith] = useState<string | null>(null)
  const [cmdOpen, setCmdOpen] = useState(false)
  const counts = useCounts()
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const nav = navFor(role, counts)

  useEffect(() => {
    setView((prev) => {
      const studentViews: View[] = ['home', 'board', 'record', 'practice', 'messages', 'news']
      const teacherViews: View[] = ['classroom', 'approvals', 'detail', 'dispatch', 'materials', 'messages', 'news']
      if (role === 'student' && !studentViews.includes(prev)) return 'home'
      if (role === 'teacher' && !teacherViews.includes(prev)) return 'classroom'
      return prev
    })
  }, [role])

  const go: GoFn = useCallback((v: View, opts) => {
    if (opts?.student) setDetailId(opts.student)
    if (opts?.unit !== undefined) setPracticeUnit(opts.unit)
    if (opts?.thread !== undefined) setThreadWith(opts.thread)
    setView(v)
    const contentEl = document.querySelector('.content')
    if (contentEl) contentEl.scrollTop = 0
  }, [])

  if (loading) return <BootSkeleton />
  if (error || !data) return <BootError message={error ?? 'unknown'} />

  const title =
    view === 'home' ? 'マイ・コックピット'
    : view === 'board' ? 'すごろく盤面'
    : view === 'record' ? '学習を記録'
    : view === 'practice' ? '演習（マナトビ英検）'
    : view === 'classroom' ? '教室コックピット'
    : view === 'approvals' ? '承認・ライティング添削'
    : view === 'detail' ? '生徒カルテ・詳細分析'
    : view === 'dispatch' ? '宿題配信（ペースメーカー）'
    : view === 'materials' ? '講師用PDF教材棚'
    : view === 'messages' ? '個別チャット連絡'
    : 'クラスお知らせ'

  const activeName = role === 'teacher'
    ? (currentTeacher?.roster_name ?? data.teacher.roster_name)
    : (me?.rosterName ?? '生徒')
  const activeSub = role === 'teacher'
    ? `${currentTeacher?.role === 'owner' ? '教室長' : '担当講師'} ・ ${data.class.name}`
    : `表示名: ${me?.displayName ?? ''} ・ 目標 ${me?.grade ?? '2級'}`
  const activeTone = role === 'teacher'
    ? (currentTeacher?.avatar_tone ?? '#1B1917')
    : (me?.tone ?? '#C8352B')

  return (
    <div className="app">
      {/* ---------- desktop rail ---------- */}
      <aside className="rail">
        <div className="rail-brand">
          <div className="rail-mark">す</div>
          <div className="rail-brand-text">
            <strong>すごろく</strong>
            <span>Manatobi Eiken</span>
          </div>
        </div>

        {/* ロールピル切替（サイドバーが散らからない単一ナビ表示） */}
        <div className="role-switch-pill" role="tablist" aria-label="表示モード">
          <button
            className={role === 'student' ? 'on' : ''}
            onClick={() => { setRole('student'); go('home') }}
          >
            生徒モード
          </button>
          <button
            className={role === 'teacher' ? 'on' : ''}
            onClick={() => { setRole('teacher'); go('classroom') }}
          >
            講師管理
          </button>
        </div>

        <div className="rail-group">{role === 'student' ? '学習メニュー' : '教室運営メニュー'}</div>
        {nav.primary.map((n) => (
          <button
            key={n.key}
            className={`nav-item focusable${view === n.key ? ' active' : ''}`}
            onClick={() => go(n.key)}
          >
            {n.icon}
            <span>{n.label}</span>
            {!!n.badge && <span className="pill">{n.badge}</span>}
          </button>
        ))}

        {nav.secondary.map((n) => (
          <button
            key={n.key}
            className={`nav-item focusable${view === n.key ? ' active' : ''}`}
            onClick={() => go(n.key)}
          >
            {n.icon}
            <span>{n.label}</span>
          </button>
        ))}

        <div className="rail-foot">
          {/* Firebase ステータスバー */}
          <button
            className="row gap-6 btn-quiet focusable"
            style={{ width: '100%', justifyContent: 'flex-start', padding: '5px 8px' }}
            onClick={() => setFirebaseModalOpen(true)}
          >
            <span className={`status-dot ${firebaseCfg?.projectId ? 'online' : 'local'}`} />
            <span className="tiny grow" style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {firebaseCfg?.projectId ? `FB: ${firebaseCfg.projectId}` : 'Firebase 接続設定'}
            </span>
            <IconLink size={12} className="faint" />
          </button>

          {/* アカウント指定・名前変更トリガー */}
          <button
            className="account-trigger focusable"
            onClick={() => setAccountModalOpen(true)}
            title="クリックしてアカウント切替・名前変更"
          >
            <Avatar name={activeName} tone={activeTone} size="sm" />
            <div className="grow" style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activeName}
              </div>
              <div className="tiny faint" style={{ fontSize: 10, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {role === 'teacher' ? '講師アカウント切替・編集' : `目標 ${me?.grade} ・ 切替/名前変更`}
              </div>
            </div>
            <IconEdit size={13} className="faint" />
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
            <div className="row gap-8">
              <span className="topbar-title">{title}</span>
              {!isDesktop && (
                <button
                  className="badge badge-outline"
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    const next = role === 'student' ? 'teacher' : 'student'
                    setRole(next)
                    go(next === 'student' ? 'home' : 'classroom')
                  }}
                >
                  {role === 'student' ? '→ 講師管理へ' : '→ 生徒画面へ'}
                </button>
              )}
            </div>
            <div className="topbar-sub clamp-1">{activeSub}</div>
          </div>

          {/* ヘッダー右側：ライブ計測タイマー ＋ ⌘Kパレット ＋ Firebase ＋ アカウント指定 */}
          <div className="row gap-6">
            <ActiveStudyTimerPill />

            <button
              className="btn btn-ghost btn-sm focusable"
              onClick={() => setCmdOpen(true)}
              title="クイック検索 (⌘K / Ctrl+K)"
            >
              <IconSearch size={12} className="faint" />
              {isDesktop && (
                <>
                  <span className="tiny muted">検索</span>
                  <kbd
                    className="num"
                    style={{
                      fontSize: 9.5,
                      background: 'var(--paper-2)',
                      padding: '1px 5px',
                      borderRadius: 4,
                      border: '1px solid var(--line)',
                    }}
                  >
                    ⌘K
                  </kbd>
                </>
              )}
            </button>

            <button
              className="btn btn-ghost btn-sm focusable"
              onClick={() => setFirebaseModalOpen(true)}
              title="Firebase / Firestore 設定"
            >
              <span className={`status-dot ${firebaseCfg?.projectId ? 'online' : 'local'}`} />
              <span className="hide-xs">{firebaseCfg?.projectId ? firebaseCfg.projectId : 'Firebase連携'}</span>
            </button>

            <button
              className="btn btn-ghost btn-sm focusable"
              onClick={() => setAccountModalOpen(true)}
              style={{ paddingLeft: 6, paddingRight: 10 }}
            >
              <Avatar name={activeName} tone={activeTone} size="sm" />
              <span style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}>{activeName}</span>
              <IconEdit size={12} className="faint" />
            </button>
          </div>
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
          {nav.primary.slice(0, 5).map((n) => (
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

      {/* グローバルモーダル（アカウント切替/名前変更 & Firebase連携 & ⌘Kパレット） */}
      <AccountHubModal />
      <FirebaseConfigModal />
      <CommandPalette open={cmdOpen} setOpen={setCmdOpen} go={go} />
    </div>
  )
}

function BootSkeleton() {
  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      <div className="skel" style={{ height: 36, width: 200, marginBottom: 16 }} />
      <div className="grid grid-2">
        <div className="skel" style={{ height: 220 }} />
        <div className="skel" style={{ height: 220 }} />
      </div>
    </div>
  )
}

function BootError({ message }: { message: string }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="card" style={{ maxWidth: 420 }}>
        <div className="row gap-10 mb-12">
          <IconAlert size={20} />
          <h2 style={{ fontSize: 16 }}>読み込みに失敗しました</h2>
        </div>
        <p className="small muted">{message}</p>
        <button className="btn btn-primary btn-block mt-12" onClick={() => location.reload()}>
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
