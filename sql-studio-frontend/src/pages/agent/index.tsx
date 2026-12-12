import { useWorkspace } from '@/agent/hooks/workspace'
import { ChatPage } from '@/agent/pages/chat'
import { ChatLoading } from '@/agent/pages/chat/components/layout'
import { PageErrorsProvider } from '@/components/pageErrors'

export default function AgentPage() {
  const workspace = useWorkspace()
  if (!workspace.ready) return <ChatLoading label="正在恢复会话布局…" />
  return (
    <PageErrorsProvider>
      <ChatPage key={workspace.epoch} workspace={workspace} />
    </PageErrorsProvider>
  )
}
