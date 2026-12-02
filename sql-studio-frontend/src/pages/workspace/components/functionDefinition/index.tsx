import { getDatabaseAdapter } from '@/databases'
import type { DatabaseType } from '@/databases/typings'
import type { DBFunctionDefinition } from '@/typings/database'
import type { ThemeMode } from '@/typings/theme'
import type { QueryScope, WorkspaceTab } from '@/typings/workspace'

import { useRoutineDefinition } from '../../hooks/useRoutineDefinition'
import type { LoadRoutine } from '../../hooks/useRoutineDefinition'
import RoutineDefinition from '../routineDefinition'

type Props = {
  page: WorkspaceTab
  available: boolean
  blocked: boolean
  engine?: DatabaseType
  themeMode: ThemeMode
  load: LoadRoutine<DBFunctionDefinition>
  openCall: (scope: QueryScope, definition: DBFunctionDefinition) => void
}

export default function FunctionDefinition({ page, load, openCall, ...props }: Props) {
  const state = useRoutineDefinition(page, props.available, load, '函数加载失败')
  const { definition } = state
  const call = definition && getDatabaseAdapter(props.engine).storedFunctions?.call(page.database, page.schema ?? '', definition)
  return (
    <RoutineDefinition
      {...props}
      {...state}
      label="函数定义"
      loadingLabel="正在加载函数…"
      hiddenDefinitionLabel="当前账号无法查看函数定义"
      generateCall={definition && call ? () => openCall(page, definition) : undefined}
    />
  )
}
