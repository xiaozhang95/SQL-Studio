import { Alert, theme } from 'antd'
import type { CSSProperties, ReactNode } from 'react'

import { cardDockStyles } from '@/constant/theme'
import { useTranslation } from '@/hooks/useTranslation'

interface Props {
  error?: string
  errors?: readonly (string | undefined)[]
  title?: string
  banner?: boolean
  action?: ReactNode
  onClose?: () => void
  style?: CSSProperties
}

/** 全局错误展示入口，去重原因并使用相同的图标、颜色和关闭方式。 */
export default function ErrorNotice({ error, errors = [], title, banner, action, onClose, style }: Props) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const details = [...new Set([error, ...errors].filter((value): value is string => Boolean(value?.trim())).map((value) => t(value)))].join('\n')
  if (!details) return null
  const { borderRadius, boxShadow } = cardDockStyles(token).detail
  const content = <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{details}</div>
  return (
    <Alert
      key={`${title ?? ''}\n${details}`}
      type="error"
      showIcon
      closable={{ 'aria-label': t('关闭'), onClose }}
      title={title ? t(title) : content}
      description={title ? content : undefined}
      action={action}
      styles={banner ? { section: { maxHeight: '25dvh', overflowY: 'auto' } } : undefined}
      style={{
        flexShrink: 0,
        paddingInline: token.padding,
        marginBottom: banner ? token.marginSM : undefined,
        backgroundColor: `color-mix(in srgb, ${token.colorErrorBg} 60%, ${token.colorBgElevated})`,
        borderRadius,
        boxShadow,
        ...style
      }}
    />
  )
}
