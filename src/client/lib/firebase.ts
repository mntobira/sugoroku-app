/**
 * Firebase / Firestore デュアルアダプタ & Auth ブリッジ
 * -----------------------------------------------------------------
 * マナトビ英検 (mntb-eiken) の共通データ契約に完全準拠。
 * 1) FirebaseConfig が設定されている場合は CDN から Firebase v11 Modular SDK を動的ロードし、
 *    Googleポップアップ/リダイレクトログイン＋Firestoreリアルタイム書き込み (sugoroku_members / sugoroku_study_logs) を行う。
 * 2) 未設定時やオフライン時は Cloudflare D1 バックエンドで完全動作し、
 *    設定画面から 1クリックで D1 → Firestore へ初期データを同期できる。
 */
import type { FirebaseBridgeConfig } from './types'

const STORAGE_KEY = 'sugoroku_firebase_cfg_v1'
const SESSION_KEY = 'sugoroku_account_session_v1'

// mntb-eiken と共有するFirebase Webアプリ設定。
// Firebase Web SDKの設定値は公開情報であり、Firestore/Authの保護はFirebaseルールで行う。
export const DEFAULT_FIREBASE_CONFIG: FirebaseBridgeConfig = {
  projectId: 'manatobi-eiken',
  apiKey: 'AIzaSyB4MEgQ3EJyR8ImE5b-Pm-EtJVPC3apdkw',
  authDomain: 'manatobi-eiken.firebaseapp.com',
  storageBucket: 'manatobi-eiken.firebasestorage.app',
  appId: '1:643126129869:web:fd89acc67e503b9439e584',
  classId: 'c_sugoroku',
  mode: 'hybrid',
}

export type AccountSession = {
  accountId: string        // 選択中の生徒 or 講師アカウントID
  role: 'student' | 'teacher'
  teacherId: string        // 講師モード時のアクティブ講師ID
  authProvider: 'demo' | 'email' | 'google'
  firebaseUid?: string
  email?: string
}

export function loadSavedSession(): AccountSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    return JSON.parse(raw) as AccountSession
  } catch {
    return null
  }
}

export function saveSession(s: AccountSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s))
  } catch {
    /* ignore */
  }
}

export function clearSavedSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
}

export function loadLocalFirebaseConfig(): FirebaseBridgeConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_FIREBASE_CONFIG
    return JSON.parse(raw) as FirebaseBridgeConfig
  } catch {
    return DEFAULT_FIREBASE_CONFIG
  }
}

export function saveLocalFirebaseConfig(cfg: FirebaseBridgeConfig | null): void {
  try {
    if (!cfg) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg))
  } catch {
    /* ignore */
  }
}

/** Firebase Web SDK JSONテキスト（「const firebaseConfig = {...}」形式もそのまま貼り付けOK）をパース */
export function parseFirebaseConfigSnippet(input: string): FirebaseBridgeConfig | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  try {
    // 純粋なJSONとして試す
    const direct = JSON.parse(trimmed)
    if (direct && typeof direct.projectId === 'string') return direct
  } catch {
    /* fallback regex parser for JS object snippet */
  }
  const bodyMatch = trimmed.match(/\{[\s\S]*\}/)
  if (!bodyMatch) return null
  const objText = bodyMatch[0]
  const pick = (key: string) => {
    const m = new RegExp(`${key}\\s*:\\s*['"\`]([^'"\`]+)['"\`]`).exec(objText)
    return m?.[1]?.trim()
  }
  const projectId = pick('projectId')
  if (!projectId) return null
  return {
    projectId,
    apiKey: pick('apiKey'),
    authDomain: pick('authDomain') ?? `${projectId}.firebaseapp.com`,
    storageBucket: pick('storageBucket') ?? `${projectId}.appspot.com`,
    appId: pick('appId'),
    mode: 'hybrid',
  }
}

let sdkCache: any = null

