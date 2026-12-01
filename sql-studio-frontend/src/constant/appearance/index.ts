import type { ButtonProps, CardProps, ConfigProviderProps, ModalProps, SwitchProps } from 'antd'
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

export const panelHeaderRowStyle = {
  boxSizing: 'border-box',
  minHeight: appearance.panelHeaderHeight,
  borderBlockEnd: 'var(--ant-line-width) solid var(--layout-divider)'
} as const satisfies CSSProperties

export const compactCardStyles = {
  header: { minHeight: appearance.panelHeaderHeight, paddingInline: 'var(--ant-padding)' },
  body: { padding: 'var(--ant-padding-sm)' }
} as const satisfies CardProps['styles']

/** 浮层复用二级卡片材质，尺寸继续由组件及锚点决定。 */
export function floatingPanelStyle(token: Parameters<typeof cardDockStyles>[0]) {
  const { background, border, borderRadius, backdropFilter } = cardDockStyles(token).detail
  const shadowColor = `light-dark(color-mix(in srgb, ${token.colorPrimary} 22%, transparent), color-mix(in srgb, ${token.colorPrimary} 32%, transparent))`
  return { background, border, borderRadius, backdropFilter, boxShadow: `0 6px 22px ${shadowColor}` } satisfies CSSProperties
}

/** 根 Provider 统一普通浮层、模态对话框和抽屉的外观。 */
export function overlayDefaults(token: Parameters<typeof cardDockStyles>[0]) {
  const floating = floatingPanelStyle(token)
  const bubble = { arrow: false, styles: { root: { filter: 'none' }, container: floating } }
  const picker = { styles: { popup: { container: floating } } }
  const mask = { background: `color-mix(in srgb, ${token.colorBgMask} 75%, transparent)`, backdropFilter: 'blur(14px)' }
  const modalContainer = { ...cardDockStyles(token).modal, paddingBlock: token.paddingLG + token.paddingXXS } satisfies CSSProperties
  const nonSelectable = { userSelect: 'none' } satisfies CSSProperties
  return {
    modal: { okButtonProps: { type: 'default' }, styles: { container: modalContainer, mask } },
    drawer: { styles: { mask, wrapper: { boxShadow: 'none' } } },
    popover: bubble,
    popconfirm: bubble,
    tooltip: { ...bubble, styles: { ...bubble.styles, container: { ...floating, color: token.colorText } } },
    select: { styles: { popup: { root: { ...floating, padding: token.paddingXXS }, listItem: { marginInline: token.marginXS, marginBlock: token.marginXXS / 2 } } } },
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
    if (props.disabled) return { icon: { borderColor: 'var(--choice-control-disabled-border)' } }
    const checked = props.checked && !props.indeterminate
    return {
      icon: checked
        ? { boxShadow: 'var(--choice-control-interaction-shadow, var(--dock-control-primary-active-shadow))' }
        : { backgroundColor: 'var(--dock-control-fill)', borderColor: 'var(--choice-control-border)', boxShadow: 'var(--choice-control-interaction-shadow, none)' }
    }
  }
} satisfies NonNullable<ConfigProviderProps['checkbox']> & NonNullable<ConfigProviderProps['radio']>

/** 选项卡片以底色表达选中态，原生 Radio 保留键盘语义。 */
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

/** 分栏表单弹窗共用标题、底栏和内边距，正文随内容展开。 */
export const formModalStyles = {
  container: { paddingBlock: 0, paddingInline: 0, overflow: 'hidden' },
  header: {
    margin: 0,
    minHeight: 56,
    paddingInline: 'var(--ant-padding)',
    display: 'flex',
    alignItems: 'center',
    borderBlockEnd: 'var(--ant-line-width) solid var(--ant-color-border-secondary)'
  },
  body: { padding: 0 },
  footer: {
    margin: 0,
    minHeight: 58,
    paddingBlock: 'var(--ant-padding-xs)',
    paddingInline: 'var(--ant-padding)',
    display: 'flex',
    alignItems: 'center',
    borderBlockStart: 'var(--ant-line-width) solid var(--ant-color-border-secondary)'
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
