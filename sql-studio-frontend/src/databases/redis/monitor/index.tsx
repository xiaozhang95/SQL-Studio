import { Flex, Grid, Progress, Statistic, Tabs, Tag, theme, Typography } from 'antd'

import ContentCard from '@/components/contentCard'
import TrendChart from '@/components/monitorTrendChart'
import { overviewGrid } from '@/constant/monitor'
import { cardDockStyles } from '@/constant/theme'
import { redisModeLabel } from '@/databases/redis'
import type { DatabaseMonitorPanelProps } from '@/databases/typings'
import { useTranslation } from '@/hooks/useTranslation'
import { formatMetric, metricValue } from '@/utils/monitorMetrics'

import StatusInfo from './components/statusInfo'
import { activityMetrics, overviewMetrics, trendCharts } from './constant'

export default function RedisMonitor({ snapshot, history }: DatabaseMonitorPanelProps) {
  const { t, language } = useTranslation()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const columns = screens.xl ? 4 : 2
  const detail = snapshot.redis
  const used = Number(metricValue(snapshot, 'redis_memory_bytes'))
  const maximum = Number(metricValue(snapshot, 'redis_memory_max_bytes'))
  const memoryPercent = Number.isFinite(used) && Number.isFinite(maximum) && maximum > 0 ? (used / maximum) * 100 : undefined
  const overview = (
    <ContentCard
      level="panel"
      styles={{ body: { paddingBlock: 0, paddingInline: token.padding } }}
      title={t(detail?.node ? '主节点概览' : '实例概览')}
      extra={
        <Flex gap="small" wrap>
          {detail?.version && <Tag>{`v${detail.version}`}</Tag>}
          {detail?.mode && <Tag>{t(redisModeLabel(detail.mode))}</Tag>}
          {detail?.node && <Tag title={t('采样主节点')}>{detail.node}</Tag>}
          {detail?.role && <Tag>{detail.role}</Tag>}
        </Flex>
      }
    >
      {memoryPercent !== undefined && (
        <Flex vertical gap="small" style={{ paddingBlock: token.paddingXS }}>
          <Typography.Text type="secondary">
            {t('内存上限使用率')}: {formatMetric(String(memoryPercent), 'percent', language)} · {t('内存上限')}: {formatMetric(String(maximum), 'bytes', language)}
          </Typography.Text>
          <Progress percent={Math.min(100, memoryPercent)} showInfo={false} status={memoryPercent >= 100 ? 'exception' : 'normal'} />
        </Flex>
      )}
    </ContentCard>
  )
  const activity = (
    <Flex vertical gap="middle">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 440px), 1fr))', gap: token.marginMD }}>
        {trendCharts.map((chart) => (
          <TrendChart key={chart.key} title={chart.title} series={chart.series} history={history} />
        ))}
      </div>
      {overview}
      <Typography.Text type="secondary">{t('趋势仅记录本页打开后的采样；可开启自动刷新连续观察。')}</Typography.Text>
      <div className="database-monitor-metrics" style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: token.marginMD }}>
        {activityMetrics.map((metric) => (
          <ContentCard level="panel" key={metric.key} style={{ minWidth: 0 }}>
            <Statistic
              title={t(metric.label)}
              value={metricValue(snapshot, metric.key) ?? '—'}
              formatter={() => formatMetric(metricValue(snapshot, metric.key), metric.format, language)}
              style={{ overflowWrap: 'anywhere' }}
            />
          </ContentCard>
        ))}
      </div>
    </Flex>
  )
  return (
    <Flex vertical gap="middle">
      <div className="monitor-overview" style={overviewGrid}>
        {overviewMetrics.map((metric) => (
          <ContentCard level="panel" key={metric.key} styles={{ body: { padding: token.padding } }}>
            <Statistic
              title={t(metric.label)}
              value={metricValue(snapshot, metric.key) ?? '—'}
              formatter={() => formatMetric(metricValue(snapshot, metric.key), metric.format, language)}
              style={{ minWidth: 0, overflowWrap: 'anywhere' }}
            />
          </ContentCard>
        ))}
      </div>
      <Tabs
        className="card-tabs"
        tabBarGutter={token.marginXS}
        styles={{ header: { margin: 0, marginBlockEnd: token.marginSM }, item: { ...cardDockStyles(token).glassControl, height: token.controlHeight, padding: `0 ${token.paddingSM}px` } }}
        defaultActiveKey="activity"
        items={[
          { key: 'activity', label: t('活动状态'), children: activity },
          { key: 'info', label: t('状态信息'), children: <StatusInfo detail={detail} /> }
        ]}
      />
    </Flex>
  )
}