async function loadFirebaseSdk(cfg: FirebaseBridgeConfig) {
  if (!cfg.apiKey || !cfg.projectId) {
    throw new Error('Firebaseの apiKey と projectId を入力してください')
  }
  if (sdkCache && sdkCache.projectId === cfg.projectId) return sdkCache

  const dynImport = new Function('u', 'return import(u)') as (u: string) => Promise<any>
  const appMod = await dynImport('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js')
  const authMod = await dynImport('https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js')
  const fsMod = await dynImport('https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js')

  const existing = appMod.getApps().find((a: any) => a.options?.projectId === cfg.projectId)
  const app = existing ?? appMod.initializeApp({
    apiKey: cfg.apiKey,
    authDomain: cfg.authDomain || `${cfg.projectId}.firebaseapp.com`,
    projectId: cfg.projectId,
    storageBucket: cfg.storageBucket,
    appId: cfg.appId,
  }, `sugoroku-${cfg.projectId}`)

  const auth = authMod.getAuth(app)
  const db = fsMod.getFirestore(app)
  sdkCache = { projectId: cfg.projectId, app, auth, db, authMod, fsMod }
  return sdkCache
}

/** Googleアカウントでログイン（ポップアップブロック時は自動エラー通知） */
export async function signInWithFirebaseGoogle(cfg: FirebaseBridgeConfig): Promise<{
  uid: string
  displayName: string
  email: string
}> {
  const sdk = await loadFirebaseSdk(cfg)
  const provider = new sdk.authMod.GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  const cred = await sdk.authMod.signInWithPopup(sdk.auth, provider)
  const u = cred.user
  return {
    uid: u.uid,
    displayName: u.displayName || (u.email ? u.email.split('@')[0] : 'Googleユーザー'),
    email: u.email || '',
  }
}

/** Firestore REST / SDK 疎通チェック */
export async function pingFirestoreProject(cfg: FirebaseBridgeConfig): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const t0 = performance.now()
  if (!cfg.projectId) return { ok: false, latencyMs: 0, message: 'projectId が未入力です' }
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/sugoroku_ping?pageSize=1${cfg.apiKey ? `&key=${encodeURIComponent(cfg.apiKey)}` : ''}`
    const res = await fetch(url)
    const latencyMs = Math.round(performance.now() - t0)
    // 200 (公開/読取可) または 403 (Firestoreルール稼働中＝プロジェクト到達成功) はどちらも疎通OK
    if (res.status === 200 || res.status === 403 || res.status === 401) {
      return {
        ok: true,
        latencyMs,
        message: res.status === 200
          ? `Firestore (${cfg.projectId}) に正常接続しました（${latencyMs}ms）`
          : `Firestore (${cfg.projectId}) エンドポイント到達確認済み・セキュリティルール保護有効（HTTP ${res.status} / ${latencyMs}ms）`,
      }
    }
    return { ok: false, latencyMs, message: `応答ステータス HTTP ${res.status}（projectIdを確認してください）` }
  } catch (e) {
    return { ok: false, latencyMs: Math.round(performance.now() - t0), message: e instanceof Error ? e.message : 'ネットワークエラー' }
  }
}

/** 学習ログを Firestore (users/{uid}/sugoroku_study_logs/{dateKey}) にもミラー書き込み */
export async function mirrorStudyLogToFirestore(
  cfg: FirebaseBridgeConfig | null,
  payload: { uid: string; dateKey: string; grade: string; skill: string; minutes: number },
): Promise<boolean> {
  if (!cfg?.apiKey || !cfg?.projectId || cfg.mode === 'd1') return false
  try {
    const sdk = await loadFirebaseSdk(cfg)
    const { doc, setDoc, increment } = sdk.fsMod
    const gCode = payload.grade === '2級' ? 'eiken_2' : 'eiken_pre2'
    const ref = doc(sdk.db, 'users', payload.uid, 'sugoroku_study_logs', payload.dateKey)
    await setDoc(
      ref,
      {
        dateKey: payload.dateKey,
        totalActiveSeconds: increment(payload.minutes * 60),
        [`byGradeSkill.${gCode}:${payload.skill}`]: increment(payload.minutes * 60),
        updatedAt: Date.now(),
      },
      { merge: true },
    )
    return true
  } catch {
    return false
  }
}
