import type { TreeProps } from 'antd'
import type { CSSProperties } from 'react'

import { appearance } from '@/constant/appearance'
import { cardDockStyles, studioCanvasCenterLayer } from '@/constant/theme'

/** 工作区专属尺寸；两页共用的侧栏尺寸位于 constant/sidebarLayout。 */
export const resultPanelLayout = { defaultHeight: 260, minimumHeight: 260, editorReservedHeight: 280, keyboardStep: 24 } as const

export const queryEditorPanelStyle = {
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: resultPanelLayout.editorReservedHeight,
  overflowY: 'auto'
} as const satisfies CSSProperties
export const resultSQLLayout = { columnWidth: 520 } as const
export const resultTableLayout = { indexWidth: 64, columnWidth: 200, selectionWidth: 32 } as const
export const resultTabLayout = { maximumVisibleTabs: 8, wrapBasis: 260 } as const
export const resultExportLayout = { width: 460, formatWidth: 304, formatMinWidth: 88, labelWidth: { 'zh-CN': '88px', 'en-US': '120px' } } as const
export const resultControlProps = {
  size: appearance.controlSize,
  style: { width: appearance.selectWidth, maxWidth: '100%', minWidth: 0 } satisfies CSSProperties
} as const
export const queryScopeLayout = { width: 240, minWidth: 112 } as const
/** 默认图标按钮从点击边界到居中图标的水平留白。 */
export const resultToolbarIconInset = 'calc((var(--ant-control-height) - var(--ant-font-size)) / 2)'
export const workspaceInset = 'var(--workspace-inset)'
const workspaceToolbarGap = 'var(--ant-padding-xs)'
export const workspaceTabLayout = {
  width: 200,
  headerHeight: `calc(var(--ant-control-height) + 2 * ${workspaceToolbarGap})`,
  menuWidth: 336,
  menuListHeight: 320
} as const
export const resultToolbarSpacing = {
  paddingBlock: 'var(--ant-padding-xxs)',
  gap: 'var(--ant-margin-xs)'
} as const satisfies CSSProperties
export const resultNavigationContentHeight = `calc(${appearance.panelHeaderHeight}px - var(--ant-line-width))`

/** 结果状态和详情使用主题错误文字色，详情保留换行。 */
export function resultErrorTextStyle(token: Parameters<typeof cardDockStyles>[0]) {
  return {
    color: token.colorErrorText,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere'
  } satisfies CSSProperties
}

/** 亮色内嵌区默认使用浅灰底，暗色内嵌区透出外层卡片下的画布。 */
export function workspaceContentInsetStyle(token: Parameters<typeof cardDockStyles>[0], lightBackground = `color-mix(in srgb, ${token.colorBgLayout} 66%, ${token.colorBgContainer})`) {
  const { inset } = cardDockStyles(token)
  const dark = `color-mix(in srgb, ${inset.background} 24%, transparent)`
  return { ...inset, background: `${studioCanvasCenterLayer}, light-dark(${lightBackground}, ${dark})` } satisfies CSSProperties
}

/** 数据结果和摘要表共用内嵌底板及水平留白。 */
export function resultTableViewportStyle(token: Parameters<typeof cardDockStyles>[0]) {
  return { ...workspaceContentInsetStyle(token, token.colorBgContainer), marginInline: token.paddingSM } satisfies CSSProperties
}

/** 主页面签栏的高度包含 Ant Design 绘制在栏内的分隔线。 */
export const workspaceTabBarStyle = {
  height: appearance.panelHeaderHeight,
  margin: 0
} as const satisfies CSSProperties

/** 查询与表设计的上下半区共用卡片底色，隐藏接缝处的描边。 */
export function workspaceCardSections(token: Parameters<typeof cardDockStyles>[0]) {
  const {
    surface: { border, ...surface }
  } = cardDockStyles(token)
  // 独立更新外沿边框，避免切换主题时 border 简写覆盖接缝。
  const section = { ...surface, position: 'relative', borderInline: border } as const
  return {
    header: {
      ...section,
      borderEndStartRadius: 0,
      borderEndEndRadius: 0,
      borderBlockStart: border,
      borderBlockEnd: `${token.lineWidth}px solid transparent`
    },
    body: {
      ...section,
      borderStartStartRadius: 0,
      borderStartEndRadius: 0,
      borderBlockStart: 0,
      borderBlockEnd: border,
      rowGap: workspaceToolbarGap,
      paddingInline: token.paddingSM,
      paddingBlockEnd: token.paddingSM
    }
  } satisfies Record<string, CSSProperties>
}
export const sqlCompletionLayout = { width: 360, height: 256 } as const
export const connectionModalLayout = {
  width: 940,
  sidebarWidth: 208,
  height: 'clamp(280px, calc(100dvh - 2 * var(--ant-margin)), 636px)'
} as const
export const connectionFormLabelWidth = { 'zh-CN': '7.5em', 'en-US': 'clamp(7.5em, 36%, 10.5em)' } as const
export const scopeCloseDialogLayout = { width: 560 } as const
export const objectTreeLayout = {
  rowHeight: 30,
  switcherWidth: 20,
  scrollSaveDelay: 150,
  // 上下留白占用视口高度，虚拟行高保持与实际节点一致。
  blockInset: 8,
  rowGap: 2
} as const

/** 两处虚拟树共用行高。叶节点占位宽度由原生 noop 选择器设置。 */
export function objectTreeStyles(token: Parameters<typeof cardDockStyles>[0], alignLeaves = false) {
  const { blockInset, switcherWidth, rowHeight, rowGap } = objectTreeLayout
  const switcherSize = alignLeaves ? `${switcherWidth}px` : `var(--tree-switcher-width, ${switcherWidth}px)`
  const root = { background: 'transparent', '--object-tree-block-inset': `${blockInset}px` } satisfies CSSProperties & { '--object-tree-block-inset': string }
  return {
    root,
    item: { alignItems: 'center', paddingInlineEnd: token.paddingSM, paddingBlock: 0, marginBottom: rowGap },
    itemSwitcher: {
      width: switcherSize,
      flex: `0 0 ${switcherSize}`,
      marginInlineEnd: 0,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: rowHeight - rowGap,
      background: 'transparent'
    },
    itemTitle: { display: 'block', flex: 1, minWidth: 0 }
  } satisfies TreeProps['styles']
}

/** Redis 键浏览与发布订阅的双栏宽度。 */
export const redisPanelLayout = { sidebarWidth: 280, sidebarMaxWidth: '55%', valueHeight: 'clamp(150px, calc(100dvh - 384px), 650px)', keyLabelWidth: { 'zh-CN': '48px', 'en-US': '64px' } } as const

export const workspaceEmptyStyle = {
  display: 'flex',
  flex: 1,
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 10,
  padding: 32,
  textAlign: 'center'
} as const satisfies CSSProperties
