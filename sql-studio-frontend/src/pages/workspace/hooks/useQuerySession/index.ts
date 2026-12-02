import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { QueryResult } from '@/typings/database'
import type { EditorLayout, ResultView, RunState, WorkspaceTab } from '@/typings/workspace'

/** Query page state and request ownership live together; restoring never executes SQL. */
export function useQuerySession() {
  const [tabs, setTabs] = useState<WorkspaceTab[]>([])
  const [activeTab, setActiveTab] = useState('')
  const [runs, setRuns] = useState<Record<string, RunState>>({})
  const [resultViews, setResultViews] = useState<Record<string, ResultView>>({})
  const [editorLayouts, setEditorLayouts] = useState<Record<string, EditorLayout>>({})
  const [{ runningTabId, completedRun }, setExecution] = useState<{ runningTabId: string; completedRun?: { tabId: string } }>({ runningTabId: '' })
  const activeTabRef = useRef('')
  const closedPages = useRef(new Set<string>())
  const pendingDrafts = useRef(new Map<string, string>())
  const request = useRef<AbortController | null>(null)
  const activeRunning = Boolean(runningTabId && runningTabId === activeTab)
  useLayoutEffect(() => {
    for (const [id, sql] of pendingDrafts.current) if (!tabs.some((page) => page.id === id) || tabs.find((page) => page.id === id)?.sql === sql) pendingDrafts.current.delete(id)
  }, [tabs])
  function publishResult(id: string, value: RunState) {
    if (closedPages.current.has(id)) return
    setRuns((previous) => ({ ...previous, [id]: { ...value, id: crypto.randomUUID() } }))
  }
  function replaceTableResult(id: string, result: QueryResult) {
    setRuns((previous) => {
      const run = previous[id]
      if (!run || run.kind !== 'data') return previous
      return {
        ...previous,
        [id]: {
          ...run,
          id: crypto.randomUUID(),
          result,
          error: undefined,
          statements: run.statements?.map((statement, index) => (index === 0 ? { ...statement, result, error: undefined } : statement))
        }
      }
    })
  }
  function startRun(id: string, value: RunState, preserveSearch = false) {
    const controller = new AbortController()
    request.current = controller
    setExecution({ runningTabId: id })
    publishResult(id, value)
    setResultViews((previous) => ({ ...previous, [id]: { search: preserveSearch ? (previous[id]?.search ?? '') : '', resultIndex: 0 } }))
    return controller
  }
  function finishRun(controller: AbortController) {
    if (request.current !== controller) return
    request.current = null
    setExecution(({ runningTabId }) => ({ runningTabId: '', completedRun: { tabId: runningTabId } }))
  }
  const cancelQuery = () => request.current?.abort()
  useEffect(() => () => request.current?.abort(), [])
  return {
    tabs,
    setTabs,
    activeTab,
    setActiveTab,
    activeTabRef,
    runs,
    setRuns,
    resultViews,
    setResultViews,
    editorLayouts,
    setEditorLayouts,
    runningTabId,
    completedRun,
    activeRunning,
    closedPages,
    pendingDrafts,
    request,
    publishResult,
    replaceTableResult,
    startRun,
    finishRun,
    cancelQuery
  }
}
