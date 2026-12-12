import { EyeOutlined, ReloadOutlined, SaveOutlined } from '@ant-design/icons'
import CodeMirror from '@uiw/react-codemirror'
import { Alert, Button, Flex, Form, Input, Modal, theme } from 'antd'
import { useMemo, useState } from 'react'

import ContentLoading from '@/components/contentLoading'
import ErrorNotice from '@/components/errorNotice'
import { horizontalForm, scrollingModalBodyStyle } from '@/constant/appearance'
import { getDatabaseAdapter } from '@/databases'
import { useTranslation } from '@/hooks/useTranslation'
import type { ThemeMode } from '@/typings/theme'

import { workspaceCardSections, workspaceContentInsetStyle } from '../../constant/layout'
import { useViewDesigner } from '../../hooks/useViewDesigner'
import type { ViewDesignerOptions } from '../../hooks/useViewDesigner'
import { sqlEditorAppearance } from '../../utils/editorAppearance'
import SQLPreview from '../sqlPreview'
import ToolbarButton from '../toolbarButton'

export default function ViewDesigner({ themeMode, ...options }: ViewDesignerOptions & { themeMode: ThemeMode }) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { page, engine, available, blocked } = options
  const model = useViewDesigner(options)
  const [confirmation, setConfirmation] = useState<ReturnType<typeof model.save>>()
  const label = t('视图查询')
  const extensions = useMemo(
    () => [getDatabaseAdapter(engine).completion({ database: page.database, namespace: page.schema, table: '', schema: {} }), sqlEditorAppearance],
    [engine, page.database, page.schema]
  )
  return (
    <Flex vertical gap={token.marginXS} style={{ ...workspaceCardSections(token).body, flex: 1, minHeight: 0, overflow: 'auto' }} aria-label={t('视图设计工作区')}>
      <Flex gap={token.marginXXS} wrap>
        <Button type="primary" icon={<SaveOutlined />} loading={model.saving} disabled={!model.canSave} onClick={() => setConfirmation(model.save())}>
          {t('保存')}
        </Button>
        <ToolbarButton icon={<EyeOutlined />} label={t('预览 SQL')} onClick={model.preview} disabled={model.readOnly} />
        {!model.creating && <ToolbarButton icon={<ReloadOutlined />} label={t('重新加载')} onClick={model.reload} disabled={blocked || !available || model.saving} />}
      </Flex>
      {!available && <Alert type="warning" showIcon title={t('连接未打开，请重新打开连接后保存。')} />}
      {!confirmation && <ErrorNotice error={model.error} />}
      {model.loading ? (
        <ContentLoading label={t('正在加载视图定义…')} />
      ) : model.unsupportedDDL ? (
        <>
          <Alert type="info" showIcon title={t('当前视图定义仅支持查看')} />
          <SQLPreview sql={model.unsupportedDDL} themeMode={themeMode} databaseType={engine} />
        </>
      ) : (
        <Form {...horizontalForm()}>
          {model.creating && (
            <Form.Item label={t('视图名称')} required htmlFor={'view-name-' + page.id}>
              <Input id={'view-name-' + page.id} placeholder={t('请输入视图名称')} value={model.name} disabled={model.readOnly} onChange={(event) => model.updateName(event.target.value)} />
            </Form.Item>
          )}
          <Form.Item label={label} required>
            <div className="sql-editor" style={{ ...workspaceContentInsetStyle(token), height: 260 }}>
              <CodeMirror
                value={model.query}
                onChange={model.updateQuery}
                theme={themeMode}
                extensions={extensions}
                height="100%"
                style={{ height: '100%' }}
                editable={!model.readOnly}
                readOnly={model.readOnly}
                aria-label={label}
                placeholder="SELECT …"
                basicSetup={{ foldGutter: false }}
                indentWithTab={false}
              />
            </div>
          </Form.Item>
        </Form>
      )}
      {model.previewSQL && <SQLPreview sql={model.previewSQL} themeMode={themeMode} databaseType={engine} />}
      <Modal
        open={Boolean(confirmation)}
        title={t('保存视图定义')}
        width={720}
        styles={{ body: scrollingModalBodyStyle }}
        destroyOnHidden
        keyboard={!model.saving}
        closable={!model.saving}
        mask={{ closable: !model.saving }}
        okText={t('保存')}
        cancelText={t('取消')}
        okButtonProps={{ type: 'primary', disabled: !model.canSave }}
        cancelButtonProps={{ disabled: model.saving }}
        confirmLoading={model.saving}
        onCancel={() => {
          if (!model.saving) setConfirmation(undefined)
        }}
        onOk={async () => {
          if (model.canSave && (await confirmation?.submit())) setConfirmation(undefined)
        }}
      >
        <ErrorNotice error={model.error} style={{ marginBottom: token.marginSM }} />
        {confirmation && <SQLPreview sql={confirmation.sql} themeMode={themeMode} databaseType={engine} />}
      </Modal>
    </Flex>
  )
}
