/**
 * マナトビ英検の単元IDに紐づくオリジナル問題バンク
 * ---------------------------------------------------------------
 * 市販問題集・過去問の転載は行わず、英検2級／準2級の出題形式に沿って
 * 本アプリ用に書き下ろしたオリジナル問題のみを収録する。
 * 単元ID（例: e2-r1-w1）を渡すと、その回・その大問の問題セットを返す。
 * マナトビ英検側の問題データに差し替える場合は getQuestions() を
 * そのまま置き換えるだけでよい（docs/INTEGRATION.md 参照）。
 */
import type { Skill } from './catalog'

export type Question = {
  id: string
  kind: 'choice' | 'writing' | 'speaking'
  prompt: string
  passage?: string
  script?: string
  choices?: string[]
  answerIndex?: number
  explanation?: string
  audio?: boolean
}

const VOCAB: Record<string, { prompt: string; choices: string[]; answerIndex: number; note: string }[]> = {
  '2級': [
    {
      prompt: 'The company decided to ______ the meeting until next week because the manager was away.',
      choices: ['postpone', 'deliver', 'measure', 'replace'],
      answerIndex: 0,
      note: 'postpone = 延期する。until next week と整合する。',
    },
    {
      prompt: 'Please ______ your seat belt before the plane takes off.',
      choices: ['fasten', 'attach', 'cover', 'spread'],
      answerIndex: 0,
      note: 'fasten a seat belt で「シートベルトを締める」の定型。',
    },
    {
      prompt: 'Her explanation was so ______ that everyone understood the rule immediately.',
      choices: ['convincing', 'ordinary', 'narrow', 'silent'],
      answerIndex: 0,
      note: 'convincing = 説得力のある。',
    },
    {
      prompt: 'The city plans to ______ the old library into a community center.',
      choices: ['convert', 'collect', 'compare', 'consist'],
      answerIndex: 0,
      note: 'convert A into B = AをBに転用する。',
    },
    {
      prompt: 'He was ______ by his teacher for breaking the school rule.',
      choices: ['criticized', 'celebrated', 'invited', 'protected'],
      answerIndex: 0,
      note: 'be criticized for ~ = ~で非難される。',
    },
    {
      prompt: 'The medicine had a strong ______ on her headache.',
      choices: ['effect', 'effort', 'affair', 'event'],
      answerIndex: 0,
      note: 'have an effect on ~ = ~に効果がある。',
    },
  ],
  準2級: [
    {
      prompt: 'I have to ______ my homework before dinner.',
      choices: ['finish', 'finished', 'finishing', 'to finish'],
      answerIndex: 0,
      note: 'have to + 動詞の原形。',
    },
    {
      prompt: 'This bag is ______ than that one.',
      choices: ['heavier', 'heavy', 'heaviest', 'more heavy'],
      answerIndex: 0,
      note: '短い形容詞の比較級は -er。',
    },
    {
      prompt: 'She has lived in Osaka ______ five years.',
      choices: ['for', 'since', 'during', 'until'],
      answerIndex: 0,
      note: 'for + 期間、since + 起点。',
    },
    {
      prompt: 'If it ______ tomorrow, we will cancel the game.',
      choices: ['rains', 'will rain', 'rained', 'raining'],
      answerIndex: 0,
      note: '条件の if 節では未来でも現在形。',
    },
    {
      prompt: 'He is good at ______ pictures of animals.',
      choices: ['drawing', 'draw', 'drew', 'to draw'],
      answerIndex: 0,
      note: 'be good at + 動名詞。',
    },
    {
      prompt: 'Could you tell me ______ the station is?',
      choices: ['where', 'what', 'which', 'who'],
      answerIndex: 0,
      note: '間接疑問文の語順に注意。',
    },
  ],
}

