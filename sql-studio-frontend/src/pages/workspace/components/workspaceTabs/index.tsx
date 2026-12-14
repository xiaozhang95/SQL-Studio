import {
  CloseCircleOutlined,
  CloseOutlined,
  CodeOutlined,
  EditOutlined,
  FileTextOutlined,
  FunctionOutlined,
  LoadingOutlined,
  NodeIndexOutlined,
  PlusOutlined,
  ProfileOutlined,
  RightOutlined,
  StopOutlined,
  TableOutlined
} from '@ant-design/icons'
import { Button, Dropdown, Flex, Tabs, theme } from 'antd'
import type { ReactNode } from 'react'

import ContentLoading from '@/components/contentLoading'
import { cardDockStyles } from '@/constant/theme'
import { DatabaseEngine } from '@/databases/typings'
import { useTranslation } from '@/hooks/useTranslation'
import type { Connection } from '@/typings/database'
import type { WorkspaceTab } from '@/typings/workspace'

import { workspaceCardSections, workspaceTabBarStyle, workspaceTabLayout } from '../../constant/layout'
import type { WorkspaceModel } from '../../hooks/useWorkspace'
import { queryPageContext, workspacePageTitle } from '../../utils/pageTitle'
import ToolbarButton from '../toolbarButton'
import './index.scss'
import OpenPagesMenu from './openPagesMenu'

