import { useEffect, useState } from 'react'

import type { WorkspaceTab } from '@/typings/workspace'

export type LoadRoutine<Definition> = (id: string, database: string, schema: string, objectId: string, signal: AbortSignal) => Promise<Definition>

export function useRoutineDefinition<Definition>(page: WorkspaceTab, available: boolean, load: LoadRoutine<Definition>, loadError: string) {
  const { connectionId, database, schema = '', table: objectId } = page
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{ key: string; definition?: Definition; error?: string }>()
  const key = JSON.stringify([connectionId, database, schema, objectId, revision])
  const current = result?.key === key ? result : undefined

  useEffect(() => {
    if (!available) return
    const controller = new AbortController()
    void load(connectionId, database, schema, objectId, controller.signal).then(
      (definition) => {
        if (!controller.signal.aborted) setResult({ key, definition })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ key, error: error instanceof Error ? error.message : loadError })
      }
    )
    return () => controller.abort()
  }, [available, connectionId, database, key, load, loadError, objectId, schema])

  return { ...current, loading: available && !current, reload: () => setRevision((value) => value + 1) }
}
