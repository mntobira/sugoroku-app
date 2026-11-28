import React, { useMemo, useState } from 'react'
import { useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { Card, Label, Empty } from '../../lib/ui'
import {
  IconDoc, IconDownload, IconPrint, IconSearch, IconBook, IconArrowRight, IconStar,
} from '../../lib/icons'

const CATS = ['すべて', 'マナトビ教材', '過去問', '市販参考書', '塾オリジナル'] as const

export function MaterialsScreen({ go }: { go: GoFn }) {
  const data = useData()
  const [cat, setCat] = useState<(typeof CATS)[number]>('すべて')
  const [gradeFilter, setGradeFilter] = useState<'all' | '2級' | '準2級'>('all')
  const [q, setQ] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const materials = data.catalog.materials

  const filtered = useMemo(
    () =>
      materials.filter(
        (m) =>
          (cat === 'すべて' || m.category === cat) &&
          (gradeFilter === 'all' || m.grade === gradeFilter) &&
          (!q || m.title.includes(q) || m.description.includes(q)),
      ),
    [materials, cat, gradeFilter, q],
  )

  const active = filtered.find((m) => m.id === selectedId) ?? filtered[0] ?? null

  return (
    <div className="fade-in">
      {/* 1行フィルタバー */}
      <div className="row gap-8 mb-10 wrap" style={{ justifyContent: 'space-between' }}>
        <div className="row gap-6 wrap">
          <div className="seg-tabs">
            {CATS.map((c) => (
              <button key={c} className={`seg-tab${cat === c ? ' active' : ''}`} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
          </div>

          <div className="seg-tabs">
            {(['all', '2級', '準2級'] as const).map((g) => (
              <button key={g} className={`seg-tab${gradeFilter === g ? ' active' : ''}`} onClick={() => setGradeFilter(g)}>
                {g === 'all' ? '全級' : g}
              </button>
            ))}
          </div>
        </div>

        <div style={{ position: 'relative', width: 220 }}>
          <IconSearch size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', opacity: 0.45 }} />
          <input
            className="input"
            style={{ paddingLeft: 30, paddingTop: 6, paddingBottom: 6 }}
            placeholder="教材を検索..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      {/* マスター・ディテール（左：コンパクト一覧 ／ 右：選択教材プレビュー＆即時PDF出力） */}
      <div className="master-detail">
        <Card className="card-flush">
          <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--line)' }}>
            <span className="card-label" style={{ marginBottom: 0 }}>配布・印刷可能教材 ({filtered.length} / {materials.length}点)</span>
          </div>
          {filtered.length === 0 ? (
            <div style={{ padding: 18 }}>
              <Empty icon={<IconDoc size={22} />} title="該当する教材がありません" />
            </div>
          ) : (
            <div className="list pane-scroll">
              {filtered.map((m) => {
                const isSel = active?.id === m.id
                return (
                  <button
                    key={m.id}
                    className={`list-row focusable${isSel ? ' is-active' : ''}`}
                    onClick={() => setSelectedId(m.id)}
                  >
                    <span style={{ width: 4, height: 28, borderRadius: 3, background: m.tone, flexShrink: 0 }} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row gap-6">
                        <span className="badge badge-outline" style={{ fontSize: 9.5, padding: '1px 5px' }}>{m.grade}</span>
                        <span className="tiny faint">{m.category}</span>
                      </div>
                      <div className="serif clamp-1" style={{ fontSize: 13, fontWeight: 700, marginTop: 1 }}>{m.title}</div>
                    </div>
                    <span className="tiny num faint nowrap">{m.pages}p</span>
                  </button>
                )
              })}
            </div>
          )}
        </Card>

        <Card>
          {active ? (
            <div className="stack gap-12">
              <div>
                <div className="row gap-6 mb-4">
                  <span className="badge badge-ink">{active.grade}</span>
                  <span className="badge badge-outline">{active.category}</span>
                  <span className="tiny num faint" style={{ marginLeft: 'auto' }}>全{active.pages}ページ構成</span>
                </div>
                <h2 style={{ fontSize: 16.5 }}>{active.title}</h2>
                <p className="small muted mt-6" style={{ lineHeight: 1.65 }}>{active.description}</p>
              </div>

              <div>
                <Label>連動するマナトビ単元 ({active.unitCodes.length}件)</Label>
                {active.unitCodes.length === 0 ? (
                  <div className="tiny faint">カリキュラム全体表・週次小テスト教材</div>
                ) : (
                  <div className="stack gap-4">
                    {active.unitCodes.map((code) => {
                      const u = data.catalog.units.find((x) => x.code === code)
                      return (
                        <div key={code} className="row gap-8 card card-paper" style={{ padding: '7px 10px' }}>
                          <IconBook size={13} className="faint" />
                          <span className="tiny grow" style={{ fontWeight: 600 }}>{u?.label ?? code}</span>
                          <span className="tiny num faint">{u ? `${u.problems}問` : ''}</span>
                          {u && (
                            <button className="btn-quiet" style={{ fontSize: 11, padding: '2px 6px' }} onClick={() => go('practice', { unit: code })}>
                              問題確認 <IconArrowRight size={11} />
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="card card-paper" style={{ padding: '9px 11px' }}>
                <div className="row gap-6">
                  <IconStar size={13} style={{ color: 'var(--gold)' }} />
                  <span className="tiny muted">ガチャ不要で即座にA4白黒印刷・PDF配布できます。</span>
                </div>
              </div>

              <div className="row gap-8">
                <a
                  className="btn btn-ghost grow focusable"
                  href={`/api/materials/${active.id}/sheet?print=1`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <IconPrint size={14} /> A4印刷ダイアログ
                </a>
                <a
                  className="btn btn-primary grow focusable"
                  href={`/api/materials/${active.id}/sheet`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <IconDownload size={14} /> プリントシートを開く
                </a>
              </div>
            </div>
          ) : (
            <Empty title="左のリストから教材を選択してください" />
          )}
        </Card>
      </div>
    </div>
  )
}
