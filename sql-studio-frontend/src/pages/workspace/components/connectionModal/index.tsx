import { ArrowLeftOutlined, FolderOpenOutlined, LinkOutlined, LoadingOutlined, SafetyCertificateOutlined } from '@ant-design/icons'
import { Alert, Button, Form, Grid, Input, InputNumber, Modal, Select, Tabs, Tag, theme, Typography } from 'antd'
import { useEffect, useRef } from 'react'

import AutoComplete from '@/components/autoComplete'
import EngineIcon from '@/components/engineIcon'
import ErrorNotice from '@/components/errorNotice'
import Switch from '@/components/switch'
import { formModalRootClassName, formModalStyles, layoutDividerBorder } from '@/constant/appearance'
import { connectionGroupLabel, connectionGroupName } from '@/constant/connectionGroup'
import { cardDockStyles } from '@/constant/theme'
import { databaseProfiles } from '@/databases'
import { greptimeProtocols } from '@/databases/greptimedb'
import { redisModeLabels } from '@/databases/redis'
import { DatabaseEngine } from '@/databases/typings'
import { useTranslation } from '@/hooks/useTranslation'
import type { Connection, GreptimeProtocol, SQLServerAuthentication } from '@/typings/database'

import { connectionFormLabelWidth, connectionModalLayout } from '../../constant/layout'
import { useConnectionForm } from '../../hooks/useConnectionForm'

