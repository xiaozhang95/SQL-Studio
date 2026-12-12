import { createContext } from 'react'

import type { ThemeMode } from '@/typings/theme'

export const ThemeModeContext = createContext<ThemeMode>('light')
