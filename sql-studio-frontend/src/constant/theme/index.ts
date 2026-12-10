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

// 在面板和画布上使用同一个窗口中心坐标。
export const studioCanvasCenterLayer = 'var(--studio-canvas-center, none) fixed'

/** 工作台与主题预览共用画布，亮色渐变在局部更早淡出。 */
export function studioCanvasStyle(token: ReturnType<typeof antdTheme.useToken>['token'], mode: ThemeMode) {
  const dark = mode === 'dark'
  const cornerTint = `color-mix(in srgb, ${token.colorPrimary} ${dark ? 17 : 8}%, transparent)`
  const centerTint = `color-mix(in srgb, ${token.colorPrimary} ${dark ? 10 : 5}%, transparent)`
  const cornerFade = dark ? '64%' : '38%'
  const centerFade = dark ? '75%' : '42%'
  const centerGradient = `radial-gradient(ellipse 50% 60% at center, ${centerTint}, transparent ${centerFade})`
  return {
    '--studio-canvas-center': dark ? 'none' : centerGradient,
    background: [
      ...['top left', 'top right', 'bottom left', 'bottom right'].map((corner) => `radial-gradient(ellipse 60% 80% at ${corner}, ${cornerTint}, transparent ${cornerFade})`),
      centerGradient,
      `linear-gradient(132deg, ${token.colorBgLayout} 56%, ${dark ? token.colorBgContainer : token.colorBgLayout})`
    ].join(', ')
  } satisfies CSSProperties & { '--studio-canvas-center': string }
}

/** Dock、内容面板和控件的层次共用 Ant Design 主题色与中性色。 */
export function cardDockStyles(token: ReturnType<typeof antdTheme.useToken>['token']) {
  const mix = (color: string, opacity: number) => `color-mix(in srgb, ${color} ${opacity}%, transparent)`
  const byScheme = (light: string, dark: string) => `light-dark(${light}, ${dark})`
  const border = `${token.lineWidth}px solid ${token.colorBorderSecondary}`
  const surface = {
    border,
    boxSizing: 'border-box',
    minWidth: 0,
    background: byScheme(token.colorBgElevated, mix(token.colorBgElevated, 58)),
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
    surface: { ...surface, background: `${studioCanvasCenterLayer}, ${surface.background}` } satisfies CSSProperties,
    modal: {
      ...surface,
      background: token.colorBgElevated,
      backdropFilter: 'none'
    } satisfies CSSProperties,
    detail,
    optionDetail: {
      ...detail,
      background: byScheme(token.colorBgLayout, detail.background),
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
      border,
      borderRadius: token.borderRadiusLG,
      background: `light-dark(${token.colorBgElevated}, color-mix(in srgb, ${token.colorBgContainer} 75%, ${token.colorBgLayout}))`,
      overflow: 'hidden'
    } satisfies CSSProperties,
    glassControl
  }
}

export const createThemeConfig = (themeMode: ThemeMode, fontSizeMode: FontSizePreference = 'standard'): ThemeConfig => {
  const dark = themeMode === 'dark'
  const borderColor = dark ? '#292929' : '#dedede'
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
      colorBorderDisabled: borderColor,
      colorSplit: borderColor,
      colorBgElevated: dark ? '#181818' : '#ffffff',
      colorBgLayout: dark ? '#000000' : '#e8ecf0',
      colorBgContainer: dark ? '#141414' : '#fafbfc',
      colorBgTextHover: hoverBackground,
      colorBgTextActive: pressedBackground,
      controlItemBgHover: hoverBackground,
      controlItemBgActive: pressedBackground,
      controlItemBgActiveHover: pressedBackground,
      ...(dark
        ? {}
        : {
            colorText: lightTextColor,
            colorTextSecondary: lightTextColor,
            colorTextTertiary: lightTextColor,
            colorTextQuaternary: '#bfbfbf',
            colorTextPlaceholder: '#6e6e6e'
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
