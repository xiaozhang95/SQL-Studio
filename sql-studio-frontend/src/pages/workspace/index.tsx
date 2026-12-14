import { PlusOutlined } from '@ant-design/icons'
import { Alert, Button, theme, Typography } from 'antd'

import ContentLoading from '@/components/contentLoading'
import PageErrorBanner from '@/components/pageErrorBanner'
import StudioIcon from '@/components/studioIcon'
import { sidebarLayout } from '@/constant/sidebarLayout'
import { cardDockStyles } from '@/constant/theme'
import { DatabaseEngine } from '@/databases/typings'
import type { DatabaseSection, DatabaseSectionScope } from '@/hooks/useAppSection'
import { useSidebarResize } from '@/hooks/useSidebarResize'
import { useTranslation } from '@/hooks/useTranslation'
import type { ThemeMode } from '@/typings/theme'

import ConnectionGroupModal from './components/connectionGroupModal'
import ConnectionModal from './components/connectionModal'
import ConnectionSidebar from './components/connectionSidebar'
import DataExport from './components/dataExport'
import FunctionDefinition from './components/functionDefinition'
import ObjectManagementModal from './components/objectManagementModal'
import OrmExport from './components/ormExport'
import ProcedureDefinition from './components/procedureDefinition'
import QueryEditor from './components/queryEditor'
import QueryHistory from './components/queryHistory'
import QueryResults from './components/queryResults'
import RedisQuery from './components/redisQuery'
import TableDesigner from './components/tableDesigner'
import ViewDesigner from './components/viewDesigner'
import WorkspaceTabs from './components/workspaceTabs'
import { workspaceEmptyStyle } from './constant/layout'
import type { WorkspaceModel } from './hooks/useWorkspace'
import './index.scss'

