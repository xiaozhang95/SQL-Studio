import { Button, theme, Tooltip } from 'antd'
import type { ButtonProps, GetRef, TooltipProps } from 'antd'
import { forwardRef } from 'react'

import { cardDockStyles } from '@/constant/theme'
import { useTranslation } from '@/hooks/useTranslation'

interface Props extends Omit<ButtonProps, 'children' | 'type' | 'title' | 'aria-label'> {
  label: string
  hint?: string
  tooltipProps?: Pick<TooltipProps, 'open' | 'trigger'>
  showLabel?: boolean
  icon: NonNullable<ButtonProps['icon']>
}

/** 工作区操作共用图标按钮，禁用时仍可查看说明。 */
const ToolbarButton = forwardRef<GetRef<typeof Button>, Props>(function ToolbarButton({ label, hint, tooltipProps, showLabel = false, className, ...props }, ref) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  return (
    <Tooltip {...tooltipProps} title={t(hint ?? label)}>
      <span style={{ display: 'inline-flex' }}>
        <Button
          {...props}
          ref={ref}
          type="text"
          variant="filled"
          color={props.danger ? 'danger' : 'default'}
          className={className}
          style={{ ...cardDockStyles(token).glassControl, ...props.style }}
          aria-label={t(label)}
        >
          {showLabel && t(label)}
        </Button>
      </span>
    </Tooltip>
  )
})

export default ToolbarButton
