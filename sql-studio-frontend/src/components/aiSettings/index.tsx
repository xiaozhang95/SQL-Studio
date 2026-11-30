import { CheckCircleOutlined, CloseCircleOutlined, DeleteOutlined, EditOutlined, LinkOutlined, PlusOutlined } from '@ant-design/icons'
import { Button, Empty, Flex, Radio, Spin, theme, Tooltip, Typography } from 'antd'
import { useId } from 'react'

import { maxAIConfigurations } from '@/ai/typings'
import DeleteConfirmation from '@/components/deleteConfirmation'
import { cardRadioIconStyle } from '@/constant/appearance'
import { cardDockStyles } from '@/constant/theme'
import type { useAISettings } from '@/hooks/useAISettings'
import { useTranslation } from '@/hooks/useTranslation'

import AIProviderIcon from '../aiProviderIcon'
import ModelEditor from './components/modelEditor'
import { useModelEditor } from './hooks/useModelEditor'

interface Props {
  model: ReturnType<typeof useAISettings>
  disabled: boolean
}

export default function AISettings({ model, disabled }: Props) {
  const { t } = useTranslation()

  const { token } = theme.useToken()
  const { detail, selectedDetail } = cardDockStyles(token)
  const editor = useModelEditor(model.entries, model.upsertEntry)
  const modelGroupName = useId()
  const locked = disabled || !model.ready || model.loading || model.busy
  return (
    <Flex vertical>
      <Typography.Text strong style={{ display: 'block', marginBottom: 9 }}>
        {t('已添加模型')}
      </Typography.Text>
      <Spin spinning={model.loading}>
        <Flex vertical gap="small" role="list" aria-label={t('已添加模型')}>
          {model.entries.map((entry) => {
            const isDefault = model.activeId === entry.id
            const test = model.connectionTests[entry.id]
            const testStatus = t(test?.loading ? '正在测试连接…' : (test?.message ?? ''))
            const testLabel = t('测试连接 {value1}', { value1: entry.modelName })
            return (
              <Flex
                key={entry.id}
                role="listitem"
                align="stretch"
                className={isDefault ? 'settings-option-card settings-selected-card' : 'settings-option-card'}
                style={isDefault ? selectedDetail : detail}
              >
                <Radio
                  name={modelGroupName}
                  checked={isDefault}
                  disabled={locked}
                  aria-label={t('默认模型 {value1}', { value1: entry.modelName })}
                  onChange={() => model.selectActive(entry.id)}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    margin: 0,
                    padding: token.paddingSM,
                    borderRadius: detail.borderRadius,
                    color: isDefault ? 'inherit' : undefined,
                    cursor: locked ? 'not-allowed' : 'pointer'
                  }}
                  styles={{
                    icon: cardRadioIconStyle,
                    label: { flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: token.marginXS, paddingInline: 0, cursor: 'inherit' }
                  }}
                >
                  <span
                    style={{
                      display: 'grid',
                      placeItems: 'center',
                      width: 30,
                      height: 30,
                      flex: 'none',
                      border: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
                      borderRadius: token.borderRadiusLG,
                      background: token.colorBgElevated
                    }}
                  >
                    <AIProviderIcon provider={entry.provider} size={18} />
                  </span>
                  <Flex component="span" vertical gap={1} style={{ flex: 1, minWidth: 0 }}>
                    <Typography.Text strong ellipsis={{ tooltip: entry.modelName }}>
                      {entry.modelName}
                    </Typography.Text>
                    <Typography.Text type="secondary" ellipsis={{ tooltip: entry.model }}>
                      {entry.model}
                    </Typography.Text>
                  </Flex>
                </Radio>
                <Flex align="center" gap={4} style={{ flexShrink: 0, paddingInlineEnd: token.paddingSM }}>
                  <Tooltip title={testStatus || t('测试连接')} trigger={['hover', 'focus']}>
                    <Button
                      type="text"
                      icon={test?.success === true ? <CheckCircleOutlined /> : test?.success === false ? <CloseCircleOutlined /> : <LinkOutlined />}
                      aria-label={testStatus ? `${testLabel} · ${testStatus}` : testLabel}
                      loading={test?.loading}
                      disabled={locked}
                      danger={test?.success === false}
                      style={!isDefault && test?.success === true ? { color: token.colorSuccessText } : undefined}
                      onClick={() => void model.testConnection(entry.id)}
                    />
                  </Tooltip>
                  <Tooltip title={t('编辑模型')}>
                    <Button type="text" icon={<EditOutlined />} aria-label={t('编辑模型 {value1}', { value1: entry.model })} disabled={locked} onClick={() => editor.show(entry)} />
                  </Tooltip>
                  <DeleteConfirmation
                    title={t('删除这个模型？')}
                    description={<span style={{ overflowWrap: 'anywhere' }}>{t('「{name}」将在保存设置后删除。', { name: entry.modelName })}</span>}
                    disabled={locked}
                    onConfirm={() => model.removeEntry(entry.id)}
                  >
                    <Button type="text" danger icon={<DeleteOutlined />} aria-label={t('删除模型 {value1}', { value1: entry.modelName })} title={t('删除模型')} disabled={locked} />
                  </DeleteConfirmation>
                </Flex>
              </Flex>
            )
          })}
          {!model.entries.length && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('还未添加模型')} />}
        </Flex>
      </Spin>
      <Button
        type="dashed"
        icon={<PlusOutlined />}
        disabled={locked || model.entries.length >= maxAIConfigurations}
        onClick={() => editor.show()}
        style={{ alignSelf: 'flex-start', marginTop: token.marginXS }}
      >
        {t('添加模型')}
      </Button>
      <ModelEditor editor={editor} />
    </Flex>
  )
}
