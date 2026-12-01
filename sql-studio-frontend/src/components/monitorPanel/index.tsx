import { ClockCircleOutlined, DashboardOutlined, DatabaseOutlined, FieldTimeOutlined, HddOutlined, KeyOutlined, LineChartOutlined, TeamOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { Alert, Descriptions, Empty, Flex, Grid, Progress, Statistic, Tabs, Tag, theme, Typography } from 'antd'
import type { ReactNode } from 'react'

import ContentCard from '@/components/contentCard'
import { overviewGrid } from '@/constant/monitor'
import { cardDockStyles } from '@/constant/theme'
import type { DatabaseMonitorPanelProps } from '@/databases/typings'
import { useTranslation } from '@/hooks/useTranslation'
import type { MetricDefinition, MonitorPanelConfig } from '@/typings/databaseMonitor'
import { formatMetric, metricValue, sampleValue } from '@/utils/monitorMetrics'

import TrendChart from '../monitorTrendChart'

type Props = DatabaseMonitorPanelProps & { config: MonitorPanelConfig }

const metricIcons: Record<string, ReactNode> = {
  uptime: <ClockCircleOutlined />,
  connections: <TeamOutlined />,
  running_threads: <ThunderboltOutlined />,
  active_sessions: <TeamOutlined />,
  queries: <LineChartOutlined />,
  slow_queries: <FieldTimeOutlined />,
  cache_hit_percent: <DashboardOutlined />,
  size_bytes: <DatabaseOutlined />,
  redis_keys: <KeyOutlined />,
  redis_memory_bytes: <DatabaseOutlined />
}

/** Common layout; field definitions and sampling semantics remain engine-owned. */
export default function MonitorPanel({ snapshot, history, config }: Props) {
  const { t, language } = useTranslation()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const columns = screens.xl ? 4 : 2
  const detail = snapshot.details
  const samples = history.at(-1) === snapshot ? history : [...history, snapshot]
  const value = (metric: MetricDefinition) => sampleValue(samples, samples.length - 1, metric)
  const changeOf = (metric: MetricDefinition) => {
    if (samples.length < 2) return undefined
    const before = Number(sampleValue(samples, samples.length - 2, metric))
    const after = Number(value(metric))
    if (!Number.isFinite(before) || !Number.isFinite(after) || before === 0) return undefined
    return ((after - before) / Math.abs(before)) * 100
  }
  const statistic = (metric: MetricDefinition, showChange = false) => {
    const change = showChange ? changeOf(metric) : undefined
    const changed = change !== undefined && Math.abs(change) >= 0.05 ? change : undefined
    return (
      <div key={`${metric.key}:${metric.source ?? 'value'}`} style={{ minWidth: 0 }}>
        <Statistic
          title={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {metricIcons[metric.key] ?? <DashboardOutlined />}
              {t(metric.label)}
            </span>
          }
          value={value(metric) ?? '—'}
          formatter={() => formatMetric(value(metric), metric.format, language)}
          styles={{ content: { fontVariantNumeric: 'tabular-nums' } }}
          style={{ minWidth: 0, overflowWrap: 'anywhere' }}
        />
        {showChange && (
          <div style={{ minHeight: Math.round(token.fontSize * token.lineHeight), marginTop: 2, color: token.colorTextSecondary, fontVariantNumeric: 'tabular-nums' }}>
            {changed !== undefined && (
              <>
                {changed >= 0 ? '↑' : '↓'} {Math.abs(changed).toFixed(1)}%<span style={{ marginInlineStart: 4, color: token.colorTextTertiary }}>{t('较上次')}</span>
              </>
            )}
          </div>
        )}
      </div>
    )
  }
  const used = config.capacity ? Number(metricValue(snapshot, config.capacity.used)) : NaN
  const limit = config.capacity ? Number(metricValue(snapshot, config.capacity.limit)) : NaN
  const percent = Number.isFinite(used) && Number.isFinite(limit) && limit > 0 ? (used / limit) * 100 : undefined
  const sections = detail?.sections.filter((section) => section.fields.length > 0) ?? [{ key: 'statistics', fields: snapshot.metrics }]
  const formatField = (key: string, raw: string) => {
    const field = config.fields[key]
    if (field?.format === 'flag') {
      const flag = raw.toLowerCase()
      return ['1', 'on', 'true'].includes(flag) ? t('是') : ['0', 'off', 'false'].includes(flag) ? t('否') : raw
    }
    return formatMetric(raw, field?.format ?? 'text', language)
  }
  const overview = (
    <ContentCard
      level="panel"
      styles={{ body: { paddingBlock: 0, paddingInline: token.padding } }}
      title={t(config.title)}
      extra={
        <Flex gap="small" wrap>
          {detail?.version && <Tag>{`v${detail.version}`}</Tag>}
          {detail?.role && <Tag color="success">{t(config.roleLabels?.[detail.role] ?? detail.role)}</Tag>}
        </Flex>
      }
    >
      {config.capacity && percent !== undefined && (
        <Flex vertical gap={6} style={{ paddingBlock: token.paddingXS }}>
          <Flex justify="space-between" align="center" gap={8} wrap>
            <Typography.Text type="secondary">
              <HddOutlined style={{ marginInlineEnd: 6 }} />
              {t(config.capacity.label)}
            </Typography.Text>
            <Typography.Text type="secondary" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatMetric(String(used), 'count', language)} / {formatMetric(String(limit), 'count', language)} · {formatMetric(String(percent), 'percent', language)}
            </Typography.Text>
          </Flex>
          <Progress percent={Math.min(100, percent)} showInfo={false} strokeWidth={6} status={percent >= 100 ? 'exception' : 'normal'} />
        </Flex>
      )}
    </ContentCard>
  )
  return (
    <Flex vertical gap="middle">
      {detail?.warnings?.map((warning) => (
        <Alert key={warning} type="warning" showIcon title={t(warning)} />
      ))}
      <div className="monitor-overview" style={overviewGrid}>
        {config.overview.map((metric) => (
          <ContentCard level="panel" key={`${metric.key}:${metric.source ?? 'value'}`} styles={{ body: { padding: token.padding } }}>
            {statistic(metric, true)}
          </ContentCard>
        ))}
      </div>
      <Tabs
        className="card-tabs"
        tabBarGutter={token.marginXS}
        styles={{ header: { margin: 0, marginBlockEnd: token.marginSM }, item: { ...cardDockStyles(token).glassControl, height: token.controlHeight, padding: `0 ${token.paddingSM}px` } }}
        defaultActiveKey="activity"
        items={[
          {
            key: 'activity',
            label: t('活动状态'),
            children: (
              <Flex vertical gap="middle" style={{ paddingTop: 2 }}>
                {config.notice && <Typography.Text type="secondary">{t(config.notice)}</Typography.Text>}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 440px), 1fr))', gap: token.marginMD }}>
                  {config.charts.map((chart) => (
                    <TrendChart key={chart.key} title={chart.title} series={chart.series} history={samples} />
                  ))}
                </div>
                {overview}
                <Typography.Text type="secondary">{t('趋势仅记录本页打开后的采样；可开启自动刷新连续观察。')}</Typography.Text>
                <div className="database-monitor-metrics" style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: token.marginMD }}>
                  {config.activity.map((metric) => (
                    <ContentCard level="panel" key={`${metric.key}:${metric.source ?? 'value'}`} style={{ minWidth: 0 }}>
                      {statistic(metric)}
                    </ContentCard>
                  ))}
                </div>
              </Flex>
            )
          },
          {
            key: 'info',
            label: t('状态信息'),
            children: (
              <Flex vertical gap="middle">
                {config.notice && <Typography.Text type="secondary">{t(config.notice)}</Typography.Text>}
                <div style={{ columnCount: screens.xl ? 2 : 1, columnGap: token.marginMD }}>
                  {sections.map((section) => (
                    <ContentCard
                      level="panel"
                      key={section.key}
                      title={t(config.sectionLabels[section.key] ?? section.key)}
                      style={{ minWidth: 0, breakInside: 'avoid', marginBottom: token.marginMD }}
                    >
                      <Descriptions
                        column={1}
                        items={section.fields.map(({ key, value: raw }) => ({
                          key,
                          label: <span title={key}>{t(config.fields[key]?.label ?? key)}</span>,
                          children: <Typography.Text style={{ overflowWrap: 'anywhere' }}>{formatField(key, raw)}</Typography.Text>
                        }))}
                      />
                    </ContentCard>
                  ))}
                </div>
                {!sections.length && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('服务端未返回此项统计')} />}
              </Flex>
            )
          }
        ]}
      />
    </Flex>
  )
}
