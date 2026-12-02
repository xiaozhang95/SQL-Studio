import { useCallback } from 'react'

import type { DBProcedureDefinition } from '@/typings/database'
import type { WorkspaceTab } from '@/typings/workspace'

import { useRoutineDefinition } from '../useRoutineDefinition'
import type { LoadRoutine } from '../useRoutineDefinition'

export type LoadProcedure = (id: string, database: string, name: string, signal: AbortSignal) => Promise<DBProcedureDefinition>

export function useProcedureDefinition(page: WorkspaceTab, available: boolean, load: LoadProcedure) {
  const loadRoutine = useCallback<LoadRoutine<DBProcedureDefinition>>((id, database, _schema, name, signal) => load(id, database, name, signal), [load])
  return useRoutineDefinition(page, available, loadRoutine, '存储过程加载失败')
}
