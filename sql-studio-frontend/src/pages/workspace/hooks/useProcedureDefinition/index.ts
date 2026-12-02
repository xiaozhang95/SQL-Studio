import { useEffect, useState } from 'react'

import type { DBProcedureDefinition } from '@/typings/database'
import type { WorkspaceTab } from '@/typings/workspace'

export type LoadProcedure = (id: string, database: string, name: string, signal: AbortSignal) => Promise<DBProcedureDefinition>

export function useProcedureDefinition(page: WorkspaceTab, available: boolean, load: LoadProcedure) {
  const { connectionId, database, table } = page
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{ key: string; definition?: DBProcedureDefinition; error?: string }>()
  const key = JSON.stringify([connectionId, database, table, revision])
  const current = result?.key === key ? result : undefined

  useEffect(() => {
    if (!available) return
    const controller = new AbortController()
    void load(connectionId, database, table, controller.signal).then(
      (definition) => {
        if (!controller.signal.aborted) setResult({ key, definition })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ key, error: error instanceof Error ? error.message : '存储过程加载失败' })
      }
    )
    return () => controller.abort()
  }, [available, connectionId, database, key, load, table])

  return { ...current, loading: available && !current, reload: () => setRevision((value) => value + 1) }
}
