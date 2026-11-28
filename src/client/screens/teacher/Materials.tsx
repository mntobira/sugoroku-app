import React, { useMemo, useState } from 'react'
import { useStore, useData } from '../../lib/store'
import type { GoFn } from '../../lib/nav'
import { Card, Label, Badge, Sheet, useToast, Empty, SectionHead } from '../../lib/ui'
import {
  IconDoc, IconDownload, IconPrint, IconSearch, IconBook, IconArrowRight,
  IconPen, IconHeadphone, IconStar, IconFilter, IconLink,
} from '../../lib/icons'

const CATS = ['すべて', 'マナトビ教材', '過去問', '市販参考書', '塾オリジナル'] as const

export function MaterialsScreen({ go }: { go: GoFn }) {
  const data = useData()
  const toast = useToast()
  const [cat, setCat] = useState<(typeof CATS)[number]>('すべて')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const materials = data.catalog.materials

  const filtered = useMemo(
    () =>
      materials.filter(
        (m) =>
          (cat === 'すべて' || m.category === cat) &&
          (!q || m.title.includes(q) || m.description.includes(q)),
      ),
    [materials, cat, q],
  )

  const grouped = useMemo(() => {
    const g: Record<string, typeof materials> = {}
    for (const m of filtered) (g[m.category] ??= []).push(m)
    return g
  }, [filtered])

  const active = materials.find((m) => m.id === open)

  return (
    <div className="fade-in">
      <div className="row gap-12 mb-16" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <div className="eyebrow" style={{ marginBottom: 4 }}>Teacher library</div>
          <h1 style={{ fontSize: 23 }}>教材棚</h1>
          <p className="tiny faint" style={{ marginTop: 5 }}>
            ガチャ不要で、その場で印刷・配布できます。
          </p>
        </div>
        <span className="badge badge-outline">{materials.length}点</span>
      </div>

      <div className="row gap-8 mb-12">
        <div className="grow" style={{ position: 'relative' }}>
          <IconSearch size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', opacity: 0.4 }} />
          <input
            className="input"
            style={{ paddingLeft: 34 }}
            placeholder="教材名で検索"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="教材検索"
          />
        </div>
      </div>

      <div className="row gap-6 mb-20" style={{ overflowX: 'auto', paddingBottom: 2 }}>
        {CATS.map((c) => (
          <button
            key={c}
            className={`chip${cat === c ? ' on' : ''}`}
            onClick={() => setCat(c)}
            style={{ fontSize: 11.5, padding: '5px 11px', whiteSpace: 'nowrap' }}
          >
            {c}
          </button>
        ))}
      </div>

      {Object.entries(grouped).map(([category, list]) => (
        <section key={category} className="mb-20">
          <SectionHead eyebrow={`${list.length} items`} title={category} />
          <div className="grid grid-2">
            {list.map((m) => (
              <button
                key={m.id}
                className="card card-hover focusable"
                style={{ textAlign: 'left', padding: 0, overflow: 'hidden', display: 'flex' }}
                onClick={() => setOpen(m.id)}
              >
                <div
                  style={{
                    width: 5, background: m.tone, flexShrink: 0,
                  }}
                />
                <div style={{ padding: '13px 14px', flex: 1, minWidth: 0 }}>
                  <div className="row gap-6" style={{ marginBottom: 5 }}>
                    <span className="badge badge-outline" style={{ fontSize: 9.5, padding: '1px 6px' }}>{m.grade}</span>
                    <span className="tiny faint num" style={{ marginLeft: 'auto' }}>{m.pages}p</span>
                  </div>
                  <div className="serif clamp-2" style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.5 }}>{m.title}</div>
                  <div className="tiny faint clamp-2" style={{ marginTop: 4, lineHeight: 1.5 }}>{m.description}</div>
                </div>
              </button>
            ))}
          </div>
        </section>
      ))}

      {filtered.length === 0 && <Empty icon={<IconDoc size={24} />} title="該当する教材がありません" hint="検索語やカテゴリを変更してください。" />}

      <Card className="mt-20 mb-28" style={{ background: 'var(--paper-2)' }}>
        <div className="row gap-10">
          <IconLink size={16} className="faint" />
          <div className="grow">
            <div className="small" style={{ fontWeight: 600 }}>マナトビ英検の教材と単元IDで直結</div>
            <div className="tiny faint" style={{ lineHeight: 1.7 }}>
              各教材は単元ID（例: e2-r2-w1）に紐づいています。宿題配信・盤面・学習時間はこのIDで連動します。
            </div>
          </div>
          <button className="btn btn-ghost btn-sm nowrap focusable" onClick={() => go('dispatch')}>
            宿題へ
            <IconArrowRight size={12} />
          </button>
        </div>
      </Card>

      {/* ---------------- detail ---------------- */}
      <Sheet
        open={!!active}
        onClose={() => setOpen(null)}
        title={active?.title}
        subtitle={active ? `${active.category} ・ ${active.grade} ・ 全${active.pages}ページ` : undefined}
        wide
        footer={
          active && (
            <div className="row gap-8">
              <a
                className="btn btn-ghost grow focusable"
                href={`/api/materials/${active.id}/sheet?print=1`}
                target="_blank"
                rel="noreferrer"
              >
                <IconPrint size={15} />
                印刷プレビュー
              </a>
              <a
                className="btn btn-primary grow focusable"
                href={`/api/materials/${active.id}/sheet`}
                target="_blank"
                rel="noreferrer"
              >
                <IconDownload size={15} />
                シートを開く（PDF保存）
              </a>
            </div>
          )
        }
      >
        {active && (
          <div>
            <div className="card" style={{ background: 'var(--paper-2)', padding: 14 }}>
              <p className="small muted" style={{ lineHeight: 1.75 }}>{active.description}</p>
            </div>

            <Label>収録単元</Label>
            <div className="stack gap-6" style={{ marginTop: 6, gap: 5 }}>
              {active.unitCodes.length === 0 && <span className="tiny faint">単元指定なし（ルート表・小テストなど）</span>}
              {active.unitCodes.map((code) => {
                const u = data.catalog.units.find((x) => x.code === code)
                return (
                  <div key={code} className="row gap-8 card" style={{ padding: '9px 11px' }}>
                    <IconBook size={13} className="faint" />
                    <span className="tiny grow">{u?.label ?? code}</span>
                    <span className="tiny num faint">{u ? `${u.problems}問` : ''}</span>
                    {u && (
                      <button
                        className="btn-quiet"
                        style={{ padding: 2 }}
                        onClick={() => { setOpen(null); go('practice', { unit: code }) }}
                        aria-label="演習へ"
                      >
                        <IconArrowRight size={13} style={{ opacity: 0.45 }} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="card card-paper mt-16" style={{ padding: 13, marginTop: 14 }}>
              <div className="row gap-8">
                <IconStar size={14} style={{ color: 'var(--gold)' }} />
                <div className="grow">
                  <div className="tiny" style={{ fontWeight: 700 }}>配布のヒント</div>
                  <div className="tiny muted" style={{ lineHeight: 1.7 }}>
                    教室では印刷、自習時はアプリ内で演習、面談では学習ログと合わせて提示。同じ単元IDなので記録が二重管理になりません。
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}
