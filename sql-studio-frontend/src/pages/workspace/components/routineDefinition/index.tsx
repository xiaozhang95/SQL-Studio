import { CodeOutlined, ReloadOutlined } from '@ant-design/icons'
import { Alert, Button, Flex, Table, theme, Typography } from 'antd'

import ContentLoading from '@/components/contentLoading'
import ErrorNotice from '@/components/errorNotice'
import type { DatabaseType } from '@/databases/typings'
import { useTranslation } from '@/hooks/useTranslation'
import type { DBProcedureParameter } from '@/typings/database'
import type { ThemeMode } from '@/typings/theme'

import { workspaceCardSections, workspaceContentInsetStyle } from '../../constant/layout'
import SQLPreview from '../sqlPreview'
import ToolbarButton from '../toolbarButton'

type RoutineProps = {
  available: boolean
  blocked: boolean
  engine?: DatabaseType
  themeMode: ThemeMode
  label: string
  loadingLabel: string
  hiddenDefinitionLabel: string
  definition?: { comment: string; ddl: string; parameters: DBProcedureParameter[]; returnType?: string }
  loading: boolean
  error?: string
  reload: () => void
  generateCall?: () => void
}

export default function RoutineDefinition({ available, blocked, engine, themeMode, label, loadingLabel, hiddenDefinitionLabel, definition, loading, error, reload, generateCall }: RoutineProps) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  return (
    <Flex vertical gap={token.marginSM} style={{ ...workspaceCardSections(token).body, flex: 1, minHeight: 0, overflow: 'auto' }} aria-label={t(label)}>
      <Flex align="center" gap={token.marginXS} wrap>
        <Button type="primary" icon={<CodeOutlined />} disabled={!available || blocked || !generateCall} onClick={generateCall}>
          {t('生成调用 SQL')}
        </Button>
        <ToolbarButton icon={<ReloadOutlined />} label={t('重新加载')} disabled={!available || loading} onClick={reload} />
      </Flex>
      {!available && <Alert type="warning" showIcon title={t('连接未打开')} />}
      <ErrorNotice error={error} />
      {loading && <ContentLoading label={t(loadingLabel)} />}
      {definition && (
        <>
          {definition.comment && <Typography.Paragraph style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{definition.comment}</Typography.Paragraph>}
          {definition.returnType && <Typography.Text>{t('返回类型 {value1}', { value1: definition.returnType })}</Typography.Text>}
          <Table
            rowKey="position"
            pagination={false}
            dataSource={definition.parameters}
            styles={{ root: workspaceContentInsetStyle(token) }}
            columns={[
              { title: t('序号'), dataIndex: 'position' },
              { title: t('参数'), dataIndex: 'name' },
              { title: t('方向'), dataIndex: 'mode' },
              { title: t('类型'), dataIndex: 'type' }
            ]}
            locale={{ emptyText: definition.ddl ? t('无参数') : t('没有可见的参数') }}
          />
          {definition.ddl ? <SQLPreview sql={definition.ddl} themeMode={themeMode} databaseType={engine} /> : <Alert type="info" showIcon title={t(hiddenDefinitionLabel)} />}
        </>
      )}
    </Flex>
  )
}
