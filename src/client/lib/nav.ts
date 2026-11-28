export type View =
  | 'home' | 'board' | 'record' | 'practice'
  | 'classroom' | 'approvals' | 'detail' | 'dispatch' | 'materials'
  | 'messages' | 'news'

export type GoOpts = { student?: string; unit?: string | null; thread?: string | null }
export type GoFn = (v: View, opts?: GoOpts) => void
