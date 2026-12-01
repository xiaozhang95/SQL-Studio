import { Button, theme } from 'antd'
import type { ButtonProps, GetRef } from 'antd'
import { forwardRef } from 'react'

import { useTranslation } from '@/hooks/useTranslation'

interface Props extends Omit<ButtonProps, 'children' | 'type' | 'title' | 'aria-label'> {
  label: string
  showLabel?: boolean
  icon: NonNullable<ButtonProps['icon']>
}

/** 工作区共用图标按钮，通过可访问名称说明操作。 */
const ToolbarButton = forwardRef<GetRef<typeof Button>, Props>(function ToolbarButton({ label, showLabel = false, ...props }, ref) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  return (
    <Button
      {...props}
      ref={ref}
      type="text"
      variant="filled"
      color={props.danger ? 'danger' : 'default'}
      style={{ borderRadius: showLabel ? token.borderRadius : token.borderRadiusSM, ...props.style }}
      aria-label={t(label)}
    >
      {showLabel && t(label)}
    </Button>
  )
})

export default ToolbarButton
