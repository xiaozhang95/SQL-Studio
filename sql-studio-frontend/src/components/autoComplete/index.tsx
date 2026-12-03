import { AutoComplete as AntAutoComplete, theme } from 'antd'
import type { AutoCompleteProps } from 'antd'
import type { ComponentProps } from 'react'

import { selectPopupRootStyle } from '@/constant/appearance'

type Props = Omit<AutoCompleteProps<string>, 'styles'> & Pick<ComponentProps<typeof AntAutoComplete>, 'ref'>

export default function AutoComplete(props: Props) {
  const { token } = theme.useToken()

  return <AntAutoComplete<string> {...props} styles={{ popup: { root: selectPopupRootStyle(token) } }} />
}
