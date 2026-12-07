import type { DataNode } from 'antd/es/tree'

import type { DatabaseExplorerAdapter } from '@/databases/typings'
import type { Connection } from '@/typings/database'
import type { QueryScope } from '@/typings/workspace'

import { connectionGroupName } from '../../../../constant/connectionGroup/index.ts'
import { DatabaseEngine } from '../../../../databases/typings/index.ts'
import type { useDatabaseObjects } from '../../hooks/useDatabaseObjects'
import { databaseOpenState } from '../exportAvailability/index.ts'
import type { DatabaseOpenState } from '../exportAvailability/index.ts'
import { foreignKeyDescription, indexDescription, objectNodeKey as key } from '../objectTree/index.ts'

export type ExplorerNode = Omit<DataNode, 'key' | 'title' | 'children'> & {
  key: string
  title: string
  kind: string
  owner: string
  database: string
  table: string
  schema?: string
  tooltip?: string
  primary?: boolean
  view?: boolean
  connection?: Connection
  status?: 'is-connected' | 'is-error' | 'is-closed'
  databaseState?: DatabaseOpenState
  retry?: 'connection' | 'database' | 'table' | 'procedures' | 'functions'
  children?: ExplorerNode[]
}
type Snapshots = ReturnType<typeof useDatabaseObjects>['snapshots']

export function selectedConnectionScope(node: string | undefined, connections: readonly Connection[]) {
  if (!node) return
  try {
    const parts: unknown = JSON.parse(node)
    if (!Array.isArray(parts) || parts[0] === 'group' || typeof parts[1] !== 'string') return
    const connectionId = parts[1]
    if (connections.some((connection) => connection.id === connectionId)) return { connectionId, database: typeof parts[2] === 'string' ? parts[2] : '' }
  } catch {
    return undefined
  }
}

