/**
 * マナトビ英検 / すごろく 共通カタログ
 * ---------------------------------------------------------------
 * マナトビ英検（mntb-eiken）の chapterCatalog と同じ「単元ID」体系を
 * そのまま扱えるようにしたカタログ。宿題配信・ルート作成・演習・
 * 学習時間集計はすべてこの単元IDをキーに連動する。
 *
 * 単元ID: `e2`  = 英検2級, `e25` = 英検準2級
 *         `r{n}` = 第n回, `w1|w2|w3` = 筆記大問, `l1|l2|l3` = リスニング部
 *         `wr` = ライティング, `sp` = スピーキング
 */

export type Skill = 'vocab' | 'reading' | 'listening' | 'writing' | 'speaking'
export type Grade = '2級' | '準2級'

export const SKILL_LABEL: Record<Skill, string> = {
  vocab: '語彙',
  reading: 'リーディング',
  listening: 'リスニング',
  writing: 'ライティング',
  speaking: 'スピーキング',
}

export const SKILL_COLOR: Record<Skill, string> = {
  vocab: '#B8894A',
  reading: '#2F6D5A',
  listening: '#3A5C8C',
  writing: '#9A4A6B',
  speaking: '#8A6A3A',
}

export const GRADE_CODE: Record<Grade, string> = { '2級': 'e2', '準2級': 'e25' }

type PartDef = { key: string; part: string; skill: Skill; problems: number }

const PARTS: PartDef[] = [
  { key: 'w1', part: '筆記 大問1 語彙', skill: 'vocab', problems: 20 },
  { key: 'w2', part: '筆記 大問2 長文', skill: 'reading', problems: 6 },
  { key: 'w3', part: '筆記 大問3 長文', skill: 'reading', problems: 5 },
  { key: 'l1', part: 'リスニング 第1部', skill: 'listening', problems: 10 },
  { key: 'l2', part: 'リスニング 第2部', skill: 'listening', problems: 10 },
  { key: 'l3', part: 'リスニング 第3部', skill: 'listening', problems: 5 },
  { key: 'wr', part: 'ライティング', skill: 'writing', problems: 1 },
  { key: 'sp', part: 'S-CBT スピーキング', skill: 'speaking', problems: 5 },
]

export type Unit = {
  code: string
  grade: Grade
  round: number
  part: string
  skill: Skill
  problems: number
  label: string
}

function buildUnits(): Unit[] {
  const units: Unit[] = []
  for (const grade of ['準2級', '2級'] as Grade[]) {
    for (let round = 1; round <= 6; round++) {
      for (const p of PARTS) {
        units.push({
          code: `${GRADE_CODE[grade]}-r${round}-${p.key}`,
          grade,
          round,
          part: p.part,
          skill: p.skill,
          problems: p.problems,
          label: `${grade} 第${round}回 ${p.part}`,
        })
      }
    }
    // パス単（単語帳）セクション ── マナトビ英検の語彙カードと同番号
    for (let s = 1; s <= 5; s++) {
      units.push({
        code: `${GRADE_CODE[grade]}-v-s${s}`,
        grade,
        round: 0,
        part: `パス単 Section ${s}`,
        skill: 'vocab',
        problems: 100,
        label: `${grade} パス単 Section ${s}`,
      })
    }
  }
  return units
}

export const UNITS: Unit[] = buildUnits()

export const UNIT_MAP: Record<string, Unit> = Object.fromEntries(
  UNITS.map((u) => [u.code, u]),
)

export function unitsForGrade(grade: Grade): Unit[] {
  return UNITS.filter((u) => u.grade === grade)
}

/* ------------------------------------------------------------------ */
/* 教材棚（講師がガチャ不要で即配布できるPDF一式）                      */
/* ------------------------------------------------------------------ */

export type Material = {
  id: string
  title: string
  category: 'マナトビ教材' | '過去問' | '市販参考書' | '塾オリジナル'
  grade: Grade
  pages: number
  description: string
  unitCodes: string[]
  tone: string
}

