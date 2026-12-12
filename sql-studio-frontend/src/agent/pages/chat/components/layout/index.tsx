import { Flex, Grid, Skeleton, theme } from 'antd'
import { useContext } from 'react'
import type { ReactNode, Ref } from 'react'

import ContentLoading from '@/components/contentLoading'
import { SidebarHeader } from '@/components/sidebarControls'
import { cardDockStyles } from '@/constant/theme'
import { ThemeModeContext } from '@/contexts/themeMode'
import { useTranslation } from '@/hooks/useTranslation'

import { useAgentSidebar } from '../../hooks/sidebar'

export function ChatLayout({ sidebar, banner, children, loading }: { sidebar: ReactNode; banner?: ReactNode; children: ReactNode; loading?: boolean }) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const mode = useContext(ThemeModeContext)
  const { gap, surface } = cardDockStyles(token)
  return (
    <Flex component="main" aria-label={t('AI 助手')} aria-busy={loading} vertical style={{ height: '100%', minHeight: 0, color: token.colorText, colorScheme: mode }}>
      {banner}
      <Flex style={{ position: 'relative', flex: 1, minHeight: 0, gap }}>
        {sidebar}
        <Flex vertical style={{ ...surface, flex: 1, minWidth: 0, position: 'relative', overflow: 'hidden' }}>
          {children}
        </Flex>
      </Flex>
    </Flex>
  )
}

export function ChatSidebar({ mobile, width, panelRef, children }: { mobile: boolean; width: number; panelRef: Ref<HTMLElement>; children: ReactNode }) {
  const { token } = theme.useToken()
  return (
    <aside
      ref={panelRef}
      style={{
        ...cardDockStyles(token).surface,
        position: 'relative',
        display: mobile ? 'none' : 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        height: '100%',
        width,
        maxWidth: '45%',
        overflow: 'hidden'
      }}
    >
      {children}
    </aside>
  )
}

/** 模块载入与布局恢复共用聊天卡片的外框和宽度。 */
export function ChatLoading({ label }: { label: string }) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const { panel: panelRef, visibleWidth } = useAgentSidebar()
  return (
    <ChatLayout
      loading
      sidebar={
        <ChatSidebar mobile={screens.md === false} width={visibleWidth} panelRef={panelRef}>
          <SidebarHeader title={t('AI 助手')} actions={null} />
          <div aria-hidden style={{ padding: token.padding }}>
            <Skeleton title={false} paragraph={{ rows: 3 }} />
          </div>
        </ChatSidebar>
      }
    >
      <ContentLoading label={label} />
    </ChatLayout>
  )
}