type Props = {
  model: WorkspaceModel
  active: boolean
  onOpenDatabaseSection: (section: DatabaseSection, scope?: DatabaseSectionScope) => void
  themeMode: ThemeMode
}
/** 页面入口只组合区域组件，执行和状态逻辑由独立 hook 管理。 */
export default function Workspace({ model, active, onOpenDatabaseSection, themeMode }: Props) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { gap, surface, detail } = cardDockStyles(token)

  const sidebar = useSidebarResize(model.sidebarWidth, model.setSidebarWidth, sidebarLayout, model.workspaceReady)
  return (
    <div className="app-shell" style={{ height: '100%', minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0, color: token.colorText }}>
      <PageErrorBanner
        errors={[
          model.connectionError,
          model.operationError,
          model.queryNotice?.type === 'error' ? model.queryNotice.reason : undefined,
          model.connectionGroups.moveError,
          model.objectManagement.dialog ? undefined : model.objectManagement.pageError,
          model.pageLoadFailed ? t('标签内容暂不可用') : undefined
        ]}
        onErrorClose={() => {
          model.clearOperationError()
          model.connectionGroups.clearMoveError()
          model.objectManagement.clearPageError()
        }}
        errorAction={
          model.connectionError ? (
            <Button loading={model.connectionLoading} onClick={() => void model.loadConnections()}>
              {t('重试')}
            </Button>
          ) : undefined
        }
        errorScope={model.activeTab}
      />
      {model.queryNotice?.type === 'info' && (
        <Alert
          key={model.queryNotice.reason}
          type="info"
          showIcon
          title={t(model.queryNotice.reason)}
          closable={{ 'aria-label': t('关闭'), onClose: model.clearQueryInfo }}
          style={{ flexShrink: 0, marginBottom: token.marginSM, borderRadius: detail.borderRadius }}
        />
      )}
      {!model.workspaceReady ? (
        <div className="workspace-empty" style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', padding: token.paddingXL }}>
          <ContentLoading label={t('正在恢复工作区…')} />
        </div>
      ) : (
        <div className="workspace" style={{ position: 'relative', display: 'flex', flex: 1, minHeight: 0, gap }}>
          <ConnectionSidebar
            model={model}
            layout={sidebar}
            onOpenDatabaseSection={onOpenDatabaseSection}
            onNewConnection={() => {
              model.setEditing(undefined)
              model.setConnectionModal(true)
            }}
          />
          <main className="main-area" aria-label={t('工作台')} style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex' }}>
            <div className="query-workspace" style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              {model.tabs.length > 0 ? (
                <WorkspaceTabs
                  model={model}
                  renderRedis={(page, connection) => (
                    <RedisQuery key={connection.id} model={{ ...model, tab: page }} connection={connection} active={active && page.id === model.activeTab && model.pageReady} themeMode={themeMode} />
                  )}
                  renderViewDesigner={(page) => (
                    <ViewDesigner
                      key={page.id}
                      page={page}
                      engine={model.connections.find((connection) => connection.id === page.connectionId)?.type}
                      themeMode={themeMode}
                      available={model.objects.snapshots[page.connectionId]?.status === 'connected'}
                      blocked={model.isTableDesignerBlocked(page)}
                      onBusyChange={model.setTableDesignerBusy}
                      onDirtyChange={model.setTableDesignerDirty}
                      onCommitted={model.viewDesignerCommitted}
                      onChanged={model.refreshViewList}
                    />
                  )}
                  renderProcedure={(page) => (
                    <ProcedureDefinition
                      key={page.id}
                      page={page}
                      engine={model.connections.find((connection) => connection.id === page.connectionId)?.type}
                      themeMode={themeMode}
                      available={model.objects.snapshots[page.connectionId]?.status === 'connected'}
                      blocked={model.running}
                      load={model.objects.loadProcedure}
                      openCall={model.openProcedureCall}
                    />
                  )}
                  renderFunction={(page) => (
                    <FunctionDefinition
                      key={page.id}
                      page={page}
                      engine={model.connections.find((connection) => connection.id === page.connectionId)?.type}
                      themeMode={themeMode}
                      available={model.objects.snapshots[page.connectionId]?.status === 'connected'}
                      blocked={model.running}
                      load={model.objects.loadFunction}
                      openCall={model.openFunctionCall}
                    />
                  )}
                  renderDesigner={(page) => (
                    <TableDesigner
                      key={page.id}
                      page={page}
                      active={page.id === model.activeTab}
                      connections={model.connections}
                      themeMode={themeMode}
                      available={model.objects.snapshots[page.connectionId]?.status === 'connected'}
                      blocked={model.isTableDesignerBlocked(page)}
                      onBusyChange={model.setTableDesignerBusy}
                      onDirtyChange={model.setTableDesignerDirty}
                      onCommitted={model.tableDesignerCommitted}
                      onChanged={model.onObjectChanged}
                    />
                  )}
                >
                  <>
                    {model.pageReady && (
                      <>
                        {model.tab.kind === 'query' && <QueryEditor key={model.activeTab} model={model} themeMode={themeMode} />}
                        <QueryResults model={model} themeMode={themeMode} />
                      </>
                    )}
                  </>
                </WorkspaceTabs>
              ) : (
                <div style={{ ...surface, ...workspaceEmptyStyle }}>
                  <Typography.Title level={3} style={{ margin: 0 }}>
                    {t('开始一次查询')}
                  </Typography.Title>
                  <Typography.Text type="secondary" style={{ maxWidth: 460 }}>
                    {t('新建查询开始编写 SQL，或双击左侧表查看数据')}
                  </Typography.Text>
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <Button type="primary" icon={<PlusOutlined />} disabled={model.running || !model.workspaceReady} onClick={model.newQuery}>
                      {t('新建查询')}
                    </Button>
                    <Button
                      icon={<StudioIcon name="database" size={16} />}
                      disabled={model.running || !model.workspaceReady}
                      onClick={() => {
                        model.setEditing(undefined)
                        model.setConnectionModal(true)
                      }}
                    >
                      {t('新建连接')}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
      )}
      <DataExport model={model.dataExport} />
      <OrmExport model={model.ormExport} />
      <ObjectManagementModal manager={model.objectManagement} themeMode={themeMode} />
      <ConnectionGroupModal manager={model.connectionGroups} />
      <ConnectionModal
        open={model.connectionModal}
        connection={model.editing}
        groups={model.connectionGroups.groups}
        onClose={() => model.setConnectionModal(false)}
        onSaved={model.onConnectionSaved}
      />
      {!model.savedConnections.some((connection) => connection.id === model.connectionId && connection.type === DatabaseEngine.Redis) && (
        <QueryHistory key={model.connectionId} model={model} themeMode={themeMode} />
      )}
    </div>
  )
}