/** 仅从当前可见且已连接的树节点取连接和库范围。 */
export function explorerQueryScope(node: ExplorerNode | undefined, connected: boolean, layout?: DatabaseExplorerAdapter): QueryScope | undefined {
  if (!node || !connected || !node.owner) return undefined
  if (node.kind === 'connection') return { connectionId: node.owner, database: '', table: '' }
  if (
    !node.database ||
    ![
      'database',
      'redis-database',
      'schema',
      'tables',
      'views',
      'procedures',
      'procedure',
      'functions',
      'function',
      'table',
      'columns',
      'column',
      'indexes',
      'index',
      'foreign-keys',
      'foreign-key'
    ].includes(node.kind)
  )
    return undefined
  const schema = node.schema || (node.table && layout ? layout.tableIdentity(node.table).schema : undefined)
  return { connectionId: node.owner, database: node.database, ...(schema ? { schema } : {}), table: '' }
}
export function buildExplorerTree(
  connections: readonly Connection[],
  snapshots: Snapshots,
  expanded: readonly string[],
  search: string,
  layouts: Readonly<Record<string, DatabaseExplorerAdapter | undefined>> = {},
  groupNames: readonly string[] = [],
  closedDatabases: Readonly<Record<string, readonly string[]>> = {},
  groupLabel: (group: string) => string = (group) => group,
  t: (text: string) => string = (text) => text,
  functionScopes: Readonly<Record<string, 'database' | 'schema' | undefined>> = {}
) {
  const open = new Set(expanded),
    loadedKeys: string[] = [],
    pendingLoads: ExplorerNode[] = [],
    byKey = new Map<string, ExplorerNode>()
  const term = search.trim().toLowerCase(),
    matches = (value: string) => value.toLowerCase().includes(term)
  const searchExpanded = new Set<string>()
  const showChildren = (node: ExplorerNode, hasSearchMatches: boolean) => {
    if (term && hasSearchMatches) searchExpanded.add(node.key)
    return open.has(node.key) || searchExpanded.has(node.key)
  }
  const matchesFunction = ({ name, signature }: { name: string; signature: string }) => matches(name) || matches(name + '(' + signature + ')')
  const make = (kind: string, title: string, owner = '', database = '', table = '', name?: string): ExplorerNode => {
    const parts = [kind, owner]
    if (database) parts.push(database)
    if (table) parts.push(table)
    if (name !== undefined) parts.push(name)
    const node: ExplorerNode = { key: key(...parts), kind, title, owner, database, table, tooltip: title, isLeaf: true }
    byKey.set(node.key, node)
    return node
  }
  const placeholder = (kind: string, title: string, id: string, db: string, table = '', name?: string) => {
    const node = make(kind, title, id, db, table, name)
    node.selectable = false
    return node
  }
  const nodes: ExplorerNode[] = [],
    groups = new Map<string, ExplorerNode>()
  const ensureGroup = (name: string) => {
    let group = groups.get(name)
    if (!group) {
      group = make('group', name, name)
      group.isLeaf = false
      group.selectable = false
      group.children = []
      groups.set(name, group)
      nodes.push(group)
      loadedKeys.push(group.key)
    }
    return group
  }
  for (const name of groupNames) if (matches(name) || matches(groupLabel(name))) ensureGroup(name)
  let ready = true
  for (const connection of connections) {
    const id = connection.id,
      state = snapshots[id],
      connected = state?.status === 'connected'
    const groupName = connectionGroupName(connection.group),
      address = connection.filePath || `${connection.host}:${connection.port}`,
      connectionMatch = matches(connection.name) || matches(address) || matches(groupName) || matches(groupLabel(groupName))
    const root = make('connection', connection.name, id)
    if (open.has(root.key) && (!state || state.status === 'loading')) ready = false
    root.connection = connection
    root.isLeaf = false
    root.status = connected ? 'is-connected' : state?.status === 'error' ? 'is-error' : 'is-closed'
    root.className = `connection-tree-node ${root.status}`
    root.tooltip = address
    if (connected) {
      loadedKeys.push(root.key)
      const databases = state.databases.filter((db) => {
        if (connectionMatch || matches(db)) return true
        if (connection.type === DatabaseEngine.Redis) return false
        return (
          !state.tables[db] ||
          state.tables[db].some((table) => matches(table.name)) ||
          state.schemas?.[db]?.some(matches) ||
          state.procedures?.[db]?.items.some((item) => matches(item.name)) ||
          Object.values(state.functions?.[db] ?? {}).some((list) => list.items.some(matchesFunction))
        )
      })
      // 折叠分支保留原始元数据，不创建后代节点、React 元素或右键菜单。
      if ((open.has(key('group', groupName)) || term) && showChildren(root, databases.length > 0))
        root.children = databases.map((db) => {
          if (connection.type === DatabaseEngine.Redis) return make('redis-database', db, id, db)
          const databaseNode = make('database', db, id, db)
          databaseNode.isLeaf = false
          databaseNode.databaseState = databaseOpenState(state, closedDatabases[id], db)
          const stateLabel = { closed: '未打开', opening: '正在打开', open: '已打开', error: '打开失败' }[databaseNode.databaseState]
          databaseNode.tooltip = `${db}\n${t(stateLabel)}`
          const tables = state.tables[db]
          const searchBelowDatabase = Boolean(term) && !connectionMatch && !matches(db)
          if (tables || state.tableErrors[db]) loadedKeys.push(databaseNode.key)
          if (!showChildren(databaseNode, searchBelowDatabase && Boolean(tables))) return databaseNode
          if (state.tableErrors[db]) {
            const error = placeholder('error', state.tableErrors[db], id, db)
            error.retry = 'database'
            databaseNode.children = [error]
            return databaseNode
          }
          if (!tables) {
            pendingLoads.push(databaseNode)
            return databaseNode
          }
          const values = tables.filter((table) => connectionMatch || matches(db) || matches(table.name))
          const layout = layouts[id]
          const names = new Map<string, string>()
          const functionMatches = (item: { name: string; signature: string }, schema?: string) => connectionMatch || matches(db) || (schema && matches(schema)) || matchesFunction(item)
          const functionList = (schema: string) => {
            const lists = state.functions?.[db]
            return lists && Object.hasOwn(lists, schema) ? lists[schema] : undefined
          }
          const addFunctions = (parent: ExplorerNode, schema?: string) => {
            if (functionScopes[id] !== (schema === undefined ? 'database' : 'schema')) return
            const category = make('functions', '函数', id, db, '', schema)
            category.schema = schema
            category.isLeaf = false
            loadedKeys.push(category.key)
            parent.children!.push(category)
            const list = functionList(schema ?? '')
            if (!showChildren(category, searchBelowDatabase && Boolean(list?.items.some(matchesFunction)))) return
            if (!list) pendingLoads.push(category)
            if (!list || list.loading) {
              category.children = [placeholder('empty-loading-functions', '正在加载函数…', id, db, '', schema)]
            } else if (list.error) {
              const error = placeholder('functions-error', list.error, id, db, '', schema)
              error.schema = schema
              error.retry = 'functions'
              category.children = [error]
            } else {
              category.children = list.items
                .filter((item) => functionMatches(item, schema))
                .map(({ id: functionId, name, signature }) => {
                  const item = make('function', schema === undefined ? name : `${name}(${signature})`, id, db, functionId, schema)
                  item.schema = schema
                  return item
                })
              if (!category.children.length) category.children = [placeholder('empty-functions', '暂无函数', id, db, '', schema)]
            }
          }
          const addCategories = (parent: ExplorerNode, entries: typeof values, schema?: string) => {
            parent.children = []
            for (const [kind, title, view] of [
              ['tables', '表', false],
              ['views', '视图', true]
            ] as const) {
              const items = entries.filter((table) => table.type.includes('VIEW') === view)
              const category = make(kind, title, id, db, '', schema)
              category.schema = schema
              category.isLeaf = false
              loadedKeys.push(category.key)
              parent.children.push(category)
              if (!showChildren(category, searchBelowDatabase && (!schema || !matches(schema)) && items.length > 0)) continue
              category.children = items.map((table) => {
                const node = make('table', names.get(table.name) ?? table.name, id, db, table.name)
                node.schema = schema
                node.view = view
                node.isLeaf = view
                node.tooltip = table.name + (table.comment ? `\n${table.comment}` : '')
                if (view) return node
                const identity = key(db, table.name),
                  details = state.details[identity],
                  error = state.detailErrors[identity]
                if (details || error) loadedKeys.push(node.key)
                if (!open.has(node.key)) return node
                if (error && !details) {
                  const failed = placeholder('detail-error', error, id, db, table.name)
                  failed.retry = 'table'
                  node.children = [failed]
                  return node
                }
                if (!details) {
                  pendingLoads.push(node)
                  return node
                }
                node.children = []
                const addDetails = <T extends { name: string }>(
                  kind: string,
                  title: string,
                  empty: string,
                  leaf: string,
                  entries: T[],
                  describe: (item: ExplorerNode, entry: T) => void,
                  error?: string
                ) => {
                  const group = make(kind, title, id, db, table.name)
                  group.isLeaf = false
                  loadedKeys.push(group.key)
                  node.children!.push(group)
                  if (!open.has(group.key)) return
                  if (error) {
                    const failed = placeholder('foreign-keys-error', error, id, db, table.name)
                    failed.retry = 'table'
                    group.children = [failed]
                    return
                  }
                  group.children = entries.map((entry) => {
                    const item = make(leaf, entry.name, id, db, table.name, entry.name)
                    describe(item, entry)
                    return item
                  })
                  if (!group.children.length) group.children = [placeholder(`empty-${kind}`, empty, id, db, table.name)]
                }
                addDetails('columns', '字段', '暂无字段', 'column', details.columns, (item, column) => {
                  item.primary = column.key === 'PRI'
                  item.tooltip = `${column.name} · ${column.type}${item.primary ? ` · ${t('主键')}` : ''}${column.comment ? `\n${column.comment}` : ''}`
                })
                addDetails('indexes', '索引', '暂无索引', 'index', details.indexes, (item, index) => {
                  item.primary = index.primary || index.name === 'PRIMARY'
                  item.tooltip = `${index.name}\n${indexDescription(index, t)}`
                })
                if (details.foreignKeys || details.foreignKeyError)
                  addDetails(
                    'foreign-keys',
                    '外键',
                    '暂无外键',
                    'foreign-key',
                    details.foreignKeys ?? [],
                    (item, foreignKey) => {
                      item.tooltip = `${foreignKey.name}\n${foreignKeyDescription(foreignKey)}`
                    },
                    details.foreignKeyError
                  )
                return node
              })
              if (!category.children.length) {
                category.children = [placeholder(`empty-${kind}`, view ? '暂无视图' : '暂无表', id, db, '', schema)]
              }
            }
            addFunctions(parent, schema)
          }
          if (!layout) {
            addCategories(databaseNode, values)
            if (connection.type === DatabaseEngine.MySQL || connection.type === DatabaseEngine.MariaDB) {
              const category = make('procedures', '存储过程', id, db)
              category.isLeaf = false
              databaseNode.children!.push(category)
              loadedKeys.push(category.key)
              const list = state.procedures?.[db]
              if (showChildren(category, searchBelowDatabase && Boolean(list?.items.some((item) => matches(item.name))))) {
                if (!list) pendingLoads.push(category)
                if (!list || list.loading) category.children = [placeholder('empty-loading-procedures', '正在加载存储过程…', id, db)]
                else if (list.error) {
                  const error = placeholder('procedures-error', list.error, id, db)
                  error.retry = 'procedures'
                  category.children = [error]
                } else {
                  category.children = list.items
                    .filter((item) => connectionMatch || matches(db) || matches(item.name))
                    .map(({ name, comment }) => {
                      const item = make('procedure', name, id, db, name)
                      item.tooltip = comment ? `${name}\n${comment}` : name
                      return item
                    })
                  if (!category.children.length) category.children = [placeholder('empty-procedures', '暂无存储过程', id, db)]
                }
              }
            }
          } else {
            const schemas = new Map<string, typeof values>((state.schemas?.[db] || []).map((schema) => [schema, []]))
            for (const table of values) {
              const identity = layout.tableIdentity(table.name)
              names.set(table.name, identity.name)
              if (!schemas.has(identity.schema)) schemas.set(identity.schema, [])
              schemas.get(identity.schema)!.push(table)
            }
            databaseNode.children = []
            for (const [schema, entries] of [...schemas].sort(([left], [right]) => left.localeCompare(right))) {
              if (term && !connectionMatch && !matches(db) && !matches(schema) && !entries.length && !functionList(schema)?.items.some(matchesFunction)) continue
              const node = make('schema', schema, id, db, '', schema)
              node.schema = schema
              node.isLeaf = false
              loadedKeys.push(node.key)
              databaseNode.children.push(node)
              if (showChildren(node, searchBelowDatabase && !matches(schema) && Boolean(entries.length || functionList(schema)?.items.some(matchesFunction)))) {
                addCategories(node, entries, schema)
              }
            }
            if (!databaseNode.children.length) databaseNode.children = [placeholder('empty-schemas', '暂无 Schema', id, db)]
          }
          return databaseNode
        })
      if (!connectionMatch && !databases.length) {
        byKey.delete(root.key)
        continue
      }
      if (root.children && !root.children.length) root.children = [placeholder('empty-databases', '暂无数据库', id, '')]
    } else if (state?.status === 'error') {
      // 本次加载已结束；阻止 Tree 因受控展开状态重复 loadData，重试由显式入口触发。
      loadedKeys.push(root.key)
      if (state.error && open.has(root.key)) {
        const error = placeholder('error', state.error, id, '')
        error.retry = 'connection'
        root.children = [error]
      }
    }
    const group = ensureGroup(groupName)
    // 关闭分组时仍保留连接根节点，搜索可以显式展开分组展示匹配项。
    group.children!.push(root)
  }
  for (const group of groups.values()) if (!group.children!.length && (open.has(group.key) || term)) group.children = [placeholder('empty-connections', '暂无连接', group.owner, '')]
  if (term) for (const group of groups.values()) searchExpanded.add(group.key)
  const expandedKeys = [...new Set([...expanded.filter((value) => byKey.has(value)), ...searchExpanded])]
  return { nodes, loadedKeys, expandedKeys, byKey, pendingLoads, ready: ready && !pendingLoads.length }
}
