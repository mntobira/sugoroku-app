import React, { useEffect, useState } from 'react'
import { useStore, useData } from './store'
import { api } from './api'
import { Avatar, Badge, Sheet, useToast } from './ui'
import {
  IconCheck, IconPlus, IconUsers, IconEdit, IconSpark, IconLink, IconAlert, IconDownload,
} from './icons'
import {
  parseFirebaseConfigSnippet,
  pingFirestoreProject,
  signInWithFirebaseGoogle,
} from './firebase'
import { duration } from './format'

const TONES = [
  '#C8352B', '#2F6D5A', '#3A5C8C', '#9A4A6B',
  '#B8894A', '#6B7A4A', '#7A4A8A', '#1B1917',
]

export function AccountHubModal() {
  const {
    accountModalOpen,
    setAccountModalOpen,
    role,
    studentId,
    teacherId,
    signInAs,
    me,
    currentTeacher,
    firebaseCfg,
    setFirebaseModalOpen,
    refresh,
  } = useStore()
  const data = useData()
  const toast = useToast()

  const [tab, setTab] = useState<'switch' | 'edit' | 'create'>('switch')
  const [roleFilter, setRoleFilter] = useState<'student' | 'teacher'>(role)

  // プロフィール編集用
  const targetIsTeacher = role === 'teacher'
  const [editRoster, setEditRoster] = useState('')
  const [editDisplay, setEditDisplay] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editGrade, setEditGrade] = useState<'2級' | '準2級'>('2級')
  const [editTone, setEditTone] = useState('#C8352B')
  const [busy, setBusy] = useState(false)

  // 新規アカウント作成用
  const [newRole, setNewRole] = useState<'student' | 'staff'>('student')
  const [newRoster, setNewRoster] = useState('')
  const [newDisplay, setNewDisplay] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newGrade, setNewGrade] = useState<'2級' | '準2級'>('2級')
  const [newTone, setNewTone] = useState('#2F6D5A')
  const [inviteCode, setInviteCode] = useState(data.class.invite_code || 'SUGO-2026')

  useEffect(() => {
    if (accountModalOpen) setTab('switch')
    setRoleFilter(role)
    if (role === 'teacher' && currentTeacher) {
      setEditRoster(currentTeacher.roster_name)
      setEditDisplay(currentTeacher.display_name)
      setEditEmail(currentTeacher.login_email)
      setEditTone(currentTeacher.avatar_tone)
    } else if (me) {
      setEditRoster(me.rosterName)
      setEditDisplay(me.displayName)
      setEditEmail(me.email)
      setEditGrade(me.grade)
      setEditTone(me.tone)
    }
  }, [accountModalOpen, role, me, currentTeacher])

  async function handleSaveProfile() {
    const id = targetIsTeacher ? currentTeacher?.id : me?.id
    if (!id || !editRoster.trim()) return
    setBusy(true)
    try {
      await api.updateAccount(id, {
        rosterName: editRoster.trim(),
        displayName: editDisplay.trim() || editRoster.trim(),
        email: editEmail.trim(),
        grade: editGrade,
        tone: editTone,
      })
      await refresh()
      toast('アカウント名・プロフィールを更新しました')
      setAccountModalOpen(false)
    } catch (e) {
      toast(e instanceof Error ? e.message : '更新に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleCreateAccount() {
    if (!newRoster.trim()) {
      toast('氏名を入力してください', 'error')
      return
    }
    setBusy(true)
    try {
      const res = await api.createAccount({
        rosterName: newRoster.trim(),
        displayName: newDisplay.trim() || undefined,
        email: newEmail.trim() || undefined,
        role: newRole,
        grade: newGrade,
        tone: newTone,
        inviteCode: inviteCode.trim(),
      })
      await refresh()
      signInAs({
        accountId: res.id,
        role: newRole === 'student' ? 'student' : 'teacher',
        authProvider: 'email',
        email: newEmail.trim() || undefined,
      })
      toast(`「${newRoster.trim()}」でログインしました`)
      setNewRoster('')
      setNewDisplay('')
      setNewEmail('')
      setAccountModalOpen(false)
    } catch (e) {
      toast(e instanceof Error ? e.message : '作成に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogleLogin() {
    if (!firebaseCfg?.apiKey || !firebaseCfg?.projectId) {
      setAccountModalOpen(false)
      setFirebaseModalOpen(true)
      toast('先にFirebaseプロジェクト情報を設定してください')
      return
    }
    setBusy(true)
    try {
      const g = await signInWithFirebaseGoogle(firebaseCfg)
      // メール一致の既存メンバーを探す、なければ自動登録
      const matchStudent = data.students.find((s) => s.email.toLowerCase() === g.email.toLowerCase())
      const matchTeacher = data.teachers.find((t) => t.login_email.toLowerCase() === g.email.toLowerCase())
      if (matchTeacher) {
        signInAs({
          accountId: matchTeacher.id,
          role: 'teacher',
          authProvider: 'google',
          firebaseUid: g.uid,
          email: g.email,
        })
        toast(`Google認証: ${matchTeacher.roster_name}としてログイン`)
      } else if (matchStudent) {
        signInAs({
          accountId: matchStudent.id,
          role: 'student',
          authProvider: 'google',
          firebaseUid: g.uid,
          email: g.email,
        })
        toast(`Google認証: ${matchStudent.rosterName}としてログイン`)
      } else {
        const created = await api.createAccount({
          uid: g.uid,
          rosterName: g.displayName,
          displayName: g.displayName,
          email: g.email,
          role: roleFilter === 'teacher' ? 'staff' : 'student',
          grade: '2級',
          tone: '#C8352B',
        })
        await refresh()
        signInAs({
          accountId: created.id,
          role: roleFilter,
          authProvider: 'google',
          firebaseUid: g.uid,
          email: g.email,
        })
        toast(`Googleアカウント（${g.displayName}）を登録しました`)
      }
      setAccountModalOpen(false)
    } catch (e) {
      toast(e instanceof Error ? `Google認証エラー: ${e.message}` : 'Google認証に失敗しました', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={accountModalOpen}
      onClose={() => setAccountModalOpen(false)}
      title="アカウント指定・プロフィール管理"
      subtitle="生徒／講師の切り替え、名前の自由変更、新規参加、Firebase Google認証を行えます"
      wide
    >
      {/* Google Auth バー */}
      <div className="fb-auth-banner mb-12">
        <div className="row gap-10" style={{ flexWrap: 'wrap' }}>
          <div className="grow" style={{ minWidth: 190 }}>
            <div className="row gap-6">
              <span className={`status-dot ${firebaseCfg?.projectId ? 'online' : 'local'}`} />
              <span className="tiny" style={{ fontWeight: 700 }}>
                {firebaseCfg?.projectId ? `Firebase連携中 (${firebaseCfg.projectId})` : 'ローカルD1モード（Firebase未接続）'}
              </span>
            </div>
            <div className="tiny faint" style={{ marginTop: 2 }}>
              マナトビ英検 (mntb-eiken) と同一の Google アカウント＆招待コード {data.class.invite_code} で認証可能
            </div>
          </div>
          <div className="row gap-6">
            <button className="btn btn-ghost btn-sm focusable" onClick={() => { setAccountModalOpen(false); setFirebaseModalOpen(true) }}>
              <IconLink size={13} />
              Firebase設定
            </button>
            <button className="btn btn-ink btn-sm focusable" onClick={handleGoogleLogin} disabled={busy}>
              <span style={{ fontWeight: 800, fontFamily: 'var(--mono)' }}>G</span>
              Googleで指定ログイン
            </button>
          </div>
        </div>
      </div>

      {/* タブ */}
      <div className="seg-tabs mb-12">
        <button className={`seg-tab${tab === 'switch' ? ' active' : ''}`} onClick={() => setTab('switch')}>
          <IconUsers size={14} /> アカウント切替 ({data.students.length + data.teachers.length})
        </button>
        <button className={`seg-tab${tab === 'edit' ? ' active' : ''}`} onClick={() => setTab('edit')}>
          <IconEdit size={14} /> 現在の名前・設定を変更
        </button>
        <button className={`seg-tab${tab === 'create' ? ' active' : ''}`} onClick={() => setTab('create')}>
          <IconPlus size={14} /> 新規アカウント登録
        </button>
      </div>

      {/* ============ 1. アカウント切替 ============ */}
      {tab === 'switch' && (
        <div>
          <div className="row gap-6 mb-10">
            <button
              className={`chip${roleFilter === 'student' ? ' on' : ''}`}
              onClick={() => setRoleFilter('student')}
            >
              塾生アカウント ({data.students.length}名)
            </button>
            <button
              className={`chip${roleFilter === 'teacher' ? ' on' : ''}`}
              onClick={() => setRoleFilter('teacher')}
            >
              講師・管理者アカウント ({data.teachers.length}名)
            </button>
          </div>

          {roleFilter === 'student' ? (
            <div className="account-grid">
              {data.students.map((s) => {
                const active = role === 'student' && s.id === studentId
                return (
                  <button
                    key={s.id}
                    className={`account-card focusable${active ? ' is-selected' : ''}`}
                    onClick={() => {
                      signInAs({ accountId: s.id, role: 'student', authProvider: 'demo', email: s.email })
                      toast(`${s.rosterName}（${s.grade}）に切り替えました`)
                      setAccountModalOpen(false)
                    }}
                  >
                    <Avatar name={s.rosterName} tone={s.tone} size="sm" />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row gap-6">
                        <span className="serif" style={{ fontSize: 13.5, fontWeight: 700 }}>{s.rosterName}</span>
                        <span className="badge badge-outline" style={{ fontSize: 9.5, padding: '1px 6px' }}>{s.grade}</span>
                      </div>
                      <div className="tiny faint" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        表示名: {s.displayName} ・ 今週 {duration(s.weekMinutes)}
                      </div>
                    </div>
                    {active && <IconCheck size={16} style={{ color: 'var(--shu)', flexShrink: 0 }} />}
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="account-grid">
              {data.teachers.map((t) => {
                const active = role === 'teacher' && t.id === teacherId
                return (
                  <button
                    key={t.id}
                    className={`account-card focusable${active ? ' is-selected' : ''}`}
                    onClick={() => {
                      signInAs({ accountId: t.id, role: 'teacher', authProvider: 'demo', email: t.login_email })
                      toast(`${t.roster_name}（講師ポータル）に切り替えました`)
                      setAccountModalOpen(false)
                    }}
                  >
                    <Avatar name={t.roster_name} tone={t.avatar_tone} size="sm" />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row gap-6">
                        <span className="serif" style={{ fontSize: 13.5, fontWeight: 700 }}>{t.roster_name}</span>
                        <Badge tone={t.role === 'owner' ? 'ink' : 'active'} led={false}>
                          {t.role === 'owner' ? '教室長/Owner' : '講師/Staff'}
                        </Badge>
                      </div>
                      <div className="tiny faint">{t.login_email}</div>
                    </div>
                    {active && <IconCheck size={16} style={{ color: 'var(--shu)', flexShrink: 0 }} />}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ============ 2. 現在のアカウント編集（名前固定化の解消） ============ */}
      {tab === 'edit' && (
        <div className="stack gap-12">
          <div className="card card-paper" style={{ padding: '10px 14px' }}>
            <div className="row gap-10">
              <Avatar name={editRoster || '？'} tone={editTone} />
              <div>
                <div className="tiny faint">現在選択中のアカウント（{targetIsTeacher ? '講師' : '生徒'}）</div>
                <div className="serif" style={{ fontSize: 15, fontWeight: 700 }}>{editRoster || '未入力'}</div>
              </div>
            </div>
          </div>

          <div className="grid grid-2">
            <div className="field">
              <label htmlFor="ed-roster">実名（塾管理用 rosterName）</label>
              <input
                id="ed-roster"
                className="input"
                value={editRoster}
                onChange={(e) => setEditRoster(e.target.value)}
                placeholder="例）山田 太郎"
              />
            </div>
            <div className="field">
              <label htmlFor="ed-disp">アプリ表示名・ニックネーム（プライバシー保護用）</label>
              <input
                id="ed-disp"
                className="input"
                value={editDisplay}
                onChange={(e) => setEditDisplay(e.target.value)}
                placeholder="例）たろう"
              />
            </div>
          </div>

          <div className="grid grid-2">
            <div className="field">
              <label htmlFor="ed-email">Google / ログインメールアドレス</label>
              <input
                id="ed-email"
                className="input"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="example@gmail.com"
              />
            </div>
            {!targetIsTeacher && (
              <div className="field">
                <label>目標級</label>
                <div className="row gap-8">
                  {(['2級', '準2級'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      className={`chip grow${editGrade === g ? ' on' : ''}`}
                      onClick={() => setEditGrade(g)}
                    >
                      英検{g}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="field">
            <label>アイコンカラー</label>
            <div className="row gap-8 wrap">
              {TONES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setEditTone(c)}
                  style={{
                    width: 28, height: 28, borderRadius: 9, background: c,
                    border: editTone === c ? '2.5px solid var(--ink)' : '2px solid transparent',
                    boxShadow: editTone === c ? '0 0 0 2px #fff inset' : 'none',
                  }}
                  aria-label={c}
                />
              ))}
            </div>
          </div>

          <button className="btn btn-primary btn-block mt-8 focusable" onClick={handleSaveProfile} disabled={busy}>
            <IconCheck size={15} />
            プロフィールを保存する
          </button>
        </div>
      )}

      {/* ============ 3. 新規アカウント登録 ============ */}
      {tab === 'create' && (
        <div className="stack gap-12">
          <div className="row gap-8">
            <button
              type="button"
              className={`chip grow${newRole === 'student' ? ' on' : ''}`}
              onClick={() => setNewRole('student')}
            >
              塾生として登録（12週ルート自動生成）
            </button>
            <button
              type="button"
              className={`chip grow${newRole === 'staff' ? ' on' : ''}`}
              onClick={() => setNewRole('staff')}
            >
              講師スタッフとして登録
            </button>
          </div>

          <div className="grid grid-2">
            <div className="field">
              <label htmlFor="nw-roster">氏名（必須）</label>
              <input
                id="nw-roster"
                className="input"
                placeholder="例）松本 葵"
                value={newRoster}
                onChange={(e) => setNewRoster(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="nw-disp">ニックネーム（任意）</label>
              <input
                id="nw-disp"
                className="input"
                placeholder="例）あおい"
                value={newDisplay}
                onChange={(e) => setNewDisplay(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-2">
            <div className="field">
              <label htmlFor="nw-email">Googleメールアドレス（Firebase紐付け用）</label>
              <input
                id="nw-email"
                className="input"
                placeholder="aoi.matsumoto@gmail.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="nw-code">クラス招待コード</label>
              <input
                id="nw-code"
                className="input num"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
              />
            </div>
          </div>

          {newRole === 'student' && (
            <div className="row gap-12">
              <div className="field grow">
                <label>目標級</label>
                <div className="row gap-8">
                  {(['2級', '準2級'] as const).map((g) => (
                    <button key={g} type="button" className={`chip grow${newGrade === g ? ' on' : ''}`} onClick={() => setNewGrade(g)}>
                      英検{g}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label>カラー</label>
                <div className="row gap-6">
                  {TONES.slice(0, 5).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewTone(c)}
                      style={{
                        width: 26, height: 26, borderRadius: 8, background: c,
                        border: newTone === c ? '2.5px solid var(--ink)' : '2px solid transparent',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          <button className="btn btn-primary btn-block mt-8 focusable" onClick={handleCreateAccount} disabled={busy}>
            <IconPlus size={15} />
            アカウントを作成して切り替え
          </button>
        </div>
      )}
    </Sheet>
  )
}

/* ================================================================== */
/* Firebase / Firestore 接続設定モーダル                               */
/* ================================================================== */

export function FirebaseConfigModal() {
  const { firebaseModalOpen, setFirebaseModalOpen, firebaseCfg, updateFirebaseCfg } = useStore()
  const toast = useToast()

  const [projectId, setProjectId] = useState(firebaseCfg?.projectId ?? '')
  const [apiKey, setApiKey] = useState(firebaseCfg?.apiKey ?? '')
  const [authDomain, setAuthDomain] = useState(firebaseCfg?.authDomain ?? '')
  const [storageBucket, setStorageBucket] = useState(firebaseCfg?.storageBucket ?? '')
  const [appId, setAppId] = useState(firebaseCfg?.appId ?? '')
  const [mode, setMode] = useState<'d1' | 'hybrid' | 'firestore'>(firebaseCfg?.mode ?? 'hybrid')
  const [snippet, setSnippet] = useState('')
  const [pingResult, setPingResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    if (!firebaseModalOpen) return
    setProjectId(firebaseCfg?.projectId ?? '')
    setApiKey(firebaseCfg?.apiKey ?? '')
    setAuthDomain(firebaseCfg?.authDomain ?? '')
    setStorageBucket(firebaseCfg?.storageBucket ?? '')
    setAppId(firebaseCfg?.appId ?? '')
    setMode(firebaseCfg?.mode ?? 'hybrid')
    setPingResult(null)
  }, [firebaseModalOpen, firebaseCfg])

  function handlePasteSnippet(val: string) {
    setSnippet(val)
    const parsed = parseFirebaseConfigSnippet(val)
    if (parsed) {
      setProjectId(parsed.projectId)
      if (parsed.apiKey) setApiKey(parsed.apiKey)
      if (parsed.authDomain) setAuthDomain(parsed.authDomain)
      if (parsed.storageBucket) setStorageBucket(parsed.storageBucket)
      if (parsed.appId) setAppId(parsed.appId)
      toast('firebaseConfig を自動認識しました')
    }
  }

  async function handleTest() {
    setTesting(true)
    const res = await pingFirestoreProject({ projectId: projectId.trim(), apiKey: apiKey.trim() })
    setPingResult(res)
    setTesting(false)
  }

  async function handleSave() {
    if (!projectId.trim()) {
      await updateFirebaseCfg(null)
      toast('ローカルD1単体モードに戻しました')
      setFirebaseModalOpen(false)
      return
    }
    await updateFirebaseCfg({
      projectId: projectId.trim(),
      apiKey: apiKey.trim() || undefined,
      authDomain: authDomain.trim() || `${projectId.trim()}.firebaseapp.com`,
      storageBucket: storageBucket.trim() || `${projectId.trim()}.appspot.com`,
      appId: appId.trim() || undefined,
      mode,
    })
    toast(`Firebase (${projectId.trim()}) の接続設定を保存しました`)
    setFirebaseModalOpen(false)
  }

  async function handleDownloadSnapshot() {
    try {
      const snap = await api.exportFirebaseSnapshot()
      const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `sugoroku_firestore_seed_${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast('Firestore移行用JSONを出力しました')
    } catch {
      toast('エクスポートに失敗しました', 'error')
    }
  }

  return (
    <Sheet
      open={firebaseModalOpen}
      onClose={() => setFirebaseModalOpen(false)}
      title="Firebase / Firestore 連携ブリッジ"
      subtitle="マナトビ英検 (mntb-eiken) と同一の Firebase プロジェクトに接続し、認証・学習ログ・チャットを統合します"
      wide
    >
      <div className="stack gap-12">
        <div className="card card-paper" style={{ padding: '11px 14px' }}>
          <div className="tiny" style={{ fontWeight: 700, marginBottom: 4 }}>
            対応コレクション（AI1〜AI5 共通Firestoreスキーマ準拠）
          </div>
          <div className="tiny muted num" style={{ lineHeight: 1.65 }}>
            classrooms/&#123;classId&#125; ・ sugoroku_members/&#123;uid&#125; ・ users/&#123;uid&#125;/sugoroku_study_logs/&#123;dateKey&#125; ・ writing_submissions
          </div>
        </div>

        <div className="field">
          <label htmlFor="fb-snip">Firebase コンソールの構成スニペットを貼り付け（自動入力）</label>
          <textarea
            id="fb-snip"
            className="textarea num"
            style={{ minHeight: 62, fontSize: 12 }}
            placeholder={'const firebaseConfig = { apiKey: "AIza...", projectId: "mntb-eiken", ... }'}
            value={snippet}
            onChange={(e) => handlePasteSnippet(e.target.value)}
          />
        </div>

        <div className="grid grid-2">
          <div className="field">
            <label htmlFor="fb-pid">projectId（必須）</label>
            <input id="fb-pid" className="input num" placeholder="mntb-eiken" value={projectId} onChange={(e) => setProjectId(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="fb-key">apiKey（Google認証・SDK同期用）</label>
            <input id="fb-key" className="input num" placeholder="AIzaSy..." value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
          </div>
        </div>

        <div className="grid grid-2">
          <div className="field">
            <label htmlFor="fb-dom">authDomain</label>
            <input id="fb-dom" className="input num" placeholder="mntb-eiken.firebaseapp.com" value={authDomain} onChange={(e) => setAuthDomain(e.target.value)} />
          </div>
          <div className="field">
            <label>同期モード</label>
            <div className="row gap-6">
              {([
                ['hybrid', 'D1 + Firestore併用'],
                ['firestore', 'Firestore優先'],
                ['d1', 'ローカルD1のみ'],
              ] as const).map(([k, l]) => (
                <button key={k} type="button" className={`chip${mode === k ? ' on' : ''}`} style={{ fontSize: 11, padding: '5px 9px' }} onClick={() => setMode(k)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>

        {pingResult && (
          <div
            className="card"
            style={{
              padding: '10px 13px',
              background: pingResult.ok ? 'var(--moss-soft)' : 'var(--shu-soft)',
              borderColor: pingResult.ok ? 'var(--moss)' : 'var(--shu)',
            }}
          >
            <div className="row gap-8">
              {pingResult.ok ? <IconCheck size={14} style={{ color: 'var(--moss)' }} /> : <IconAlert size={14} style={{ color: 'var(--shu)' }} />}
              <span className="tiny" style={{ fontWeight: 600 }}>{pingResult.message}</span>
            </div>
          </div>
        )}

        <div className="row gap-8 wrap" style={{ marginTop: 4 }}>
          <button type="button" className="btn btn-ghost btn-sm focusable" onClick={handleTest} disabled={testing || !projectId.trim()}>
            <IconSpark size={13} />
            {testing ? '接続確認中…' : 'Firestore疎通テスト'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm focusable" onClick={handleDownloadSnapshot}>
            <IconDownload size={13} />
            現在のデータをFirestore形式でJSON出力
          </button>
          <div className="grow" />
          <button type="button" className="btn btn-primary focusable" onClick={handleSave}>
            <IconCheck size={15} />
            設定を保存
          </button>
        </div>
      </div>
    </Sheet>
  )
}
