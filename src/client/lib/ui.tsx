import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { IconClose } from './icons'

/* ---------------- Sheet (bottom sheet / modal) ---------------- */

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide,
}: {
  open: boolean
  onClose: () => void
  title?: string
  subtitle?: string
  children: React.ReactNode
  footer?: React.ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" style={wide ? { maxWidth: 760 } : undefined} role="dialog" aria-modal="true">
        <div className="sheet-grip" />
        {(title || subtitle) && (
          <div className="row gap-12" style={{ alignItems: 'flex-start', marginBottom: 16 }}>
            <div className="grow">
              {title && <h2 style={{ fontSize: 19 }}>{title}</h2>}
              {subtitle && <p className="small muted" style={{ marginTop: 4 }}>{subtitle}</p>}
            </div>
            <button className="btn-quiet focusable" onClick={onClose} aria-label="閉じる" style={{ padding: 6 }}>
              <IconClose size={20} />
            </button>
          </div>
        )}
        {children}
        {footer && <div className="mt-20">{footer}</div>}
      </div>
    </div>
  )
}

/* ---------------- Toast ---------------- */

type ToastMsg = { id: number; text: string; tone?: 'default' | 'error' }
const ToastCtx = createContext<(text: string, tone?: 'default' | 'error') => void>(() => {})

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastMsg[]>([])
  const push = useCallback((text: string, tone: 'default' | 'error' = 'default') => {
    const id = Date.now() + Math.random()
    setItems((s) => [...s, { id, text, tone }])
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 2600)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts">
        {items.map((t) => (
          <div key={t.id} className="toast" style={t.tone === 'error' ? { background: '#a52820' } : undefined}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)

/* ---------------- Primitives ---------------- */

export function Card({
  children,
  className = '',
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { children: React.ReactNode }) {
  return (
    <div className={`card ${className}`} {...rest}>
      {children}
    </div>
  )
}

export function Label({ children }: { children: React.ReactNode }) {
  return <div className="card-label">{children}</div>
}

export function Badge({
  tone,
  children,
  led = true,
}: {
  tone: 'todo' | 'active' | 'pending' | 'done' | 'danger' | 'ink' | 'outline'
  children: React.ReactNode
  led?: boolean
}) {
  return (
    <span className={`badge badge-${tone}`}>
      {led && <i className="led" />}
      {children}
    </span>
  )
}

export function Avatar({
  name,
  tone,
  size = 'md',
  ring,
}: {
  name: string
  tone: string
  size?: 'sm' | 'md' | 'lg'
  ring?: boolean
}) {
  const cls = size === 'sm' ? 'avatar avatar-sm' : size === 'lg' ? 'avatar avatar-lg' : 'avatar'
  return (
    <div className={`${cls}${ring ? ' avatar-ring' : ''}`} style={{ background: tone }} aria-hidden>
      {name.replace(/\s/g, '').slice(0, 1)}
    </div>
  )
}

export function Bar({ value, tone = 'shu', thickness }: { value: number; tone?: 'shu' | 'moss' | 'ai'; thickness?: 'thin' | 'thick' }) {
  const cls = `bar${tone !== 'shu' ? ` ${tone}` : ''}${thickness ? ` ${thickness}` : ''}`
  return (
    <div className={cls} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  )
}

export function Ring({
  value,
  size = 92,
  stroke = 7,
  color = '#C8352B',
  track = '#EBE4D9',
  children,
}: {
  value: number
  size?: number
  stroke?: number
  color?: string
  track?: string
  children?: React.ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.16,1,0.3,1)' }}
        />
      </svg>
      <div className="ring-label">{children}</div>
    </div>
  )
}

export function Sparkline({
  data,
  height = 34,
  tone = 'shu',
}: {
  data: number[]
  height?: number
  tone?: 'shu' | 'moss' | 'ai'
}) {
  const max = Math.max(...data, 1)
  return (
    <div className={`spark${tone !== 'shu' ? ` ${tone}` : ''}`} style={{ height }}>
      {data.map((v, i) => (
        <i key={i} className={v > 0 ? 'on' : ''} style={{ height: `${Math.max(4, (v / max) * 100)}%` }} title={`${v}分`} />
      ))}
    </div>
  )
}

export function Stat({
  value,
  unit,
  label,
  tone,
}: {
  value: React.ReactNode
  unit?: string
  label: string
  tone?: string
}) {
  return (
    <div className="stat">
      <div className="stat-value" style={tone ? { color: tone } : undefined}>
        {value}
        {unit && <span className="stat-unit">{unit}</span>}
      </div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

export function Empty({ icon, title, hint }: { icon?: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="empty">
      {icon}
      <div style={{ fontWeight: 600, color: 'var(--ink-3)' }}>{title}</div>
      {hint && <div className="tiny mt-8" style={{ lineHeight: 1.6 }}>{hint}</div>}
    </div>
  )
}

export function SectionHead({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string
  title: string
  action?: React.ReactNode
}) {
  return (
    <div className="row gap-12 mb-12" style={{ alignItems: 'flex-end' }}>
      <div className="grow">
        {eyebrow && <div className="eyebrow mb-8" style={{ marginBottom: 4 }}>{eyebrow}</div>}
        <h2 style={{ fontSize: 18 }}>{title}</h2>
      </div>
      {action}
    </div>
  )
}

export function Meter({ name, value, max, color }: { name: string; value: number; max: number; color: string }) {
  return (
    <div className="meter-row">
      <div className="meter-name">{name}</div>
      <div className="bar thin grow">
        <i style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%`, background: color }} />
      </div>
      <div className="meter-val">{value}分</div>
    </div>
  )
}

/* ---------------- hook ---------------- */

export function useMediaQuery(query: string): boolean {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const fn = () => setMatch(mq.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [query])
  return match
}
