import { theme } from 'antd'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { cardDockStyles } from '@/constant/theme'
import { useTranslation } from '@/hooks/useTranslation'

import { resultPanelLayout } from '../../constant/layout'
import './index.scss'

/** 面板只管理尺寸与交互，执行数据通过 children 注入。 */
type Props = {
  children: ReactNode
  resizable: boolean
  height: number
  onHeightChange: (height: number) => void
}
const { minimumHeight, defaultHeight, editorReservedHeight, keyboardStep } = resultPanelLayout
export default function ResultsDock({ children, resizable, height, onHeightChange }: Props) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { gap, surface } = cardDockStyles(token)

  const panel = useRef<HTMLElement | null>(null)
  const drag = useRef<{
    y: number
    height: number
  } | null>(null)
  const [maximumHeight, setMaximumHeight] = useState<number>(defaultHeight)
  const [resizing, setResizing] = useState(false)
  const visibleHeight = Math.max(minimumHeight, Math.min(height, maximumHeight))
  useEffect(() => {
    if (!resizable) return
    const parent = panel.current?.parentElement
    if (!parent) return
    const observer = new ResizeObserver(() => {
      // 给编辑器及其工具栏保留空间，窗口缩小时同步收紧拖动边界。
      setMaximumHeight(Math.max(minimumHeight, parent.clientHeight - editorReservedHeight - gap))
    })
    observer.observe(parent)
    return () => observer.disconnect()
  }, [gap, resizable])
  const resize = (value: number) => onHeightChange(Math.max(minimumHeight, Math.min(value, maximumHeight)))
  const endDrag = () => {
    drag.current = null
    setResizing(false)
  }
  return (
    <section
      ref={panel}
      className={`results-panel${resizing ? ' is-resizing' : ''}${resizable ? '' : ' is-standalone'}`}
      aria-label={t('查询结果面板')}
      style={{
        ...surface,
        position: 'relative',
        height: resizable ? visibleHeight : 'auto',
        flex: resizable ? 'none' : 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        paddingTop: resizable ? token.paddingXXS : 0,
        paddingBlockEnd: token.paddingSM,
        userSelect: resizing ? 'none' : 'text'
      }}
    >
      {resizable && (
        <div
          className="results-resizer"
          role="separator"
          aria-label={t('调整结果面板高度')}
          aria-orientation="horizontal"
          aria-valuemin={minimumHeight}
          aria-valuemax={maximumHeight}
          aria-valuenow={Math.round(visibleHeight)}
          tabIndex={0}
          onDoubleClick={() => resize(defaultHeight)}
          onPointerDown={(event) => {
            if (event.button !== 0) return
            event.preventDefault()
            event.currentTarget.setPointerCapture(event.pointerId)
            drag.current = { y: event.clientY, height: visibleHeight }
            setResizing(true)
          }}
          onPointerMove={(event) => {
            if (!drag.current) return
            resize(drag.current.height + drag.current.y - event.clientY)
          }}
          onPointerUp={(event) => {
            endDrag()
            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
          }}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
          onKeyDown={(event) => {
            if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
            event.preventDefault()
            resize(event.key === 'Home' ? minimumHeight : event.key === 'End' ? maximumHeight : visibleHeight + (event.key === 'ArrowUp' ? keyboardStep : -keyboardStep))
          }}
          style={{
            position: 'absolute',
            insetInline: 0,
            top: 0,
            height: 6,
            background: resizing ? token.controlItemBgHover : undefined,
            zIndex: 3,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'row-resize',
            touchAction: 'none'
          }}
        >
          <span
            style={{ width: 40, height: token.lineWidth * 2, borderRadius: token.borderRadiusSM, background: resizing ? token.colorTextTertiary : 'var(--resize-grip-color, var(--layout-divider))' }}
          />
        </div>
      )}
      <div
        className="result-panel-content"
        style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, overflowX: 'hidden', overflowY: 'auto', container: 'result-panel / inline-size' }}
      >
        {children}
      </div>
    </section>
  )
}