const PASSAGES: { title: string; text: string; questions: { prompt: string; choices: string[]; answerIndex: number; note: string }[] }[] = [
  {
    title: 'Working from Home',
    text: `Many companies now allow their employees to work from home several days a week. Supporters say this system saves commuting time and lets people focus on their tasks. However, some managers worry that new employees cannot learn from watching experienced coworkers. A recent survey found that workers who came to the office at least twice a week were more likely to say they felt supported by their team. The best solution may be a mix: a few days at home for deep work, and a few days in the office for communication.`,
    questions: [
      {
        prompt: 'What is one advantage of working from home mentioned in the passage?',
        choices: ['It reduces the time spent commuting.', 'It raises the salary of employees.', 'It makes meetings shorter.', 'It removes the need for managers.'],
        answerIndex: 0,
        note: '第2文に saves commuting time とある。',
      },
      {
        prompt: 'According to the survey, which workers felt more supported?',
        choices: ['Those who came to the office at least twice a week.', 'Those who never came to the office.', 'Those who worked more than ten hours a day.', 'Those who had no manager.'],
        answerIndex: 0,
        note: 'office に週2回以上来た人ほど supported と感じた。',
      },
    ],
  },
  {
    title: 'Plastic and the Sea',
    text: `Every year, millions of tons of plastic waste flow into the ocean. Sunlight and waves break it into tiny pieces called microplastics, which are eaten by fish and birds. Cleaning the sea is expensive and difficult, so many researchers say the most important step is to stop plastic from entering the water in the first place. Some towns have started charging for plastic bags, and others have built machines that collect trash at river mouths. These small actions, repeated in many places, may be more effective than one large cleanup project.`,
    questions: [
      {
        prompt: 'What happens to plastic waste in the ocean according to the passage?',
        choices: ['It breaks into tiny pieces called microplastics.', 'It disappears completely within a year.', 'It turns into clean water.', 'It is used as food by humans.'],
        answerIndex: 0,
        note: '第2文に break it into tiny pieces called microplastics とある。',
      },
      {
        prompt: 'What do many researchers think is the most important step?',
        choices: ['Stopping plastic from entering the sea.', 'Building larger ships.', 'Eating more fish.', 'Reducing the number of rivers.'],
        answerIndex: 0,
        note: 'stop plastic from entering the water が要点。',
      },
    ],
  },
  {
    title: 'Learning a Language as a Team',
    text: `Studying alone can be hard, especially when the goal is months away. Some teachers now ask students to study in small groups and report their progress to each other once a week. The students do not compete; they simply say what they finished and what they found difficult. In one school, students in these groups missed fewer assignments than students who studied alone. The researchers believe that knowing someone will ask about your progress makes it easier to keep a daily habit.`,
    questions: [
      {
        prompt: 'What do students in the small groups do once a week?',
        choices: ['They report their progress to each other.', 'They take a long examination.', 'They change their teachers.', 'They compete for prizes.'],
        answerIndex: 0,
        note: 'report their progress to each other once a week。',
      },
      {
        prompt: 'Why did the groups miss fewer assignments?',
        choices: ['Because someone would ask about their progress.', 'Because they had more free time.', 'Because the assignments were shorter.', 'Because they studied in a library.'],
        answerIndex: 0,
        note: 'knowing someone will ask about your progress。',
      },
    ],
  },
]

const LISTENING: { script: string; prompt: string; choices: string[]; answerIndex: number; note: string }[] = [
  {
    script: `Man: Excuse me, I'd like to return this jacket. The zipper is broken.\nWoman: Do you have the receipt with you?\nMan: Yes, here it is. I bought it last Saturday.\nWoman: Thank you. Would you like a refund or a new one?`,
    prompt: 'What does the man want to do?',
    choices: ['Return a jacket', 'Buy a new shirt', 'Ask for a job', 'Repair his shoes'],
    answerIndex: 0,
    note: '冒頭で return this jacket と言っている。',
  },
  {
    script: `Woman: Are you coming to the study meeting on Thursday?\nMan: I'd like to, but I have baseball practice until seven.\nWoman: The meeting starts at seven thirty, so you could still make it.\nMan: Then I'll be there.`,
    prompt: 'What will the man do on Thursday?',
    choices: ['Join the study meeting after practice', 'Skip the meeting', 'Practice baseball until nine', 'Ask the woman to change the time'],
    answerIndex: 0,
    note: '7:30開始なので練習後に参加できる。',
  },
  {
    script: `Man: How was your presentation?\nWoman: I was nervous at first, but the audience asked a lot of questions, so I think they were interested.\nMan: That's a good sign.`,
    prompt: 'How does the woman feel about her presentation?',
    choices: ['She thinks it went well.', 'She thinks it was too short.', 'She wants to cancel it.', 'She was not prepared.'],
    answerIndex: 0,
    note: '質問が多く出た＝関心を持たれた、と前向きに捉えている。',
  },
  {
    script: `Woman: The train is delayed by twenty minutes because of strong wind.\nMan: Then I should call the office and tell them I'll be late.\nWoman: There's a phone near the ticket gate.`,
    prompt: 'Why is the train delayed?',
    choices: ['Because of strong wind', 'Because of an accident', 'Because of heavy snow', 'Because of a strike'],
    answerIndex: 0,
    note: 'because of strong wind と明言。',
  },
]

