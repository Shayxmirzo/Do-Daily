import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react'
import { useColorScheme } from 'react-native'
import {
  AppPalettes,
  type AppPalette,
  type AppThemeMode,
  type ResolvedTheme,
} from '../constants/theme'
import {
  getLanguageOption,
  isAppLanguage,
  TRANSLATIONS,
  type AppLanguage,
  type LanguageOption,
  type TranslationSchema,
} from '../i18n'

const APP_SETTINGS_KEY = '@do-daily/app-settings-v1'

type StoredAppSettings = {
  themeMode?: AppThemeMode
  language?: AppLanguage
}

function isThemeMode(value: unknown): value is AppThemeMode {
  return value === 'system' || value === 'light' || value === 'dark'
}

export type AppSettingsContextValue = {
  themeMode: AppThemeMode
  resolvedTheme: ResolvedTheme
  isDark: boolean
  colors: AppPalette
  language: AppLanguage
  languageOption: LanguageOption
  locale: string
  isRTL: boolean
  strings: TranslationSchema
  loaded: boolean
  setThemeMode: (mode: AppThemeMode) => void
  setLanguage: (language: AppLanguage) => void
}

const AppSettingsContext = createContext<AppSettingsContextValue | null>(null)

export function AppSettingsProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme()
  const [themeMode, setThemeModeState] = useState<AppThemeMode>('system')
  const [language, setLanguageState] = useState<AppLanguage>('ru')
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let active = true
    AsyncStorage.getItem(APP_SETTINGS_KEY)
      .then((raw) => {
        if (!active || !raw) return
        try {
          const parsed = JSON.parse(raw) as StoredAppSettings
          if (isThemeMode(parsed.themeMode)) {
            setThemeModeState(parsed.themeMode)
          }
          if (isAppLanguage(parsed.language)) {
            setLanguageState(parsed.language)
          }
        } catch {
          // ignore corrupted settings cache
        }
      })
      .finally(() => {
        if (active) setLoaded(true)
      })

    return () => {
      active = false
    }
  }, [])

  const persistSettings = useCallback(
    (nextThemeMode: AppThemeMode, nextLanguage: AppLanguage) => {
      void AsyncStorage.setItem(
        APP_SETTINGS_KEY,
        JSON.stringify({ themeMode: nextThemeMode, language: nextLanguage }),
      ).catch(() => {})
    },
    [],
  )

  const setThemeMode = useCallback(
    (mode: AppThemeMode) => {
      setThemeModeState(mode)
      persistSettings(mode, language)
    },
    [language, persistSettings],
  )

  const setLanguage = useCallback(
    (nextLang: AppLanguage) => {
      setLanguageState(nextLang)
      persistSettings(themeMode, nextLang)
    },
    [persistSettings, themeMode],
  )

  const resolvedTheme: ResolvedTheme =
    themeMode === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : themeMode

  const languageOption = useMemo(
    () => getLanguageOption(language),
    [language],
  )

  const value = useMemo<AppSettingsContextValue>(
    () => ({
      themeMode,
      resolvedTheme,
      isDark: resolvedTheme === 'dark',
      colors: AppPalettes[resolvedTheme],
      language,
      languageOption,
      locale: languageOption.locale,
      isRTL: Boolean(languageOption.isRTL),
      strings: TRANSLATIONS[language],
      loaded,
      setThemeMode,
      setLanguage,
    }),
    [
      language,
      languageOption,
      loaded,
      resolvedTheme,
      setLanguage,
      setThemeMode,
      themeMode,
    ],
  )

  return (
    <AppSettingsContext.Provider value={value}>
      {children}
    </AppSettingsContext.Provider>
  )
}

export function useAppSettings(): AppSettingsContextValue {
  const ctx = useContext(AppSettingsContext)
  if (!ctx) {
    throw new Error('useAppSettings must be used within AppSettingsProvider.')
  }
  return ctx
}

