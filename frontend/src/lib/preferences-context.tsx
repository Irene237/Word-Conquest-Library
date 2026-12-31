import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from './auth-context'
import { authService, type User } from './auth'

export type Theme = User['theme']
export type Language = User['language']

interface PreferencesContextType {
  theme: Theme
  language: Language
  setTheme: (theme: Theme) => Promise<void>
  setLanguage: (language: Language) => Promise<void>
}

const PreferencesContext = createContext<PreferencesContextType | null>(null)


export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const [theme, setThemeState] = useState<Theme>("clair")
  const [language, setLanguageState] = useState<Language>("fr")

  useEffect(() => {
    if (loading) return

    if (user) {
      setThemeState(user.theme || 'clair')
      setLanguageState(user.language || 'fr')
    } else {
      setThemeState('clair')
      setLanguageState('fr')
    }
  }, [user, loading])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.lang = language
    localStorage.setItem('app_theme', theme)
    localStorage.setItem('app_language', language)
  }, [theme, language])

  const setTheme = useCallback(async (value: Theme) => {
    if (user) await authService.updatePreferences({ theme: value })
    setThemeState(value)
  }, [user])

  const setLanguage = useCallback(async (value: Language) => {
    if (user) await authService.updatePreferences({ language: value })
    setLanguageState(value)
  }, [user])

  return (
    <PreferencesContext.Provider value={{ theme, language, setTheme, setLanguage }}>
      {children}
    </PreferencesContext.Provider>
  )
}

export function usePreferences() {
  const context = useContext(PreferencesContext)
  if (!context) {
    throw new Error('usePreferences doit être utilisé dans PreferencesProvider.')
  }
  return context
}