const separator = /^\s*GO\s*(?:--.*)?$/i
const repeatedSeparator = /^\s*GO\s+\d+\s*(?:--.*)?$/i
const tokens = /\/\*|\*\/|--|''|""|\]\]|['"[\]]/g

/** GO is a client batch separator only on its own line outside strings and comments. */
export function splitBatches(script: string): string[] {
  const batches: string[] = []
  let batch: string[] = []
  let quote = ''
  let comments = 0
  let hasSQL = false
  for (const line of script.split(/\r\n|\r|\n/)) {
    if (!quote && !comments && repeatedSeparator.test(line)) throw new Error('暂不支持 GO 重复次数，请使用单独的 GO')
    if (!quote && !comments && separator.test(line)) {
      if (hasSQL) batches.push(batch.join('\n').trim())
      batch = []
      hasSQL = false
      continue
    }
    batch.push(line)
    let offset = 0
    for (const match of line.matchAll(tokens)) {
      const token = match[0]
      if (!quote && !comments && line.slice(offset, match.index).trim()) hasSQL = true
      offset = match.index + token.length
      if (quote) {
        if (token === quote) quote = ''
      } else if (token === '/*') comments++
      else if (comments) {
        if (token === '*/') comments--
      } else if (token === '--') {
        offset = line.length
        break
      } else if (token === "'" || token === '"' || token === '[') {
        quote = token === '[' ? ']' : token
        hasSQL = true
      } else if (token !== '*/') hasSQL = true
    }
    if (!comments && !quote && line.slice(offset).trim()) hasSQL = true
  }
  if (hasSQL) batches.push(batch.join('\n').trim())
  return batches
}

export function useDatabase(statement: string) {
  const match = /^\s*USE\s+(?:\[((?:\]\]|[^\]])+)\]|"((?:""|[^"])+)"|([\p{L}_][\p{L}\p{N}_$#@]*))\s*;?\s*$/iu.exec(statement)
  return match?.[1]?.replaceAll(']]', ']') ?? match?.[2]?.replaceAll('""', '"') ?? match?.[3]
}