type Props = {
  model: Pick<
    WorkspaceModel,
    | 'savedConnections'
    | 'designerDirty'
    | 'tabs'
    | 'activeTab'
    | 'runs'
    | 'tabBusy'
    | 'running'
    | 'runningTabId'
    | 'activeRunning'
    | 'workspaceReady'
    | 'pageReady'
    | 'pageLoadFailed'
    | 'retryPage'
    | 'newQuery'
    | 'cancelQuery'
    | 'selectTab'
    | 'closeTab'
    | 'closeTabs'
  >
  children: ReactNode
  renderDesigner: (page: WorkspaceTab) => ReactNode
  renderViewDesigner: (page: WorkspaceTab) => ReactNode
  renderProcedure: (page: WorkspaceTab) => ReactNode
  renderFunction: (page: WorkspaceTab) => ReactNode
  renderRedis: (page: WorkspaceTab, connection: Connection) => ReactNode
}
/** 主区域只保留这一层页面标签；各页内容、执行状态和关闭目标独立。 */
export default function WorkspaceTabs({ model, children, renderDesigner, renderViewDesigner, renderProcedure, renderFunction, renderRedis }: Props) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { surface, glassControl, gap } = cardDockStyles(token)

  const { savedConnections: connections, designerDirty, tabs, activeTab, runs, tabBusy, runningTabId, selectTab, closeTab, closeTabs } = model
  const { header, body } = workspaceCardSections(token)
  const canAdd = model.workspaceReady && !model.running
  const showCancel = Boolean(runningTabId && !model.activeRunning)
  const addLabel = t('新建查询')
  const pages = tabs.map((item) => {
    const connection = connections.find((value) => value.id === item.connectionId)
    const viewDesigner = item.kind === 'view-create' || item.kind === 'view-design'
    const designer = item.kind === 'table-create' || item.kind === 'table-design' || viewDesigner
    const icon =
      runningTabId === item.id ? (
        <LoadingOutlined spin />
      ) : designer ? (
        <EditOutlined />
      ) : item.kind === 'procedure' ? (
        <NodeIndexOutlined />
      ) : item.kind === 'function' ? (
        <FunctionOutlined />
      ) : item.kind === 'query' ? (
        <CodeOutlined />
      ) : item.kind === 'data' ? (
        <TableOutlined />
      ) : item.kind === 'ddl' ? (
        <FileTextOutlined />
      ) : (
        <ProfileOutlined />
      )
    return { item, connection, designer, viewDesigner, icon }
  })
  const currentPage = pages.find(({ item }) => item.id === activeTab)
  const joinToolbar = currentPage?.item.kind === 'query' || currentPage?.item.kind === 'procedure' || currentPage?.item.kind === 'function' || currentPage?.designer === true

  return (
    <Tabs
      className="workspace-tabs card-tabs"
      classNames={{ item: 'workspace-tab-item', remove: 'workspace-tab-remove' }}
      styles={{
        header: {
          ...(joinToolbar ? header : surface),
          ...workspaceTabBarStyle,
          height: workspaceTabLayout.headerHeight,
          marginBlockEnd: joinToolbar ? 0 : gap,
          userSelect: 'none'
        },
        body: { height: '100%' },
        content: { height: '100%' },
        item: {
          position: 'relative',
          boxSizing: 'border-box',
          width: workspaceTabLayout.width,
          height: token.controlHeight,
          transitionProperty: 'background-color, box-shadow',
          flex: 'none',
          paddingBlock: 0,
          paddingInlineStart: token.paddingXXS,
          paddingInlineEnd: 10,
          ...glassControl
        },
        remove: {
          display: 'inline-grid',
          placeItems: 'center',
          width: token.controlHeightSM,
          height: token.controlHeightSM,
          padding: 0,
          marginInlineStart: token.marginXXS,
          fontSize: token.fontSizeSM,
          transitionProperty: 'opacity, --studio-button-hover-scale'
        }
      }}
      type="editable-card"
      hideAdd={!canAdd}
      addIcon={<PlusOutlined />}
      locale={{ addAriaLabel: addLabel, removeAriaLabel: t('关闭当前') }}
      tabBarExtraContent={{
        left: <span aria-hidden="true" style={{ display: 'block', width: body.paddingInline }} />,
        right: (
          <Flex align="center" gap={token.marginXS} style={{ paddingInlineStart: pages.length > 0 || showCancel ? token.marginXS : 0, paddingInlineEnd: body.paddingInline }}>
            {showCancel && <ToolbarButton label="取消执行" danger icon={<StopOutlined />} onClick={model.cancelQuery} />}
            {pages.length > 0 && (
              <OpenPagesMenu
                pages={pages.map(({ item, connection, icon }) => ({
                  id: item.id,
                  title: item.title,
                  context: [connection?.name, item.database, item.schema, item.table].filter(Boolean).join(' / '),
                  icon,
                  dirty: designerDirty[item.id]
                }))}
                activeTab={activeTab}
                tabBusy={tabBusy}
                selectTab={selectTab}
                closeTab={closeTab}
                closeOthers={() => closeTabs(activeTab, 'others')}
              />
            )}
          </Flex>
        )
      }}
      tabBarGutter={token.marginXS}
      activeKey={activeTab}
      onChange={selectTab}
      onEdit={(key, action) => {
        if (action === 'remove') closeTab(String(key))
        if (action === 'add' && canAdd) model.newQuery()
      }}
      renderTabBar={(props, DefaultTabBar) => (
        <DefaultTabBar {...props}>
          {(node) => {
            const key = String(node.key)
            const index = tabs.findIndex((item) => item.id === key)
            return (
              <Dropdown
                key={key}
                trigger={['contextMenu']}
                disabled={tabBusy}
                menu={{
                  items: [
                    { key: 'current', label: t('关闭当前'), icon: <CloseOutlined /> },
                    { key: 'others', label: t('关闭其他'), icon: <CloseCircleOutlined />, disabled: tabs.length < 2 },
                    { key: 'right', label: t('关闭右侧'), icon: <RightOutlined />, disabled: index === tabs.length - 1 }
                  ],
                  onClick: ({ key: action, domEvent }) => {
                    domEvent.stopPropagation()
                    if (action === 'current' || action === 'others' || action === 'right') closeTabs(key, action)
                  }
                }}
              >
                {node}
              </Dropdown>
            )
          }}
        </DefaultTabBar>
      )}
      items={pages.map(({ item, connection, designer, viewDesigner, icon }) => {
        const redis = item.kind === 'query' && connection?.type === DatabaseEngine.Redis
        const isCurrent = item.id === activeTab
        const contentPending = isCurrent && !model.pageReady
        const unsavedLabel = designerDirty[item.id] ? t('未保存') : undefined
        return {
          key: item.id,
          label: (
            <Flex align="center" gap={token.marginXS} style={{ flex: 1, minWidth: 0 }}>
              <Flex align="center" gap={token.marginXXS} style={{ flex: 'none' }}>
                <span
                  role={unsavedLabel ? 'img' : undefined}
                  aria-label={unsavedLabel}
                  aria-hidden={!unsavedLabel}
                  title={unsavedLabel}
                  style={{ width: 6, height: 6, borderRadius: '50%', background: unsavedLabel ? token.colorWarning : 'transparent' }}
                />
                <span aria-hidden="true" style={{ display: 'inline-grid', placeItems: 'center', width: '1em', height: '1em', lineHeight: 1 }}>
                  {icon}
                </span>
              </Flex>
              <span
                style={{ display: 'flex', flex: 1, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}
                title={
                  designer
                    ? `${item.title}\n${connection?.name || ''} / ${item.database}${item.table ? ' / ' + item.table : ''}`
                    : runs[item.id]?.source || item.resultSource
                      ? `${workspacePageTitle(item)}\n${runs[item.id]?.source || item.resultSource}`
                      : workspacePageTitle(item)
                }
              >
                {queryPageContext(item) ? (
                  <>
                    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: 1 }}>{queryPageContext(item)}</span>
                    <span style={{ flexShrink: 0, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}> · {item.title}</span>
                  </>
                ) : (
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</span>
                )}
              </span>
            </Flex>
          ),
          closable: true,
          closeIcon: <CloseOutlined aria-disabled={tabBusy} style={{ opacity: tabBusy ? 0.35 : 1 }} />,
          destroyOnHidden: !designer && !redis,
          children: (
            <>
              <div
                className="workspace-page"
                style={{
                  height: '100%',
                  minWidth: 0,
                  display: contentPending ? 'none' : 'flex',
                  flexDirection: 'column',
                  minHeight: 0,
                  overflowY: item.kind === 'query' && !redis ? 'auto' : undefined,
                  gap
                }}
              >
                {viewDesigner
                  ? renderViewDesigner(item)
                  : designer
                    ? renderDesigner(item)
                    : redis
                      ? renderRedis(item, connection)
                      : isCurrent && item.kind === 'procedure'
                        ? renderProcedure(item)
                        : isCurrent && item.kind === 'function'
                          ? renderFunction(item)
                          : isCurrent
                            ? children
                            : undefined}
              </div>
              {contentPending && (
                <Flex align="center" justify="center" style={{ ...(joinToolbar ? body : surface), height: '100%', minHeight: 0 }}>
                  {model.pageLoadFailed ? <Button onClick={model.retryPage}>{t('重试')}</Button> : <ContentLoading label={t('正在加载当前标签…')} />}
                </Flex>
              )}
            </>
          )
        }
      })}
      style={{ flex: 1, minHeight: 0 }}
    />
  )
}