const WRITING_PROMPTS = [
  'Some people think students should study abroad during high school. Do you agree with this idea? Write 80–100 words with two reasons.',
  'Some people think smartphones should be banned in schools. Do you agree? Write 80–100 words with two reasons.',
  'Some people think it is better to start learning English at a very young age. Do you agree? Write 80–100 words with two reasons.',
  'Some people think university education should be free for everyone. Do you agree? Write 80–100 words with two reasons.',
]

const SPEAKING_SETS = [
  {
    passage:
      'Many schools have started a "no homework day" once a month. On that day, students are asked to spend time with their families or read a book they choose. Teachers say students come back more relaxed and ready to learn. Some parents, however, worry that their children will fall behind. The schools answer that one day a month does not change the total amount of study much, but it gives students a chance to rest.',
    q1: 'Please look at the passage. According to the passage, what do teachers say about students after the no homework day?',
    q2: 'What do some parents worry about?',
    q3: 'Do you think schools should have more no homework days? Why?',
    q4: 'Today, many students use smartphones for study. Do you think this is a good idea?',
  },
  {
    passage:
      'A city in Japan started a program that lends bicycles to students for free. Students can pick up a bicycle at school and return it at any station in the city. The city hopes this will reduce the number of students who come to school by car. In the first year, about 400 students joined the program, and the number of cars near the school dropped by 15 percent.',
    q1: 'According to the passage, what can students do with the bicycles?',
    q2: 'What did the city hope to reduce?',
    q3: 'Do you think free bicycle programs are good for cities? Why?',
    q4: 'Some people say students should not use smartphones while walking. Do you agree?',
  },
]

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

export function getQuestions(unitCode: string, skill: Skill, grade: '2級' | '準2級', problems: number): Question[] {
  const seed = hash(unitCode)
  const round = Number(unitCode.match(/r(\d+)/)?.[1] ?? 1)
  const list: Question[] = []

  if (skill === 'vocab') {
    const pool = VOCAB[grade]
    const take = Math.min(problems, 6)
    for (let i = 0; i < take; i++) {
      const item = pool[(seed + i * 3 + round) % pool.length]
      list.push({
        id: `${unitCode}-q${i + 1}`,
        kind: 'choice',
        prompt: item.prompt,
        choices: item.choices,
        answerIndex: item.answerIndex,
        explanation: item.note,
      })
    }
    return list
  }

  if (skill === 'reading') {
    const p = PASSAGES[round % PASSAGES.length]
    list.push({
      id: `${unitCode}-p`,
      kind: 'choice',
      prompt: p.title,
      passage: p.text,
      choices: [],
    })
    p.questions.forEach((q, i) => {
      list.push({
        id: `${unitCode}-q${i + 1}`,
        kind: 'choice',
        prompt: q.prompt,
        passage: p.text,
        choices: q.choices,
        answerIndex: q.answerIndex,
        explanation: q.note,
      })
    })
    return list
  }

  if (skill === 'listening') {
    const count = Math.min(4, Math.max(2, Math.round(problems / 3)))
    for (let i = 0; i < count; i++) {
      const item = LISTENING[(seed + i * 2 + round) % LISTENING.length]
      list.push({
        id: `${unitCode}-q${i + 1}`,
        kind: 'choice',
        prompt: item.prompt,
        script: item.script,
        audio: true,
        choices: item.choices,
        answerIndex: item.answerIndex,
        explanation: item.note,
      })
    }
    return list
  }

  if (skill === 'writing') {
    return [
      {
        id: `${unitCode}-w`,
        kind: 'writing',
        prompt: WRITING_PROMPTS[round % WRITING_PROMPTS.length],
      },
    ]
  }

  const set = SPEAKING_SETS[round % SPEAKING_SETS.length]
  return [
    { id: `${unitCode}-sp-0`, kind: 'speaking', prompt: 'Read the passage aloud.', passage: set.passage },
    { id: `${unitCode}-sp-1`, kind: 'speaking', prompt: set.q1, passage: set.passage },
    { id: `${unitCode}-sp-2`, kind: 'speaking', prompt: set.q2, passage: set.passage },
    { id: `${unitCode}-sp-3`, kind: 'speaking', prompt: set.q3 },
    { id: `${unitCode}-sp-4`, kind: 'speaking', prompt: set.q4 },
  ]
}
