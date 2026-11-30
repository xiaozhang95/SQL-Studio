import type { CSSProperties } from 'react'

export const chartLayout = { width: 640, height: 190, left: 92, right: 20, top: 16, bottom: 32 } as const

export const overviewGrid = {
  display: 'grid',
  gridTemplateColumns: 'repeat(var(--monitor-overview-columns, 4), minmax(0, 1fr))',
  gap: 'var(--ant-margin-sm)'
} as const satisfies CSSProperties
