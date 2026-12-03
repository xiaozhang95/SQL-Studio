import { DatabaseOutlined } from '@ant-design/icons'
import { Flex, Select, theme } from 'antd'
import type { CSSProperties } from 'react'

import EngineIcon from '@/components/engineIcon'
import { cardDockStyles } from '@/constant/theme'
import { getDatabaseAdapter } from '@/databases'
import { selectedRedisDatabase } from '@/databases/redis'
import { sqliteDatabase } from '@/databases/sqlite'
import { DatabaseEngine } from '@/databases/typings'
import { useTranslation } from '@/hooks/useTranslation'
import type { Connection } from '@/typings/database'
import type { QueryScope } from '@/typings/workspace'

import { queryScopeLayout } from '../../constant/layout'
import type { useDatabaseObjects } from '../../hooks/useDatabaseObjects'

type Props = {
  scope: QueryScope
  connections: Connection[]
  objects: ReturnType<typeof useDatabaseObjects>
  disabled: boolean
  onSchema: (schema: string) => void
  onConnection: (id: string) => void
  onSelect: (database: string, table?: string) => void
}
/** 当前查询独立选择连接与库；仅与对象树共享元数据缓存，不共享选中范围。 */
export default function ScopeSelects({ scope, connections, objects, disabled, onConnection, onSelect, onSchema }: Props) {
  const { t } = useTranslation()
  const { token } = theme.useToken()

  const current = connections.find((connection) => connection.id === scope.connectionId)
  const redis = current?.type === DatabaseEngine.Redis
  const sqlite = current?.type === DatabaseEngine.SQLite
  const service = current?.type === DatabaseEngine.Oracle
  const hasSchema = !redis && Boolean(getDatabaseAdapter(current?.type).explorer)
  const { width: selectWidth, minWidth: minimumSelectWidth } = queryScopeLayout
  const selectCount = hasSchema ? 3 : 2
  const scopeGaps = (selectCount - 1) * token.marginXS
  const scopeWidth = selectCount * selectWidth + scopeGaps
  const minimumScopeWidth = selectCount * minimumSelectWidth + scopeGaps
  const scopeSelectStyle = {
    ...cardDockStyles(token).glassControl,
    flex: '1 1 0px',
    minWidth: `min(${minimumSelectWidth}px, 100%)`,
    maxWidth: selectWidth
  } satisfies CSSProperties
  const databaseLabel = service ? '选择服务' : '选择数据库'
  const snapshot = objects.snapshots[scope.connectionId]
  const connected = snapshot?.status === 'connected'
  const databases = snapshot?.databases ?? []
  const database = redis ? selectedRedisDatabase(databases, scope.database, current.database) : connected ? (sqlite ? sqliteDatabase : scope.database || undefined) : undefined
  return (
    // 以最小宽度参与换行判定，再用可用空间等宽展开选择器。
    <Flex align="center" gap={token.marginXS} wrap style={{ flex: `1 1 ${minimumScopeWidth}px`, minWidth: 0, maxWidth: scopeWidth }}>
      <Select
        className="connection-select"
        style={scopeSelectStyle}
        aria-label={t('选择连接')}
        showSearch={{ optionFilterProp: 'searchText' }}
        placeholder={t('选择连接')}
        value={current?.id}
        disabled={disabled || !connections.length}
        onChange={onConnection}
        options={connections.map((connection) => ({
          value: connection.id,
          title: connection.name,
          searchText: connection.name,
          label: (
            <span className="connection-option" style={{ display: 'flex', alignItems: 'center', gap: 8, maxWidth: '100%' }}>
              <EngineIcon type={connection.type} connected={objects.snapshots[connection.id]?.status === 'connected'} />
              <span className="connection-option-name" title={connection.name} style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {connection.name}
              </span>
            </span>
          )
        }))}
      />
      <Select
        className="database-select"
        style={scopeSelectStyle}
        aria-label={t(databaseLabel)}
        prefix={database ? undefined : <DatabaseOutlined />}
        showSearch={{ optionFilterProp: 'searchText' }}
        allowClear={!redis && !sqlite}
        loading={snapshot?.status === 'loading'}
        placeholder={t(databaseLabel)}
        value={database}
        disabled={disabled || !connected || sqlite || (redis && current.redisMode === 'cluster')}
        onChange={(value) => onSelect(value || '')}
        options={databases.map((name) => ({
          value: name,
          searchText: name,
          label: (
            <span className="connection-option" style={{ display: 'flex', alignItems: 'center', gap: 8, maxWidth: '100%' }}>
              <DatabaseOutlined />
              <span className="connection-option-name" title={name} style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {name}
              </span>
            </span>
          )
        }))}
      />
      {hasSchema && (
        <Select
          style={scopeSelectStyle}
          aria-label={t('选择 Schema')}
          placeholder={t(service ? 'Schema（默认登录用户）' : 'Schema（默认搜索路径）')}
          allowClear
          showSearch
          disabled={disabled || !connected || !scope.database}
          value={scope.schema || undefined}
          options={(objects.snapshots[scope.connectionId]?.schemas?.[scope.database] || []).map((schema) => ({ value: schema, label: schema }))}
          onChange={(value) => onSchema(value || '')}
        />
      )}
    </Flex>
  )
}
