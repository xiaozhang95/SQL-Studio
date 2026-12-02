import { CodeOutlined, ReloadOutlined } from '@ant-design/icons'
import { Alert, Button, Flex, Table, theme, Typography } from 'antd'

import ContentLoading from '@/components/contentLoading'
import ErrorNotice from '@/components/errorNotice'
import { getDatabaseAdapter } from '@/databases'
import type { DatabaseType } from '@/databases/typings'
import { useTranslation } from '@/hooks/useTranslation'
import type { DBProcedureDefinition } from '@/typings/database'
import type { ThemeMode } from '@/typings/theme'
import type { WorkspaceTab } from '@/typings/workspace'

import { workspaceCardSections, workspaceContentInsetStyle } from '../../constant/layout'
import { useProcedureDefinition } from '../../hooks/useProcedureDefinition'
import type { LoadProcedure } from '../../hooks/useProcedureDefinition'
import SQLPreview from '../sqlPreview'
import ToolbarButton from '../toolbarButton'

type Props = {
  page: WorkspaceTab
  available: boolean
  blocked: boolean
  engine?: DatabaseType
  themeMode: ThemeMode
  load: LoadProcedure
  openCall: (id: string, database: string, definition: DBProcedureDefinition) => void
}

export default function ProcedureDefinition({ page, available, blocked, engine, themeMode, load, openCall }: Props) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { definition, loading, error, reload } = useProcedureDefinition(page, available, load)
  const call = definition && (definition.ddl || definition.parameters.length) && getDatabaseAdapter(engine).procedureCall?.(page.database, definition.name, definition.parameters)
  return (
    <Flex vertical gap={token.marginSM} style={{ ...workspaceCardSections(token).body, flex: 1, minHeight: 0, overflow: 'auto' }} aria-label={t('存储过程定义')}>
      <Flex align="center" gap={token.marginXS} wrap>
        <Button type="primary" icon={<CodeOutlined />} disabled={!available || blocked || !call} onClick={() => definition && call && openCall(page.connectionId, page.database, definition)}>
          {t('生成调用 SQL')}
        </Button>
        <ToolbarButton icon={<ReloadOutlined />} label={t('重新加载')} disabled={!available || loading} onClick={reload} />
      </Flex>
      {!available && <Alert type="warning" showIcon title={t('连接未打开')} />}
      <ErrorNotice error={error} />
      {loading && <ContentLoading label={t('正在加载存储过程…')} />}
      {definition && (
        <>
          {definition.comment && <Typography.Paragraph style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{definition.comment}</Typography.Paragraph>}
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
          {definition.ddl ? <SQLPreview sql={definition.ddl} themeMode={themeMode} databaseType={engine} /> : <Alert type="info" showIcon title={t('当前账号无法查看存储过程定义')} />}
        </>
      )}
    </Flex>
  )
}
