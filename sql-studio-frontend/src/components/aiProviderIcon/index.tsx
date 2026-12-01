import { theme } from 'antd'

import { getAIAdapter } from '@/ai'
import type { AIProviderType } from '@/ai/typings'

interface Props {
  provider: AIProviderType
  size?: number
  className?: string
  badge?: 'standard' | 'compact'
}

export default function AIProviderIcon({ provider, size, className, badge }: Props) {
  const { token } = theme.useToken()
  const profile = getAIAdapter(provider).profile
  const compact = badge === 'compact'
  const iconSize = size ?? (compact ? token.fontSize : badge ? 18 : undefined)
  const image = (
    <img
      className={badge ? undefined : className}
      src={profile.icon}
      alt=""
      aria-hidden="true"
      width={iconSize ?? 22}
      height={iconSize ?? 18}
      style={{ display: 'block', objectFit: 'contain', flexShrink: 0 }}
    />
  )
  if (!badge) return image

  const badgeSize = compact ? token.controlHeight - token.paddingXS : token.controlHeight
  return (
    <span
      className={className}
      aria-hidden="true"
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        boxSizing: 'border-box',
        width: badgeSize,
        height: badgeSize,
        flex: 'none',
        border: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
        borderRadius: compact ? token.borderRadius : token.borderRadiusLG,
        background: token.colorWhite
      }}
    >
      {image}
    </span>
  )
}
