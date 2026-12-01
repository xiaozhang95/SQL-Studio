import { downloadBlob } from '../downloadBlob/index.ts'

const signedNumber = /^[+-](?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/

export function exportCSV(columns: string[], rows: unknown[][]) {
  const cell = (v: unknown) => {
    let text = v == null ? '' : String(v)
    if (/^[=+\-@\t\r]/.test(text) && !signedNumber.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  const csv = '\uFEFF' + [columns, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `query-${Date.now()}.csv`)
}
