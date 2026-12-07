import { useRef, useState } from 'react'
import type { DragEvent } from 'react'

import { connectionGroupName } from '@/constant/connectionGroup'
import type { ConnectionPosition } from '@/typings/database'

import type { ExplorerNode } from '../../utils/explorerTree'

type DropIndicator = { key: string; edge: 'before' | 'after' | 'inside' }
const dragType = 'application/x-sql-studio-connection'

/** A connection row may be an expanded subtree. Its title always represents a sibling insertion target. */
export function useConnectionDrag(disabled: boolean, onPlace: (id: string, position: ConnectionPosition) => void, onStart: () => void) {
  const source = useRef<string | undefined>(undefined)
  const [indicator, setIndicator] = useState<DropIndicator>()

  function reset() {
    source.current = undefined
    setIndicator(undefined)
  }

  function destination(event: DragEvent<HTMLElement>, node: ExplorerNode): ConnectionPosition | undefined {
    if (disabled || !source.current || !event.dataTransfer.types.includes(dragType)) return
    if (node.kind === 'group') return { group: node.owner }
    if (!node.connection || node.owner === source.current) return
    const { top, height } = event.currentTarget.getBoundingClientRect()
    return {
      group: connectionGroupName(node.connection.group),
      relativeTo: node.owner,
      position: event.clientY < top + height / 2 ? 'before' : 'after'
    }
  }

  function row(node: ExplorerNode) {
    if (!node.connection && node.kind !== 'group') return {}
    return {
      draggable: !disabled && Boolean(node.connection),
      'data-connection-drop': indicator?.key === node.key && !disabled ? indicator.edge : undefined,
      onDragStart: (event: DragEvent<HTMLElement>) => {
        if (disabled || !node.connection || (event.target as HTMLElement).closest('button')) {
          event.preventDefault()
          return
        }
        source.current = node.owner
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData(dragType, 'move')
        onStart()
      },
      onDragOver: (event: DragEvent<HTMLElement>) => {
        const target = destination(event, node)
        if (!target) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        const edge = target.position ?? 'inside'
        setIndicator((previous) => (previous?.key === node.key && previous.edge === edge ? previous : { key: node.key, edge }))
      },
      onDragLeave: (event: DragEvent<HTMLElement>) => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
        setIndicator((previous) => (previous?.key === node.key ? undefined : previous))
      },
      onDragEnd: reset,
      onDrop: (event: DragEvent<HTMLElement>) => {
        const target = destination(event, node)
        const id = source.current
        if (!target || !id) return
        event.preventDefault()
        event.stopPropagation()
        reset()
        onPlace(id, target)
      }
    }
  }

  return row
}
