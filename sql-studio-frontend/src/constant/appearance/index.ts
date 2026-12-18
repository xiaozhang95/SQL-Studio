import type { ButtonProps, CardProps, ConfigProviderProps, FormProps, ModalProps, SwitchProps } from 'antd'
import type { CSSProperties } from 'react'

import { cardDockStyles } from '@/constant/theme'

/** 仅集中已确认的界面约定，其余视觉属性沿用 Ant Design 默认值。 */
export const appearance = {
  controlSize: 'middle',
  switchSize: 'small',
  selectWidth: 220,
  panelHeaderHeight: 42,
  railIconSize: 22,
  railUtilityIconSize: 18
} as const satisfies {
  controlSize: NonNullable<ButtonProps['size']>
  switchSize: NonNullable<SwitchProps['size']>
  selectWidth: number
  panelHeaderHeight: number
  railIconSize: number
  railUtilityIconSize: number
}

/** 窄视口仍保留两列，长标签在列内增高，错误和说明跟随右侧输入。 */
export function horizontalForm(labelWidth = '112px') {
  return {
    layout: 'horizontal',
    labelAlign: 'right',
    labelWrap: true,
    colon: false,
    labelCol: {
      flex: `0 0 ${labelWidth}`,
      style: { maxWidth: '45%', textAlign: 'end', paddingBlock: 0, paddingInlineEnd: 'var(--ant-padding-xs)' }
    },
    wrapperCol: { flex: '1 1 0', style: { minWidth: 0 } },
    classNames: { label: 'studio-form-label' },
    styles: {
      label: { height: 'auto', minHeight: 'var(--ant-control-height)', overflowWrap: 'anywhere' },
      content: { minWidth: 0 },
      help: { overflowWrap: 'anywhere' },
      extra: { overflowWrap: 'anywhere' }
    }
  } as const satisfies Pick<FormProps, 'layout' | 'labelAlign' | 'labelWrap' | 'colon' | 'labelCol' | 'wrapperCol' | 'classNames' | 'styles'>
}

export const layoutDividerBorder = 'var(--ant-line-width) solid var(--layout-divider)'

export const panelHeaderRowStyle = {
  boxSizing: 'border-box',
  minHeight: appearance.panelHeaderHeight
} as const satisfies CSSProperties

export const compactCardStyles = {
  header: { minHeight: appearance.panelHeaderHeight, paddingInline: 'var(--ant-padding)' },
  body: { padding: 'var(--ant-padding-sm)' }
} as const satisfies CardProps['styles']

/** 浮层复用二级卡片材质，尺寸继续由组件及锚点决定。 */
function floatingPanelStyle(token: Parameters<typeof cardDockStyles>[0]) {
  const { background, border, borderRadius, backdropFilter } = cardDockStyles(token).detail
  const shadowColor = `light-dark(color-mix(in srgb, ${token.colorPrimary} 14%, transparent), color-mix(in srgb, ${token.colorPrimary} 32%, transparent))`
  return { background, border, borderRadius, backdropFilter, boxShadow: `0 6px 22px ${shadowColor}` } satisfies CSSProperties
}

/** Select 的局部 popup 样式会替换 Provider 对应项，按需复用完整外框。 */
export function selectPopupRootStyle(token: Parameters<typeof cardDockStyles>[0]) {
  return { ...floatingPanelStyle(token), padding: token.paddingXXS } satisfies CSSProperties
}

/** 根 Provider 统一普通浮层、模态对话框和抽屉的外观。 */
export function overlayDefaults(token: Parameters<typeof cardDockStyles>[0], titleBarHeight = 0) {
  const floating = floatingPanelStyle(token)
  const bubble = { arrow: false, styles: { root: { filter: 'none' }, container: floating } }
  const picker = { styles: { popup: { container: floating } } }
  const mask = { background: `color-mix(in srgb, ${token.colorBgMask} 75%, transparent)`, backdropFilter: 'blur(14px)' }
  const modalContainer = { ...cardDockStyles(token).modal, paddingBlock: token.paddingLG + token.paddingXXS } satisfies CSSProperties
  const nonSelectable = { userSelect: 'none' } satisfies CSSProperties
  return {
    modal: { okButtonProps: { type: 'default' }, styles: { container: modalContainer, mask } },
    // 抽屉底色和遮罩铺到窗口顶部，仅在面板内部为 Electron 窗口按钮留出空间。
    drawer: { styles: { mask, wrapper: { boxShadow: 'none' }, section: { boxSizing: 'border-box', paddingTop: titleBarHeight } } },
    popover: bubble,
    popconfirm: bubble,
    tooltip: { ...bubble, styles: { ...bubble.styles, container: { ...floating, color: token.colorText } } },
    select: { styles: { popup: { root: selectPopupRootStyle(token) } } },
    dropdown: {
      styles: ({ props }) => {
        if (!props.trigger?.includes('contextMenu')) return { root: floating }
        // 子菜单通过独立浮层渲染，菜单项与子菜单标题都需要显式禁用文字选取。
        return { root: { ...floating, ...nonSelectable }, item: nonSelectable, itemTitle: nonSelectable }
      }
    },
    menu: { styles: { popup: { root: floating } } },
    tabs: { styles: { popup: { root: floating } } },
    datePicker: picker,
    timePicker: picker
  } as const satisfies Pick<ConfigProviderProps, 'modal' | 'drawer' | 'popover' | 'popconfirm' | 'tooltip' | 'select' | 'dropdown' | 'menu' | 'tabs' | 'datePicker' | 'timePicker'>
}

