import { LinkOutlined, SettingOutlined } from '@ant-design/icons'
import { Alert, Button, Checkbox, Flex, Form, Grid, Input, Select, Steps, theme, Typography } from 'antd'
import type { CardProps } from 'antd'
import { useId } from 'react'

import ContentCard from '@/components/contentCard'
import DatabasePage, { DatabasePageTitle } from '@/components/databasePage'
import type { DatabasePageProps } from '@/components/databasePage'
import EngineIcon from '@/components/engineIcon'
import StudioIcon from '@/components/studioIcon'
import { appearance, compactCardStyles, engineSelectStyles } from '@/constant/appearance'
import { databaseSectionIconNames } from '@/constant/databaseSectionIcons'
import { cardDockStyles } from '@/constant/theme'
import { useNavigationLockEffect } from '@/contexts/navigationLock'
import { sqlDatabaseProfiles } from '@/databases'
import { useTranslation } from '@/hooks/useTranslation'
import type { Connection } from '@/typings/database'

import DatabaseSyncConnection from './components/databaseSyncConnection'
import SyncResult from './components/syncResult'
import { useDatabaseSync } from './hooks/useDatabaseSync'

type Props = DatabasePageProps & {
  connections: readonly Connection[]
  initialConnection?: Connection
  onCreated: (id: string) => void
  onOpenTarget?: (connectionId: string, database: string) => void
}

const connectionCardStyles = { ...compactCardStyles, title: { overflow: 'visible' } } as const satisfies NonNullable<CardProps['styles']>

