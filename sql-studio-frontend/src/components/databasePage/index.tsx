import { Button, Flex, theme, Typography } from 'antd'
import type { ReactNode } from 'react'

import PageErrorBanner from '@/components/pageErrorBanner'
import { cardDockStyles } from '@/constant/theme'
import { useTranslation } from '@/hooks/useTranslation'

export type DatabasePageProps = {
  onBack?: () => void
  connectionError?: string
  retryConnections: () => void
}

interface Props extends DatabasePageProps {
  title: string
  children: ReactNode
  errors?: readonly (string | undefined)[]
}

export function DatabasePageTitle({ title, icon }: { title: string; icon: ReactNode }) {
  const { token } = theme.useToken()
  return (
    <Flex align="center" gap={token.marginXS} style={{ flex: 'none', minHeight: token.controlHeight }}>
      <span aria-hidden="true" style={{ display: 'flex', color: token.colorPrimary }}>
        {icon}
      </span>
      <Typography.Text strong>{title}</Typography.Text>
    </Flex>
  )
}

/** 监控与同步共用的页面布局，底色与工作台及 AI 助手一致。 */
export default function DatabasePage({ title, connectionError, retryConnections, children, errors = [] }: Props) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { gap } = cardDockStyles(token)
  const pageErrors = [connectionError, ...errors]
  const hasErrors = pageErrors.some((error) => Boolean(error?.trim()))
  const shadowGutter = token.paddingSM
  return (
    <Flex vertical style={{ height: '100%', minWidth: 0, color: token.colorText }}>
      <PageErrorBanner errors={pageErrors} errorAction={connectionError ? <Button onClick={retryConnections}>{t('重试')}</Button> : undefined} />
      <main
        aria-label={title}
        style={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          // 扩展滚动区来容纳卡片阴影，顶部有错误提示时为它保留独立空间。
          marginInline: -shadowGutter,
          marginBlockStart: hasErrors ? 0 : -shadowGutter,
          padding: shadowGutter
        }}
      >
        <Flex vertical gap={gap} style={{ width: '100%', minWidth: 0, minHeight: '100%' }}>
          {children}
        </Flex>
      </main>
    </Flex>
  )
}
