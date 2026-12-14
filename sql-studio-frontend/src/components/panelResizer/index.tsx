import { theme } from 'antd'
import type { HTMLAttributes } from 'react'

import { useTranslation } from '@/hooks/useTranslation'

import './index.scss'

type Props = Pick<HTMLAttributes<HTMLDivElement>, 'onDoubleClick' | 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onLostPointerCapture' | 'onKeyDown'> & {
  orientation: 'vertical' | 'horizontal'
  label: string
  minimum: number
  maximum: number
  value: number
  resizing: boolean
}

/** 仅负责拖动区域和提示，尺寸计算与提交由所属面板管理。 */
export default function PanelResizer({ orientation, label, minimum, maximum, value, resizing, ...events }: Props) {
  const { token } = theme.useToken()
  const { t } = useTranslation()
  const vertical = orientation === 'vertical'
  const pixels = Math.round(value)
  const thickness = token.lineWidth * 2
  const length = 40
  return (
    <div
      {...events}
      className="panel-resizer"
      role="separator"
      aria-label={label}
      aria-orientation={orientation}
      aria-valuemin={minimum}
      aria-valuemax={maximum}
      aria-valuenow={pixels}
      aria-valuetext={t('{value1} 像素', { value1: pixels })}
      tabIndex={0}
      style={{
        position: 'absolute',
        ...(vertical ? { insetBlock: 0, insetInlineEnd: 0, width: 6 } : { insetInline: 0, top: 0, height: 6 }),
        zIndex: 3,
        display: 'grid',
        placeItems: 'center',
        cursor: vertical ? 'col-resize' : 'row-resize',
        touchAction: 'none',
        background: resizing ? token.controlItemBgHover : undefined,
        color: resizing ? token.colorTextTertiary : undefined
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: vertical ? thickness : length,
          height: vertical ? length : thickness,
          borderRadius: token.borderRadiusSM,
          background: 'currentColor',
          pointerEvents: 'none'
        }}
      />
    </div>
  )
}
