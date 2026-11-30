import StudioIcon from '@/components/studioIcon'
import { useTranslation } from '@/hooks/useTranslation'

import ToolbarButton from '../toolbarButton'

const runShortcut = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘↵' : 'Ctrl↵'

type Props = {
  disabled?: boolean
  onClick: () => void
}

/** SQL 与 Redis 编辑器共用的运行操作。 */
export default function RunButton({ disabled, onClick }: Props) {
  const { t } = useTranslation()
  return (
    <ToolbarButton
      label="运行"
      hint={`${t('运行')} (${runShortcut})`}
      tooltipProps={{ trigger: ['hover', 'focus'] }}
      icon={<StudioIcon name="play" size={14} />}
      onClick={onClick}
      disabled={disabled}
    />
  )
}
