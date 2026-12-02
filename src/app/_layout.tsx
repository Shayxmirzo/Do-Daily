import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router'
import { AuthProvider } from '../context/auth-context'
import {
  AppSettingsProvider,
  useAppSettings,
} from '../context/app-settings-context'
import { TaskProvider } from '../context/task-context'
import { UserProfileProvider } from '../context/user-profile-context'

function RootNavigator() {
  const { resolvedTheme, colors } = useAppSettings()
  const navTheme = resolvedTheme === 'dark' ? DarkTheme : DefaultTheme

  return (
    <ThemeProvider
      value={{
        ...navTheme,
        colors: {
          ...navTheme.colors,
          background: colors.background,
          card: colors.card,
          text: colors.text,
          border: colors.border,
          primary: colors.accent,
        },
      }}
    >
      <AuthProvider>
        <UserProfileProvider>
          <TaskProvider>
            <Stack screenOptions={{ headerShown: false }} />
          </TaskProvider>
        </UserProfileProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default function RootLayout() {
  return (
    <AppSettingsProvider>
      <RootNavigator />
    </AppSettingsProvider>
  )
}
