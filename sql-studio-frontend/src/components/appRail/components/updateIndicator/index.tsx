import { Button, Flex } from 'antd'

import StudioIcon from '@/components/studioIcon'
import { appearance, railUtilityButtonStyle } from '@/constant/appearance'
import type { DesktopUpdatesModel } from '@/hooks/useDesktopUpdates'
import { useTranslation } from '@/hooks/useTranslation'

interface Props {
  updates: DesktopUpdatesModel
  disabled: boolean
}

export default function UpdateIndicator({ updates, disabled }: Props) {
  const { t } = useTranslation()
  const { desktop, downloadStatus, error, pending, progress, result, run } = updates
  if (!desktop) return null
  const size = appearance.railUtilityIconSize
  const spinner = <StudioIcon name="spinner" size={size} style={{ color: 'var(--primary)' }} />

  if (pending === 'check' || pending === 'download') {
    const label = t(pending === 'check' ? '正在检查更新' : downloadStatus)
    const percent = Math.floor(progress?.percent ?? 0)
    return (
      <Flex
        align="center"
        justify="center"
        style={{
          ...railUtilityButtonStyle,
          background: 'var(--dock-control-fill)',
          border: 'var(--ant-line-width) solid var(--dock-control-border)'
        }}
      >
        {pending === 'download' && progress?.total ? (
          <span role="progressbar" aria-label={t('更新下载进度')} aria-valuenow={percent} aria-valuetext={`${label} ${percent}%`} style={{ display: 'flex' }}>
            <StudioIcon name="progress" size={size} progress={percent} />
          </span>
        ) : (
          <span role="status" aria-label={label} style={{ display: 'flex' }}>
            {spinner}
          </span>
        )}
      </Flex>
    )
  }

  if (result?.status !== 'available' && result?.status !== 'downloaded') return null

  const installReady = result.status === 'downloaded'
  const action = installReady ? 'install' : result.canDownload ? 'download' : 'openRelease'
  const label = t(installReady ? '重启并安装' : result.canDownload ? '下载更新' : '手动下载')
  return (
    <Button
      type="text"
      className="app-rail-button"
      style={railUtilityButtonStyle}
      icon={<StudioIcon name={installReady ? 'restart' : 'download'} size={size} />}
      aria-label={label}
      aria-description={error ? t(error) : undefined}
      loading={pending === action && { icon: spinner }}
      disabled={disabled || Boolean(pending)}
      onClick={() => void run(action)}
    />
  )
}
