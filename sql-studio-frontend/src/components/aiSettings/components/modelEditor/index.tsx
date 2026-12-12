import { KeyOutlined, ReloadOutlined } from '@ant-design/icons'
import { Button, Flex, Form, Input, Modal, Select, Typography } from 'antd'

import { aiProviders } from '@/ai'
import type { AIProviderType } from '@/ai/typings'
import ErrorNotice from '@/components/errorNotice'
import { formModalRootClassName, horizontalForm, scrollingModalBodyStyle } from '@/constant/appearance'
import { useTranslation } from '@/hooks/useTranslation'

import AIProviderIcon from '../../../aiProviderIcon'
import type { useModelEditor } from '../../hooks/useModelEditor'

export default function ModelEditor({ editor }: { editor: ReturnType<typeof useModelEditor> }) {
  const { t } = useTranslation()

  const { draft } = editor
  const modelError = draft?.modelsError ? t(draft.modelsError) : editor.duplicate ? t('该供应商的此模型已添加') : ''
  return (
    <Modal
      rootClassName={formModalRootClassName}
      styles={{ body: scrollingModalBodyStyle }}
      title={editor.editing ? t('编辑模型') : t('添加模型')}
      open={Boolean(draft)}
      onCancel={editor.close}
      onOk={editor.commit}
      okText={editor.editing ? t('应用') : t('添加')}
      okButtonProps={{ disabled: !editor.canCommit }}
      destroyOnHidden
    >
      {draft && (
        <>
          <ErrorNotice error={editor.error} style={{ marginBottom: 'var(--ant-margin)' }} />
          <Form {...horizontalForm('96px')}>
            <Form.Item label={t('供应商')} required>
              <Select<AIProviderType>
                aria-label={t('模型供应商')}
                value={draft.provider}
                placeholder={t('请选择供应商')}
                onChange={editor.changeProvider}
                options={aiProviders.map((provider) => ({
                  value: provider.value,
                  label: (
                    <Flex component="span" align="center" gap="small">
                      <AIProviderIcon provider={provider.value} badge="compact" />
                      {provider.label}
                    </Flex>
                  )
                }))}
              />
            </Form.Item>
            <Form.Item label="API Key" required={!draft.configured}>
              <Input.Password
                aria-label="API Key"
                prefix={<KeyOutlined />}
                autoComplete="new-password"
                value={draft.apiKey}
                disabled={!draft.provider}
                placeholder={draft.configured ? t('已保存，留空保留') : t('请输入 API Key')}
                onChange={(event) => editor.changeKey(event.target.value)}
              />
            </Form.Item>
            <Form.Item
              label={t('模型')}
              required
              validateStatus={modelError ? 'error' : undefined}
              extra={
                modelError ? (
                  <Typography.Text type="danger" role="alert" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {modelError}
                  </Typography.Text>
                ) : undefined
              }
            >
              <Flex align="center" gap="var(--ant-margin-xxs)">
                <Select<string>
                  aria-label={t('模型名称')}
                  value={draft.model || undefined}
                  placeholder={t('加载并选择模型')}
                  loading={draft.modelsLoading}
                  disabled={draft.modelsLoading || !draft.models.length}
                  onChange={editor.changeModel}
                  style={{ flex: 1, minWidth: 0 }}
                  options={draft.models.map((model) => ({
                    value: model.id,
                    label: editor.usedModels.includes(model.id) ? t('{value1}（已添加）', { value1: model.name }) : model.name,
                    disabled: editor.usedModels.includes(model.id)
                  }))}
                />
                <Button
                  variant="filled"
                  style={{ flex: 'none' }}
                  icon={<ReloadOutlined />}
                  aria-label={t('刷新模型列表')}
                  loading={draft.modelsLoading}
                  disabled={!draft.provider || (!draft.configured && !draft.apiKey.trim())}
                  onClick={() => void editor.refreshModels()}
                />
              </Flex>
            </Form.Item>
          </Form>
        </>
      )}
    </Modal>
  )
}