export default function DatabaseSync({ connections, initialConnection, onCreated, onOpenTarget, ...pageProps }: Props) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { glassControl, gap } = cardDockStyles(token)
  const screens = Grid.useBreakpoint()
  const copyDataId = useId()
  const model = useDatabaseSync(connections, initialConnection, onCreated)
  const { values, status, plan, result, update } = model
  const checking = status === 'checking'
  const running = status === 'running'
  const busy = checking || running
  useNavigationLockEffect(running)
  const options = model.eligibleConnections.map(({ id, name, host, port }) => ({ value: id, label: `${name} · ${host}:${port}` }))
  const externalSource = model.choices.source === model.externalID
  const externalTarget = model.choices.target === model.externalID
  const done = status === 'completed'
  const schemaSync = model.schemaSync
  const checkText =
    plan &&
    (schemaSync
      ? t('检查通过，将向目标 Schema 同步 {count} 张表，跳过 {views} 个视图。', { count: plan.tables, views: plan.skippedViews })
      : plan.skippedViews
        ? t('检查通过，将新建目标库并同步 {count} 张表，跳过 {views} 个视图。', { count: plan.tables, views: plan.skippedViews })
        : t('检查通过，将新建目标库并同步 {count} 张表。', { count: plan.tables }))
  const checkTextColor = `color-mix(in srgb, ${token.colorSuccessText} 65%, ${token.colorText})`
  const steps = [{ title: t('配置同步') }, { title: t('同步检查') }, { title: t('执行同步') }]

  return (
    <DatabasePage title={t('同步数据库')} errors={[model.databaseError, model.error, result?.error]} {...pageProps}>
      <ContentCard level="panel" styles={compactCardStyles}>
        <Flex align="center" gap="middle" wrap>
          <DatabasePageTitle title={t('同步数据库')} icon={<StudioIcon name={databaseSectionIconNames.sync} />} />
          <Steps
            current={done ? steps.length : result ? 2 : plan || checking ? 1 : 0}
            status={status === 'error' ? 'error' : 'process'}
            items={steps}
            size="small"
            style={{ flex: '1 1 330px', minWidth: 0, maxWidth: 420 }}
          />
          <Select
            className="glass-control"
            aria-label={t('数据库类型')}
            value={model.profile.value}
            style={{ ...glassControl, width: appearance.selectWidth, flex: `0 1 ${appearance.selectWidth}px`, minWidth: 0, marginInlineStart: 'auto' }}
            styles={engineSelectStyles}
            disabled={busy}
            options={sqlDatabaseProfiles.map(({ value, label }) => ({
              value,
              label: (
                <Flex align="center" gap="small">
                  <EngineIcon type={value} />
                  <Typography.Text ellipsis title={label}>
                    {label}
                  </Typography.Text>
                </Flex>
              )
            }))}
            onChange={model.changeEngine}
          />
        </Flex>
      </ContentCard>
      {!result ? (
        <>
          <Form layout="horizontal" labelWrap labelCol={{ flex: '0 0 clamp(88px, 30%, 132px)' }} wrapperCol={{ flex: '1 1 0', style: { minWidth: 0 } }} disabled={busy}>
            <Flex vertical gap="middle">
              <div style={{ display: 'grid', gridTemplateColumns: screens.lg ? 'minmax(0, 1fr) auto minmax(0, 1fr)' : 'minmax(0, 1fr)', gap: token.marginSM }}>
                <ContentCard
                  level="panel"
                  styles={connectionCardStyles}
                  title={
                    <Flex gap="small" align="center">
                      <EngineIcon type={model.profile.value} />
                      {t('源端')}
                    </Flex>
                  }
                  actions={[
                    <Button key="external" type="link" icon={<LinkOutlined />} onClick={() => model.choose('source', externalSource ? (model.eligibleConnections[0]?.id ?? '') : model.externalID)}>
                      {externalSource ? t('使用已保存连接') : t('使用外部连接')}
                    </Button>
                  ]}
                >
                  <DatabaseSyncConnection
                    side="source"
                    profile={model.profile}
                    options={options}
                    value={model.choices.source}
                    externalID={model.externalID}
                    credentials={model.credentials.source}
                    onChange={(value) => model.choose('source', value)}
                    onCredentials={(patch) => model.updateExternal('source', patch)}
                  />
                  <Form.Item label={t(schemaSync ? '源 Schema' : '源数据库')} htmlFor="sync-source-db" extra={t('将复制全部表，自动跳过视图')} style={{ marginBottom: 0 }}>
                    {externalSource ? (
                      <Flex gap="small" wrap>
                        <Input
                          id="sync-source-db"
                          value={values.sourceDatabase}
                          style={{ flex: '1 1 180px' }}
                          maxLength={schemaSync ? 128 : 64}
                          placeholder={t(schemaSync ? '输入源 Schema 名称' : '输入源数据库名称')}
                          onChange={(event) => update({ sourceDatabase: event.target.value })}
                        />
                        <Button disabled={!model.canReadSource || busy} loading={model.loading} onClick={model.refreshSource}>
                          {t(schemaSync ? '读取源 Schema' : '读取源数据库')}
                        </Button>
                        {model.databases.length > 0 && (
                          <Select
                            aria-label={t(schemaSync ? '选择源 Schema' : '选择源数据库')}
                            value={model.databases.includes(values.sourceDatabase) ? values.sourceDatabase : undefined}
                            options={model.databases.map((name) => ({ label: name, value: name }))}
                            style={{ width: '100%' }}
                            showSearch
                            placeholder={t(schemaSync ? '选择源 Schema' : '选择源数据库')}
                            onChange={(sourceDatabase) => update({ sourceDatabase })}
                          />
                        )}
                      </Flex>
                    ) : (
                      <Select
                        id="sync-source-db"
                        value={values.sourceDatabase || undefined}
                        options={model.databases.map((name) => ({ label: name, value: name }))}
                        showSearch
                        disabled={!model.choices.source || busy}
                        loading={model.loading}
                        placeholder={t(schemaSync ? '选择源 Schema' : '选择源数据库')}
                        onChange={(sourceDatabase) => update({ sourceDatabase })}
                      />
                    )}
                  </Form.Item>
                </ContentCard>
                <Button
                  style={{ alignSelf: 'center', justifySelf: 'center', transform: screens.lg ? undefined : 'rotate(90deg)' }}
                  shape="circle"
                  aria-label={t('交换源端与目标端')}
                  title={t('交换源端与目标端')}
                  icon={<StudioIcon name="swap" size={14} />}
                  disabled={busy}
                  onClick={model.swap}
                />
                <ContentCard
                  level="panel"
                  styles={connectionCardStyles}
                  title={
                    <Flex gap="small" align="center">
                      <EngineIcon type={model.profile.value} />
                      {t('目标端')}
                    </Flex>
                  }
                  actions={[
                    <Button key="external" type="link" icon={<LinkOutlined />} onClick={() => model.choose('target', externalTarget ? (model.eligibleConnections[0]?.id ?? '') : model.externalID)}>
                      {externalTarget ? t('使用已保存连接') : t('使用外部连接')}
                    </Button>
                  ]}
                >
                  <DatabaseSyncConnection
                    side="target"
                    profile={model.profile}
                    options={options}
                    value={model.choices.target}
                    externalID={model.externalID}
                    credentials={model.credentials.target}
                    onChange={(value) => model.choose('target', value)}
                    onCredentials={(patch) => model.updateExternal('target', patch)}
                  />
                  <Form.Item
                    label={t(schemaSync ? '目标 Schema' : '目标数据库')}
                    htmlFor="sync-target-db"
                    extra={t(schemaSync ? '使用目标连接登录用户所属的空 Schema' : '检查通过后新建；目标库已存在时立即停止')}
                    style={{ marginBottom: 0 }}
                  >
                    <Input
                      id="sync-target-db"
                      value={values.targetDatabase}
                      maxLength={schemaSync ? 128 : 64}
                      placeholder={t(schemaSync ? '输入目标 Schema 名称' : '输入尚未存在的库名')}
                      onChange={(event) => update({ targetDatabase: event.target.value })}
                    />
                  </Form.Item>
                </ContentCard>
              </div>
              <div style={{ display: 'grid', gap, gridTemplateColumns: screens.lg ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)' }}>
                <ContentCard
                  level="panel"
                  title={
                    <Flex gap="small" align="center">
                      <SettingOutlined />
                      {t('同步选项')}
                    </Flex>
                  }
                  styles={compactCardStyles}
                >
                  <Flex align="flex-start" gap={10}>
                    <Checkbox id={copyDataId} checked={values.data} disabled={busy || !values.structure} onChange={(event) => update({ data: event.target.checked })} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div>
                        <label htmlFor={copyDataId}>{t('同时复制表数据')}</label>
                      </div>
                      <Typography.Text type="secondary">
                        {t(schemaSync ? '开启后逐表提交数据。已创建的表和已提交的记录会保留。' : '关闭时只同步表结构；开启后将逐表复制数据，已创建的库和已写入记录不会回滚。')}
                      </Typography.Text>
                    </div>
                    {plan && (
                      <Typography.Text type="secondary" style={{ whiteSpace: 'nowrap' }}>
                        {t('跳过 {value1} 个视图', { value1: plan.skippedViews })}
                      </Typography.Text>
                    )}
                  </Flex>
                  {!schemaSync && (
                    <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                      <Checkbox checked={values.createDatabase} disabled={busy} onChange={(event) => update({ createDatabase: event.target.checked })}>
                        {t('目标库不存在时新建')}
                      </Checkbox>
                    </div>
                  )}
                </ContentCard>
                <ContentCard level="panel" styles={compactCardStyles} style={{ background: plan ? token.colorSuccessBg : token.colorInfoBg }}>
                  {plan ? (
                    <Alert
                      type="success"
                      showIcon
                      title={t('检查通过')}
                      description={checkText}
                      styles={{ root: { background: 'transparent', border: 0, padding: 0 }, title: { color: checkTextColor }, description: { color: checkTextColor, overflowWrap: 'anywhere' } }}
                    />
                  ) : (
                    <Alert
                      type="info"
                      variant="filled"
                      styles={{ root: { background: 'transparent', padding: 0 } }}
                      showIcon
                      title={t(schemaSync ? 'Oracle 同步使用已有空 Schema。目标 Schema 含有对象时停止。' : '目标库已存在时立即停止。同步新库需要勾选目标选项。')}
                    />
                  )}
                </ContentCard>
              </div>
            </Flex>
          </Form>
        </>
      ) : (
        <SyncResult
          status={status}
          result={result}
          plan={plan}
          engineLabel={model.profile.label}
          sourceDatabase={values.sourceDatabase}
          targetDatabase={values.targetDatabase.trim()}
          withData={values.data}
          schemaSync={schemaSync}
        />
      )}
      <ContentCard level="panel" styles={compactCardStyles} style={{ marginBlockStart: 'auto' }}>
        <Flex justify="space-between" align="center" gap="small" wrap>
          {result ? (
            <Button className="glass-control" style={glassControl} disabled={running} onClick={model.back}>
              {t('返回配置')}
            </Button>
          ) : (
            <Typography.Text type="secondary">{t('同步内容：{value1}', { value1: values.data ? t('结构 + 数据') : t('仅结构') })}</Typography.Text>
          )}
          <Flex gap="small" wrap>
            {running && (
              <Button className="glass-control" style={glassControl} danger onClick={model.cancel}>
                {t('取消同步')}
              </Button>
            )}
            {result && (
              <Button className="glass-control" style={glassControl} disabled={running} onClick={pageProps.onBack}>
                {t('返回工作区')}
              </Button>
            )}
            {result ? (
              <Button
                className="glass-control"
                style={glassControl}
                type="primary"
                disabled={!done || externalTarget || !model.choices.target || !values.targetDatabase.trim()}
                onClick={() => onOpenTarget?.(model.choices.target, schemaSync ? model.targetService : values.targetDatabase.trim())}
              >
                {t('打开目标连接')}
              </Button>
            ) : (
              <>
                <Button className="glass-control" style={glassControl} disabled={busy} onClick={pageProps.onBack}>
                  {t('取消')}
                </Button>
                {plan && (
                  <Button className="glass-control" style={glassControl} disabled={busy} onClick={() => void model.check()}>
                    {t('同步检查')}
                  </Button>
                )}
                <Button
                  className="glass-control"
                  style={glassControl}
                  type="primary"
                  loading={!plan && checking}
                  disabled={!model.valid || busy}
                  onClick={() => void (plan ? model.run() : model.check())}
                >
                  {plan ? t('开始同步') : t('同步检查')}
                </Button>
              </>
            )}
          </Flex>
        </Flex>
      </ContentCard>
    </DatabasePage>
  )
}
