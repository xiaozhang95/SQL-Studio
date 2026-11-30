import { GlobalOutlined, InfoCircleOutlined, RobotOutlined, SunOutlined } from '@ant-design/icons'

import { uiFontSizes } from '@/constant/theme'
import type { FontSizePreference, Language, ThemePreference } from '@/typings/theme'

export const SettingsSection = { Model: 'model', Appearance: 'appearance', Language: 'language', About: 'about' } as const
export type SettingsSection = (typeof SettingsSection)[keyof typeof SettingsSection]

export const settingsSections = [
  { value: SettingsSection.Model, label: '模型配置', icon: RobotOutlined },
  { value: SettingsSection.Appearance, label: '外观设置', icon: SunOutlined },
  { value: SettingsSection.Language, label: '语言设置', icon: GlobalOutlined },
  { value: SettingsSection.About, label: '关于软件', icon: InfoCircleOutlined }
] as const

export const settingsGroups = [
  { label: 'AI', sections: [settingsSections[0]] },
  { label: '通用', sections: [settingsSections[1], settingsSections[2], settingsSections[3]] }
] as const

export const themeOptions = [
  { value: 'system', label: '跟随系统' },
  { value: 'light', label: '亮色' },
  { value: 'dark', label: '暗色' }
] as const satisfies readonly { value: ThemePreference; label: string }[]

export const fontSizeOptions = [
  { value: 'small', label: '较小（{value1}px）', fontSize: uiFontSizes.small },
  { value: 'standard', label: '标准（{value1}px）', fontSize: uiFontSizes.standard },
  { value: 'large', label: '稍大（{value1}px）', fontSize: uiFontSizes.large }
] as const satisfies readonly { value: FontSizePreference; label: string; fontSize: number }[]

export const settingsLayout = {
  width: 920,
  bodyHeight: 'clamp(180px, calc(100dvh - 216px), 504px)',
  sidebarWidth: 208,
  compactSidebarWidth: 48,
  previewHeight: 88,
  languagePreviewHeight: 68,
  cardMinWidth: 132
} as const

export const languageOptions = [
  { value: 'zh-CN', label: '简体中文', heading: '你好，世界', sample: '数据库工作区' },
  { value: 'en-US', label: 'English', heading: 'Hello, world', sample: 'Database workspace' }
] as const satisfies readonly { value: Language; label: string; heading: string; sample: string }[]
