import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import { useAuth } from './auth-context'
import {
  defaultUserProfile,
  fetchRemoteUserProfile,
  loadLocalUserProfile,
  loadUserProfile,
  saveLocalUserProfile,
  syncUserProfileToCloud,
  type UserProfile,
} from '../storage/user-storage'

type UserProfileContextValue = {
  profile: UserProfile
  loading: boolean
  error: string | null
  refreshProfile: () => Promise<UserProfile>
  saveProfile: (profile: UserProfile) => Promise<void>
}

type ProfileState = {
  ownerId: string | null | undefined
  profile: UserProfile
  loading: boolean
  error: string | null
}

const UserProfileContext = createContext<UserProfileContextValue | null>(null)

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'An unexpected profile storage error occurred.'
}

export function UserProfileProvider({ children }: PropsWithChildren) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const activeUserIdRef = useRef<string | null>(userId)
  const writeVersionRef = useRef(0)
  const [state, setState] = useState<ProfileState>({
    ownerId: undefined,
    profile: { ...defaultUserProfile },
    loading: true,
    error: null,
  })

  useEffect(() => {
    let active = true
    activeUserIdRef.current = userId
    const loadVersion = writeVersionRef.current

    loadLocalUserProfile(user)
      .then((localProfile) => {
        if (!active) return
        if (writeVersionRef.current === loadVersion) {
          setState({ ownerId: userId, profile: localProfile, loading: false, error: null })
        }

        if (!user?.id) return
        void fetchRemoteUserProfile(user, localProfile).then((remoteProfile) => {
          if (
            active &&
            remoteProfile &&
            activeUserIdRef.current === userId &&
            writeVersionRef.current === loadVersion
          ) {
            setState({
              ownerId: userId,
              profile: remoteProfile,
              loading: false,
              error: null,
            })
          }
        })
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            ownerId: userId,
            profile: { ...defaultUserProfile },
            loading: false,
            error: errorMessage(error),
          })
        }
      })

    return () => {
      active = false
    }
  }, [user, userId])

  const refreshProfile = useCallback(async () => {
    const refreshVersion = writeVersionRef.current
    try {
      const profile = await loadUserProfile(user)
      if (
        activeUserIdRef.current === userId &&
        writeVersionRef.current === refreshVersion
      ) {
        setState({ ownerId: userId, profile, loading: false, error: null })
      }
      return profile
    } catch (error) {
      if (activeUserIdRef.current === userId) {
        setState({
          ownerId: userId,
          profile: { ...defaultUserProfile },
          loading: false,
          error: errorMessage(error),
        })
      }
      throw error
    }
  }, [user, userId])

  const saveProfile = useCallback(
    async (profile: UserProfile) => {
      writeVersionRef.current += 1
      if (activeUserIdRef.current === userId) {
        setState({ ownerId: userId, profile, loading: false, error: null })
      }
      await saveLocalUserProfile(profile, user)
      void syncUserProfileToCloud(profile, user)
    },
    [user, userId],
  )

  const currentState = state.ownerId === userId ? state : null

  const value = useMemo(
    () => ({
      profile: currentState?.profile ?? defaultUserProfile,
      loading: currentState?.loading ?? true,
      error: currentState?.error ?? null,
      refreshProfile,
      saveProfile,
    }),
    [currentState, refreshProfile, saveProfile],
  )

  return (
    <UserProfileContext.Provider value={value}>
      {children}
    </UserProfileContext.Provider>
  )
}

export function useUserProfile(): UserProfileContextValue {
  const context = useContext(UserProfileContext)
  if (context === null) {
    throw new Error('useUserProfile must be used within a UserProfileProvider.')
  }
  return context
}
