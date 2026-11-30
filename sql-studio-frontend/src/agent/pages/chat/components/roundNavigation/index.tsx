import { UnorderedListOutlined } from '@ant-design/icons'
import { Button, Popover, Select, Tooltip, Typography } from 'antd'
import { useId, useState } from 'react'

import { useTranslation } from '@/hooks/useTranslation'

import type { ConversationRound } from '../../../../utils/conversationRounds'

interface Props {
  rounds: ConversationRound[]
  onJump: (index: number) => void
}
export function RoundNavigation({ rounds, onJump }: Props) {
  const { t } = useTranslation()
  const panelId = useId()
  const label = t('问题列表')
  const [open, setOpen] = useState(false)
  return (
    <div role="navigation" aria-label={t('提问导航')} style={{ flex: 'none' }}>
      <Popover
        trigger="click"
        placement="bottomRight"
        open={open}
        onOpenChange={setOpen}
        content={
          <div id={panelId} role="dialog" aria-label={label} style={{ width: 'min(320px, 75vw)' }}>
            <Typography.Paragraph>{label}</Typography.Paragraph>
            <Select<number>
              aria-label={t('搜索并跳转问题')}
              showSearch={{ optionFilterProp: 'label' }}
              placeholder={t('搜索问题')}
              style={{ width: '100%' }}
              value={undefined}
              options={rounds.map((round, index) => ({ value: index, label: `${index + 1}. ${round.question}` }))}
              onChange={(index) => {
                onJump(index)
                setOpen(false)
              }}
              optionRender={(option) => (
                <div>
                  <Typography.Text ellipsis style={{ maxWidth: '100%', display: 'block' }}>
                    {option.label}
                  </Typography.Text>
                  <Typography.Text type="secondary" ellipsis style={{ maxWidth: '100%', display: 'block' }}>
                    {rounds[Number(option.value)].summary || t('暂无回答摘要')}
                  </Typography.Text>
                </div>
              )}
            />
          </div>
        }
      >
        <span style={{ display: 'inline-flex' }}>
          <Tooltip title={open ? undefined : label} trigger={['hover', 'focus']}>
            <Button variant="filled" aria-label={label} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? panelId : undefined} icon={<UnorderedListOutlined />} />
          </Tooltip>
        </span>
      </Popover>
    </div>
  )
}
