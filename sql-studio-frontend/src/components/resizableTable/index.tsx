import { Table, theme } from 'antd'
import type { TableProps, TableRef } from 'antd'
import type { Ref, ThHTMLAttributes } from 'react'
import { useRef, useState } from 'react'

import { useColumnResize } from '@/hooks/useColumnResize'
import { useTranslation } from '@/hooks/useTranslation'

import './index.scss'

type ResizeState = { key: string; widths: Record<number, number>; total: number }

type ResizableTableProps<RecordType extends object> = TableProps<RecordType> & {
  /** 结果或列结构变化时重置列宽。 */
  resizeKey?: string
  ref?: Ref<TableRef>
}

/** 表头右缘的列宽手柄与排序点击分离；手柄可通过左右方向键微调。 */
export function ResizableHeaderCell({ className, children, ...cellProps }: ThHTMLAttributes<HTMLTableCellElement>) {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  return (
    <th className={className} {...cellProps}>
      {children}
      {className?.includes('resizable-table-header') && (
        <span
          className="resizable-column-resizer"
          style={{ position: 'absolute', insetBlock: token.paddingXXS, insetInlineEnd: 0, zIndex: 2, width: token.paddingXS, cursor: 'col-resize', touchAction: 'none' }}
          role="separator"
          aria-orientation="vertical"
          aria-label={t('调整列宽')}
          tabIndex={0}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') event.stopPropagation()
          }}
        />
      )}
    </th>
  )
}

/** Ant Design Table 的统一列宽拖拽入口；固定列保持原宽，其余列可调整。 */
export function ResizableTable<RecordType extends object>({ columns = [], resizeKey, className, scroll, components, tableLayout, ...props }: ResizableTableProps<RecordType>) {
  const container = useRef<HTMLDivElement>(null)
  const columnSignature = columns.map((column, index) => `${index}:${String(column.key ?? '')}`).join('|')
  const sizingKey = `${resizeKey ?? ''}:${columnSignature}`
  const [sizing, setSizing] = useState<ResizeState>({ key: '', widths: {}, total: 0 })
  const widths = sizing.key === sizingKey ? sizing.widths : {}
  const sized = Object.keys(widths).length > 0

  function measure() {
    const head = container.current?.querySelector('.ant-table-thead')
    const table = container.current?.querySelector('table')
    if (!head || !table) return { widths: {} as Record<number, number>, total: 0 }
    const resizableColumns = columns
      .map((_, index) => index)
      .filter((index) => {
        const column = columns[index]
        return !('children' in column) && !column.fixed
      })
    const cells = [...head.querySelectorAll<HTMLElement>('th.resizable-table-header')]
    return {
      widths: Object.fromEntries(cells.map((cell, position) => [resizableColumns[position], Math.round(cell.getBoundingClientRect().width)])),
      total: Math.round(table.getBoundingClientRect().width)
    }
  }

  const resizeHeader = useColumnResize(container, sizingKey, (index, startWidth) => {
    const base = sized ? { widths, total: sizing.total } : measure()
    return (width) =>
      setSizing({
        key: sizingKey,
        widths: { ...base.widths, [index]: width },
        total: Math.max(0, base.total + width - Math.round(startWidth))
      })
  })

  const resizedColumns = columns.map((column, index) => {
    if ('children' in column || column.fixed) return column
    return {
      ...column,
      width: widths[index] ?? column.width,
      onHeaderCell: () => resizeHeader(index)
    }
  })

  return (
    <div ref={container} className={`resizable-table${sized ? ' resizable-table-sized' : ''}`}>
      <Table<RecordType>
        {...props}
        className={className}
        columns={resizedColumns}
        components={{ ...components, header: { ...components?.header, cell: ResizableHeaderCell } }}
        scroll={sized ? { ...scroll, x: sizing.total } : scroll}
        tableLayout={sized ? 'fixed' : tableLayout}
      />
    </div>
  )
}
