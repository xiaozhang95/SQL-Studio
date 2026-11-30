import { Radio, theme } from 'antd'
import type { ReactNode } from 'react'

import CheckRadio from '@/components/checkRadio'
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
      {options.map((option) => (
        <CheckRadio
          key={option.value}
          value={option.value}
          selected={value === option.value}
          disabled={disabled}
          style={{
            ...cardDockStyles(token).option,
            display: 'flex',
            alignItems: 'stretch',
            margin: 0,
            padding: token.paddingXS,
            cursor: disabled ? 'not-allowed' : 'pointer'
          }}
          indicatorStyle={{ position: 'absolute', insetBlockStart: token.marginXS, insetInlineEnd: token.marginXS }}
          labelStyle={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: token.marginXXS, paddingInline: 0, textAlign: 'center' }}
        >
          <div aria-hidden="true" style={{ minWidth: 0 }}>
            {option.preview}
          </div>
          <span>{option.label}</span>
        </CheckRadio>
      ))}
    </Radio.Group>
  )
}
