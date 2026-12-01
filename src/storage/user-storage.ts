import AsyncStorage from '@react-native-async-storage/async-storage'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../api/supabase'
import {
  cacheRemoteAvatarLocally,
  deleteLocalAvatar,
  isLocalAvatarPresent,
} from '../services/avatar-storage'

export type UserProfile = {
  name: string
  email: string
  bio: string
  avatarEmoji: string
  avatarUri?: string | null // persistent local file URI on device
  avatarUrl?: string | null // public Supabase Storage URL in DB
  dailyGoal: number
  notificationsEnabled: boolean
  soundsEnabled: boolean
  xp?: number
  streak?: number
}

const USER_PROFILE_KEY_PREFIX = 'user_profile'
const LEGACY_USER_PROFILE_KEY = 'user_profile'
const USER_PROFILE_MIGRATION_KEY = '@do-daily/user-profile-scope-migration-v1'

function getUserProfileKey(user?: User | null): string {
  return user?.id
    ? `${USER_PROFILE_KEY_PREFIX}:${user.id}`
    : `${USER_PROFILE_KEY_PREFIX}:guest`
}

let profileScopeMigration: Promise<void> | null = null

async function migrateLegacyUserProfile(): Promise<void> {
  const migrationComplete = await AsyncStorage.getItem(USER_PROFILE_MIGRATION_KEY)
  if (migrationComplete === 'true') return

  const legacyProfile = await AsyncStorage.getItem(LEGACY_USER_PROFILE_KEY)
  if (legacyProfile !== null) {
    const guestProfileKey = getUserProfileKey()
    const guestProfile = await AsyncStorage.getItem(guestProfileKey)
    if (guestProfile === null) {
      await AsyncStorage.setItem(guestProfileKey, legacyProfile)
    }
    await AsyncStorage.removeItem(LEGACY_USER_PROFILE_KEY)
  }

  await AsyncStorage.setItem(USER_PROFILE_MIGRATION_KEY, 'true')
}

async function ensureProfileScopeMigration(): Promise<void> {
  if (!profileScopeMigration) {
    profileScopeMigration = migrateLegacyUserProfile().catch((error: unknown) => {
      profileScopeMigration = null
      throw error
    })
  }
  await profileScopeMigration
}

export const defaultUserProfile: UserProfile = {
  name: 'Пользователь',
  email: '',
  bio: 'Каждый день — шаг к поставленной цели 🎯',
  avatarEmoji: '⚡',
  avatarUri: null,
  avatarUrl: null,
  dailyGoal: 5,
  notificationsEnabled: true,
  soundsEnabled: true,
  xp: 0,
  streak: 0,
}

async function syncProfileRowToCloud(profile: UserProfile, user: User): Promise<void> {
  const basePayload = {
    id: user.id,
    name: profile.name,
    email: profile.email || user.email || null,
    bio: profile.bio,
    avatar_emoji: profile.avatarEmoji,
    daily_goal: profile.dailyGoal,
    notifications_enabled: profile.notificationsEnabled,
    sounds_enabled: profile.soundsEnabled,
    updated_at: new Date().toISOString(),
  }

  let { error } = await supabase
    .from('profiles')
    .upsert(
      {
        ...basePayload,
        avatar_url: profile.avatarUrl ?? null,
      },
      { onConflict: 'id' },
    )
    .select('id')
    .maybeSingle()

  // Fallback when avatar_url migration has not yet been applied in Supabase
  if (error && error.message.toLowerCase().includes('avatar_url')) {
    const retry = await supabase
      .from('profiles')
      .upsert(basePayload, { onConflict: 'id' })
      .select('id')
      .maybeSingle()
    error = retry.error
  }

  if (error) {
    console.warn(
      '[ProfileSync] Cloud save failed; profile was saved locally:',
      error.message,
    )
  }
}

/**
 * Loads the locally cached user profile from AsyncStorage without network I/O.
 */
