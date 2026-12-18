import { useLayoutEffect, useRef, useState } from 'react'

/** 表头与表体共享容器预算，双向滚动只交给 Table body，避免外层裁切滚动条。 */
export const useTableViewportLayout = (layoutKey?: string, tableVisible = true) => {
  const viewport = useRef<HTMLDivElement>(null)
  const [bodyHeight, setBodyHeight] = useState(0)
  useLayoutEffect(() => {
    const element = viewport.current
    if (!element || !tableVisible) return
    const header = element.querySelector('.ant-table-header') ?? element.querySelector('thead')
    if (!header) return
    const measure = () => {
      setBodyHeight(Math.max(24, element.clientHeight - header.getBoundingClientRect().height - 2))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    observer.observe(header)
    measure()
    return () => observer.disconnect()
  }, [layoutKey, tableVisible])
  return { viewport, bodyHeight }
}
