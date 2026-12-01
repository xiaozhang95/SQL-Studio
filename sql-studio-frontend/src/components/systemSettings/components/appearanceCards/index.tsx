import { Radio, theme } from 'antd'
import type { ReactNode } from 'react'

import { cardRadioIconStyle } from '@/constant/appearance'
import { cardDockStyles } from '@/constant/theme'

import { settingsLayout } from '../../constant/settings'

interface Props<T extends string> {
  label: string
  value: T
  onChange: (value: T) => void
  disabled: boolean
  options: readonly { value: T; label: string; preview: ReactNode }[]
}

/** Radio 的整张标签作为选项卡片，保留原生单选与键盘交互。 */
export default function AppearanceCards<T extends string>({ label, value, onChange, disabled, options }: Props<T>) {
  const { token } = theme.useToken()
  const { optionDetail, selectedDetail } = cardDockStyles(token)
  return (
    <Radio.Group
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => {
        const selected = options.find((option) => option.value === event.target.value)
        if (selected) onChange(selected.value)
      }}
      style={{ width: '100%', display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${settingsLayout.cardMinWidth}px), 1fr))`, gap: token.marginSM }}
    >
      {options.map((option) => {
        const selected = value === option.value
        return (
          <Radio
            key={option.value}
            value={option.value}
            className={selected ? 'settings-option-card settings-selected-card' : 'settings-option-card'}
            style={{
              ...(selected ? selectedDetail : optionDetail),
              display: 'flex',
              alignItems: 'stretch',
              margin: 0,
              padding: token.paddingXS
            }}
            styles={{
              root: { cursor: disabled ? 'not-allowed' : 'pointer' },
              icon: cardRadioIconStyle,
              label: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: token.marginXXS, paddingInline: 0, textAlign: 'center', cursor: 'inherit' }
            }}
          >
            <div aria-hidden="true" style={{ minWidth: 0 }}>
              {option.preview}
            </div>
            <span>{option.label}</span>
          </Radio>
        )
      })}
    </Radio.Group>
  )
}
