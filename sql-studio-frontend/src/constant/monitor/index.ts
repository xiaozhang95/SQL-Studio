import type { GlobalToken } from 'antd'
import type { CSSProperties } from 'react'

export const chartLayout = { width: 640, height: 190, left: 92, right: 20, top: 16, bottom: 32 } as const

export const overviewGrid = (token: Pick<GlobalToken, 'marginSM'>) =>
  ({
    display: 'grid',
    gridTemplateColumns: 'repeat(var(--monitor-overview-columns, 4), minmax(0, 1fr))',
    gap: token.marginSM
  }) satisfies CSSProperties

// 卡片至少占去一半可用宽度。容不下两张 440px 卡片时，按实际容器宽度切为单列。
export const trendGrid = (token: Pick<GlobalToken, 'marginMD'>) =>
  ({
    display: 'grid',
    gridTemplateColumns: `repeat(auto-fit, minmax(max(min(100%, 440px), calc((100% - ${token.marginMD}px) / 2)), 1fr))`,
    gap: token.marginMD
  }) satisfies CSSProperties
