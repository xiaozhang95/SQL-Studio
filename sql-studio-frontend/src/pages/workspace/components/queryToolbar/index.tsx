import { Flex, theme } from 'antd'
import type { ReactNode } from 'react'

import { workspaceToolbarContentGap } from '../../constant/layout'
import type { WorkspaceModel } from '../../hooks/useWorkspace'
import ScopeSelects from '../scopeSelects'

type Props = {
  model: Pick<WorkspaceModel, 'tab' | 'savedConnections' | 'objects' | 'selectConnection' | 'selectObject'>
  disabled: boolean
  runActions?: ReactNode
  children?: ReactNode
}

export default function QueryToolbar({ model, disabled, runActions, children }: Props) {
  const { token } = theme.useToken()
  const { tab, savedConnections, objects, selectConnection, selectObject } = model
  return (
    <Flex
      className="editor-toolbar"
      align="center"
      wrap
      style={{
        flex: 'none',
        position: 'relative',
        zIndex: 1,
        paddingBlockEnd: workspaceToolbarContentGap,
        columnGap: token.marginXS,
        rowGap: token.marginXXS,
        userSelect: 'none'
      }}
    >
      <ScopeSelects
        scope={tab}
        connections={savedConnections}
        objects={objects}
        disabled={disabled}
        onConnection={selectConnection}
        onSelect={selectObject}
        onSchema={(schema) => selectObject(tab.database, undefined, tab.connectionId, schema)}
      />
      {runActions && (
        <Flex align="center" gap={token.marginXXS} wrap>
          {runActions}
        </Flex>
      )}
      {children && (
        <Flex align="center" gap={token.marginXXS} justify="flex-end" wrap style={{ marginInlineStart: 'auto', minWidth: 0 }}>
          {children}
        </Flex>
      )}
    </Flex>
  )
}
