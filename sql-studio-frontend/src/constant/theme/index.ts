import { theme as antdTheme, type ThemeConfig } from 'antd'
import type { CSSProperties } from 'react'

import type { FontSizePreference, ThemeMode } from '@/typings/theme'

const logoPrimary = '#2569df'
const lightTextColor = '#000'
const defaultTextColor = 'var(--ant-color-text)'
const focusBorderColor = 'var(--focus-border)'
const selectedBackground = 'var(--surface-selected)'
const darkAlgorithm: typeof antdTheme.darkAlgorithm = (seed, map) => ({
  ...antdTheme.darkAlgorithm(seed, map),
  colorPrimary: seed.colorPrimary
})

export const uiFontSizes = { small: 11, standard: 13, large: 15 } as const satisfies Record<FontSizePreference, number>

/** Dock、内容面板和控件的层次共用 Ant Design 主题色与中性色。 */
export function cardDockStyles(token: ReturnType<typeof antdTheme.useToken>['token']) {
  const mix = (color: string, opacity: number) => `color-mix(in srgb, ${color} ${opacity}%, transparent)`
  const byScheme = (light: string, dark: string) => `light-dark(${light}, ${dark})`
  const highlight = mix(token.colorWhite, 65)
  const edge = byScheme(highlight, mix(token.colorWhite, 10))
  const lightShadow = 'rgb(17 24 39 / 14%)'
  const darkShadowTint = `var(--dock-shadow-tint, ${token.colorWhite})`
  const shadow = byScheme(lightShadow, mix(darkShadowTint, 13))
  const contactShadow = byScheme(lightShadow, 'rgb(0 0 0 / 50%)')
  const panelShadow = `0 0 24px -7px ${shadow}, 0 0 8px -2px ${contactShadow}`
  const surface = {
    border: `${token.lineWidth}px solid ${edge}`,
    boxSizing: 'border-box',
    minWidth: 0,
    background: mix(token.colorBgElevated, 58),
    borderRadius: token.borderRadiusLG * 3,
    boxShadow: panelShadow,
    backdropFilter: 'blur(24px) saturate(1.35)'
  } satisfies CSSProperties
  const control = {
    boxShadow: `0 0 6px -2px ${shadow}`,
    borderRadius: token.borderRadiusLG
  } satisfies CSSProperties
  const glassControl = {
    borderRadius: control.borderRadius
  } satisfies CSSProperties
  const detail = {
    ...surface,
    background: mix(token.colorBgElevated, 92),
    borderRadius: token.borderRadiusLG * 2,
    boxShadow: `0 0 14px -4px ${shadow}, ${control.boxShadow}`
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
    dock: {
      ...surface,
      borderRadius: token.borderRadiusLG * 4
    } satisfies CSSProperties,
    modal: {
      ...surface,
      background: token.colorBgElevated,
      backdropFilter: 'none',
      boxShadow: byScheme('0 12px 44px rgb(17 24 39 / 24%), 0 2px 10px rgb(17 24 39 / 12%)', `0 12px 44px rgb(0 0 0 / 70%), 0 0 30px -4px ${mix(darkShadowTint, 26)}`)
    } satisfies CSSProperties,
    detail,
    selectedDetail: {
      ...detail,
      background: token.colorPrimary,
      color: token.colorTextLightSolid,
      boxShadow: 'var(--dock-control-selected-shadow)'
    } satisfies CSSProperties,
    inset: {
      border: `${token.lineWidth}px solid ${edge}`,
      borderRadius: token.borderRadiusLG * 2,
      background: `light-dark(${token.colorBgElevated}, color-mix(in srgb, ${token.colorBgContainer} 75%, ${token.colorBgLayout}))`,
      overflow: 'hidden'
    } satisfies CSSProperties,
    control,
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
      fontSize: uiFontSizes[fontSizeMode],
      borderRadius: 5,
      lineWidthFocus: 1,
      controlOutlineWidth: 0,
      controlOutline: 'transparent',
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
      Button: { lineWidthFocus: 0, defaultHoverBorderColor: 'var(--ant-color-border)', defaultActiveBorderColor: 'var(--ant-color-border)' },
      Card: { actionsBg: 'transparent' },
      DatePicker: { activeBorderColor: focusBorderColor },
      Dropdown: { controlItemBgActive: selectedBackground, controlItemBgActiveHover: selectedBackground },
      Input: { activeBorderColor: focusBorderColor },
      InputNumber: { activeBorderColor: focusBorderColor },
      Menu: { itemSelectedBg: selectedBackground, itemSelectedColor: defaultTextColor, subMenuItemSelectedColor: defaultTextColor },
      Pagination: { itemActiveBg: selectedBackground, itemActiveColor: defaultTextColor, itemActiveColorHover: defaultTextColor },
      Select: {
        activeBorderColor: focusBorderColor,
        optionSelectedBg: selectedBackground,
        optionSelectedColor: 'var(--option-selected-text, var(--ant-color-text))',
        controlItemBgActiveHover: selectedBackground
      },
      Table: { rowHoverBg: 'var(--ant-control-item-bg-hover)', rowSelectedBg: selectedBackground, rowSelectedHoverBg: selectedBackground },
      Tree: { nodeSelectedBg: selectedBackground, nodeSelectedColor: defaultTextColor },
      Typography: { colorTextDescription: defaultTextColor },
      Statistic: { colorTextDescription: defaultTextColor },
      Tabs: { itemHoverColor: defaultTextColor, itemActiveColor: defaultTextColor, itemSelectedColor: defaultTextColor }
    },
    cssVar: { key: 'sql-studio-theme' }
  }
}