export const MATERIALS: Material[] = [
  ...([1, 2, 3, 4, 5, 6] as number[]).flatMap((n) => [
    {
      id: `mntb-w-${n}`,
      title: `マナトビ英検 2級 一次筆記 第${n}回`,
      category: 'マナトビ教材' as const,
      grade: '2級' as Grade,
      pages: 8,
      description: '大問1〜3＋解答解説。授業中の板書用レイアウト。',
      unitCodes: [`e2-r${n}-w1`, `e2-r${n}-w2`, `e2-r${n}-w3`],
      tone: '#2F6D5A',
    },
    {
      id: `mntb-l-${n}`,
      title: `マナトビ英検 2級 リスニング 第${n}回`,
      category: 'マナトビ教材' as const,
      grade: '2級' as Grade,
      pages: 6,
      description: '第1部〜第3部＋スクリプト・音声はアプリ内再生。',
      unitCodes: [`e2-r${n}-l1`, `e2-r${n}-l2`, `e2-r${n}-l3`],
      tone: '#3A5C8C',
    },
  ]),
  ...([1, 2, 3] as number[]).map((n) => ({
    id: `past-2-${n}`,
    title: `英検2級 過去問 第${n}回（2024年度）`,
    category: '過去問' as const,
    grade: '2級' as Grade,
    pages: 16,
    description: '本番形式の通し演習。時間配分シート付き。',
    unitCodes: [`e2-r${n}-w1`, `e2-r${n}-w2`],
    tone: '#8A8279',
  })),
  ...([1, 2, 3, 4, 5] as number[]).map((s) => ({
    id: `pass-2-${s}`,
    title: `パス単 英検2級 Section ${s}`,
    category: '市販参考書' as const,
    grade: '2級' as Grade,
    pages: 12,
    description: '見出し語100語＋例文。CEFR帯チェック済み。',
    unitCodes: [`e2-v-s${s}`],
    tone: '#B8894A',
  })),
  ...([1, 2, 3, 4] as number[]).map((c) => ({
    id: `takeoka-${c}`,
    title: `竹岡の英検2級マスター 第${c}章`,
    category: '市販参考書' as const,
    grade: '2級' as Grade,
    pages: 10,
    description: '文法・語法の講義ノート。授業前配布用。',
    unitCodes: [`e2-r${c}-w1`],
    tone: '#9A4A6B',
  })),
  {
    id: 'route-12w',
    title: 'すごろく塾 英検2級 12週間ルート表',
    category: '塾オリジナル',
    grade: '2級',
    pages: 2,
    description: '2月開講→7月合格までの週次計画。面談でそのまま使用。',
    unitCodes: [],
    tone: '#C8352B',
  },
  ...Array.from({ length: 12 }, (_, i) => ({
    id: `quiz-w${i + 1}`,
    title: `2級必須語彙 週次小テスト 第${i + 1}回`,
    category: '塾オリジナル' as const,
    grade: '2級' as Grade,
    pages: 2,
    description: '50問／白黒印刷対応・解答付き。',
    unitCodes: [`e2-v-s${Math.min(5, Math.floor(i / 3) + 1)}`],
    tone: '#2F6D5A',
  })),
]

/* ------------------------------------------------------------------ */
/* 12週カリキュラム（ルート自動生成テンプレート）                       */
/* ------------------------------------------------------------------ */

export type RouteTemplateTile = {
  week: number
  title: string
  subtitle: string
  sourceType: 'manatobi' | 'book' | 'past' | 'custom'
  unitCodes: string[]
  skill: Skill
  minutes: number
}

export const ROUTE_12W: RouteTemplateTile[] = [
  { week: 1, title: 'パス単 Section 1', subtitle: 'まずは300語の土台づくり', sourceType: 'book', unitCodes: ['e2-v-s1'], skill: 'vocab', minutes: 30 },
  { week: 2, title: 'マナトビ 2級 筆記 第1回', subtitle: '大問1 語彙＋大問2 長文', sourceType: 'manatobi', unitCodes: ['e2-r1-w1', 'e2-r1-w2'], skill: 'vocab', minutes: 45 },
  { week: 3, title: 'マナトビ 2級 リスニング 第1回', subtitle: '第1部・第2部を音読しながら', sourceType: 'manatobi', unitCodes: ['e2-r1-l1', 'e2-r1-l2'], skill: 'listening', minutes: 40 },
  { week: 4, title: '竹岡の英検2級マスター 第1章', subtitle: '文法の型を固める', sourceType: 'book', unitCodes: ['e2-r2-w1'], skill: 'reading', minutes: 50 },
  { week: 5, title: 'マナトビ 2級 筆記 第2回', subtitle: '大問3 長文読解', sourceType: 'manatobi', unitCodes: ['e2-r2-w3'], skill: 'reading', minutes: 45 },
  { week: 6, title: 'パス単 Section 2', subtitle: 'CEFR B1 の必須語を固める', sourceType: 'book', unitCodes: ['e2-v-s2'], skill: 'vocab', minutes: 30 },
  { week: 7, title: '英検2級 過去問 第1回', subtitle: '時間を測って通し演習', sourceType: 'past', unitCodes: ['e2-r3-w1', 'e2-r3-w2'], skill: 'reading', minutes: 70 },
  { week: 8, title: 'マナトビ 2級 リスニング 第2回', subtitle: '第3部の要点メモを取る', sourceType: 'manatobi', unitCodes: ['e2-r3-l3'], skill: 'listening', minutes: 40 },
  { week: 9, title: 'ライティング 型の習得', subtitle: '80〜100語で意見を書く', sourceType: 'manatobi', unitCodes: ['e2-r4-wr'], skill: 'writing', minutes: 40 },
  { week: 10, title: 'S-CBT スピーキング実践', subtitle: '音読＋No.1〜4録音トレーニング', sourceType: 'manatobi', unitCodes: ['e2-r2-sp'], skill: 'speaking', minutes: 35 },
  { week: 11, title: 'パス単 Section 4 & 過去問2', subtitle: '得点源の2級語彙＋苦手大問', sourceType: 'book', unitCodes: ['e2-v-s4', 'e2-r4-w3'], skill: 'vocab', minutes: 55 },
  { week: 12, title: '英検2級 過去問 第3回', subtitle: '本番同様の総仕上げ', sourceType: 'past', unitCodes: ['e2-r5-w1', 'e2-r5-w2', 'e2-r5-l1'], skill: 'reading', minutes: 90 },
]
