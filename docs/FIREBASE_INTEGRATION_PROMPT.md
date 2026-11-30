# ジェンスパーク用プロンプト：すごろく × mntb-eiken Firebase接続・移行

あなたは、オンライン塾向け英検学習アプリ「すごろく」のデータ移行・Firebase統合担当です。

## 目的

GitHubリポジトリ `https://github.com/mntobira/sugoroku-app` のすごろくアプリを、既存の `mntb-eiken` と同じFirebaseプロジェクトへ接続し、現在のすごろくデータをFirestoreへ移行してください。

既存のFirebaseプロジェクトは次のとおりです。

- Firebase projectId: `manatobi-eiken`
- Auth domain: `manatobi-eiken.firebaseapp.com`
- Storage bucket: `manatobi-eiken.firebasestorage.app`
- 既存アプリのFirebase Web設定は、すごろく側の `src/client/lib/firebase.ts` に既定値として設定済み

Firebase Web設定値は公開情報です。ただし、Firebase Admin SDKの秘密鍵、サービスアカウントJSON、秘密トークンはブラウザコードやGitHubへ絶対に保存しないでください。

## すごろく側の現状

- フロントエンド: React + Vite
- API: Hono
- 現在のデータ層: D1互換API。Vercelでは `src/server/lib/memory-d1.ts` によるデモ用インメモリ層
- Firebaseブリッジ: `src/client/lib/firebase.ts`
- Googleログイン、Firestore疎通確認、学習ログのFirestoreミラー書き込みを実装済み
- Firebase設定モード: `hybrid`
- Vercel: `https://sugoroku-mmpk048e4-mntobira.vercel.app`
- APIヘルス: `https://sugoroku-mmpk048e4-mntobira.vercel.app/api/health`

## 実施内容

### 1. Firebase接続確認

1. Firebase Web SDKで `manatobi-eiken` に接続する。
2. Firestore、Firebase Authentication、必要なら Firebase Storage の利用可否を確認する。
3. Googleログインについて、以下のドメインをFirebase Authenticationの承認済みドメインへ追加する。
   - `sugoroku-mmpk048e4-mntobira.vercel.app`
   - 本番ドメインが追加された場合はそのドメイン
4. Firebaseの既存コレクションを削除・上書きしない。

### 2. データ移行

すごろくの現行データを、次のFirestoreコレクションへ移行する。既存ドキュメントと衝突する場合は、IDに `sugoroku_` プレフィックスを付けるか、すごろく専用フィールドを追加して安全に分離する。

- `sugoroku_members/{memberId}`
- `sugoroku_classes/{classId}`
- `sugoroku_routes/{routeId}`
- `sugoroku_tiles/{tileId}`
- `sugoroku_homework/{homeworkId}`
- `sugoroku_homework_progress/{homeworkId_studentId}`
- `sugoroku_study_logs/{logId}`
- `sugoroku_submissions/{submissionId}`
- `sugoroku_attempts/{attemptId}`
- `sugoroku_messages/{messageId}`
- `sugoroku_announcements/{announcementId}`

すべてのドキュメントに、将来の複数塾対応のため次のフィールドを付与する。

```json
{
  "tenantId": "sugoroku-default",
  "source": "sugoroku-app",
  "migratedAt": "server timestamp"
}
```

### 3. mntb-eikenとの共有ルール

- Firebase AuthenticationのユーザーIDは共通利用してよい。
- `users/{uid}/sugoroku_study_logs/{dateKey}` は既存のすごろくミラー形式として利用する。
- `sugoroku_members` と既存の `users` を自動統合する場合は、メールアドレスではなくFirebase UIDを最優先キーにする。
- 既存の `mntb-eiken` 側データを変更する前に、必ずバックアップまたはエクスポートを作成する。
- 既存アプリのコレクション、ルール、Cloud Functionsを無断で削除・変更しない。

### 4. セキュリティルール

最初は開発用に検証し、その後本番用に次の原則でFirestoreルールを作成する。

- 未認証ユーザーは読み書き不可
- 認証済みユーザーは自分のプロフィールと自分の学習ログのみ読み書き可
- 講師・管理者は所属クラスの生徒データを読み取り可
- 生徒は他の生徒の個人情報・メッセージ・提出物を読み取り不可
- `tenantId` が一致しないドキュメントへのアクセス不可
- `allow read, write: if true` は使用しない

### 5. 移行の検証

次の項目を実行して結果を報告する。

1. Firebase接続テスト
2. Googleログインテスト
3. すごろく盤面の表示
4. 学習ログの追加とFirestore反映
5. 英作文提出と講師レビュー
6. メッセージ送受信
7. Firestoreルールの権限テスト
8. 既存 `mntb-eiken` データが壊れていないことの確認

## 完了条件

- すごろくアプリから `manatobi-eiken` Firebaseへ接続できる
- Googleログインが動く
- 学習ログがFirestoreへ書き込まれる
- すごろく固有データが `sugoroku_` コレクションに分離される
- 既存の `mntb-eiken` データを破壊していない
- Firebaseルールと移行結果を説明できる
- 変更したファイル、実行したコマンド、確認結果、残課題を最後に一覧化する

不明な点があっても既存コレクションを削除せず、まず読み取り専用の調査とバックアップを行ってください。
