import { CodeOutlined, DownloadOutlined, HistoryOutlined, IdcardOutlined, ReloadOutlined, StopOutlined, UploadOutlined } from '@ant-design/icons'
import { Flex, Tag, theme, Upload } from 'antd'
import { useRef, useState } from 'react'

import ContentLoading from '@/components/contentLoading'
import { toolbarTagStyle } from '@/constant/appearance'
import { cardDockStyles } from '@/constant/theme'
import { usePageError } from '@/contexts/pageErrors'
import { redisModeLabel, selectedRedisDatabase } from '@/databases/redis'
import { useTranslation } from '@/hooks/useTranslation'
import type { Connection } from '@/typings/database'
import type { ThemeMode } from '@/typings/theme'
import type { HistoryItem } from '@/typings/workspace'

import { queryEditorPanelStyle, workspaceCardSections } from '../../constant/layout'
import { useSQLImport } from '../../hooks/useSQLImport'
import type { WorkspaceModel } from '../../hooks/useWorkspace'
import QueryHistory from '../queryHistory'
import QueryResults from '../queryResults'
import QueryToolbar from '../queryToolbar'
import RunButton from '../runButton'
import ToolbarButton from '../toolbarButton'
import Console from './components/console'
import Editor from './components/editor'
import KeyBrowser from './components/keyBrowser'
import PubSub from './components/pubsub'
import PubSubIcon from './components/pubsubIcon'
import { readRedisTool, saveRedisTool } from './utils/terminalSession'

type Props = { model: WorkspaceModel; connection: Connection; active: boolean; themeMode: ThemeMode }

const tools = [
  { id: 'keys', label: '键详情', icon: <IdcardOutlined /> },
  { id: 'console', label: '命令行', icon: <CodeOutlined /> },
  { id: 'pubsub', label: '发布订阅', icon: <PubSubIcon /> }
] as const

