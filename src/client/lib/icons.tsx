import React from 'react'

type P = { size?: number; className?: string; style?: React.CSSProperties }

const base = (size = 24) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
})

export const IconHome = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M3.5 10.5 12 3.5l8.5 7" /><path d="M5.5 9.8V20h13V9.8" /><path d="M9.8 20v-5.3h4.4V20" /></svg>
)
export const IconBoard = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M4 20c2.2 0 2.8-3 5-3s2.8 3 5 3 2.8-3 5-3" /><circle cx="7" cy="7.5" r="2.2" /><circle cx="16.5" cy="11" r="2.2" /><path d="M9.2 7.5h3.4a1.7 1.7 0 0 1 1.7 1.7v.1" /></svg>
)
export const IconPen = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M4.5 19.5 5.6 15l9.7-9.7a2.1 2.1 0 0 1 3 3L8.6 18.4z" /><path d="M13.6 6.6l3.8 3.8" /></svg>
)
export const IconUsers = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><circle cx="9" cy="8" r="3.1" /><path d="M3.4 20c0-3.1 2.5-5.6 5.6-5.6s5.6 2.5 5.6 5.6" /><path d="M16.2 5.4a3 3 0 0 1 0 5.6" /><path d="M17.4 14.7c1.9.6 3.2 2.4 3.2 4.5" /></svg>
)
export const IconBell = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M18 9a6 6 0 1 0-12 0c0 4.2-1.6 5.4-1.6 5.4h15.2S18 13.2 18 9Z" /><path d="M10.3 18a2 2 0 0 0 3.4 0" /></svg>
)
export const IconChat = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M20.5 12.2c0 4-3.8 7.2-8.5 7.2-.9 0-1.8-.1-2.6-.3L4.5 21l1.2-3.4C4.2 16.3 3.5 14.4 3.5 12.2c0-4 3.8-7.2 8.5-7.2s8.5 3.2 8.5 7.2Z" /></svg>
)
export const IconCheck = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M4.8 12.6l4.6 4.6L19.4 7" /></svg>
)
export const IconArrowRight = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M4.5 12h14" /><path d="M13 6.5 18.5 12 13 17.5" /></svg>
)
export const IconArrowLeft = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M19.5 12h-14" /><path d="M11 6.5 5.5 12 11 17.5" /></svg>
)
export const IconPlus = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M12 5v14" /><path d="M5 12h14" /></svg>
)
export const IconClock = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><circle cx="12" cy="12" r="8.4" /><path d="M12 7.4V12l3.2 1.9" /></svg>
)
export const IconFlag = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M6 21V4" /><path d="M6 4.6h9.4l-1.8 3.4 1.8 3.4H6" /></svg>
)
export const IconSpark = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z" /><path d="M18.6 16.4l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z" /></svg>
)
export const IconDoc = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M6 3.5h7.5L19 9v11.5H6z" /><path d="M13.2 3.6V9H19" /><path d="M9 13h6" /><path d="M9 16.4h4" /></svg>
)
export const IconDownload = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M12 4v10.5" /><path d="M7.8 10.6 12 14.8l4.2-4.2" /><path d="M4.8 18.4h14.4" /></svg>
)
export const IconMic = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><rect x="9" y="3" width="6" height="10.5" rx="3" /><path d="M5.8 11.6a6.2 6.2 0 0 0 12.4 0" /><path d="M12 17.8V21" /></svg>
)
export const IconPlay = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M7.5 4.8 19 12 7.5 19.2z" fill="currentColor" stroke="none" /></svg>
)
export const IconPause = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><rect x="7" y="4.8" width="3.6" height="14.4" rx="1" fill="currentColor" stroke="none" /><rect x="13.4" y="4.8" width="3.6" height="14.4" rx="1" fill="currentColor" stroke="none" /></svg>
)
export const IconSearch = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><circle cx="10.8" cy="10.8" r="6.3" /><path d="M15.4 15.4 20.5 20.5" /></svg>
)
export const IconClose = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M6 6l12 12" /><path d="M18 6 6 18" /></svg>
)
export const IconSend = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M20.5 3.5 10.2 13.8" /><path d="M20.5 3.5l-6.6 17-3.7-6.7-6.7-3.7z" /></svg>
)
export const IconAlert = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M12 4.2 21 19.8H3z" /><path d="M12 9.6v4.3" /><circle cx="12" cy="16.9" r="0.9" fill="currentColor" stroke="none" /></svg>
)
export const IconCalendar = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><rect x="3.8" y="5.5" width="16.4" height="15" rx="2.4" /><path d="M3.8 10.2h16.4" /><path d="M8.4 3.5v3.6" /><path d="M15.6 3.5v3.6" /></svg>
)
export const IconTarget = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><circle cx="12" cy="12" r="8.4" /><circle cx="12" cy="12" r="4.4" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /></svg>
)
export const IconFlame = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M12 3.2c3.2 3.2 5.4 5.6 5.4 8.6a5.4 5.4 0 1 1-10.8 0c0-1.6.7-3 1.8-4.4.3 1.3 1 2.2 2 2.6.5-2.4.6-4.3 1.6-6.8Z" /></svg>
)
export const IconGrid = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><rect x="3.8" y="3.8" width="7" height="7" rx="1.8" /><rect x="13.2" y="3.8" width="7" height="7" rx="1.8" /><rect x="3.8" y="13.2" width="7" height="7" rx="1.8" /><rect x="13.2" y="13.2" width="7" height="7" rx="1.8" /></svg>
)
export const IconSwitch = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M4 8.5h13" /><path d="M13.6 5 17 8.5 13.6 12" /><path d="M20 15.5H7" /><path d="M10.4 12 7 15.5 10.4 19" /></svg>
)
export const IconBook = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M4 5.2c2.8-1 5.4-1 8 .6 2.6-1.6 5.2-1.6 8-.6v13.6c-2.8-1-5.4-1-8 .6-2.6-1.6-5.2-1.6-8-.6z" /><path d="M12 5.8v13.4" /></svg>
)
export const IconHeadphone = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M4.5 15v-3a7.5 7.5 0 0 1 15 0v3" /><rect x="3" y="14.2" width="3.8" height="6" rx="1.7" /><rect x="17.2" y="14.2" width="3.8" height="6" rx="1.7" /></svg>
)
export const IconTrend = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M3.5 16.5 9 11l3.6 3.6L20.5 6.8" /><path d="M15.6 6.8h4.9v4.9" /></svg>
)
export const IconEdit = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M4.6 19.4h4.2l9.4-9.4a2.4 2.4 0 0 0-3.4-3.4L5.4 16z" /><path d="M13.6 7.4l3.4 3.4" /></svg>
)
export const IconChevron = ({ size = 16, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M8.5 5 15 12l-6.5 7" /></svg>
)
export const IconFilter = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M4 6h16" /><path d="M7 12h10" /><path d="M10 18h4" /></svg>
)
export const IconPrint = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M7 9V3.8h10V9" /><rect x="3.8" y="9" width="16.4" height="7.4" rx="2" /><path d="M7 14.2h10v6H7z" /></svg>
)
export const IconLink = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="M10.2 13.8a3.6 3.6 0 0 0 5.1 0l2.7-2.7a3.6 3.6 0 1 0-5.1-5.1l-1 1" /><path d="M13.8 10.2a3.6 3.6 0 0 0-5.1 0l-2.7 2.7a3.6 3.6 0 1 0 5.1 5.1l1-1" /></svg>
)
export const IconStar = ({ size, className, style }: P) => (
  <svg {...base(size)} className={className} style={style}><path d="m12 3.8 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9L3.5 10l5.9-.8z" /></svg>
)
export const IconDot = ({ size = 8, className, style }: P) => (
  <svg width={size} height={size} viewBox="0 0 8 8" className={className} style={style}><circle cx="4" cy="4" r="4" fill="currentColor" /></svg>
)
