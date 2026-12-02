import { ExportOutlined } from '@ant-design/icons'
import { Button, Collapse, Flex, Typography } from 'antd'

import { useNavigationLock } from '@/contexts/navigationLock'
import { useTranslation } from '@/hooks/useTranslation'
import { requestOpenQuery } from '@/services/openQuery'

import type { Entry } from '../../../../typings/chat'
import { answerTables } from '../../../../utils/answerTables'
import { chatErrors } from '../../../../utils/chatEvents'
import { CHAT } from '../../constant/chat'

interface Props {
  entries: Entry[]
  ongoing: boolean
  waiting: boolean
}
export function RoundFooter({ entries, ongoing, waiting }: Props) {
  const { t, language } = useTranslation()
  const { locked } = useNavigationLock()

  const question = entries.find((entry) => entry.role === 'user')
  const answer = entries
    .filter((entry) => entry.role === 'assistant')
    .map((entry) => entry.text)
    .join('\n\n')
  const tools = entries.filter((entry) => entry.role === 'tool').length
  const errors = chatErrors(entries)
  const failed = errors.length > 0 || entries.some((entry) => entry.incomplete)
  const stopped = entries.some((entry) => entry.stopped)
  const parts = answer ? answerTables(answer) : []
  const sqlPart = parts.find((part) => part.kind === 'code' && /(sql|mysql|postgres)/i.test(part.language))
  const sql = sqlPart?.kind === 'code' ? sqlPart.text : undefined
  return (
    <Flex vertical gap={CHAT.spacing.detail} style={{ minWidth: 0 }}>
      {errors.length > 0 && (
        <Collapse
          items={[
            {
              key: 'error',
              label: t('查看失败原因'),
              children: (
                <Typography.Text type="danger" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {errors.map((error) => t(error)).join('\n')}
                </Typography.Text>
              )
            }
          ]}
        />
      )}
      {sql && (
        <Flex align="center" gap={CHAT.spacing.detail} wrap>
          <Typography.Text {...CHAT.copyControl} copyable={{ text: sql, tooltips: false }} type="secondary">
            {t('复制 SQL')}
          </Typography.Text>
          <Button variant="filled" icon={<ExportOutlined />} disabled={locked} onClick={() => requestOpenQuery(sql)}>
            {t('在查询页打开')}
          </Button>
        </Flex>
      )}
      <Flex align="center" gap={CHAT.spacing.detail} wrap>
        {answer && <Typography.Text {...CHAT.copyControl} copyable={{ text: answer, tooltips: false }} />}
        <Typography.Text type="secondary">
          {ongoing ? (waiting ? t('等待确认') : t('生成中')) : stopped ? t('已停止') : failed ? t('未完成') : t('已完成')}
          {tools > 0 ? t(' · {value1} 项操作', { value1: tools }) : ''}
        </Typography.Text>
        {question?.createdAt && <Typography.Text type="secondary">{new Date(question.createdAt).toLocaleTimeString(language, { hour12: false })}</Typography.Text>}
      </Flex>
    </Flex>
  )
}
