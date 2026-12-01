import { Alert, Button, Descriptions, Modal, Progress, theme } from 'antd'
import { useEffect, useRef, useState } from 'react'

import ErrorNotice from '@/components/errorNotice'
import { scrollingModalBodyStyle } from '@/constant/appearance'
import { cardDockStyles } from '@/constant/theme'
import { useTranslation } from '@/hooks/useTranslation'

import type { useDataExport } from '../../hooks/useDataExport'

/** Compact summary, bounded log and table progress with native theme tokens. */
export default function DataExport({ model }: { model: ReturnType<typeof useDataExport> }) {
  const { t, language } = useTranslation()
  const { token } = theme.useToken()
  const { inset } = cardDockStyles(token)

  const { state, busy } = model
  const [now, setNow] = useState(() => Date.now())
  const logs = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!busy) return
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [busy])
  useEffect(() => {
    if (logs.current) logs.current.scrollTop = logs.current.scrollHeight
  }, [state?.logs])
  return (
    <Modal
      title={t('转储 SQL 文件')}
      open={Boolean(state)}
      width={760}
      styles={{ body: scrollingModalBodyStyle }}
      closable={!busy}
      mask={{ closable: !busy }}
      keyboard={!busy}
      onCancel={model.close}
      footer={
        busy ? (
          <Button danger onClick={model.cancel}>
            {t('取消导出')}
          </Button>
        ) : (
          <Button type="default" onClick={model.close}>
            {t('关闭')}
          </Button>
        )
      }
    >
      {state && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: token.margin }}>
          <Descriptions
            column={{ xs: 1, sm: 2 }}
            styles={{ label: { whiteSpace: 'nowrap' }, content: { minWidth: 0, overflowWrap: 'anywhere' } }}
            items={[
              { key: 'server', label: t('连接'), children: state.connection },
              { key: 'database', label: t('数据库'), children: <span style={{ overflowWrap: 'anywhere' }}>{state.database}</span> },
              { key: 'file', label: t('转储到'), children: <span style={{ overflowWrap: 'anywhere' }}>{state.destination}</span> },
              { key: 'mode', label: t('内容'), children: state.withData ? t('结构和数据') : t('仅结构') },
              { key: 'tables', label: t('已处理对象'), children: `${state.completed} / ${state.total}` },
              { key: 'rows', label: t('已传输记录'), children: state.rows.toLocaleString(language) },
              { key: 'bytes', label: t('已写入'), children: `${(state.bytes / 1024 / 1024).toFixed(2)} MiB` },
              { key: 'errors', label: t('错误'), children: state.error ? 1 : 0 },
              { key: 'time', label: t('时间'), children: `${(Math.max(0, (state.endedAt ?? now) - state.startedAt) / 1000).toFixed(1)}s` }
            ]}
          />
          <Alert type="info" variant="filled" showIcon title={t('导出可访问的表和视图结构；不包含例程、触发器、事件及权限。跨表不保证同一时间快照，导出期间请避免修改结构及数据。')} />
          <ErrorNotice title={t('导出失败，未保存完整文件')} error={state.error} />
          <div ref={logs} role="log" aria-label={t('导出日志')} style={{ ...inset, height: 200, overflow: 'auto', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: token.paddingSM }}>
            {state.logs.join('\n')}
          </div>
          {state.status !== 'cancelled' && <Progress percent={state.percent} status={state.status === 'error' ? 'exception' : state.status === 'completed' ? 'success' : 'active'} />}
          {busy && <span>{t('进度按已处理对象计算；记录数随传输实时更新。')}</span>}
        </div>
      )}
    </Modal>
  )
}