/** 在可见的单选与复选图标上绘制共享底板和投影，保持标签与控件尺寸。 */
export const choiceControlDefaults = {
  styles: ({ props }: { props: { disabled?: boolean; checked?: boolean; indeterminate?: boolean } }) => {
    if (props.disabled) return {}
    const checked = props.checked && !props.indeterminate
    return {
      icon: checked
        ? { boxShadow: 'var(--choice-control-interaction-shadow, var(--dock-control-primary-active-shadow))' }
        : { backgroundColor: 'var(--dock-control-fill)', borderColor: 'var(--dock-control-border)', boxShadow: 'var(--choice-control-interaction-shadow, none)' }
    }
  }
} satisfies NonNullable<ConfigProviderProps['checkbox']> & NonNullable<ConfigProviderProps['radio']>

/** 选项卡片和按钮式选项以底色表达选中态，原生 Radio 保留键盘语义。 */
export const cardRadioIconStyle = { position: 'absolute', opacity: 0, pointerEvents: 'none' } as const satisfies CSSProperties

export const tagDefaults = {
  variant: 'solid',
  styles: ({ props }) => {
    const neutral = !props.color || props.color === 'default'
    return {
      root: {
        borderRadius: 'var(--ant-border-radius-sm)',
        ...(!props.disabled && {
          ...((neutral || props.variant !== 'outlined') && { borderColor: 'var(--dock-control-border)' }),
          ...(neutral && { background: 'var(--dock-control-fill)', color: 'var(--text-secondary)' })
        })
      }
    }
  }
} as const satisfies NonNullable<ConfigProviderProps['tag']>

/** 查询工具栏中的状态标签与图标按钮共用控件高度。 */
export const toolbarTagStyle = (token: Parameters<typeof cardDockStyles>[0]) =>
  ({
    display: 'inline-flex',
    alignItems: 'center',
    height: token.controlHeight,
    marginInlineEnd: 0,
    paddingInline: token.paddingXS
  }) satisfies CSSProperties

export const formModalRootClassName = 'sql-studio-theme studio-form-modal'

/** 分栏表单弹窗共用标题、底栏和内边距，调用方控制正文尺寸。 */
export const formModalStyles = {
  container: { paddingBlock: 0, paddingInline: 0, overflow: 'hidden' },
  header: {
    margin: 0,
    minHeight: 56,
    paddingInline: 'var(--ant-padding)',
    display: 'flex',
    alignItems: 'center',
    borderBlockEnd: layoutDividerBorder
  },
  body: { padding: 0 },
  footer: {
    margin: 0,
    minHeight: 58,
    paddingBlock: 'var(--ant-padding-xs)',
    paddingInline: 'var(--ant-padding)',
    display: 'flex',
    alignItems: 'center',
    borderBlockStart: layoutDividerBorder
  }
} as const satisfies NonNullable<ModalProps['styles']>

export const scrollingModalBodyStyle = { maxHeight: 'max(160px, calc(100dvh - 208px))', overflowY: 'auto', overflowX: 'hidden' } as const satisfies CSSProperties

export const railButtonStyle = {
  position: 'relative',
  width: 'clamp(36px, 4vw, 46px)',
  height: 'clamp(36px, 4vw, 46px)',
  padding: 0,
  flexShrink: 0,
  borderRadius: 'var(--ant-border-radius-lg)'
} as const satisfies NonNullable<ButtonProps['style']>

export const railUtilityButtonStyle = {
  ...railButtonStyle,
  width: 'clamp(32px, 3.1vw, 38px)',
  height: 'clamp(32px, 3.1vw, 38px)'
} as const satisfies NonNullable<ButtonProps['style']>
