import { useWorkspace } from '@/agent/hooks/workspace'
import { ChatPage } from '@/agent/pages/chat'
import { ChatLoading } from '@/agent/pages/chat/components/layout'
import { PageErrorsProvider } from '@/components/pageErrors'
import type { ThemeMode } from '@/typings/theme'

interface Props {
  themeMode: ThemeMode
}
export default function AgentPage({ themeMode }: Props) {
  const workspace = useWorkspace()
  if (!workspace.ready) return <ChatLoading dark={themeMode === 'dark'} label="正在恢复会话布局…" />
  return (
    <PageErrorsProvider>
      <ChatPage key={workspace.epoch} workspace={workspace} dark={themeMode === 'dark'} />
    </PageErrorsProvider>
  )
}
