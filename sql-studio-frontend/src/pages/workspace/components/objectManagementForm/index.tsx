import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import { Alert, Checkbox, Form, Input, Select, theme } from 'antd'
import type { TableColumnsType } from 'antd'
import type { ReactNode } from 'react'

import AutoComplete from '@/components/autoComplete'
import DeleteConfirmation from '@/components/deleteConfirmation'
import ErrorNotice from '@/components/errorNotice'
import { ResizableTable } from '@/components/resizableTable'
import { horizontalForm } from '@/constant/appearance'
import { cardDockStyles } from '@/constant/theme'
import { getDatabaseAdapter } from '@/databases'
import { splitFieldType, supportsTypeParameter } from '@/databases/tableDefinition'
import { ObjectAction } from '@/databases/typings/objectManagement'
import type { FieldControl } from '@/databases/typings/objectManagement'
import { useTranslation } from '@/hooks/useTranslation'
import type { ThemeMode } from '@/typings/theme'

import type { useObjectManagement } from '../../hooks/useObjectManagement'
import SQLPreview from '../sqlPreview'
import TemporalInput from '../temporalInput'
import ToolbarButton from '../toolbarButton'
import './index.scss'

type FormManager = Pick<
  ReturnType<typeof useObjectManagement>,
  | 'dialog'
  | 'form'
  | 'loading'
  | 'saving'
  | 'ready'
  | 'error'
  | 'pageError'
  | 'collations'
  | 'original'
  | 'previewSQL'
  | 'fieldTypes'
  | 'defaultField'
  | 'invalidatePreview'
  | 'databaseDefinition'
  | 'schemas'
