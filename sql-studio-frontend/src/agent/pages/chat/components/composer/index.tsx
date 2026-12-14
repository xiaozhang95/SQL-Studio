import { ArrowUpOutlined, CheckOutlined, EditOutlined, LockOutlined, MenuOutlined } from '@ant-design/icons'
import { Sender } from '@ant-design/x'
import { Alert, Button, Dropdown, Flex, Form, theme } from 'antd'
import type { FormInstance } from 'antd'

import DropdownChevron from '@/components/dropdownChevron'
import { layoutDividerBorder } from '@/constant/appearance'
import { cardDockStyles } from '@/constant/theme'
import { useTranslation } from '@/hooks/useTranslation'

import type { TokenUsage } from '../../../../typings/chat'
import type { AIStatus } from '../../../../typings/settings'
import { shouldSendOnEnter } from '../../../../utils/inputSubmission'
import { CHAT } from '../../constant/chat'
import { useComposerResize } from '../../hooks/composerResize'
import { DeepSeekLogo } from '../deepseekLogo'
import './index.scss'

interface Props {
  mode: 'readonly' | 'write'
  onModeChange: (mode: 'readonly' | 'write') => void
  form: FormInstance<{ question: string }>
  busy: boolean
  conversationLoading: boolean
  settingsBusy: boolean
  modelPlaceholder: string
  aiStatus: AIStatus | null
  onSend: (v: { question: string }) => Promise<void>
  onStop: () => void
  onModelChange: (id: string) => Promise<void>
  onDraftChange: (_: unknown, v: { question?: string }) => void
  onOpenHistory?: () => void
  usage: TokenUsage | null
}
export function Composer({ mode, onModeChange, form, busy, conversationLoading, settingsBusy, modelPlaceholder, aiStatus, onSend, onStop, onModelChange, onDraftChange, onOpenHistory, usage }: Props) {
  const { t } = useTranslation()

  const { token } = theme.useToken()
  const { glassControl, detail } = cardDockStyles(token)
  const { container: containerRef, height, minimum, maximum, resizer } = useComposerResize()
  const question = Form.useWatch('question', form) ?? ''
  const tooLong = new TextEncoder().encode(question).length > CHAT.maxQuestionBytes
  const selectedModel = aiStatus?.configured ? aiStatus.models.find((model) => model.id === aiStatus.configId) : undefined
  const modelName = selectedModel?.name ?? t(modelPlaceholder)
  const controlsDisabled = busy || conversationLoading || settingsBusy
  function submit(text: string) {
    if (!controlsDisabled && aiStatus?.configured && text.trim() && new TextEncoder().encode(text).length <= CHAT.maxQuestionBytes) void onSend({ question: text })
  }
  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <div
        className="composer-resizer"
        role="separator"
        aria-label={t('调整聊天输入框高度')}
        aria-orientation="horizontal"
        aria-valuemin={minimum}
        aria-valuemax={maximum}
        aria-valuenow={height}
        tabIndex={0}
        {...resizer}
        style={{
          position: 'absolute',
          insetInline: 0,
          top: -CHAT.composerResize.handleHeight,
          height: CHAT.composerResize.handleHeight,
          cursor: 'row-resize',
          touchAction: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <span style={{ width: token.controlHeight, height: token.lineWidth * 2, borderRadius: token.borderRadius, background: token.colorTextQuaternary }} />
      </div>
      <Form form={form} component={false} onValuesChange={onDraftChange}>
        <Form.Item name="question" noStyle>
          <Sender
            className="agent-composer"
            classNames={{ input: 'agent-composer-input' }}
            styles={{
              root: {
                ...detail,
                height,
                display: 'flex',
                flexDirection: 'column',
                borderColor: token.colorBorderSecondary,
                boxShadow: 'var(--chat-composer-shadow, none)'
              },
              content: { padding: token.paddingSM, ...(height === undefined ? {} : { flex: 1, minHeight: 0 }) },
              input: { border: 0, outline: 'none', boxShadow: 'none', ...(height === undefined ? {} : { height: '100%', overflowY: 'auto' }) },
              footer: { paddingInline: token.paddingSM, paddingBlockEnd: token.paddingSM }
            }}
            aria-label={t('消息')}
            onSubmit={submit}
            onCancel={onStop}
            readOnly={busy || conversationLoading}
            loading={busy}
            submitType="enter"
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              if (shouldSendOnEnter(event.nativeEvent) && !event.ctrlKey && !event.altKey && !event.metaKey) {
                event.preventDefault()
                submit(form.getFieldValue('question') ?? '')
              }
              return false
            }}
            suffix={false}
            autoSize={height === undefined ? CHAT.composerRows : false}
            placeholder={t('向数据库提问…（Enter 发送，Shift+Enter 换行）')}
            footer={
              <Flex align="center" justify="space-between" gap="small" wrap>
                <Flex align="center" gap={token.marginXXS} wrap style={{ minWidth: 0 }}>
                  {onOpenHistory && <Button variant="filled" color="default" aria-label={t('历史会话')} aria-haspopup="dialog" icon={<MenuOutlined />} onClick={onOpenHistory} />}
                  <Dropdown
                    trigger={['click']}
                    placement="topLeft"
                    popupRender={(menu) => (
                      <>
                        {menu}
                        <Flex
                          vertical
                          gap={token.marginXXS}
                          style={{
                            width: `min(${CHAT.modeMenuWidth}px, calc(100vw - ${token.paddingLG * 2}px))`,
                            boxSizing: 'border-box',
                            borderBlockStart: layoutDividerBorder,
                            marginBlockStart: token.marginXXS,
                            padding: token.paddingSM,
                            fontSize: token.fontSizeSM,
                            color: token.colorTextSecondary
                          }}
                        >
                          <div>{t('只读模式仅允许查询。')}</div>
                          <div>{t('完全访问可修改数据和结构，每次执行前都需确认，操作可能无法撤销。删除和清空始终禁止。')}</div>
                          {usage && <div style={{ marginBlockStart: token.marginXXS }}>{t('1M上下文 · 输入 {tokens} token', { tokens: usage.promptTokens })}</div>}
                        </Flex>
                      </>
                    )}
                    menu={{
                      selectable: true,
                      selectedKeys: [mode],
                      items: [
                        {
                          key: 'readonly',
                          icon: <LockOutlined />,
                          label: (
                            <Flex align="center" justify="space-between" gap="middle" style={{ minWidth: token.controlHeight * 4 }}>
                              <span>{t('只读模式')}</span>
                              <span style={{ width: token.fontSize, display: 'inline-flex', justifyContent: 'center' }}>{mode === 'readonly' && <CheckOutlined />}</span>
                            </Flex>
                          )
                        },
                        {
                          key: 'write',
                          icon: <EditOutlined />,
                          label: (
                            <Flex align="center" justify="space-between" gap="middle" style={{ minWidth: token.controlHeight * 4 }}>
                              <span>{t('完全访问模式')}</span>
                              <span style={{ width: token.fontSize, display: 'inline-flex', justifyContent: 'center' }}>{mode === 'write' && <CheckOutlined />}</span>
                            </Flex>
                          )
                        }
                      ],
                      onClick: ({ key }) => {
                        if (key === 'readonly' || key === 'write') onModeChange(key)
                      }
                    }}
                  >
                    <Button
                      variant="filled"
                      color="default"
                      aria-label={t('操作模式')}
                      disabled={controlsDisabled}
                      icon={mode === 'write' ? <EditOutlined /> : <LockOutlined />}
                      style={{ ...glassControl, color: mode === 'write' && !controlsDisabled ? token.colorWarningText : undefined }}
                    >
                      {mode === 'write' ? t('完全访问模式') : t('只读模式')}
                      <DropdownChevron disabled={controlsDisabled} />
                    </Button>
                  </Dropdown>
                </Flex>
                <Flex align="center" gap={token.marginXS} style={{ minWidth: 0, maxWidth: '100%', marginInlineStart: 'auto' }}>
                  <Dropdown
                    trigger={['click']}
                    placement="topRight"
                    menu={{
                      selectedKeys: aiStatus ? [aiStatus.configId] : [],
                      items: aiStatus?.models.map((model) => ({ key: model.id, label: model.name, icon: <DeepSeekLogo badge="compact" /> })) ?? [],
                      onClick: ({ key }) => {
                        void onModelChange(key)
                      }
                    }}
                  >
                    <Button
                      variant="filled"
                      color="default"
                      aria-label={t('当前模型')}
                      disabled={controlsDisabled || !aiStatus?.models.length}
                      title={aiStatus && !aiStatus.models.length ? t('请在左侧 Dock 的系统设置中添加模型') : modelName}
                      icon={selectedModel && <DeepSeekLogo badge="compact" />}
                      style={{ ...glassControl, minWidth: 0, maxWidth: CHAT.modelSelectorWidth, paddingInline: token.paddingXS }}
                      styles={{ icon: { flexShrink: 0 } }}
                    >
                      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{modelName}</span>
                      <DropdownChevron disabled={controlsDisabled || !aiStatus?.models.length} />
                    </Button>
                  </Dropdown>
                  {busy ? (
                    <Button
                      {...CHAT.iconButton}
                      danger
                      style={{ flexShrink: 0 }}
                      aria-label={t('停止生成')}
                      icon={<span aria-hidden="true" style={{ display: 'block', width: token.sizeXS, height: token.sizeXS, background: 'currentColor', borderRadius: token.borderRadiusXS }} />}
                      onClick={onStop}
                    />
                  ) : (
                    <Button
                      {...CHAT.iconButton}
                      type="primary"
                      style={{ ...glassControl, borderRadius: '50%', flexShrink: 0 }}
                      onClick={() => submit(question)}
                      aria-label={t('发送消息')}
                      icon={<ArrowUpOutlined />}
                      disabled={controlsDisabled || !aiStatus?.configured || tooLong}
                    />
                  )}
                </Flex>
              </Flex>
            }
          />
        </Form.Item>
      </Form>
      {tooLong && <Alert type="warning" showIcon title={t('消息超过 256 KiB，请缩短内容或分段发送。')} style={{ marginTop: token.marginXS }} />}
    </div>
  )
}