type Props = {
  open: boolean
  connection?: Connection
  groups: string[]
  onClose: () => void
  onSaved: (connection: Connection) => void
}
export default function ConnectionModal({ open, connection, groups, onClose, onSaved }: Props) {
  const { language, t } = useTranslation()
  const compact = Grid.useBreakpoint().xs
  const { token } = theme.useToken()
  const { glassControl } = cardDockStyles(token)
  const formInset = compact ? token.paddingSM : token.paddingLG

  const {
    form,
    pickSQLiteFile,
    pickingFile,
    choosingEngine,
    selectEngine,
    returnToEnginePicker,
    selectRedisMode,
    redisMode,
    sqlServerAuth,
    defaultSQLServerAuth,
    sqlServerLocal,
    selectGreptimeProtocol,
    greptimeProtocol,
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
  } = useConnectionForm({
    open,
    connection,
    groups,
    onSaved
  })
  const redis = engine.value === DatabaseEngine.Redis
  const sentinel = redis && redisMode === 'sentinel'
  const sqlServer = engine.value === DatabaseEngine.SQLServer
  const windowsAuth = sqlServer && sqlServerAuth === 'windows'
  const greptime = engine.value === DatabaseEngine.GreptimeDB
  const localFile = engine.localFile
  const defaultPort = greptime ? greptimeProtocols[greptimeProtocol].port : sentinel ? 26379 : engine.port
  const enginePicker = useRef<HTMLDivElement>(null)
  const engineTitle = useRef<HTMLSpanElement>(null)
  const formViewport = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open && !choosingEngine) formViewport.current?.scrollTo({ top: 0 })
  }, [open, choosingEngine, engine.value, section])
  useEffect(() => {
    if (!open || connection) return
    const target = choosingEngine ? enginePicker.current?.querySelector<HTMLButtonElement>(`button[data-engine="${engine.value}"]`) : engineTitle.current
    target?.focus()
  }, [open, connection, choosingEngine, engine.value])

  return (
    <Modal
      forceRender
      centered
      rootClassName={formModalRootClassName}
      width={choosingEngine ? connectionModalLayout.pickerWidth : connectionModalLayout.width}
      styles={{
        ...formModalStyles,
        container: {
          ...formModalStyles.container,
          height: choosingEngine ? undefined : connectionModalLayout.height,
          maxHeight: choosingEngine ? connectionModalLayout.pickerMaxHeight : undefined,
          display: 'flex',
          flexDirection: 'column'
        },
        header: { ...formModalStyles.header, flexShrink: 0 },
        body: { ...formModalStyles.body, display: 'flex', flex: choosingEngine ? '0 1 auto' : 1, minHeight: 0 },
        footer: { ...formModalStyles.footer, flexShrink: 0 }
      }}
      title={connection ? t('编辑连接') : choosingEngine ? t('选择数据库类型') : t('新建连接')}
      open={open}
      onCancel={busy ? undefined : onClose}
      closable={!busy}
      mask={{ closable: !busy }}
      afterOpenChange={(visible) => {
        if (!visible) setStatus(undefined)
      }}
      footer={
        <div className="modal-footer" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: token.marginXS, width: '100%', justifyContent: 'space-between' }}>
          {!choosingEngine && (
            <Button style={glassControl} icon={<LinkOutlined />} onClick={test} loading={testing} disabled={saving || pickingFile}>
              {t('测试连接')}
            </Button>
          )}
          <div className="modal-actions" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: token.marginXS, marginInlineStart: 'auto' }}>
            <Button style={glassControl} onClick={onClose} disabled={busy}>
              {t('取消')}
            </Button>
            {!choosingEngine && (
              <Button style={glassControl} type="primary" onClick={save} loading={saving} disabled={testing || pickingFile}>
                {t('保存连接')}
              </Button>
            )}
          </div>
        </div>
      }
    >
      {choosingEngine && (
        <div
          ref={enginePicker}
          role="group"
          aria-label={t('全部')}
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            display: 'grid',
            gap: token.marginXS,
            padding: compact ? token.paddingSM : token.padding,
            overflowY: 'auto'
          }}
        >
          <Typography.Text strong>{t('全部')}</Typography.Text>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: token.marginXS }}>
            {databaseProfiles.map(({ value, label }) => (
              <Button
                key={value}
                data-engine={value}
                className="engine-choice"
                onClick={() => selectEngine(value)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: 'auto',
                  minHeight: connectionModalLayout.engineCardMinHeight,
                  minWidth: 0,
                  gap: token.marginXS,
                  paddingBlock: token.paddingSM,
                  paddingInline: compact ? token.paddingXXS : token.paddingSM,
                  whiteSpace: 'normal',
                  overflowWrap: 'anywhere'
                }}
              >
                <EngineIcon type={value} size={compact ? connectionModalLayout.compactEngineIconSize : connectionModalLayout.engineIconSize} />
                <span style={{ maxWidth: '100%' }}>{t(label)}</span>
              </Button>
            ))}
          </div>
        </div>
      )}
      <div className="connection-settings" style={{ flex: 1, minWidth: 0, minHeight: 0, display: choosingEngine ? 'none' : 'flex', flexDirection: 'column' }}>
        <div
          className={`connection-engine-header ${engine.className}`}
          style={{
            flex: 'none',
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: compact ? token.marginXS : token.marginSM,
            minHeight: 62,
            paddingBlock: token.paddingXS,
            paddingInline: formInset,
            borderBlockEnd: layoutDividerBorder
          }}
        >
          {!connection && <Button aria-label={t('返回选择')} icon={<ArrowLeftOutlined />} disabled={busy} onClick={returnToEnginePicker} />}
          <div style={{ display: 'flex', alignItems: 'center', gap: token.marginXS }}>
            <EngineIcon type={engine.value} size={40} />
            <span ref={engineTitle} tabIndex={-1}>
              <Typography.Text strong>{t(engine.label)}</Typography.Text>
            </span>
          </div>
          <div style={{ marginInlineStart: 'auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: token.marginXS }}>
            {localFile || sqlServerLocal ? (
              <Tag variant="filled" style={{ marginInlineEnd: 0 }}>
                {t(sqlServerLocal ? '本地实例' : '本地文件')}
              </Tag>
            ) : (
              <>
                <Tag variant="filled" style={{ marginInlineEnd: 0 }}>
                  {t('默认端口 ')}
                  {defaultPort}
                </Tag>
                <Tag variant="outlined" color="success" icon={<SafetyCertificateOutlined />} aria-description={t('连接凭据仅加密保存在当前电脑')} style={{ marginInlineEnd: 0 }}>
                  {t('本地加密')}
                </Tag>
              </>
            )}
          </div>
        </div>
        <div ref={formViewport} style={{ flex: 1, minHeight: 0, overflowY: 'auto', scrollbarGutter: 'stable' }}>
          <div style={{ paddingInline: formInset, paddingBlockStart: token.paddingXS, paddingBlockEnd: formInset }}>
            <Form
              form={form}
              layout="horizontal"
              colon={false}
              labelAlign="right"
              labelWrap
              variant="filled"
              labelCol={{ flex: `0 0 ${connectionFormLabelWidth[language]}`, style: { textAlign: 'end', paddingInlineEnd: token.paddingXS } }}
              wrapperCol={{ flex: '1 1 0', style: { minWidth: 0 } }}
              disabled={busy}
              onValuesChange={() => setStatus(undefined)}
            >
              <Form.Item name="type" hidden>
                <Input />
              </Form.Item>
              <Tabs
                className="card-tabs"
                tabBarGutter={token.marginXS}
                styles={{ header: { margin: 0, marginBlockEnd: token.marginSM }, item: { ...glassControl, height: token.controlHeight, padding: `0 ${token.paddingSM}px` } }}
                activeKey={sqlServerLocal || engine.serverManagedTLS ? 'general' : section}
                onChange={setSection}
                items={[
                  {
                    key: 'general',
                    label: t('常规'),
                    forceRender: true,
                    children: (
                      <div className="connection-fields">
                        <Form.Item name="name" label={t('连接名称')} rules={[{ required: true, whitespace: true, message: t('请输入连接名称') }]}>
                          <Input placeholder={t('例如：本地开发库')} />
                        </Form.Item>
                        <Form.Item name="group" label={t('连接分组')} getValueProps={(value?: string) => ({ value: value ? connectionGroupLabel(value, t) : value })}>
                          <AutoComplete
                            placeholder={t('输入或选择分组，留空归入默认分组')}
                            options={groups.map((group) => ({ value: group, label: connectionGroupLabel(group, t) }))}
                            onSelect={(group) => form.setFieldValue('group', group)}
                            filterOption={(input, option) => {
                              const value = String(option?.value ?? '')
                              const keyword = input.toLowerCase()
                              return (
                                input === connectionGroupLabel(connectionGroupName(connection?.group), t) ||
                                value.toLowerCase().includes(keyword) ||
                                connectionGroupLabel(value, t).toLowerCase().includes(keyword)
                              )
                            }}
                            allowClear
                          />
                        </Form.Item>
                        {redis && (
                          <Form.Item name="redisMode" label={t('连接模式')}>
                            <Select options={Object.entries(redisModeLabels).map(([value, label]) => ({ value, label: t(label) }))} onChange={selectRedisMode} />
                          </Form.Item>
                        )}
                        {greptime && (
                          <Form.Item name="greptimeProtocol" label={t('连接协议')}>
                            <Select<GreptimeProtocol> options={Object.entries(greptimeProtocols).map(([value, { label }]) => ({ value, label }))} onChange={selectGreptimeProtocol} />
                          </Form.Item>
                        )}
                        {localFile ? (
                          <Form.Item name="filePath" label={t('数据库文件')} rules={[{ required: true, whitespace: true, message: t('请输入 SQLite 文件的本地绝对路径') }]}>
                            <Input
                              placeholder={t('请输入 SQLite 文件的本地绝对路径')}
                              suffix={
                                window.sqlStudioDesktop?.pickSQLiteFile ? (
                                  <Button type="text" aria-label={t('选择 SQLite 文件')} icon={<FolderOpenOutlined />} loading={pickingFile} onClick={pickSQLiteFile} />
                                ) : undefined
                              }
                            />
                          </Form.Item>
                        ) : (
                          <>
                            <Form.Item name="host" label={t(sentinel ? '哨兵主机' : '主机地址')} rules={[{ required: true, whitespace: true, message: t('主机地址不能为空，请输入 IP 或域名') }]}>
                              <Input placeholder={sqlServer ? t('IP、域名或 (localdb)\\MSSQLLocalDB') : '127.0.0.1'} />
                            </Form.Item>
                            {!sqlServerLocal && (
                              <Form.Item name="port" label={t('端口')} rules={[{ required: true, message: t('请输入端口') }]}>
                                <InputNumber placeholder={t('端口')} min={1} max={65535} style={{ width: '100%' }} />
                              </Form.Item>
                            )}
                          </>
                        )}
                        {redis && redisMode !== 'standalone' && (
                          <Form.Item name="redisNodesText" label={t(sentinel ? '其他哨兵' : '其他集群节点')} extra={t('每行一个地址，格式为主机:端口')}>
                            <Input.TextArea rows={2} placeholder={sentinel ? '127.0.0.1:26380' : '127.0.0.1:6380'} />
                          </Form.Item>
                        )}
                        {sentinel && (
                          <>
                            <Form.Item name="redisMasterName" label={t('主节点名称')} rules={[{ required: true, whitespace: true, message: t('请输入 Redis 哨兵监控的主节点名称') }]}>
                              <Input placeholder="mymaster" />
                            </Form.Item>
                            <Form.Item name="redisSentinelUsername" label={t('哨兵用户名')}>
                              <Input autoComplete="off" placeholder={t('可留空，使用 default 用户')} />
                            </Form.Item>
                            <Form.Item name="redisSentinelPassword" label={t('哨兵密码')} extra={connection?.hasRedisSentinelPassword ? t('留空保留原密码') : undefined}>
                              <Input.Password autoComplete="new-password" placeholder={t(connection?.hasRedisSentinelPassword ? '已保存，留空不修改' : '未启用认证时可留空')} />
                            </Form.Item>
                          </>
                        )}
                        {engine.database !== undefined && engine.value !== DatabaseEngine.Redis && (
                          <Form.Item
                            name="database"
                            label={t(engine.databaseLabel ?? '维护数据库')}
                            rules={[{ required: true, whitespace: true, message: t(engine.databaseRequiredMessage ?? '请输入可连接的数据库') }]}
                            extra={t(engine.databaseHelp ?? '用于测试连接和读取数据库列表；查询可在顶部切换数据库')}
                          >
                            <Input placeholder={engine.database} />
                          </Form.Item>
                        )}
                        {sqlServer && (
                          <Form.Item
                            name="sqlServerAuth"
                            label={t('身份验证')}
                            getValueProps={(value?: SQLServerAuthentication) => ({ value: value ?? defaultSQLServerAuth })}
                            extra={windowsAuth ? t('使用运行 SQL Studio 后端的 Windows 账户。') : undefined}
                          >
                            <Select<SQLServerAuthentication>
                              options={[
                                { value: 'password', label: t('SQL Server 身份验证') },
                                { value: 'windows', label: t('Windows 身份验证') }
                              ]}
                            />
                          </Form.Item>
                        )}
                        {!localFile && !windowsAuth && (
                          <>
                            <Form.Item
                              name="username"
                              label={t(sentinel ? 'Redis 用户名' : '用户名')}
                              rules={engine.optionalUsername ? [] : [{ required: true, whitespace: true, message: t('请输入用户名') }]}
                            >
                              <Input autoComplete="username" placeholder={t(redis ? '可留空，使用 default 用户' : '请输入数据库用户名')} />
                            </Form.Item>
                            <Form.Item name="password" label={t(sentinel ? 'Redis 密码' : '密码')} extra={connection?.hasPassword ? t('留空保留原密码') : undefined}>
                              <Input.Password autoComplete="new-password" placeholder={connection?.hasPassword ? t('已保存，留空不修改') : t('数据库密码')} />
                            </Form.Item>
                          </>
                        )}
                      </div>
                    )
                  },
                  ...(localFile || sqlServerLocal || engine.serverManagedTLS
                    ? []
                    : [
                        {
                          key: 'ssl',
                          label: 'SSL',
                          forceRender: true,
                          children: (
                            <div className="connection-fields">
                              <Form.Item
                                name="tls"
                                label={sqlServer ? t('验证服务器证书') : 'SSL / TLS'}
                                valuePropName="checked"
                                extra={t(sqlServer ? '始终使用加密连接。关闭校验仅适用于使用自签名证书的本地测试。' : '验证服务器证书及主机名')}
                              >
                                <Switch />
                              </Form.Item>
                            </div>
                          )
                        }
                      ])
                ]}
              />
            </Form>
          </div>
        </div>
        {(testing || status) && (
          <div className="connection-test-result" style={{ flex: 'none', minWidth: 0, maxHeight: 'min(36%, 144px)', overflowY: 'auto' }}>
            {!testing && status?.type === 'error' ? (
              <ErrorNotice title={t('连接失败')} error={status.message} onClose={() => setStatus(undefined)} />
            ) : (
              <Alert
                showIcon
                role="status"
                type={testing ? 'info' : 'success'}
                icon={testing ? <LoadingOutlined /> : undefined}
                title={testing ? t('正在测试连接…') : t('连接成功：{value1}', { value1: status?.message ?? '' })}
                style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}
              />
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
