import { theme } from 'antd'
import { useEffect } from 'react'

import type { DesktopBridge } from '@/typings/desktop'

const desktop: DesktopBridge | undefined = window.sqlStudioDesktop
const windowControlsFallback = 160
// Electron 的非标准拖动区域仅限标题栏。
const dragRegion = { WebkitAppRegion: 'drag' } as const

/** 标题栏透出应用画布，拖动区域与原生窗口按钮独立于业务控件。 */
export default function DesktopTitleBar({ showTitle = true, title = 'SQL Studio', active = true }: { showTitle?: boolean; title?: string; active?: boolean }) {
  const { token } = theme.useToken()
  useEffect(() => {
    const dark = document.documentElement.dataset.theme === 'dark'
    desktop?.setTitleBarTheme({
      background: dark ? token.colorBgLayout : token.colorBgContainer,
      foreground: token.colorTextBase,
      mode: dark ? 'dark' : 'light'
    })
  }, [token.colorBgLayout, token.colorBgContainer, token.colorTextBase])
  useEffect(() => {
    // 工作台在 AI 页后台保留挂载；仅当前页面可更新系统窗口标题。
    if (desktop && active) document.title = showTitle ? title : 'SQL Studio'
  }, [active, showTitle, title])
  if (!desktop) return null
  const windows = desktop.platform === 'win32'
  const mac = desktop.platform === 'darwin'
  const fallbackLeft = windows ? 0 : windowControlsFallback
  const fallbackWidth = `calc(100% - ${windowControlsFallback + fallbackLeft}px)`
  return (
    <div
      style={{
        ...dragRegion,
        height: desktop.titleBarHeight,
        flex: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: mac ? 'center' : 'flex-start',
        color: token.colorText,
        userSelect: 'none'
      }}
    >
      {showTitle && (
        <span
          style={{
            boxSizing: 'border-box',
            width: mac ? fallbackWidth : `env(titlebar-area-width, ${fallbackWidth})`,
            marginLeft: mac ? undefined : `env(titlebar-area-x, ${fallbackLeft}px)`,
            paddingInline: token.padding,
            display: 'flex',
            alignItems: 'center',
            justifyContent: windows ? 'flex-start' : 'center',
            gap: 6,
            minWidth: 0,
            lineHeight: `${desktop.titleBarHeight}px`
          }}
        >
          <img src="/studio.svg" alt="" width={16} height={16} draggable={false} style={{ flexShrink: 0 }} />
          <span title={title} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {title}
          </span>
        </span>
      )}
    </div>
  )
}
