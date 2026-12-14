import { PlusOutlined } from '@ant-design/icons'
import { Button, theme } from 'antd'
import type { ComponentProps } from 'react'

import ContentLoading from '@/components/contentLoading'
import PanelResizer from '@/components/panelResizer'
import { SidebarHeader } from '@/components/sidebarControls'
import { cardDockStyles } from '@/constant/theme'
import type { useSidebarResize } from '@/hooks/useSidebarResize'
import { useTranslation } from '@/hooks/useTranslation'

import type { WorkspaceModel } from '../../hooks/useWorkspace'
import DatabaseExplorer from '../databaseExplorer'

type ExplorerProps = ComponentProps<typeof DatabaseExplorer>
type Props = {
  layout: ReturnType<typeof useSidebarResize>
  onNewConnection: () => void
  onOpenDatabaseSection: ExplorerProps['onOpenDatabaseSection']
  model: ExplorerProps['model'] & Pick<WorkspaceModel, 'connectionLoading'>
}
/** 侧栏承载完整连接树，范围选择与结构缓存由工作区管理。 */
export default function ConnectionSidebar({ model, layout, onNewConnection, onOpenDatabaseSection }: Props) {
  const { t } = useTranslation()
  const { token } = theme.useToken()

  const { panel, visibleWidth, minimumWidth, maximumWidth, resizing, resizer } = layout
  return (
    <aside
      ref={panel}
      className={`sidebar${resizing ? ' is-resizing' : ''}`}
      style={{
        ...cardDockStyles(token).surface,
        position: 'relative',
        flex: 'none',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        overflow: 'hidden',
        width: visibleWidth,
        maxWidth: '45%'
      }}
    >
      <SidebarHeader title={t('对象')} actions={<Button color="default" variant="filled" icon={<PlusOutlined />} aria-label={t('新建连接')} disabled={model.running} onClick={onNewConnection} />} />
      {model.connectionLoading && !model.savedConnections.length ? <ContentLoading label={t('正在加载连接…')} /> : <DatabaseExplorer model={model} onOpenDatabaseSection={onOpenDatabaseSection} />}
      <PanelResizer orientation="vertical" label={t('调整数据库对象栏宽度')} minimum={minimumWidth} maximum={maximumWidth} value={visibleWidth} resizing={resizing} {...resizer} />
    </aside>
  )
}
