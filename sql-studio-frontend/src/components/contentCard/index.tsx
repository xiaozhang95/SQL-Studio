import { Card, theme, type CardProps } from 'antd'

import { cardDockStyles } from '@/constant/theme'

export interface ContentCardProps extends Omit<CardProps, 'size'> {
  code?: boolean
  level?: 'panel' | 'detail'
}
/** 内容与代码卡片共用外框，布局通过 Card 的原生样式 API 提供。 */
export default function ContentCard({ code = false, level = 'detail', style, styles, ...props }: ContentCardProps) {
  const { token } = theme.useToken()
  const { surface, detail } = cardDockStyles(token)
  return (
    <Card
      {...props}
      style={{
        width: '100%',
        ...(level === 'panel' ? surface : detail),
        ...(code ? { overflow: 'hidden' } : {}),
        ...style
      }}
      styles={styles ?? (code ? { body: { padding: 0 }, header: { marginBottom: 0, minHeight: 32, paddingInline: token.paddingXS } } : undefined)}
    />
  )
}
