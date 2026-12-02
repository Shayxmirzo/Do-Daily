import { useAppSettings } from '@/context/app-settings-context'

export function useTheme() {
  return useAppSettings().colors
}
