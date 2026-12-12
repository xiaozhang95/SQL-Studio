import { useEffect, useRef } from 'react'
import type { RefObject, ThHTMLAttributes } from 'react'

const minimumWidth = 80
const keyboardStep = 16
const clampWidth = (width: number) => Math.max(minimumWidth, Math.round(width))
const isHandle = (target: EventTarget) => target instanceof HTMLElement && target.classList.contains('resizable-column-resizer')

/** 每次调整先测量一次表头。虚拟表和普通表各自负责保存列宽、计算总宽。 */
export function useColumnResize(container: RefObject<HTMLElement | null>, key: string, prepare: (index: number, startWidth: number) => (width: number) => void) {
  const cleanup = useRef<() => void>(undefined)
  useEffect(() => () => cleanup.current?.(), [key])

  return (index: number): ThHTMLAttributes<HTMLTableCellElement> => ({
    className: 'resizable-table-header',
    onPointerDown(event) {
      if (!isHandle(event.target) || event.button !== 0 || !event.isPrimary) return
      event.preventDefault()
      event.stopPropagation()
      cleanup.current?.()
      const element = container.current
      const startWidth = event.currentTarget.getBoundingClientRect().width
      const resize = prepare(index, startWidth)
      const { pointerId, clientX } = event
      const move = (next: PointerEvent) => {
        if (next.pointerId === pointerId) resize(clampWidth(startWidth + next.clientX - clientX))
      }
      const end = (next: PointerEvent) => {
        if (next.pointerId === pointerId) stop()
      }
      const stop = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', end)
        window.removeEventListener('pointercancel', end)
        window.removeEventListener('blur', stop)
        element?.removeAttribute('data-resizing-column')
        cleanup.current = undefined
      }
      cleanup.current = stop
      element?.setAttribute('data-resizing-column', '')
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', end)
      window.addEventListener('pointercancel', end)
      window.addEventListener('blur', stop)
    },
    onKeyDown(event) {
      if (!isHandle(event.target) || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
      event.preventDefault()
      event.stopPropagation()
      const startWidth = event.currentTarget.getBoundingClientRect().width
      const resize = prepare(index, startWidth)
      resize(clampWidth(startWidth + (event.key === 'ArrowRight' ? keyboardStep : -keyboardStep)))
    }
  })
}
