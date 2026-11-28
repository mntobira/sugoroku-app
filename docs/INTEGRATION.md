# マナトビ英検（mntb-eiken）連携メモ

本アプリは「すごろく」社内アプリの**先行プロトタイプ**として、単独リポジトリで動く形にしています。
本番では `mntobira/mntb-eiken` の `eiken-app/` 配下へ、`src/sugoroku/` として移植する前提です。

## 1. 単元IDの一致（最重要）

`src/server/content/catalog.ts` の `UNITS` は、マナトビ英検の `chapterCatalog.ts` と同じ命名規則です。

| 本アプリ | マナトビ側 | 意味 |
|---|---|---|
| `e2-r{n}-w1/w2/w3` | 同じ | 2級 第n回 筆記 大問1/2/3 |
| `e2-r{n}-l1/l2/l3` | 同じ | 2級 第n回 リスニング 第1/2/3部 |
| `e2-r{n}-wr` / `-sp` | 同じ | ライティング / スピーキング |
| `e2-v-s{n}` | 同じ | パス単 Section n |
| `e25-*` | 同じ | 準2級 |

移植時は `UNITS` の生成部分を `chapterCatalog` からの import に差し替え、`UNIT_MAP` だけ残せば全画面が追随します。

## 2. 問題データの差し替え

`src/server/content/questions.ts` の `getQuestions(unitCode, skill, grade, problems)` が唯一の入口です。
現在は本アプリ用に書き下ろしたオリジナル問題（市販・過去問の転載なし）を返します。
マナトビ側の問題データに切り替える場合は、この関数の中身だけを置き換えてください。

## 3. Firestore への移行対応表

| 本アプリ（D1） | Firestore パス |
|---|---|
| `students` | `classrooms/{classId}/sugoroku_members/{uid}` |
| `study_logs` | `users/{uid}/sugoroku_study_logs/{dateKey}` |
| `tiles` / `routes` | `classrooms/{classId}/routes/{uid}/tiles/{tileId}` |
| `homework` / `homework_progress` | `classrooms/{classId}/assignments/{assignmentId}`（＋`progress/{uid}`） |
| `submissions`(writing) | `classrooms/{classId}/writing_submissions/{id}` |
| `submissions`(speaking) | `classrooms/{classId}/speaking_submissions/{id}` + Storage `sugoroku_speaking/**` |
| `messages` | `classrooms/{classId}/threads/{threadId}/messages/{id}` |
| `announcements` | `classrooms/{classId}/announcements/{id}` |

フィールド名（`totalActiveSeconds` / `byGradeSkill` / `dailyQuotaProblems` / `targetStudentUids` /
`rosterName` / `review`）は本アプリのAPI名と対応させてあります。詳細は `src/client/lib/types.ts`。

## 4. 認証・権限（AI4担当領域 / 未実装）

本プロトタイプは**デモモード**で、ロール切替はUI上のトグルです。本番では以下が必要です。

1. Googleログイン（ポップアップブロック時はリダイレクト）
2. 招待コード `SUGO-2026` によるクラス参加
3. `role: 'owner' | 'staff' | 'student'` による管理者ポータル認可
4. `firestore.rules` / `storage.rules`：生徒は自分のデータのみ、講師は担当クラスのみ
5. 塾生の広告非表示（`useJukuAdFree` / `adSuppress` 連動）

## 5. 音声データ

現在、S-CBTスピーキングの録音は `MediaRecorder` → 端末内 `Blob URL` で再生のみ（アップロードなし）。
本番では Storage（`sugoroku_speaking/{classId}/{uid}/{submissionId}/{partId}.webm`）へ保存し、
5MB上限・音声MIME制限をルールで担保してください。