export default function RedisQuery({ model, connection, active, themeMode }: Props) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { gap, inset } = cardDockStyles(token)
  const { body } = workspaceCardSections(token)
  const [tool, setTool] = useState(() => readRedisTool(model.tab.id))
  const [commandBusy, setCommandBusy] = useState(false)
  const [keysOpened, setKeysOpened] = useState(tool === 'keys')
  const [pubSubOpened, setPubSubOpened] = useState(tool === 'pubsub')
  const [loadedCommand, setLoadedCommand] = useState<HistoryItem>()
  const historyLoad = useRef<HistoryItem | undefined>(undefined)
  const [hasText, setHasText] = useState(Boolean(model.tab.sql.trim()))
  const { tab, objects } = model
  const snapshot = objects.snapshots[connection.id]
  const database = selectedRedisDatabase(snapshot?.databases ?? [], tab.database, connection.database)
  const status = snapshot?.status
  const blocked = model.running || commandBusy
  const editorMode = tool === 'editor'
  const consoleMode = tool === 'console'
  const { beforeImport, importing, error: importError } = useSQLImport((script, title) => model.addTab(script, { connectionId: connection.id, database: database ?? '', table: '' }, title))
  usePageError(active ? importError : undefined)
  usePageError(active && status === 'error' ? snapshot?.error : undefined, connection.id)

  return (
    <section className="editor-panel" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto', gap }}>
      <div style={{ ...body, ...queryEditorPanelStyle }}>
        <QueryToolbar
          model={model}
          disabled={blocked}
          runActions={
            <>
              {editorMode && <RunButton onClick={model.runSQL} disabled={blocked || database === undefined} />}
              {model.activeRunning && <ToolbarButton label="取消执行" danger icon={<StopOutlined />} onClick={model.cancelQuery} />}
              {status === 'error' && (
                <ToolbarButton
                  label={t('重试连接')}
                  aria-description={snapshot?.error ? t(snapshot.error) : undefined}
                  icon={<ReloadOutlined />}
                  onClick={() => model.connectionAction('open', connection.id)}
                />
              )}
            </>
          }
        >
          <Flex align="center" gap={token.marginXXS} justify="flex-end" wrap style={{ minWidth: 0 }} role="group" aria-label={t('Redis 查询工具')}>
            <Tag variant="filled" aria-label={t('连接模式')} style={toolbarTagStyle(token)}>
              {t(redisModeLabel(connection.redisMode))}
            </Tag>
            {tools.map(({ id, label, icon }) => (
              <ToolbarButton
                key={id}
                label={label}
                showLabel
                icon={icon}
                aria-pressed={tool === id}
                onClick={() => {
                  model.getCurrentSQL()
                  model.setHistoryOpen(false)
                  historyLoad.current = undefined
                  const next = tool === id ? 'editor' : id
                  setTool(next)
                  saveRedisTool(tab.id, next)
                  if (id === 'keys') setKeysOpened(true)
                  if (id === 'pubsub') setPubSubOpened(true)
                }}
              />
            ))}
          </Flex>
          <Upload accept=".sql" showUploadList={false} beforeUpload={beforeImport} disabled={blocked || !editorMode || importing}>
            <ToolbarButton label={t('导入')} icon={<UploadOutlined />} loading={importing} disabled={blocked || !editorMode} />
          </Upload>
          <ToolbarButton label={t('导出')} icon={<DownloadOutlined />} disabled={blocked || !editorMode || !hasText} onClick={() => void model.exportCurrentSQL()} />
          <ToolbarButton label={t('执行历史')} icon={<HistoryOutlined />} disabled={blocked || (!editorMode && !consoleMode)} onClick={model.openHistory} />
        </QueryToolbar>
        {database === undefined ? (
          status !== 'error' && <ContentLoading label={t('正在加载数据库…')} style={{ flex: 1, minHeight: 0 }} />
        ) : (
          <>
            <Console
              page={tab.id}
              id={connection.id}
              connectionName={connection.name}
              host={connection.host}
              database={Number(database)}
              databases={snapshot?.databases ?? []}
              visible={active && consoleMode}
              themeMode={themeMode}
              blocked={model.running}
              loadedCommand={loadedCommand}
              onHistory={model.appendHistory}
              onBusy={setCommandBusy}
              onDatabase={(next) => model.selectRedisDatabase(tab.id, connection.id, String(next))}
              onVerifyConnection={objects.verifyConnection}
            />
            {active && editorMode && (
              <div style={{ ...inset, display: 'flex', flex: 1, minWidth: 0, minHeight: token.controlHeight * 3 }}>
                <Editor
                  model={model}
                  themeMode={themeMode}
                  shortcutEnabled={!blocked && !model.historyOpen}
                  onRun={model.runSQL}
                  onViewChange={(view) => {
                    if (view) setHasText(Boolean(view.state.doc.toString().trim()))
                  }}
                  onContentChange={setHasText}
                />
              </div>
            )}
            {keysOpened && (
              <div style={{ display: active && tool === 'keys' ? 'flex' : 'none', flex: 1, minWidth: 0, minHeight: 0 }}>
                <KeyBrowser key={`${connection.id}:${database}`} id={connection.id} database={Number(database)} themeMode={themeMode} active={active && tool === 'keys'} />
              </div>
            )}
            {pubSubOpened && (
              <div style={{ display: active && tool === 'pubsub' ? 'flex' : 'none', flex: 1, minWidth: 0, minHeight: 0 }}>
                <PubSub id={connection.id} active={active && tool === 'pubsub'} />
              </div>
            )}
          </>
        )}
      </div>
      {database !== undefined && active && editorMode && <QueryResults model={{ ...model, running: blocked }} themeMode={themeMode} />}
      {active && (
        <QueryHistory
          model={{ ...model, running: blocked }}
          themeMode={themeMode}
          terminal={consoleMode}
          onLoad={
            consoleMode
              ? (item) => {
                  historyLoad.current = item
                  model.setHistoryOpen(false)
                }
              : undefined
          }
          onClosed={() => {
            if (consoleMode && historyLoad.current) setLoadedCommand({ ...historyLoad.current })
            historyLoad.current = undefined
          }}
        />
      )}
    </section>
  )
}
