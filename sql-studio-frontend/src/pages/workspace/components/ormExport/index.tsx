import { Alert, Form, Input, Modal, Progress, Select, theme, Typography } from 'antd'

import ErrorNotice from '@/components/errorNotice'
import { scrollingModalBodyStyle } from '@/constant/appearance'
import { useTranslation } from '@/hooks/useTranslation'

import type { useOrmExport } from '../../hooks/useOrmExport'
import { validOrmName } from '../../utils/ormExport'
import type { OrmFormat, OrmOptions } from '../../utils/ormExport'

export default function OrmExport({ model }: { model: ReturnType<typeof useOrmExport> }) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const [form] = Form.useForm<OrmOptions>()
  const format = Form.useWatch('format', form) ?? 'mybatis'
  const current = model.formats[format]
  const busy = model.progress !== undefined

  return (
    <Modal
      title={t('导出 ORM 代码')}
      open={model.active}
      width={560}
      styles={{ body: scrollingModalBodyStyle }}
      destroyOnHidden
      onCancel={() => model.cancel()}
      onOk={model.completed ? () => model.cancel() : () => form.submit()}
      okText={t(model.completed ? '完成' : '生成 ZIP')}
      okButtonProps={{ type: 'primary', disabled: busy }}
      cancelText={t(busy ? '取消导出' : '取消')}
      cancelButtonProps={{ style: model.completed ? { display: 'none' } : undefined }}
      mask={{ closable: !busy }}
      closable={!busy}
      keyboard={!busy}
    >
      <Typography.Paragraph style={{ overflowWrap: 'anywhere' }}>{model.scope}</Typography.Paragraph>
      {!model.completed && (
        <Form<OrmOptions>
          form={form}
          preserve={false}
          layout="horizontal"
          labelWrap
          labelCol={{ style: { width: '9em' } }}
          wrapperCol={{ style: { minWidth: 0, flex: '1 1 0' } }}
          disabled={busy}
          initialValues={{ format: 'mybatis', packageName: model.formats.mybatis.defaultName }}
          onFinish={(options) => void model.start(options)}
        >
          <Form.Item name="format" label={t('ORM 框架')} rules={[{ required: true }]}>
            <Select<OrmFormat>
              placeholder={t('选择 ORM 框架')}
              options={Object.entries(model.formats).map(([value, { label }]) => ({ value: value as OrmFormat, label }))}
              onChange={(value) => form.setFieldValue('packageName', model.formats[value].defaultName)}
            />
          </Form.Item>
          <Form.Item
            name="packageName"
            label={t(current.nameLabel)}
            rules={[
              {
                validator: (_, value: string) =>
                  validOrmName({ format, packageName: value?.trim() ?? '' }) && value === value.trim() ? Promise.resolve() : Promise.reject(new Error(t('请输入有效的包名或命名空间')))
              }
            ]}
            extra={t('根据表结构生成源码，不包含数据或连接凭据。')}
          >
            <Input placeholder={current.defaultName} />
          </Form.Item>
        </Form>
      )}
      {busy && <Progress percent={model.progress} />}
      {model.completed && <Alert showIcon type="success" title={model.completed.message} description={t('已生成 {count} 张表的 ORM 源码', { count: model.completed.count })} />}
      <ErrorNotice error={model.error} />
      {model.skipped.length > 0 && (
        <details style={{ marginBlockStart: token.marginSM }}>
          <summary>{t('已跳过 {count} 张表', { count: model.skipped.length })}</summary>
          <ul style={{ maxHeight: 160, overflow: 'auto', overflowWrap: 'anywhere' }}>
            {model.skipped.map(({ table, reason }, index) => (
              <li key={index}>
                {table} · {reason}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Modal>
  )
}