>
type Props = { manager: FormManager; themeMode: ThemeMode; showErrors?: boolean }
type FormField = { name: number; key: number }
export default function ObjectManagementForm({ manager, themeMode, showErrors = true }: Props) {
  const { t } = useTranslation()
  const { token } = theme.useToken()

  const { dialog, form, loading, saving, ready, error, collations, original, previewSQL } = manager
  const action = dialog?.action
  const engine = dialog ? getDatabaseAdapter(dialog.connection.type, dialog.connection.greptimeProtocol) : undefined
  const tableDesign = engine?.tableDesign
  const typeOptions = new Map(manager.fieldTypes.map((entry) => [entry.type, entry]))
  const databaseForm = action === ObjectAction.CreateDatabase || action === ObjectAction.EditDatabase
  const editDatabaseProperties = action === ObjectAction.EditDatabase && Boolean(engine?.objects || engine?.databaseEditor)
  const maxNameLength = engine?.simpleObjects?.maxNameLength ?? 64
  const tableForm = action === ObjectAction.CreateTable || action === ObjectAction.EditTable
  const fieldOptionLabels = { nullable: t('允许 NULL'), primary: t('主键'), autoIncrement: t('自增'), timeIndex: t('时间索引') }
  const fieldFlags = ['nullable', 'primary', tableDesign?.timeIndex ? 'timeIndex' : 'autoIncrement'] as const
  const destructive = action === ObjectAction.DropDatabase || action === ObjectAction.DropSchema || action === ObjectAction.DropTable || action === ObjectAction.TruncateTable
  const schemaForm = action === ObjectAction.CreateSchema || action === ObjectAction.RenameSchema || action === ObjectAction.DropSchema
  const charset = Form.useWatch('charset', form)
  const targetName = (schemaForm ? dialog?.target.schema : dialog?.target.table || dialog?.target.database) || ''
  const DatabasePropertiesForm = databaseForm ? engine?.databaseEditor?.Form : undefined
  return (
    <>
      {showErrors && <ErrorNotice errors={[error, manager.pageError]} style={{ marginBottom: token.marginSM }} />}
      {destructive && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: token.margin }}
          description={action === ObjectAction.DropDatabase || action === ObjectAction.DropTable ? t('删除成功后会关闭关联标签页。') : undefined}
          title={
            action === ObjectAction.TruncateTable
              ? t('清空表会删除所有数据，保留表结构。此操作不可撤销。')
              : action === ObjectAction.DropSchema
                ? t('仅允许删除空 Schema；包含对象时数据库会拒绝删除。')
                : action === ObjectAction.DropDatabase
                  ? t('将删除整个数据库及其中的表和数据。此操作不可撤销。')
                  : dialog?.target.view
                    ? t('将删除此视图定义，不会删除基础表数据。此操作不可撤销。')
                    : t('将删除此对象及其数据。此操作不可撤销。')
          }
        />
      )}
      {tableForm && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: token.marginSM }}
          title={
            tableDesign
              ? t('保存会修改表结构；删除字段可能导致数据丢失。灰色属性由当前引擎保留，依赖和类型转换由数据库校验。')
              : t('保存会直接修改数据库结构；删除字段可能丢失该字段的数据。其他已有索引保留，特殊字段只读。')
          }
        />
      )}
      <Form form={form} {...horizontalForm()} disabled={loading || saving || !ready} onValuesChange={manager.invalidatePreview}>
        {destructive ? (
          <Form.Item
            name="confirmation"
            validateFirst
            label={t('确认名称')}
            extra={
              <span style={{ display: 'inline-flex', alignItems: 'baseline', flexWrap: 'wrap', gap: token.marginXXS }}>
                <span style={{ userSelect: 'none' }}>{t('输入以下名称以确认')}</span>
                <span style={{ userSelect: 'all', overflowWrap: 'anywhere', whiteSpace: 'break-spaces' }}>{targetName}</span>
              </span>
            }
            rules={[{ required: true, message: t('请输入对象名称') }, { validator: (_, value) => (value === targetName ? Promise.resolve() : Promise.reject(new Error(t('对象名称不匹配')))) }]}
          >
            <Input autoComplete="off" placeholder={targetName} />
          </Form.Item>
        ) : (
          <Form.Item
            name="name"
            hidden={action === ObjectAction.EditTable}
            label={schemaForm ? t('Schema 名称') : databaseForm ? t('数据库名称') : t('表名称')}
            required={editDatabaseProperties ? false : undefined}
            rules={[
              { required: true, whitespace: true, message: t('请输入名称') },
              { max: maxNameLength, message: t('名称最多 {value1} 个字符', { value1: maxNameLength }) }
            ]}
          >
            <Input
              disabled={loading || saving || !ready || editDatabaseProperties || action === ObjectAction.EditTable}
              autoComplete="off"
              placeholder={schemaForm ? t('请输入 Schema 名称') : databaseForm ? t('请输入数据库名称') : t('请输入表名称')}
            />
          </Form.Item>
        )}
        {DatabasePropertiesForm && <DatabasePropertiesForm creating={action === ObjectAction.CreateDatabase} definition={manager.databaseDefinition} />}
        {databaseForm && engine?.objects && (
          <>
            <Form.Item name="charset" label={t('字符集')} rules={[{ required: true }]}>
              <Select
                placeholder={t('请选择字符集')}
                showSearch
                options={Array.from(new Set(collations.map((value) => value.charset))).map((value) => ({ value, label: value }))}
                onChange={(value) => {
                  const next = collations.find((item) => item.charset === value && item.default) || collations.find((item) => item.charset === value)
                  form.setFieldValue('collation', next?.name)
                }}
              />
            </Form.Item>
            <Form.Item
              name="collation"
              label={t('排序规则')}
              rules={[{ required: true }]}
              extra={action === ObjectAction.EditDatabase ? t('修改库默认字符集和排序规则，不转换已有表的数据或字段。') : undefined}
            >
              <Select placeholder={t('请选择排序规则')} showSearch options={collations.filter((value) => value.charset === charset).map((value) => ({ value: value.name, label: value.name }))} />
            </Form.Item>
          </>
        )}
        {tableForm && manager.schemas.length > 0 && (
          <Form.Item name="schema" label="Schema" rules={[{ required: true, message: t('请选择可用的 Schema') }]}>
            <Select placeholder={t('选择 Schema')} options={manager.schemas.map((value) => ({ value }))} />
          </Form.Item>
        )}
        {tableForm && (
          <Form.List name="fields">
            {(fields, { add, remove }) => {
              const source = (row: FormField) => {
                const key = form.getFieldValue(['fields', row.name, 'originalName'])
                return original.find((value) => value.originalName === key)
              }
              const locked = (row: FormField) => loading || saving || !ready || Boolean(source(row)?.locked)
              const disabled = (row: FormField, control: FieldControl) => locked(row) || tableDesign?.canEditField?.(control, source(row), action === ObjectAction.CreateTable) === false
              const setTypeParameters = (row: FormField, type?: { length?: string; scale?: string }) => {
                form.setFieldValue(['fields', row.name, 'length'], type?.length ?? '')
                form.setFieldValue(['fields', row.name, 'scale'], type?.scale ?? '')
              }
              const item = (row: FormField, key: string, child: ReactNode, required = false) => (
                <Form.Item name={[row.name, key]} style={{ margin: 0 }} rules={required ? [{ required: true, whitespace: true, message: t('必填') }] : undefined}>
                  {child}
                </Form.Item>
              )
              const columns: TableColumnsType<FormField> = [
                {
                  title: t('字段名'),
                  width: 160,
                  render: (_, row) => (
                    <>
                      {item(row, 'name', <Input placeholder={t('请输入字段名')} disabled={disabled(row, 'name')} />, true)}
                      <Form.Item hidden name={[row.name, 'originalName']}>
                        <Input />
                      </Form.Item>
                      <Form.Item hidden name={[row.name, 'extra']}>
                        <Input />
                      </Form.Item>
                    </>
                  )
                },
                {
                  title: t('类型'),
                  width: 180,
                  render: (_, row) =>
                    item(
                      row,
                      'type',
                      <AutoComplete
                        placeholder={t('选择或输入字段类型')}
                        disabled={disabled(row, 'type')}
                        options={[...typeOptions.keys()].map((value) => ({ value }))}
                        onChange={() => setTypeParameters(row)}
                        onSelect={(value) => setTypeParameters(row, typeOptions.get(value))}
                        onBlur={() => {
                          const path: ['fields', number, 'type'] = ['fields', row.name, 'type']
                          const value = form.getFieldValue(path) ?? ''
                          const parsed = splitFieldType(value)
                          if (parsed.type !== value) {
                            form.setFieldValue(path, parsed.type)
                            setTypeParameters(row, parsed)
                          }
                        }}
                      />,
                      true
                    )
                },
                ...(
                  [
                    { key: 'length', label: t('长度 / 精度'), placeholder: t('长度或精度'), width: 110 },
                    { key: 'scale', label: t('小数位'), placeholder: t('小数位'), width: 84 }
                  ] as const
                ).map(({ key, label, placeholder, width }) => ({
                  title: label,
                  width,
                  render: (_: unknown, row: FormField) => (
                    <Form.Item noStyle shouldUpdate={(before, after) => before.fields?.[row.name]?.type !== after.fields?.[row.name]?.type}>
                      {() =>
                        item(
                          row,
                          key,
                          <Input
                            aria-label={label}
                            placeholder={placeholder}
                            disabled={disabled(row, 'type') || !(tableDesign?.supportsParameter ?? supportsTypeParameter)(form.getFieldValue(['fields', row.name, 'type']) ?? '', key)}
                          />
                        )
                      }
                    </Form.Item>
                  )
                })),
                ...fieldFlags.map((key) => ({
                  title: fieldOptionLabels[key],
                  width: 85,
                  render: (_: unknown, row: FormField) => (
                    <Form.Item name={[row.name, key]} valuePropName="checked" style={{ margin: 0 }}>
                      <Checkbox
                        aria-label={fieldOptionLabels[key]}
                        disabled={disabled(row, key)}
                        onChange={(event) => {
                          if (event.target.checked && (key === 'primary' || key === 'autoIncrement' || key === 'timeIndex')) form.setFieldValue(['fields', row.name, 'nullable'], false)
                          if (event.target.checked && key === 'autoIncrement') {
                            if (tableDesign?.autoIncrementRequiresPrimary !== false) form.setFieldValue(['fields', row.name, 'primary'], true)
                            form.setFieldValue(['fields', row.name, 'defaultMode'], 'none')
                          }
                          if (event.target.checked && key === 'timeIndex' && action === ObjectAction.CreateTable) {
                            for (const other of fields) if (other.name !== row.name) form.setFieldValue(['fields', other.name, 'timeIndex'], false)
                            form.setFieldValue(['fields', row.name, 'primary'], false)
                          }
                          if (event.target.checked && key === 'primary' && tableDesign?.timeIndex) form.setFieldValue(['fields', row.name, 'timeIndex'], false)
                          if (event.target.checked && (key === 'primary' || key === 'timeIndex') && form.getFieldValue(['fields', row.name, 'defaultMode']) === 'null')
                            form.setFieldValue(['fields', row.name, 'defaultMode'], 'none')
                        }}
                      />
                    </Form.Item>
                  )
                })),
                {
                  title: t('默认值类型'),
                  width: 120,
                  render: (_, row) =>
                    item(
                      row,
                      'defaultMode',
                      <Select
                        placeholder={t('请选择默认值类型')}
                        disabled={disabled(row, 'defaultMode')}
                        options={[
                          { value: 'none', label: t('无默认值') },
                          { value: 'null', label: 'NULL' },
                          { value: 'literal', label: t('常量') },
                          { value: 'expression', label: tableDesign ? t('表达式') : t('时间表达式') }
                        ]}
                      />
                    )
                },
                {
                  title: t('默认值'),
                  width: 200,
                  render: (_, row) => (
                    <Form.Item noStyle shouldUpdate>
                      {() =>
                        item(
                          row,
                          'defaultValue',
                          <TemporalInput
                            placeholder={t('请输入默认值')}
                            disabled={disabled(row, 'defaultValue') || !['literal', 'expression'].includes(form.getFieldValue(['fields', row.name, 'defaultMode']))}
                            label={t('字段默认值')}
                            fieldType={form.getFieldValue(['fields', row.name, 'defaultMode']) === 'literal' ? form.getFieldValue(['fields', row.name, 'type']) : ''}
                          />
                        )
                      }
                    </Form.Item>
                  )
                },
                {
                  title: t('注释'),
                  width: 160,
                  render: (_, row) => item(row, 'comment', <Input placeholder={t('请输入注释（可选）')} disabled={disabled(row, 'comment')} />)
                },
                {
                  title: '',
                  width: 48,
                  fixed: 'right',
                  render: (_, row) => (
                    <DeleteConfirmation
                      title={t('删除这个字段？')}
                      disabled={disabled(row, 'remove')}
                      onConfirm={() => {
                        if (!disabled(row, 'remove')) remove(row.name)
                      }}
                    >
                      <ToolbarButton label={t('删除字段')} danger icon={<DeleteOutlined />} disabled={disabled(row, 'remove')} />
                    </DeleteConfirmation>
                  )
                }
              ]
              return (
                <>
                  <ResizableTable
                    className="table-designer-fields"
                    classNames={{ body: { row: 'designer-field-row', cell: 'designer-field-cell' } }}
                    rowKey="key"
                    dataSource={fields}
                    columns={columns}
                    pagination={false}
                    scroll={{ x: columns.reduce((width, column) => width + Number(column.width), 0) }}
                    styles={{ root: cardDockStyles(token).inset }}
                  />
                  <ToolbarButton label={t('添加字段')} icon={<PlusOutlined />} style={{ marginTop: token.marginSM }} onClick={() => add(manager.defaultField())} />
                </>
              )
            }}
          </Form.List>
        )}
      </Form>
      {previewSQL && (
        <div style={{ marginTop: token.margin }}>
          <SQLPreview compact sql={previewSQL} themeMode={themeMode} databaseType={dialog?.connection.type} />
        </div>
      )}
    </>
  )
}
