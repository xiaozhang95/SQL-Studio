import { CheckOutlined } from '@ant-design/icons'
import { Radio, theme } from 'antd'
import type { RadioProps } from 'antd'
import type { CSSProperties, ReactNode } from 'react'

interface Props extends Omit<RadioProps, 'children' | 'styles'> {
  selected: boolean
  children: ReactNode
  indicatorStyle?: CSSProperties
  labelStyle?: CSSProperties
}

/** 复用原生 Radio 的选中与键盘语义，仅以勾选图标表达选中态。 */
export default function CheckRadio({ selected, children, className, indicatorStyle, labelStyle, ...props }: Props) {
  const { token } = theme.useToken()
  return (
    <Radio
      {...props}
      className={className ? `check-radio ${className}` : 'check-radio'}
      styles={({ props: radio }) => ({
        root: { position: 'relative', cursor: radio.disabled ? 'not-allowed' : 'pointer' },
        icon: { position: 'absolute', opacity: 0, pointerEvents: 'none' },
        label: { cursor: 'inherit', ...labelStyle }
      })}
    >
      {selected && (
        <span
          aria-hidden="true"
          style={{
            display: 'inline-grid',
            placeItems: 'center',
            flexShrink: 0,
            width: token.fontSize,
            height: token.fontSize,
            borderRadius: '50%',
            background: props.disabled ? token.colorTextDisabled : token.colorPrimary,
            color: token.colorTextLightSolid,
            boxShadow: props.disabled ? undefined : 'var(--dock-control-selected-shadow)',
            fontSize: token.fontSizeSM - token.lineWidthBold,
            ...indicatorStyle
          }}
        >
          <CheckOutlined />
        </span>
      )}
      {children}
    </Radio>
  )
}
