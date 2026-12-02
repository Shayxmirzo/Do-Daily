import '@/global.css'
import { Platform } from 'react-native'

export type AppThemeMode = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export type AppPalette = {
  background: string
  backgroundAlt: string
  card: string
  cardMuted: string
  cardCompleted: string
  surface: string
  border: string
  borderSubtle: string
  inputBg: string
  inputBorder: string
  text: string
  textSecondary: string
  textMuted: string
  accent: string
  accentStrong: string
  accentSoft: string
  accentText: string
  tabBar: string
  tabBarBorder: string
  tabInactive: string
  modalBg: string
  modalOverlay: string
  switchTrackOff: string
  switchThumbOff: string
  switchTrackOn: string
  danger: string
  dangerBg: string
  success: string
  successBg: string
  warning: string
  warningBg: string
  todayBg: string
  barTrack: string
  barTotal: string
  statusBar: 'dark-content' | 'light-content'
}

export const AppPalettes: Record<ResolvedTheme, AppPalette> = {
  light: {
    background: '#F8F7FC',
    backgroundAlt: '#F5F5FA',
    card: '#FFFFFF',
    cardMuted: '#F6F5FA',
    cardCompleted: '#FAF9FE',
    surface: '#EEEAFB',
    border: '#ECEAF6',
    borderSubtle: '#F1EFF8',
    inputBg: '#FFFFFF',
    inputBorder: '#E8E6ED',
    text: '#1E1F24',
    textSecondary: '#717382',
    textMuted: '#9995AD',
    accent: '#6C5DD3',
    accentStrong: '#7357E8',
    accentSoft: '#F0ECFF',
    accentText: '#5F4FD1',
    tabBar: '#F0EFF5',
    tabBarBorder: '#E6E4F0',
    tabInactive: '#8E91A4',
    modalBg: '#FFFFFF',
    modalOverlay: 'rgba(24, 20, 38, 0.45)',
    switchTrackOff: '#D4D2E3',
    switchThumbOff: '#F4F3F9',
    switchTrackOn: '#B7ACF7',
    danger: '#E5484D',
    dangerBg: '#FDECEC',
    success: '#18A765',
    successBg: '#E8F6EE',
    warning: '#E78A20',
    warningBg: '#FFF3E5',
    todayBg: '#EDE9FD',
    barTrack: '#EDEBF5',
    barTotal: '#DDD8F5',
    statusBar: 'dark-content',
  },
  dark: {
    background: '#100F1A',
    backgroundAlt: '#12111E',
    card: '#1C1A2E',
    cardMuted: '#24213A',
    cardCompleted: '#171526',
    surface: '#2B2648',
    border: '#2E2A4A',
    borderSubtle: '#25223D',
    inputBg: '#221F36',
    inputBorder: '#353154',
    text: '#F3F2FC',
    textSecondary: '#ACA8C5',
    textMuted: '#7E7A99',
    accent: '#8B7AE8',
    accentStrong: '#7C68E6',
    accentSoft: '#2A234E',
    accentText: '#B7AAFF',
    tabBar: '#171526',
    tabBarBorder: '#282542',
    tabInactive: '#7E7A99',
    modalBg: '#1C1A2E',
    modalOverlay: 'rgba(0, 0, 0, 0.7)',
    switchTrackOff: '#3A3658',
    switchThumbOff: '#B8B4D0',
    switchTrackOn: '#6C5DD3',
    danger: '#FF6B70',
    dangerBg: '#3A1E27',
    success: '#34D399',
    successBg: '#16382B',
    warning: '#FBBF24',
    warningBg: '#382B16',
    todayBg: '#2E2759',
    barTrack: '#26233D',
    barTotal: '#37325C',
    statusBar: 'light-content',
  },
}

export const Colors = {
  light: {
    text: AppPalettes.light.text,
    background: AppPalettes.light.background,
    backgroundElement: AppPalettes.light.card,
    backgroundSelected: AppPalettes.light.surface,
    textSecondary: AppPalettes.light.textSecondary,
  },
  dark: {
    text: AppPalettes.dark.text,
    background: AppPalettes.dark.background,
    backgroundElement: AppPalettes.dark.card,
    backgroundSelected: AppPalettes.dark.surface,
    textSecondary: AppPalettes.dark.textSecondary,
  },
} as const

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
})

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0
export const MaxContentWidth = 800
