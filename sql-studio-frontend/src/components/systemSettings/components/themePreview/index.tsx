import { theme } from 'antd'

import { cardDockStyles, createThemeConfig } from '@/constant/theme'
import type { ThemeMode, ThemePreference } from '@/typings/theme'

import { settingsLayout } from '../../constant/settings'

/** 用独立主题 token 绘制 Dock 与工作台的卡片比例。 */
function WorkspacePreview({ mode }: { mode: ThemeMode }) {
  const token = theme.getDesignToken(createThemeConfig(mode))
  const { canvas, dock, surface } = cardDockStyles(token)
  const miniaturePanel = { ...surface, borderRadius: token.borderRadiusXS }
  const line = (key: string, width: string, color = token.colorTextQuaternary) => <span key={key} style={{ width, height: 2, borderRadius: 1, background: color }} />
  return (
    <div
      style={{
        display: 'flex',
        height: '100%',
        minWidth: 0,
        overflow: 'hidden',
        ...canvas,
        colorScheme: mode,
        gap: 3,
        padding: 3,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusSM
      }}
    >
      <div
        style={{
          ...dock,
          borderRadius: token.borderRadiusSM,
          width: 12,
          flex: 'none',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 3,
          padding: '4px 0'
        }}
      >
        <span style={{ width: 6, height: 6, borderRadius: 2, background: token.colorPrimary, marginBottom: 2 }} />
        {[0, 1, 2].map((item) => (
          <span key={item} style={{ width: 5, height: 4, borderRadius: 1, background: token.colorTextQuaternary }} />
        ))}
      </div>
      <div
        style={{
          ...miniaturePanel,
          width: '24%',
          flex: 'none',
          display: 'flex',
          flexDirection: 'column',
          gap: 5,
          padding: '6px 4px'
        }}
      >
        {[0, 1, 2, 3, 4].map((item) => line(`side-${item}`, item === 1 ? '70%' : item === 3 ? '55%' : '82%', item === 1 ? token.colorPrimary : token.colorTextQuaternary))}
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div
          style={{
            ...miniaturePanel,
            height: 10,
            flex: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: 3,
            paddingInline: 4
          }}
        >
          <span style={{ width: 20, height: 4, borderRadius: 1, background: token.colorPrimary }} />
          <span style={{ width: 16, height: 4, borderRadius: 1, border: `1px solid ${token.colorBorderSecondary}` }} />
          <span style={{ width: 12, height: 4, borderRadius: 1, background: token.colorPrimary, marginInlineStart: 'auto' }} />
        </div>
        <div style={{ ...miniaturePanel, flex: 1, display: 'flex', flexDirection: 'column', gap: 3, padding: '5px 5px 2px' }}>
          {line('code-1', '58%', token.colorPrimary)}
          {line('code-2', '78%')}
          {line('code-3', '46%')}
          {line('code-4', '66%')}
        </div>
        <div
          style={{
            ...miniaturePanel,
            height: 17,
            flex: 'none',
            overflow: 'hidden'
          }}
        >
          <div style={{ height: 5, background: token.colorFillTertiary }} />
          {[0, 1].map((item) => (
            <div key={item} style={{ height: 4, borderTop: item === 0 ? `1px solid ${token.colorBorderSecondary}` : undefined, background: token.colorBgContainer }} />
          ))}
        </div>
      </div>
    </div>
  )
}

export default function ThemePreview({ preference }: { preference: ThemePreference }) {
  return (
    <div style={{ height: settingsLayout.previewHeight, display: 'grid', gridTemplateColumns: preference === 'system' ? '1fr 1fr' : '1fr', gap: 4 }}>
      {preference === 'system' ? (
        <>
          <WorkspacePreview mode="light" />
          <WorkspacePreview mode="dark" />
        </>
      ) : (
        <WorkspacePreview mode={preference} />
      )}
    </div>
  )
}