export async function loadLocalUserProfile(user?: User | null): Promise<UserProfile> {
  await ensureProfileScopeMigration()
  const userProfileKey = getUserProfileKey(user)
  let profile = { ...defaultUserProfile }

  const raw = await AsyncStorage.getItem(userProfileKey)
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<UserProfile>
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        const storedAvatarUri = typeof parsed.avatarUri === 'string' ? parsed.avatarUri : null
        profile = {
          name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : defaultUserProfile.name,
          email: typeof parsed.email === 'string' ? parsed.email : defaultUserProfile.email,
          bio: typeof parsed.bio === 'string' ? parsed.bio : defaultUserProfile.bio,
          avatarEmoji: typeof parsed.avatarEmoji === 'string' ? parsed.avatarEmoji : defaultUserProfile.avatarEmoji,
          avatarUri: isLocalAvatarPresent(storedAvatarUri) ? storedAvatarUri : null,
          avatarUrl: typeof parsed.avatarUrl === 'string' ? parsed.avatarUrl : null,
          dailyGoal: typeof parsed.dailyGoal === 'number' && parsed.dailyGoal >= 1 && parsed.dailyGoal <= 30
            ? parsed.dailyGoal
            : defaultUserProfile.dailyGoal,
          notificationsEnabled: typeof parsed.notificationsEnabled === 'boolean'
            ? parsed.notificationsEnabled
            : defaultUserProfile.notificationsEnabled,
          soundsEnabled: typeof parsed.soundsEnabled === 'boolean'
            ? parsed.soundsEnabled
            : defaultUserProfile.soundsEnabled,
          xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
          streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
        }
      }
    } catch {
      // ignore parse error, fallback to default
    }
  }

  if (user?.user_metadata?.name && profile.name === defaultUserProfile.name) {
    profile.name = user.user_metadata.name
  }
  if (user?.email && !profile.email) {
    profile.email = user.email
  }

  return profile
}

/**
 * Fetches the latest profile from Supabase and merges it with the local cache.
 */
export async function fetchRemoteUserProfile(
  user: User,
  localProfile: UserProfile,
): Promise<UserProfile | null> {
  const userProfileKey = getUserProfileKey(user)
  let profile = localProfile

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle()

    if (!error && data) {
      let nextAvatarUri = profile.avatarUri ?? null
      let nextAvatarUrl = profile.avatarUrl ?? null

      if ('avatar_url' in data) {
        const remoteUrl =
          typeof data.avatar_url === 'string' && data.avatar_url.length > 0
            ? data.avatar_url
            : null

        if (remoteUrl) {
          if (remoteUrl !== nextAvatarUrl || !isLocalAvatarPresent(nextAvatarUri)) {
            const cachedUri = await cacheRemoteAvatarLocally(remoteUrl, user.id)
            nextAvatarUri = cachedUri ?? remoteUrl
          }
          nextAvatarUrl = remoteUrl
        } else if (nextAvatarUrl) {
          // Cloud avatar was explicitly cleared elsewhere
          deleteLocalAvatar(user.id)
          nextAvatarUri = null
          nextAvatarUrl = null
        }
      }

      profile = {
        name: data.name || profile.name,
        email: data.email || user.email || profile.email,
        bio: data.bio ?? profile.bio,
        avatarEmoji: data.avatar_emoji || profile.avatarEmoji,
        avatarUri: nextAvatarUri,
        avatarUrl: nextAvatarUrl,
        dailyGoal: data.daily_goal ?? profile.dailyGoal,
        notificationsEnabled: data.notifications_enabled ?? profile.notificationsEnabled,
        soundsEnabled: data.sounds_enabled ?? profile.soundsEnabled,
        xp: data.xp ?? profile.xp,
        streak: data.streak ?? profile.streak,
      }
      await AsyncStorage.setItem(userProfileKey, JSON.stringify(profile))
      return profile
    } else if (!error && !data) {
      // Ensure a profile row exists in Supabase for older accounts so tasks FK never fails
      await syncProfileRowToCloud(profile, user)
    } else if (error) {
      console.warn(
        '[ProfileSync] Could not fetch profile; using its local cache:',
        error.message,
      )
    }
  } catch (error) {
    console.warn(
      '[ProfileSync] Could not fetch profile; using its local cache:',
      error instanceof Error ? error.message : 'Unexpected profile fetch error.',
    )
  }

  return null
}

export async function loadUserProfile(user?: User | null): Promise<UserProfile> {
  const localProfile = await loadLocalUserProfile(user)
  if (user?.id) {
    const remoteProfile = await fetchRemoteUserProfile(user, localProfile)
    if (remoteProfile) {
      return remoteProfile
    }
  }
  return localProfile
}

export async function saveLocalUserProfile(
  profile: UserProfile,
  user?: User | null,
): Promise<void> {
  await ensureProfileScopeMigration()
  await AsyncStorage.setItem(getUserProfileKey(user), JSON.stringify(profile))
}

export async function syncUserProfileToCloud(
  profile: UserProfile,
  user?: User | null,
): Promise<void> {
  if (!user?.id) return
  try {
    await syncProfileRowToCloud(profile, user)
  } catch (error) {
    console.warn(
      '[ProfileSync] Cloud save failed; profile was saved locally:',
      error instanceof Error ? error.message : 'Unexpected profile save error.',
    )
  }
}

export async function saveUserProfile(profile: UserProfile, user?: User | null): Promise<void> {
  await saveLocalUserProfile(profile, user)
  await syncUserProfileToCloud(profile, user)
}

export async function resetUserProfile(user?: User | null): Promise<UserProfile> {
  await ensureProfileScopeMigration()
  deleteLocalAvatar(user?.id)
  await AsyncStorage.removeItem(getUserProfileKey(user))
  return { ...defaultUserProfile }
}

