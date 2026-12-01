import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { Button, Empty, Form, Input, InputNumber, Modal, theme, Typography } from 'antd'
import { useState } from 'react'

import ContentLoading from '@/components/contentLoading'
import ErrorNotice from '@/components/errorNotice'
import { SidebarHeader, SidebarSearch } from '@/components/sidebarControls'
import { layoutDividerBorder } from '@/constant/appearance'
import { cardDockStyles } from '@/constant/theme'
import { usePageError } from '@/contexts/pageErrors'
import { useTranslation } from '@/hooks/useTranslation'
import { redisKeyLimits } from '@/services/redis'
import type { RedisKey } from '@/services/redis'
import type { ThemeMode } from '@/typings/theme'

import { redisPanelLayout } from '../../../../constant/layout'
import ToolbarButton from '../../../toolbarButton'
import { useKeyBrowser } from '../../hooks/useKeyBrowser'
import KeyDelete from '../keyDelete'
import KeyEditor from '../keyEditor'
import KeyTree from '../keyTree'

export default function KeyBrowser({ id, database, themeMode, active }: { id: string; database: number; themeMode: ThemeMode; active: boolean }) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { gap, surface } = cardDockStyles(token)
  const [deleteTarget, setDeleteTarget] = useState<RedisKey>()
  const {
    filter,
    setFilter,
    request,
    page,
    loading,
    error,
    selected,
    detail,
    detailError,
    detailLoading,
    remainingTTL,
    action,
    setAction,
    target,
    setTarget,
    value,
    setValue,
    ttl,
    setTTL,
    nameTooLong,
    valueTooLong,
    ttlInvalid,
    canSave,
    saving,
    changeError,
    lastChange,
    setChangeError,
    expandedKeys,
    setExpandedKeys,
    scan,
    stopScan,
    read,
    promptAction,
    save,
    commit
  } = useKeyBrowser(id, database, active)
  usePageError(active ? error : undefined)
  usePageError(active ? detailError : undefined)
  usePageError(active && (lastChange === 'value' || lastChange === 'ttl') ? changeError : undefined)
  const scanningMore = loading && (request.cursor !== '0' || request.continuous === true)
  const scanningBatch = scanningMore && !request.continuous
  const scanningContinuously = scanningMore && Boolean(request.continuous)
  const currentPage = page?.pattern === request.pattern ? page : undefined
  const needsRestart = currentPage?.cursor === null
  const nextCursor = currentPage?.cursor

  function requestDelete(item: RedisKey) {
    if (saving || loading) return
    setChangeError('')
    setDeleteTarget(item)
  }

  async function confirmDelete() {
    if (!deleteTarget || saving || loading) return
    if (await commit({ action: 'delete' }, deleteTarget)) setDeleteTarget(undefined)
  }

  return (
    <div style={{ display: 'flex', flex: 1, minWidth: 0, minHeight: 0, gap }}>
      <aside
        aria-label={t('键浏览')}
        style={{
          ...surface,
          overflow: 'hidden',
          display: 'flex',
          flex: 'none',
          flexDirection: 'column',
          width: redisPanelLayout.sidebarWidth,
          maxWidth: redisPanelLayout.sidebarMaxWidth,
          minHeight: 0
        }}
      >
        <SidebarHeader
          title={t('键浏览')}
          actions={
            <>
              <ToolbarButton icon={<PlusOutlined />} label={t('新增键')} disabled={saving} onClick={() => promptAction('create')} />
              <ToolbarButton icon={<ReloadOutlined />} label={t('刷新')} loading={loading} disabled={saving} onClick={() => scan(filter)} />
            </>
          }
        />
        <SidebarSearch value={filter} onChange={setFilter} placeholder={t('搜索键名')} label={t('筛选 Redis 键')} maxLength={256} disabled={saving} />
        {(needsRestart || scanningMore || (Boolean(nextCursor) && nextCursor !== '0')) && (
          <div
            style={{
              display: 'flex',
              flex: 'none',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: token.marginXXS,
              minHeight: token.controlHeight,
              paddingBlock: token.paddingXXS,
              paddingInline: token.padding,
              borderBlockEnd: layoutDividerBorder
            }}
          >
            {needsRestart && (
              <Button type="link" disabled={loading || saving} onClick={() => scan(request.pattern, '0', true)}>
                {t('重新扫描')}
              </Button>
            )}
            {nextCursor && nextCursor !== '0' && (
              <>
                <Button type="link" loading={scanningBatch} disabled={(loading && !scanningBatch) || saving} onClick={() => scan(request.pattern, nextCursor)}>
                  {t('扫描下一批')}
                </Button>
                <Button type="link" loading={scanningContinuously} disabled={(loading && !scanningContinuously) || saving} onClick={() => scan(request.pattern, nextCursor, true)}>
                  {t('连续扫描')}
                </Button>
              </>
            )}
            {scanningMore && (
              <Button type="link" onClick={stopScan}>
                {t('停止扫描')}
              </Button>
            )}
          </div>
        )}
        <div style={{ display: 'flex', flex: 1, flexDirection: 'column', minHeight: 0, paddingBlockStart: token.paddingXXS, paddingBlockEnd: token.paddingXS }}>
          {loading && !currentPage ? (
            <ContentLoading label={t('正在加载…')} />
          ) : currentPage?.keys.length ? (
            <KeyTree
              expandedKeys={expandedKeys}
              onExpand={setExpandedKeys}
              keys={currentPage.keys}
              selected={selected?.ref}
              onSelect={read}
              onRequestDelete={requestDelete}
              onCreate={() => promptAction('create')}
              onRefresh={() => scan(request.pattern)}
              disabled={loading || saving || Boolean(deleteTarget)}
            />
          ) : (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t(page?.cursor === '0' ? '没有匹配的键' : '当前扫描页没有匹配的键')} style={{ marginTop: 48 }} />
          )}
        </div>
      </aside>

      <section style={{ ...surface, display: 'flex', flex: 1, minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
        {!selected ? (
          <div style={{ display: 'grid', flex: 1, placeItems: 'center', padding: 24 }}>
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('选择一个键查看详情')} />
          </div>
        ) : detailLoading ? (
          <ContentLoading label={t('正在读取键详情…')} />
        ) : detail ? (
          <KeyEditor
            selected={selected}
            detail={detail}
            saving={saving}
            themeMode={themeMode}
            onSave={async (change) => {
              await commit(change)
            }}
            clearError={() => setChangeError('')}
            ttlMillis={remainingTTL}
            onDelete={() => requestDelete(selected)}
            onRefresh={() => read(selected, true)}
          />
        ) : (
          <div style={{ display: 'grid', flex: 1, placeItems: 'center', padding: 24 }}>
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('键详情暂不可用')} />
          </div>
        )}
      </section>

      {active && (
        <KeyDelete
          item={deleteTarget}
          saving={saving}
          disabled={loading}
          error={lastChange === 'delete' ? changeError : ''}
          onConfirm={() => void confirmDelete()}
          onCancel={() => {
            if (!saving) setDeleteTarget(undefined)
          }}
        />
      )}
      <Modal
        title={t('新增键')}
        open={active && Boolean(action)}
        onCancel={() => {
          setAction(undefined)
          setChangeError('')
        }}
        onOk={() => void save()}
        confirmLoading={saving}
        closable={!saving}
        mask={{ closable: !saving }}
        keyboard={!saving}
        cancelButtonProps={{ disabled: saving }}
        okButtonProps={{ disabled: !canSave }}
        okText={t('保存')}
      >
        <ErrorNotice error={lastChange === 'create' ? changeError : undefined} />
        {action === 'create' && (
          <Form layout="horizontal" labelWrap labelCol={{ flex: '92px' }} wrapperCol={{ flex: '1 1 0', style: { minWidth: 0 } }} disabled={saving}>
            <Form.Item label={t('键名')} htmlFor="redis-key-target" validateStatus={nameTooLong ? 'error' : undefined} help={nameTooLong ? t('键名最多 16 KiB') : undefined}>
              <Input id="redis-key-target" placeholder={t('输入键名')} maxLength={redisKeyLimits.textBytes} value={target} spellCheck={false} onChange={(event) => setTarget(event.target.value)} />
            </Form.Item>
            <Form.Item label={t('键值')} htmlFor="redis-key-value" validateStatus={valueTooLong ? 'error' : undefined} help={valueTooLong ? t('键值最多 16 KiB') : undefined}>
              <Input.TextArea
                id="redis-key-value"
                placeholder={t('输入键值，可留空')}
                maxLength={redisKeyLimits.textBytes}
                value={value}
                rows={8}
                spellCheck={false}
                onChange={(event) => setValue(event.target.value)}
              />
            </Form.Item>
            <Form.Item label="TTL" htmlFor="redis-key-ttl" validateStatus={ttlInvalid ? 'error' : undefined} help={ttlInvalid ? t('Redis TTL 秒数无效') : undefined} extra={t('填 0 设为永久有效')}>
              <InputNumber
                id="redis-key-ttl"
                placeholder={t('输入过期秒数')}
                suffix={<Typography.Text type="secondary">{t('秒')}</Typography.Text>}
                min={0}
                max={redisKeyLimits.ttlSeconds}
                precision={0}
                value={ttl}
                onChange={(next) => setTTL(next)}
                style={{ width: '100%' }}
              />
            </Form.Item>
          </Form>
        )}
      </Modal>
    </div>
  )
}
