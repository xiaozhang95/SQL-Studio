import { acceptCompletion, autocompletion, closeCompletion, completionStatus, currentCompletions, selectedCompletionIndex, setSelectedCompletion } from '@codemirror/autocomplete'
import type { Completion } from '@codemirror/autocomplete'
import { EditorView, type ViewUpdate } from '@codemirror/view'
import { theme } from 'antd'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { sqlCompletionLayout } from '../../constant/layout'

// 仅替换使用 Select 的编辑器，命令行和多行编辑器均保留 CodeMirror 的补全交互。
const completionAppearance = EditorView.theme({ '.cm-tooltip.sql-native-completion': { display: 'none' } })

type Popup = {
  view: EditorView
  items: readonly Completion[]
  selected: number | null
  left: number
  top: number
  width: number
  anchorHeight: number
  listHeight: number
  placement: 'topLeft' | 'bottomLeft'
  typography: { fontFamily: string; fontWeight: string; lineHeight: string }
}

/** 补全来源、排序、快捷键和插入继续由 CodeMirror 管理，仅将候选项交给 Ant Design 展示。 */
export function useSQLCompletionPopup() {
  const { token } = theme.useToken()
  const edge = token.paddingXS
  const popupSpacing = 2 * (token.paddingXXS + token.lineWidth) + token.marginXXS
  // Select 的选项上下各预留半个 marginXXS，浮层定位要计入这段空间。
  const rowHeight = token.controlHeight + token.marginXXS
  const [popup, setPopup] = useState<Popup>()
  const mounted = useRef(true)
  const measureKey = useRef({})
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const extensions = useMemo(() => [completionAppearance, autocompletion({ tooltipClass: () => 'sql-native-completion' })], [])
  const synchronize = useCallback(
    (view: EditorView) => {
      view.requestMeasure({
        key: measureKey.current,
        read: () => {
          if (!view.hasFocus || completionStatus(view.state) !== 'active') return undefined
          const items = currentCompletions(view.state)
          const rect = view.coordsAtPos(view.state.selection.main.head)
          if (!items.length || !rect) return undefined
          const viewport = view.scrollDOM.getBoundingClientRect()
          if (rect.bottom <= viewport.top || rect.top >= viewport.bottom || rect.left < viewport.left || rect.left > viewport.right) return undefined
          const width = Math.min(sqlCompletionLayout.width, window.innerWidth - edge * 2)
          const above = rect.top - edge - popupSpacing
          const below = window.innerHeight - rect.bottom - edge - popupSpacing
          const requiredHeight = Math.min(items.length * rowHeight, sqlCompletionLayout.height)
          const opensAbove = below < requiredHeight && above > below
          const listHeight = Math.min(sqlCompletionLayout.height, opensAbove ? above : below)
          if (width <= 0 || listHeight < rowHeight) return undefined
          const textStyle = getComputedStyle(view.contentDOM)
          const typography = { fontFamily: textStyle.fontFamily, fontWeight: textStyle.fontWeight, lineHeight: textStyle.lineHeight }
          return {
            view,
            items,
            selected: selectedCompletionIndex(view.state),
            width,
            left: Math.max(edge, Math.min(rect.left, window.innerWidth - width - edge)),
            top: rect.top,
            anchorHeight: rect.bottom - rect.top,
            listHeight,
            placement: opensAbove ? 'topLeft' : 'bottomLeft',
            typography
          } satisfies Popup
        },
        write: (next) => {
          if (!mounted.current) return
          setPopup((previous) => {
            if (!next) return undefined
            return previous?.view === next.view &&
              previous.selected === next.selected &&
              previous.left === next.left &&
              previous.top === next.top &&
              previous.width === next.width &&
              previous.anchorHeight === next.anchorHeight &&
              previous.listHeight === next.listHeight &&
              previous.placement === next.placement &&
              previous.typography.fontFamily === next.typography.fontFamily &&
              previous.typography.fontWeight === next.typography.fontWeight &&
              previous.typography.lineHeight === next.typography.lineHeight &&
              previous.items.length === next.items.length &&
              previous.items.every((item, index) => item === next.items[index])
              ? previous
              : next
          })
        }
      })
    },
    [edge, popupSpacing, rowHeight]
  )
  const update = useCallback((change: ViewUpdate) => synchronize(change.view), [synchronize])
  useEffect(() => {
    const view = popup?.view
    if (!view) return
    const reposition = () => {
      if (view.dom.isConnected) synchronize(view)
    }
    document.addEventListener('scroll', reposition, true)
    window.addEventListener('resize', reposition)
    return () => {
      document.removeEventListener('scroll', reposition, true)
      window.removeEventListener('resize', reposition)
    }
  }, [popup?.view, synchronize])
  const choose = (index: number) => {
    if (!popup || !popup.view.dom.isConnected) return
    popup.view.dispatch({ effects: setSelectedCompletion(index) })
    acceptCompletion(popup.view)
    popup.view.focus()
  }
  const close = () => {
    if (popup?.view.dom.isConnected) closeCompletion(popup.view)
    setPopup(undefined)
  }
  return { popup, extensions, update, choose, close }
}
