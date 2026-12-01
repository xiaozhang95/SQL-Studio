import StudioIcon from '@/components/studioIcon'

import ToolbarButton from '../toolbarButton'

const runShortcut = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta+Enter' : 'Control+Enter'

type Props = {
  disabled?: boolean
  onClick: () => void
}

/** SQL 与 Redis 编辑器共用的运行操作。 */
export default function RunButton({ disabled, onClick }: Props) {
  return <ToolbarButton label="运行" aria-keyshortcuts={runShortcut} icon={<StudioIcon name="play" size={14} />} onClick={onClick} disabled={disabled} />
}
