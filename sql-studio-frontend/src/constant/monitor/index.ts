import type { CSSProperties } from 'react'

export const chartLayout = { width: 640, height: 190, left: 92, right: 20, top: 16, bottom: 32 } as const

export const overviewGrid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(var(--monitor-overview-columns, 4), minmax(0, 1fr))',
  gap: 'var(--ant-margin-sm)'
} as const satisfies CSSProperties

const trendGap = 'var(--ant-margin-md)'

// 卡片至少占去一半可用宽度。容不下两张 440px 卡片时，按实际容器宽度切为单列。
export const trendGrid = {
  display: 'grid',
  gridTemplateColumns: `repeat(auto-fit, minmax(max(min(100%, 440px), calc((100% - ${trendGap}) / 2)), 1fr))`,
  gap: trendGap
} as const satisfies CSSProperties
