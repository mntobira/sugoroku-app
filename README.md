# すごろく — 英検クラス（社内アプリ v2.5 フルスペック版）

オンライン塾「すごろく」× マナトビの戦略提携向け **英検学習・教室運営プラットフォーム** です。
**マナトビ英検（`mntb-eiken`）と単元ID・Firestoreデータ契約で完全互換**を持ち、**Vercel（GitHub連携自動デプロイ）** と **Cloudflare Pages（D1 SQLite）** の双方で設定ゼロのまま即座にフル機能で動作します。

## リポジトリ & デプロイ構成
- **GitHub**: `https://github.com/mntobira/sugoroku-app` (`main` ブランチ)
- **Vercel 対応**: `vercel.json` + `api/index.ts`（Vercel Edge Function + Hono + 自動シード付きインメモリD1互換アダプタ `src/server/lib/memory-d1.ts`）により、環境変数設定なしでも全API・初期デモデータが即座に稼働
- **Cloudflare Pages 対応**: `wrangler.jsonc` + `dist/_worker.js` + Cloudflare D1 バインディング対応

---

## 主な実装機能（v2.5 アップグレード済み）

### 1. スクロールゼロの1画面コックピットUI & クイック操作
- **デスクトップ `100vh` Bento / Master-Detail 設計**：縦長スクロールや煩雑なモーダル遷移を排除し、生徒一覧・すごろく盤面・ライティング添削・S-CBT音声評価・PDF教材棚をすべて左右2ペインで即座に操作可能。
- **アクティブ学習時間ライブ計測 (`ActiveStudyTimerPill`)**：ヘッダー常駐の分野別タイマー。AI並列開発仕様準拠の **「1分無操作自動一時停止（スリープ除外）」** とワンクリック記録保存を搭載。
- **`⌘K` / `Ctrl+K` グローバル・コマンドパレット (`CommandPalette`)**：PC・スマホ両方から全塾生カルテ、アカウント切替、マナトビ英検単元（全106単元）へ1秒ジャンプ。

### 2. 多角データビジュアライゼーション群 (`src/client/lib/charts.tsx`)
和紙・墨・朱のエディトリアルデザインに調和するカスタムSVGチャートを搭載：
1. **英検CSE換算・総合合格圏セミサークルゲージ (`PassReadinessGauge`)**：5技能習熟度と連続学習日数からA〜D判定・換算スコア目安・最優先強化スキルを自動算出。
2. **5技能習熟度レーダー (`SkillRadar`)**：語彙・読解・リスニング・英作文・スピーキングを五角形描画し、**教室平均ベンチマーク（破線）** と比較。
3. **日別×5技能 積み上げ推移チャート (`StackedTrendChart`)**：直近14日の学習量を5技能色分けで積み上げ表示（1日45分目標ライン付き）。
4. **5技能 時間構成ドーナツ (`SkillDonut`)** ＆ **演習正答率ベジェ曲線 (`AccuracyCurve`)** ＆ **28日継続ヒートマップ (`ActivityHeatmap`)**。

### 3. 5技能フル演習・A4添削シート印刷・S-CBTスピーキング録音評価
- **マナトビ英検 単元連動演習 (`PracticeScreen`)**：英検2級・準2級の語彙・長文（左右2カラム表示）・リスニング（Web Speech 英語音声再生）・ライティング（80〜100語＆形式リアルタイムチェック）・**S-CBTスピーキング本番形式レコーダー（準備カウントダウン→録音、Chrome WebM / iPad Safari MP4 自動判定）** を完備。
- **講師 承認・添削ワークスペース (`ApprovalsScreen`)**：
  - マス完了の一括承認
  - ライティング28点満点採点＋AI採点プロンプト1クリックコピー＋**A4白黒印刷用『添削フィードバックシート（書き直し欄付き）』出力 (`/api/submissions/:id/sheet`)**
  - **S-CBTスピーキング提出音声のパート別再生・倍速切替（0.8x〜1.5x）・二次面接33点換算評価**
- **講師用PDF教材ダイレクト棚 (`MaterialsScreen`)**：12週間学習ルート表（A4表組出力対応）、マナトビ筆記・リスニング教材、パス単、週次語彙小テスト全12回分をガチャ不要で即印刷可能。保護者面談用CSV出力（`/api/export/students.csv`）対応。

### 4. アカウント指定切替・名前の自由変更・Firebase/Firestore ブリッジ
- **アカウント管理モーダル (`AccountHubModal`)**：塾生9名・講師3名のワンクリック切替、**実名 (`rosterName`) / 表示名 (`displayName`) / 目標級 / カラーの自由変更**、招待コード `SUGO-2026` による新規登録（12週ルート自動生成）に対応。
- **Firebase 連携 (`FirebaseConfigModal`)**：`mntb-eiken` 同一プロジェクトでの Google アカウント指定ログイン、Firestore ハイブリッド同期、共通スキーマ準拠 JSON エクスポート（`/api/firebase/export`）に対応。

---

## 主要APIエンドポイント一覧

| Method | Endpoint | 概要 |
|---|---|---|
| GET | `/api/bootstrap` | クラス・生徒・講師・盤面・宿題・提出物・5技能分析データ一括取得 |
| POST / PATCH | `/api/accounts` `/api/accounts/:id` | アカウント新規登録・氏名/プロフィール更新 |
| POST / GET | `/api/firebase/config` `/api/firebase/export` | Firebase設定保存・共通Firestore形式JSON出力 |
| POST | `/api/logs` | 分野別学習ログ記録・マス完了承認申請連動 |
| POST | `/api/tiles` `/api/tiles/:id/status` `/api/tiles/auto` | すごろくマス追加・承認・宿題テキストAI自動変換 |
| POST | `/api/homework` `/api/homework/:id/progress` | ペースメーカー宿題配信（個別/全員・盤面自動追加） |
| GET / POST | `/api/questions` `/api/attempts` | マナトビ単元問題取得・演習スコア記録 |
| POST | `/api/submissions` `/api/submissions/:id/review` | 英作文・S-CBTスピーキング提出および講師採点返却 |
| GET | `/api/submissions/:id/sheet` | A4印刷・PDF保存用『ライティング添削フィードバックシート』生成 |
| GET | `/api/materials/:id/sheet` `/api/export/students.csv` | 12週ルート表/問題プリントA4出力・面談用CSV出力 |
| POST | `/api/messages` `/api/messages/read` `/api/announcements` | 個別チャット連絡・既読更新・クラスお知らせ投稿 |

## ローカル開発コマンド

```bash
npm install
npm run typecheck
npm run build
npm run preview   # http://localhost:3000
```
