import { CaretDownFilled } from '@ant-design/icons'
import { Button, Flex, theme, Tooltip, Typography } from 'antd'
import { memo, useMemo } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import ContentLoading from '@/components/contentLoading'
import { usePageError } from '@/contexts/pageErrors'
import { useTranslation } from '@/hooks/useTranslation'

import type { Entry } from '../../../../typings/chat'
import { chatErrors } from '../../../../utils/chatEvents'
import { conversationRounds } from '../../../../utils/conversationRounds'
import { CHAT } from '../../constant/chat'
import { useRoundTranscript } from '../../hooks/roundTranscript'
import { RoundNavigation } from '../roundNavigation'
import { TurnContent } from '../turnContent'

const TranscriptTurn = memo(TurnContent)
const transcriptLayout = {
  height: '100%',
  minHeight: 0,
  position: 'relative',
  width: '100%'
} satisfies CSSProperties

interface Props {
  title: string
  entries: Entry[]
  busy: boolean
  status: string
  expanded: string[]
  onExpanded: (keys: string[]) => void
  onEdit: (text: string) => void
  confirmation?: ReactNode
}
export function Transcript({ title, entries, busy, status, expanded, onExpanded, onEdit, confirmation }: Props) {
  const { t } = useTranslation()

  const { token } = theme.useToken()
  const rounds = useMemo(() => conversationRounds(entries), [entries])
  const { viewport: viewportRef, start, end, paddingTop, paddingBottom, activeIndex, loading, atBottom, jump, onScroll, toLatest } = useRoundTranscript(rounds, Boolean(confirmation), busy)
  const activeRound = rounds[activeIndex]
  const roundErrors = useMemo(() => (activeRound ? chatErrors(activeRound.entries) : undefined), [activeRound])
  usePageError(roundErrors, activeRound?.id)
  return (
    <Flex vertical style={transcriptLayout}>
      <Flex
        align="center"
        justify="space-between"
        gap={token.marginSM}
        style={{ ...CHAT.content, minHeight: token.controlHeightLG, flex: 'none', paddingBlockStart: token.paddingXXS, overflow: 'hidden', scrollbarGutter: 'stable' }}
      >
        <Typography.Text strong ellipsis={{ tooltip: title }} style={{ minWidth: 0 }}>
          {title}
        </Typography.Text>
        <RoundNavigation rounds={rounds} onJump={jump} />
      </Flex>
      <div
        ref={viewportRef}
        role="region"
        aria-label={t('对话记录')}
        aria-busy={loading}
        tabIndex={0}
        onScroll={onScroll}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return
          if (event.key === 'Home') {
            event.preventDefault()
            jump(0)
          } else if (event.key === 'End') {
            event.preventDefault()
            toLatest()
          }
        }}
        style={{ position: 'relative', flex: 1, minHeight: 0, width: '100%', overflowY: 'auto', scrollbarGutter: 'stable', overscrollBehavior: 'contain', overflowAnchor: 'none' }}
      >
        <div aria-hidden="true" style={{ height: paddingTop }} />
        {rounds.slice(start, end).map((round, offset) => {
          const index = start + offset
          const isLatest = index === rounds.length - 1
          return (
            <div
              key={round.id}
              data-chat-round={round.id}
              data-round-index={index}
              style={{
                ...CHAT.content,
                paddingBlock: index ? `${token.paddingLG}px ${token.paddingXS}px` : token.paddingXS,
                borderTop: index ? '1px solid var(--border)' : undefined
              }}
            >
              <TranscriptTurn
                locked={busy}
                entries={round.entries}
                busy={busy && isLatest}
                waiting={isLatest && Boolean(confirmation)}
                status={status}
                expanded={expanded}
                onExpanded={onExpanded}
                onEdit={onEdit}
              />
              {isLatest && confirmation}
            </div>
          )
        })}
        <div aria-hidden="true" style={{ height: paddingBottom }} />
      </div>
      {loading && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          <ContentLoading label={t('正在加载附近对话…')} />
        </div>
      )}
      {!atBottom && (
        <Tooltip title={t('回到底部')} trigger={['hover', 'focus']}>
          <Button
            {...CHAT.iconButton}
            aria-label={t('回到底部')}
            icon={<CaretDownFilled />}
            onClick={toLatest}
            style={{ position: 'absolute', insetInlineEnd: token.marginLG, insetBlockEnd: token.marginSM, zIndex: 1 }}
          />
        </Tooltip>
      )}
    </Flex>
  )
}
