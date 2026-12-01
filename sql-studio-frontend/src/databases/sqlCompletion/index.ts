import { CompletionContext, insertCompletionText, pickedCompletion } from '@codemirror/autocomplete'
import { sql } from '@codemirror/lang-sql'
import type { SQLConfig } from '@codemirror/lang-sql'

const wordPrefix = /[\p{L}\p{N}\p{M}_$#]+$/u
const hyphenatedPrefix = /[\p{L}\p{N}\p{M}_$#]+(?:-[\p{L}\p{N}\p{M}_$#]*)*$/u

/** 方言保留 CodeMirror 的候选来源，关键字接受时覆盖仍与候选匹配的完整前缀。 */
export function sqlCompletion(config: SQLConfig) {
  return sql({
    ...config,
    upperCaseKeywords: true,
    keywordCompletion: (label, type) => ({
      label,
      type,
      boost: -1,
      ...(type === 'keyword' && {
        apply(view, completion, from, to) {
          const prefixPattern = completion.label.includes('-') ? hyphenatedPrefix : wordPrefix
          const token = new CompletionContext(view.state, to, false).matchBefore(prefixPattern)
          const start = token && token.from < from && completion.label.startsWith(token.text.toUpperCase()) ? token.from : from
          view.dispatch({
            ...insertCompletionText(view.state, completion.label, start, to),
            annotations: pickedCompletion.of(completion)
          })
        }
      })
    })
  })
}
