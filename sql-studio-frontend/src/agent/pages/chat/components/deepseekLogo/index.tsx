import type { ComponentProps } from 'react'

import { AIProvider } from '@/ai/typings'
import AIProviderIcon from '@/components/aiProviderIcon'

export function DeepSeekLogo({ badge, size = badge ? undefined : 24, ...props }: Omit<ComponentProps<typeof AIProviderIcon>, 'provider'>) {
  return <AIProviderIcon {...props} provider={AIProvider.DeepSeek} badge={badge} size={size} />
}
