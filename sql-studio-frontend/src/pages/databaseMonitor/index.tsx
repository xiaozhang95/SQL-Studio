import { ClockCircleOutlined, ReloadOutlined } from '@ant-design/icons'
import { Button, Empty, Flex, Select, Tag, theme, Tooltip, Typography } from 'antd'
import { createElement } from 'react'

import ContentCard from '@/components/contentCard'
import ContentLoading from '@/components/contentLoading'
import DatabasePage, { DatabasePageTitle } from '@/components/databasePage'
import type { DatabasePageProps } from '@/components/databasePage'
import EngineIcon from '@/components/engineIcon'
import StudioIcon from '@/components/studioIcon'
import { compactCardStyles, engineSelectStyles } from '@/constant/appearance'
import { databaseSectionIconNames } from '@/constant/databaseSectionIcons'
import { cardDockStyles } from '@/constant/theme'
import { getDatabaseMonitorPanel, getDatabaseProfile } from '@/databases'
import { useTranslation } from '@/hooks/useTranslation'
import type { Connection } from '@/typings/database'

import { refreshIntervals, useDatabaseMonitor } from './hooks/useDatabaseMonitor'

type Props = DatabasePageProps & { connections: readonly Connection[]; initialConnection?: Connection; initialDatabase: string }

export default function DatabaseMonitor({ connections, initialConnection, initialDatabase, ...pageProps }: Props) {
  const { t, language } = useTranslation()
  const { token } = theme.useToken()
  const { glassControl } = cardDockStyles(token)
  const monitor = useDatabaseMonitor(connections, initialConnection, initialDatabase)
  const { connection, result } = monitor
  const snapshot = result?.snapshot
  const sampleError = result?.error
  const defaultDatabase = connection?.database || getDatabaseProfile(connection?.type).database
  const options = connections.map((item) => ({
    value: item.id,
    searchText: item.name,
    label: (
      <Flex align="center" gap="small">
        <EngineIcon type={item.type} />
        <Typography.Text ellipsis title={item.name}>
          {item.name}
        </Typography.Text>
      </Flex>
    )
  }))
  const intervalOptions = refreshIntervals.map((value) => ({
    value,
    label: value === 0 ? t('已关闭') : value < 60 ? t('每 {count} 秒', { count: value }) : t('每 {count} 分钟', { count: value / 60 })
  }))
  return (
    <DatabasePage title={t('监控指标')} errors={[sampleError]} {...pageProps}>
      {connections.length ? (
        <>
          <ContentCard level="panel" styles={compactCardStyles}>
            <Flex align="center" gap="small" wrap>
              <DatabasePageTitle title={t('监控指标')} icon={<StudioIcon name={databaseSectionIconNames.monitor} />} />
              <Select
                className="glass-control"
                aria-label={t('选择连接')}
                style={{ ...glassControl, width: 180, flex: '0 1 180px', minWidth: 0 }}
                styles={engineSelectStyles}
                value={connection?.id}
                options={options}
                showSearch={{ optionFilterProp: 'searchText' }}
                placeholder={t('选择连接')}
                onChange={monitor.selectConnection}
              />
              {connection && monitor.databaseScoped && (
                <Select
                  className="glass-control"
                  aria-label={t('数据库')}
                  style={{ ...glassControl, width: 176, flex: '0 1 176px', minWidth: 0 }}
                  value={monitor.database}
                  showSearch={{ optionFilterProp: 'label' }}
                  options={[
                    { value: '', label: defaultDatabase ? t('默认数据库（{name}）', { name: defaultDatabase }) : t('默认数据库') },
                    ...[...new Set([...monitor.databases, ...(monitor.database ? [monitor.database] : [])])].map((name) => ({ value: name, label: name }))
                  ]}
                  onChange={monitor.selectDatabase}
                />
              )}
              {connection && (
                <Typography.Text type="secondary" style={{ minWidth: 0, overflowWrap: 'anywhere', fontSize: token.fontSizeSM }}>
                  {snapshot?.database || (monitor.databaseScoped ? '' : t('实例统计'))}
                  {snapshot && ` · ${t('采样于 {time}', { time: new Date(snapshot.sampledAt).toLocaleTimeString(language) })}`}
                </Typography.Text>
              )}
              {connection && (
                <Flex align="center" gap="small" wrap style={{ marginInlineStart: 'auto' }}>
                  {sampleError && (
                    <Tooltip title={t(sampleError)} trigger={['hover', 'focus']}>
                      <Tag color={snapshot ? 'warning' : 'error'} tabIndex={0}>
                        {t(snapshot ? '采样失败，显示上次数据' : '采样失败')}
                      </Tag>
                    </Tooltip>
                  )}
                  <Select
                    className="glass-control"
                    aria-label={t('自动刷新')}
                    value={monitor.refreshInterval}
                    options={intervalOptions}
                    prefix={<ClockCircleOutlined />}
                    style={{ ...glassControl, width: 132 }}
                    onChange={monitor.setRefreshInterval}
                  />
                  <Button className="glass-control" style={glassControl} icon={<ReloadOutlined />} loading={monitor.loading} onClick={monitor.refresh}>
                    {t('刷新')}
                  </Button>
                </Flex>
              )}
            </Flex>
          </ContentCard>
          {snapshot ? (
            createElement(getDatabaseMonitorPanel(connection?.type), { key: connection?.id, snapshot, history: result?.history ?? [] })
          ) : connection && !sampleError ? (
            <ContentLoading label={t('正在读取数据库指标…')} style={{ minHeight: 120 }} />
          ) : null}
        </>
      ) : (
        <ContentCard level="panel">
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('保存数据库连接后即可查看监控指标。')} />
        </ContentCard>
      )}
    </DatabasePage>
  )
}
