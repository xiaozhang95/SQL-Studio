import { App, Form } from 'antd'
import { useLayoutEffect, useRef, useState } from 'react'

import { connectionGroupName, defaultConnectionGroup } from '@/constant/connectionGroup'
import { getDatabaseProfile } from '@/databases'
import { greptimeProtocols } from '@/databases/greptimedb'
import { DatabaseEngine } from '@/databases/typings'
import type { DatabaseType } from '@/databases/typings'
import { useTranslation } from '@/hooks/useTranslation'
import { pickLocalSQLiteFile, saveConnection, testConnection } from '@/services/database'
import type { Connection, ConnectionInput, GreptimeProtocol, RedisConnectionMode, SQLServerAuthentication } from '@/typings/database'
import { RequestError } from '@/utils/request'

type Props = { open: boolean; connection?: Connection; groups: string[]; onSaved: (connection: Connection) => void }
type TestStatus = { type: 'success' | 'error'; message: string }
type FormValues = Omit<ConnectionInput, 'redisNodes'> & { redisNodesText?: string; trustServerCertificate?: boolean }
const newConnectionSecurity = { tls: false, trustServerCertificate: false } as const

/** 表单不回显已保存密码；空密码由后端按连接 ID 保留原凭据。 */
export const useConnectionForm = ({ open, connection, groups, onSaved }: Props) => {
  const { t } = useTranslation()
  const [form] = Form.useForm<FormValues>()
  const webPicker = useRef<AbortController | null>(null)
  useLayoutEffect(() => () => webPicker.current?.abort(), [open, connection, form])
  const { message } = App.useApp()
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [pickingFile, setPickingFile] = useState(false)
  const [status, setStatus] = useState<TestStatus>()
  const [section, setSection] = useState('general')
  const engine = getDatabaseProfile(Form.useWatch('type', form) || connection?.type)
  const redisMode: RedisConnectionMode = Form.useWatch('redisMode', form) || 'standalone'
  const host = Form.useWatch('host', form)
  const sqlServerLocal = engine.value === DatabaseEngine.SQLServer && /^\(localdb\)\\/i.test(host?.trim() ?? '')
  const defaultSQLServerAuth: SQLServerAuthentication = sqlServerLocal ? 'windows' : 'password'
  const sqlServerAuth = Form.useWatch('sqlServerAuth', form) ?? defaultSQLServerAuth
  const greptimeProtocol: GreptimeProtocol = Form.useWatch('greptimeProtocol', form) || 'mysql'
  const busy = saving || testing || pickingFile
  useLayoutEffect(() => {
    if (open) {
      const initialEngine = getDatabaseProfile(connection?.type)
      form.resetFields()
      form.setFieldsValue(
        connection
          ? {
              ...connection,
              group: connectionGroupName(connection.group),
              type: connection.type || initialEngine.value,
              port: initialEngine.value === DatabaseEngine.SQLServer && connection.port === 0 ? initialEngine.port : connection.port,
              database: connection.database || initialEngine.database,
              tls: connection.tls ?? false,
              trustServerCertificate: initialEngine.value === DatabaseEngine.SQLServer && connection.port !== 0 && !connection.tls,
              sqlServerAuth: connection.sqlServerAuth || undefined,
              greptimeProtocol: connection.greptimeProtocol || 'mysql',
              password: '',
              redisMode: connection.redisMode || 'standalone',
              redisNodesText: connection.redisNodes?.join('\n'),
              redisSentinelPassword: ''
            }
          : {
              type: initialEngine.value,
              ...newConnectionSecurity,
              name: '',
              group: defaultConnectionGroup,
              host: '',
              port: initialEngine.port,
              database: initialEngine.database,
              username: '',
              redisMode: 'standalone'
            }
      )
    }
  }, [open, connection, form])
  function afterClose() {
    // forceRender 会保留表单实例，关闭动画结束后释放输入的凭据。
    form.resetFields()
    setSection('general')
    setStatus(undefined)
  }
  function selectEngine(type: DatabaseType) {
    if (busy || connection || type === form.getFieldValue('type')) return

    const profile = getDatabaseProfile(type)
    const { name, group, host, username, password } = form.getFieldsValue(true)
    // 重置字段生命周期以取消旧引擎校验，再恢复共用输入和新引擎默认值。
    form.resetFields()
    form.setFieldsValue({
      name,
      group,
      host,
      username,
      password,
      type,
      port: profile.port,
      database: profile.database,
      ...newConnectionSecurity,
      redisMode: 'standalone',
      greptimeProtocol: 'mysql'
    })
    setSection('general')
    setStatus(undefined)
  }
  function selectRedisMode(next: RedisConnectionMode) {
    const port = form.getFieldValue('port')
    if (next === 'sentinel' && port === 6379) form.setFieldValue('port', 26379)
    if (redisMode === 'sentinel' && next !== 'sentinel' && port === 26379) form.setFieldValue('port', 6379)
    setStatus(undefined)
  }
  function selectGreptimeProtocol(next: GreptimeProtocol) {
    const port = form.getFieldValue('port')
    if (port == null || port === greptimeProtocols[greptimeProtocol].port) form.setFieldValue('port', greptimeProtocols[next].port)
  }
  async function pickSQLiteFile() {
    const pick = window.sqlStudioDesktop?.pickSQLiteFile
    if (busy || webPicker.current || (window.sqlStudioDesktop && !pick)) return
    const controller = pick ? null : new AbortController()
    webPicker.current = controller
    setPickingFile(true)
    try {
      const filePath = pick ? await pick() : await pickLocalSQLiteFile(controller?.signal)
      if (controller?.signal.aborted) return
      if (filePath) {
        form.setFieldValue('filePath', filePath)
        if (!form.getFieldValue('name')?.trim()) form.setFieldValue('name', filePath.split(/[\\/]/).pop() || '')
        setStatus(undefined)
      }
    } catch (error) {
      if (controller?.signal.aborted) return
      if (pick) {
        setStatus({ type: 'error', message: '无法打开 SQLite 文件选择器' })
      } else {
        const reason =
          error instanceof RequestError && error.status === 404 ? '请重启本机后端以启用文件选择，也可以手动输入绝对路径' : error instanceof Error ? error.message : '无法打开 SQLite 文件选择器'
        setStatus(undefined)
        form.setFields([{ name: 'filePath', errors: [t(reason)] }])
      }
    } finally {
      webPicker.current = null
      setPickingFile(false)
    }
  }
  async function values(): Promise<ConnectionInput> {
    try {
      const {
        redisMode = 'standalone',
        redisNodesText,
        redisMasterName,
        redisSentinelUsername,
        redisSentinelPassword,
        sqlServerAuth = defaultSQLServerAuth,
        trustServerCertificate = false,
        greptimeProtocol = 'mysql',
        filePath,
        ...value
      } = await form.validateFields()
      const redis = value.type === DatabaseEngine.Redis
      const sqlServer = value.type === DatabaseEngine.SQLServer
      if (value.type === DatabaseEngine.SQLite) {
        return { type: value.type, name: value.name, group: connectionGroupName(value.group), filePath, host: '', port: 0, username: '', id: connection?.id }
      }
      const nodes = redisNodesText
        ?.split(/[\r\n,]+/)
        .map((address) => address.trim())
        .filter(Boolean)
      return {
        ...value,
        // SQL Server TCP 始终加密，接口的 tls 表示校验证书，与“信任服务器证书”方向相反。
        ...(sqlServer ? { sqlServerAuth, tls: !sqlServerLocal && !trustServerCertificate } : {}),
        ...(sqlServer && sqlServerAuth === 'windows' ? { username: '', password: undefined } : {}),
        port: sqlServerLocal ? 0 : (value.port ?? engine.port),
        ...(value.type === DatabaseEngine.GreptimeDB ? { greptimeProtocol } : {}),
        ...(redis ? { redisMode, database: redisMode === 'cluster' ? '0' : connection?.database || engine.database } : {}),
        ...(redis && redisMode !== 'standalone' ? { redisNodes: nodes } : {}),
        ...(redis && redisMode === 'sentinel' ? { redisMasterName, redisSentinelUsername, redisSentinelPassword } : {}),
        group: connectionGroupName(value.group),
        id: connection?.id
      }
    } catch (error) {
      setSection('general')
      throw error
    }
  }
  async function test() {
    if (busy) return
    setTesting(true)
    setStatus(undefined)
    try {
      const value = await values()
      const result = await testConnection(value)
      setStatus({ type: 'success', message: result.version })
    } catch (error) {
      if (error instanceof Error) setStatus({ type: 'error', message: error.message })
    } finally {
      setTesting(false)
    }
  }
  async function save() {
    if (busy) return
    setSaving(true)
    try {
      const value = await values()
      const result = await saveConnection(value)
      message.success('连接已保存')
      onSaved(result)
    } catch (error) {
      if (error instanceof Error) setStatus({ type: 'error', message: error.message })
    } finally {
      setSaving(false)
    }
  }

  return {
    form,
    afterClose,
    pickSQLiteFile,
    pickingFile,
    selectEngine,
    selectRedisMode,
    redisMode,
    sqlServerAuth,
    defaultSQLServerAuth,
    sqlServerLocal,
    selectGreptimeProtocol,
    greptimeProtocol,
    groups,
    saving,
    testing,
    status,
    section,
    engine,
    busy,
    setStatus,
    setSection,
    test,
    save
  }
}
