import { theme as antdTheme, type ThemeConfig } from 'antd'
import type { CSSProperties } from 'react'

import type { FontSizePreference, ThemeMode } from '@/typings/theme'

const logoPrimary = '#2569df'
const panelBorderRadius = 15
const lightTextColor = '#000'
const defaultTextColor = 'var(--ant-color-text)'
const selectedBackground = 'var(--ant-color-primary)'
const selectedText = 'var(--ant-color-text-light-solid)'
const selectedRowBackground = 'var(--row-selected-bg)'
const darkAlgorithm: typeof antdTheme.darkAlgorithm = (seed, map) => ({
  ...antdTheme.darkAlgorithm(seed, map),
  colorPrimary: seed.colorPrimary
})

export const uiFontSizes = { small: 12, standard: 14, large: 16 } as const satisfies Record<FontSizePreference, number>

/** Dock、内容面板和控件的层次共用 Ant Design 主题色与中性色。 */
export function cardDockStyles(token: ReturnType<typeof antdTheme.useToken>['token']) {
  const mix = (color: string, opacity: number) => `color-mix(in srgb, ${color} ${opacity}%, transparent)`
  const byScheme = (light: string, dark: string) => `light-dark(${light}, ${dark})`
  const highlight = mix(token.colorWhite, 65)
  const edge = byScheme(highlight, mix(token.colorWhite, 10))
  const surface = {
    border: `${token.lineWidth}px solid ${edge}`,
    boxSizing: 'border-box',
    minWidth: 0,
    background: mix(token.colorBgElevated, 58),
    borderRadius: panelBorderRadius,
    backdropFilter: 'blur(24px) saturate(1.35)'
  } satisfies CSSProperties
  const glassControl = {
    borderRadius: token.borderRadius
  } satisfies CSSProperties
  const detail = {
    ...surface,
    borderRadius: token.borderRadiusLG,
    background: mix(token.colorBgElevated, 92)
  } satisfies CSSProperties
  return {
    gap: token.marginSM,
    canvas: {
      background: [
        `radial-gradient(1150px 720px at 8% 0%, ${mix(token.colorPrimary, 17)}, transparent 64%)`,
        `radial-gradient(900px 680px at 98% 12%, light-dark(${highlight}, ${mix(token.colorPrimary, 9)}), transparent 65%)`,
        `radial-gradient(850px 600px at 56% 100%, ${byScheme(mix(token.colorPrimary, 7), mix(token.colorWhite, 2))}, transparent 72%)`,
        `linear-gradient(132deg, ${token.colorBgLayout}, ${byScheme(`color-mix(in srgb, ${token.colorBgLayout} 96%, ${token.colorTextBase})`, token.colorBgLayout)} 56%, ${token.colorBgContainer})`
      ].join(', ')
    } satisfies CSSProperties,
    surface,
    modal: {
      ...surface,
      background: token.colorBgElevated,
      backdropFilter: 'none'
    } satisfies CSSProperties,
    detail,
    optionDetail: {
      ...detail,
      boxShadow: 'var(--option-card-shadow, none)'
    } satisfies CSSProperties,
    selectedDetail: {
      ...detail,
      background: token.colorPrimary,
      border: `${token.lineWidth}px solid transparent`,
      color: token.colorTextLightSolid,
      boxShadow: 'var(--option-card-shadow, var(--dock-control-primary-active-shadow))'
    } satisfies CSSProperties,
    inset: {
      border: `${token.lineWidth}px solid ${edge}`,
      borderRadius: token.borderRadiusLG,
      background: `light-dark(${token.colorBgElevated}, color-mix(in srgb, ${token.colorBgContainer} 75%, ${token.colorBgLayout}))`,
      overflow: 'hidden'
    } satisfies CSSProperties,
    glassControl
  }
}

export const createThemeConfig = (themeMode: ThemeMode, fontSizeMode: FontSizePreference = 'standard'): ThemeConfig => {
  const dark = themeMode === 'dark'
  const borderColor = dark ? '#242424' : '#e2e2e2'
  const pressedBackground = dark ? '#303030' : '#e6e6e6'
  const hoverForeground = dark ? 'var(--ant-color-text-light-solid)' : defaultTextColor
  const hoverBackground = `color-mix(in srgb, var(--ant-color-bg-container) ${dark ? 95 : 97}%, ${hoverForeground})`
  return {
    algorithm: dark ? darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: logoPrimary,
      boxShadow: 'none',
      boxShadowSecondary: 'none',
      boxShadowTertiary: 'none',
      fontSize: uiFontSizes[fontSizeMode],
      borderRadius: 8,
      lineWidthFocus: 1,
      controlHeight: 30,
      colorBorder: borderColor,
      colorBorderSecondary: borderColor,
      colorSplit: borderColor,
      colorBgElevated: dark ? '#181818' : '#f5f5f5',
      colorBgLayout: dark ? '#000000' : '#eeeeee',
      colorBgContainer: dark ? '#141414' : '#f2f2f2',
      colorBgTextHover: hoverBackground,
      colorBgTextActive: pressedBackground,
      controlItemBgHover: hoverBackground,
      controlItemBgActive: pressedBackground,
      controlItemBgActiveHover: pressedBackground,
      ...(dark
        ? {}
        : {
            colorText: lightTextColor,
            colorTextSecondary: lightTextColor
          })
    },
    components: {
      Button: {
        lineWidthFocus: 0,
        defaultShadow: 'none',
        primaryShadow: 'none',
        dangerShadow: 'none',
        defaultHoverBorderColor: 'var(--ant-color-border)',
        defaultActiveBorderColor: 'var(--ant-color-border)'
      },
      Card: { actionsBg: 'transparent', borderRadiusLG: panelBorderRadius },
      Dropdown: { controlItemBgActive: selectedBackground, controlItemBgActiveHover: selectedBackground },
      Menu: { itemSelectedBg: selectedBackground, itemSelectedColor: selectedText },
      Modal: { borderRadiusLG: panelBorderRadius },
      Select: { optionSelectedBg: selectedBackground, optionSelectedColor: selectedText, controlItemBgActiveHover: selectedBackground },
      Switch: { handleShadow: 'none' },
      Table: { rowHoverBg: 'var(--ant-control-item-bg-hover)', rowSelectedBg: selectedRowBackground, rowSelectedHoverBg: selectedRowBackground },
      Tree: { nodeSelectedBg: selectedRowBackground, nodeSelectedColor: defaultTextColor },
      Typography: { colorTextDescription: defaultTextColor },
      Statistic: { colorTextDescription: defaultTextColor },
      Tabs: { itemHoverColor: defaultTextColor, itemActiveColor: defaultTextColor, itemSelectedColor: defaultTextColor }
    },
    cssVar: { key: 'sql-studio-theme' }
  }
}
