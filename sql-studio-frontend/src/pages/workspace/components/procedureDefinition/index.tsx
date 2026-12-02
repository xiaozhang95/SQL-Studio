import { getDatabaseAdapter } from '@/databases'
import type { DatabaseType } from '@/databases/typings'
import type { DBProcedureDefinition } from '@/typings/database'
import type { ThemeMode } from '@/typings/theme'
import type { WorkspaceTab } from '@/typings/workspace'

import { useProcedureDefinition } from '../../hooks/useProcedureDefinition'
import type { LoadProcedure } from '../../hooks/useProcedureDefinition'
import RoutineDefinition from '../routineDefinition'

type Props = {
  page: WorkspaceTab
  available: boolean
  blocked: boolean
  engine?: DatabaseType
  themeMode: ThemeMode
  load: LoadProcedure
  openCall: (id: string, database: string, definition: DBProcedureDefinition) => void
}

export default function ProcedureDefinition({ page, load, openCall, ...props }: Props) {
  const state = useProcedureDefinition(page, props.available, load)
  const { definition } = state
  const call = definition && (definition.ddl || definition.parameters.length) && getDatabaseAdapter(props.engine).procedureCall?.(page.database, definition.name, definition.parameters)
  return (
    <RoutineDefinition
      {...props}
      {...state}
      label="存储过程定义"
      loadingLabel="正在加载存储过程…"
      hiddenDefinitionLabel="当前账号无法查看存储过程定义"
      generateCall={definition && call ? () => openCall(page.connectionId, page.database, definition) : undefined}
    />
  )
}
