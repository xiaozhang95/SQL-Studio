import { Button, Grid, Modal, theme, Typography } from 'antd'

import { appearance, formModalRootClassName, formModalStyles, layoutDividerBorder, railUtilityButtonStyle } from '@/constant/appearance'
import { cardDockStyles } from '@/constant/theme'
import type { DesktopUpdatesModel } from '@/hooks/useDesktopUpdates'
import { useTranslation } from '@/hooks/useTranslation'
import type { AppearancePreferences } from '@/typings/theme'

import AISettings from '../aiSettings'
import ErrorNotice from '../errorNotice'
import StudioIcon from '../studioIcon'
import About from './components/about'
import AppearanceCards from './components/appearanceCards'
import ThemePreview from './components/themePreview'
import { fontSizeOptions, languageOptions, settingsGroups, settingsLayout, SettingsSection, settingsSections, themeOptions } from './constant/settings'
import { useSystemSettings } from './hooks/useSystemSettings'
import './index.scss'

export default function SystemSettings({ variant = 'default', updates, ...preferences }: AppearancePreferences & { variant?: 'default' | 'rail'; updates: DesktopUpdatesModel }) {
  const { t } = useTranslation()

  const settings = useSystemSettings(preferences)
  const { token } = theme.useToken()
  const { glassControl } = cardDockStyles(token)
  const compact = Grid.useBreakpoint().xs
  const sectionTitle = t(settingsSections.find((section) => section.value === settings.section)?.label ?? '')
  return (
    <>
      {variant === 'rail' ? (
        <Button
          type="text"
          className="app-rail-button"
          style={railUtilityButtonStyle}
          aria-label={t('系统设置')}
          aria-haspopup="dialog"
          aria-expanded={settings.open}
          icon={<StudioIcon name="sliders" size={appearance.railUtilityIconSize} />}
          disabled={preferences.themeReady === false}
          onClick={settings.show}
        />
      ) : (
        <Button
          type="text"
          aria-label={t('系统设置')}
          aria-haspopup="dialog"
          aria-expanded={settings.open}
          icon={<StudioIcon name="settings" />}
          disabled={preferences.themeReady === false}
          onClick={settings.show}
        >
          {t('系统设置')}
        </Button>
      )}
      <Modal
        rootClassName={formModalRootClassName}
        title={t('系统设置')}
        width={settingsLayout.width}
        open={settings.open}
        onCancel={settings.close}
        closable={!settings.busy}
        mask={{ closable: !settings.busy }}
        keyboard={!settings.busy}
        destroyOnHidden
        styles={{ ...formModalStyles, body: { ...formModalStyles.body, height: settingsLayout.bodyHeight } }}
        footer={
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: token.marginXS, width: '100%', justifyContent: 'flex-end' }}>
            <Button style={glassControl} disabled={settings.busy} onClick={settings.close}>
              {t('取消')}
            </Button>
            <Button style={glassControl} type="primary" loading={settings.busy} disabled={!settings.canSave} onClick={() => void settings.save()}>
              {t('保存')}
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', height: '100%', minHeight: 0, overflow: 'hidden' }}>
          <nav
            aria-label={t('设置分类')}
            style={{
              width: compact ? settingsLayout.compactSidebarWidth : settingsLayout.sidebarWidth,
              flex: 'none',
              display: 'flex',
              flexDirection: 'column',
              gap: compact ? token.marginXS : token.margin,
              paddingBlock: token.paddingSM,
              paddingInline: compact ? token.paddingXXS : token.paddingXS,
              borderInlineEnd: layoutDividerBorder,
              overflowY: 'auto'
            }}
          >
            {settingsGroups.map((group) => (
              <div key={group.label} role="group" aria-label={t(group.label)} style={{ display: 'flex', flexDirection: 'column', gap: token.marginXXS, flexShrink: 0 }}>
                {!compact && (
                  <Typography.Text type="secondary" style={{ paddingBlock: token.paddingXXS, paddingInline: token.paddingXS }}>
                    {t(group.label)}
                  </Typography.Text>
                )}
                {group.sections.map((section) => {
                  const active = settings.section === section.value
                  const label = t(section.label)
                  return (
                    <Button
                      key={section.value}
                      type="text"
                      className="studio-nav-choice"
                      icon={
                        <section.icon
                          style={{
                            borderRadius: token.borderRadiusLG,
                            fontSize: token.fontSize
                          }}
                          aria-hidden="true"
                        />
                      }
                      aria-label={label}
                      aria-pressed={active}
                      disabled={settings.busy}
                      onClick={() => settings.setSection(section.value)}
                      style={{
                        width: '100%',
                        height: token.controlHeightLG,
                        minHeight: token.controlHeightLG,
                        flexShrink: 0,
                        gap: token.marginXS,
                        paddingInline: compact ? 0 : token.paddingXS,
                        justifyContent: compact ? 'center' : 'flex-start',
                        textAlign: 'start',
                        whiteSpace: 'normal'
                      }}
                    >
                      {!compact && label}
                    </Button>
                  )
                })}
              </div>
            ))}
          </nav>
          <section
            aria-label={sectionTitle}
            style={{ flex: 1, minWidth: 0, minHeight: 0, overflowY: 'auto', paddingBlock: compact ? token.padding : token.paddingMD, paddingInline: compact ? token.padding : token.paddingLG }}
          >
            <Typography.Title level={5} style={{ marginTop: 0, marginBottom: token.margin }}>
              {sectionTitle}
            </Typography.Title>
            <ErrorNotice error={settings.appearanceSaveFailed ? '外观配置保存失败' : undefined} style={{ marginBottom: token.marginSM }} />
            {settings.section === SettingsSection.Model && <AISettings model={settings.ai} disabled={settings.busy} />}
            {settings.section === SettingsSection.About && <About updates={updates} disabled={settings.busy} />}
            {settings.section === SettingsSection.Appearance && (
              <>
                <Typography.Text strong style={{ display: 'block', marginBottom: token.marginXS }}>
                  {t('主题模式')}
                </Typography.Text>
                <AppearanceCards
                  label={t('主题模式')}
                  value={settings.draftTheme}
                  onChange={settings.setDraftTheme}
                  disabled={settings.busy}
                  options={themeOptions.map((option) => ({ ...option, label: t(option.label), preview: <ThemePreview preference={option.value} /> }))}
                />
                <div style={{ marginTop: token.marginLG }}>
                  <Typography.Text strong style={{ display: 'block', marginBottom: token.marginXS }}>
                    {t('界面字号')}
                  </Typography.Text>
                  <AppearanceCards
                    label={t('界面字号')}
                    value={settings.draftFontSize}
                    onChange={settings.setDraftFontSize}
                    disabled={settings.busy}
                    options={fontSizeOptions.map((option) => ({
                      ...option,
                      label: t(option.label, { value1: option.fontSize }),
                      preview: (
                        <div
                          style={{
                            display: 'grid',
                            placeItems: 'center',
                            minHeight: token.controlHeightLG,
                            fontSize: option.fontSize,
                            fontWeight: token.fontWeightStrong
                          }}
                        >
                          Aa
                        </div>
                      )
                    }))}
                  />
                </div>
              </>
            )}
            {settings.section === SettingsSection.Language && (
              <AppearanceCards
                label={t('界面语言')}
                value={settings.draftLanguage}
                onChange={settings.setDraftLanguage}
                disabled={settings.busy}
                options={languageOptions.map((option) => ({
                  ...option,
                  preview: (
                    <div
                      style={{
                        height: settingsLayout.languagePreviewHeight,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: token.marginXS
                      }}
                    >
                      <Typography.Text strong>{option.heading}</Typography.Text>
                      <Typography.Text type="secondary">{option.sample}</Typography.Text>
                    </div>
                  )
                }))}
              />
            )}
          </section>
        </div>
      </Modal>
    </>
  )
}
