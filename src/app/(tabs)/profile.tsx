import Ionicons from '@expo/vector-icons/Ionicons'
import { Image } from 'expo-image'
import type { ImagePickerAsset } from 'expo-image-picker'
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { AppLogo } from '../../components/app-logo'
import type { AppThemeMode } from '../../constants/theme'
import { useAppSettings } from '../../context/app-settings-context'
import { useAuth } from '../../context/auth-context'
import { useTasks } from '../../context/task-context'
import { useUserProfile } from '../../context/user-profile-context'
import { useKeyboardHeight } from '../../hooks/use-keyboard-height'
import { formatTemplate, SUPPORTED_LANGUAGES } from '../../i18n'
import {
  deleteLocalAvatar,
  pickAvatarFromGallery,
  removeAvatarFromCloud,
  saveAvatarLocally,
  uploadAvatarToCloud,
} from '../../services/avatar-storage'
import type { UserProfile } from '../../storage/user-storage'
import { router, type Href } from 'expo-router'

const avatarPresets = ['⚡', '🚀', '🎯', '🦁', '🌟', '🎨', '🧠', '🏆', '☕', '🔥']

export default function ProfileScreen() {
  const { user, signOut } = useAuth()
  const {
    colors,
    languageOption,
    strings,
    themeMode,
    setLanguage,
    setThemeMode,
  } = useAppSettings()
  const { tasks, loading: tasksLoading, storageError, deleteTask, refreshTasks } = useTasks()
  const {
    profile,
    loading: isProfileLoading,
    error: profileError,
    refreshProfile,
    saveProfile,
  } = useUserProfile()
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false)
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false)

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await Promise.all([
        refreshTasks(),
        refreshProfile(),
      ])
    } finally {
      setRefreshing(false)
    }
  }, [refreshTasks, refreshProfile])

  // Edit form state
  const [draftName, setDraftName] = useState('')
  const [draftEmail, setDraftEmail] = useState('')
  const [draftBio, setDraftBio] = useState('')
  const [draftEmoji, setDraftEmoji] = useState('⚡')
  const [draftAvatarPreview, setDraftAvatarPreview] = useState<string | null>(null)
  const [pendingAvatarAsset, setPendingAvatarAsset] = useState<ImagePickerAsset | null>(null)
  const [pendingRemoveAvatar, setPendingRemoveAvatar] = useState(false)
  const [isUpdatingAvatar, setIsUpdatingAvatar] = useState(false)
  const keyboardHeight = useKeyboardHeight()
  const emailInputRef = useRef<ComponentRef<typeof TextInput>>(null)
  const bioInputRef = useRef<ComponentRef<typeof TextInput>>(null)

  const activeAvatarSource = profile.avatarUri || profile.avatarUrl || null

  useEffect(() => {
    if (profileError) {
      Alert.alert(strings.profile.profileLoadErrorTitle, profileError)
    }
  }, [profileError, strings.profile.profileLoadErrorTitle])

  // User statistics based on tasks
  const completedTasks = useMemo(
    () => tasks.filter((t) => t.status === 'completed').length,
    [tasks],
  )
  const totalTasks = tasks.length
  const completionRate =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

  // Gamification: XP & Level system
  const xp = completedTasks * 35
  const xpPerLevel = 100
  const currentLevel = Math.floor(xp / xpPerLevel) + 1
  const xpInCurrentLevel = xp % xpPerLevel
  const xpProgressPercent = Math.min(Math.round((xpInCurrentLevel / xpPerLevel) * 100), 100)

  const levelTitle = useMemo(() => {
    const idx = Math.min(Math.max(currentLevel - 1, 0), strings.profile.levels.length - 1)
    return strings.profile.levels[idx]
  }, [currentLevel, strings.profile.levels])

  // Count study tasks completed for achievements
  const studyTasksCompleted = useMemo(
    () => tasks.filter((t) => t.category === 'study' && t.status === 'completed').length,
    [tasks],
  )

  // Achievements definition
  const achievements = useMemo(
    () => [
      {
        id: 'first_step',
        icon: 'rocket-outline',
        title: strings.profile.achFirstTitle,
        description: strings.profile.achFirstDesc,
        unlocked: completedTasks >= 1,
        color: '#7557E8',
      },
      {
        id: 'on_fire',
        icon: 'flame-outline',
        title: strings.profile.achFireTitle,
        description: strings.profile.achFireDesc,
        unlocked: completedTasks >= 5,
        color: '#FF6B00',
      },
      {
        id: 'scholar',
        icon: 'school-outline',
        title: strings.profile.achScholarTitle,
        description: strings.profile.achScholarDesc,
        unlocked: studyTasksCompleted >= 3,
        color: '#18A765',
      },
      {
        id: 'champion',
        icon: 'trophy-outline',
        title: strings.profile.achChampionTitle,
        description: strings.profile.achChampionDesc,
        unlocked: completedTasks >= 10,
        color: '#E78A20',
      },
    ],
    [completedTasks, strings.profile, studyTasksCompleted],
  )

  // Open edit modal and preload fields
  const handleOpenEdit = () => {
    if (isProfileLoading || isSavingProfile || isUpdatingAvatar) {
      return
    }
    setDraftName(profile.name)
    setDraftEmail(profile.email)
    setDraftBio(profile.bio)
    setDraftEmoji(profile.avatarEmoji)
    setDraftAvatarPreview(activeAvatarSource)
    setPendingAvatarAsset(null)
    setPendingRemoveAvatar(false)
    setIsEditModalOpen(true)
  }

  const saveProfileUpdate = useCallback(
    async (updated: UserProfile) => {
      try {
        await saveProfile(updated)
        return true
      } catch (error) {
        Alert.alert(
          strings.profile.saveErrorTitle,
          error instanceof Error ? error.message : strings.common.storageError,
        )
        return false
      }
    },
    [saveProfile, strings.common.storageError, strings.profile.saveErrorTitle],
  )

  const persistPickedAvatar = useCallback(
    async (asset: ImagePickerAsset): Promise<{ avatarUri: string; avatarUrl: string | null }> => {
      const localUri = await saveAvatarLocally(asset, user?.id)
      let remoteUrl = profile.avatarUrl ?? null
      if (user?.id) {
        const uploadedUrl = await uploadAvatarToCloud({
          userId: user.id,
          localUri,
          mimeType: asset.mimeType,
          base64: asset.base64,
        })
        if (uploadedUrl) {
          remoteUrl = uploadedUrl
        }
      }
      return { avatarUri: localUri, avatarUrl: remoteUrl }
    },
    [profile.avatarUrl, user],
  )

  const handlePickAvatarImmediate = useCallback(async () => {
    if (isProfileLoading || isSavingProfile || isUpdatingAvatar) {
      return
    }
    try {
      const picked = await pickAvatarFromGallery()
      if (picked.canceled) {
        return
      }
      setIsUpdatingAvatar(true)
      const { avatarUri, avatarUrl } = await persistPickedAvatar(picked.asset)
      await saveProfileUpdate({
        ...profile,
        avatarUri,
        avatarUrl,
      })
    } catch (error) {
      Alert.alert(
        strings.profile.photoUpdateErrorTitle,
        error instanceof Error ? error.message : strings.profile.photoUpdateErrorTitle,
      )
    } finally {
      setIsUpdatingAvatar(false)
    }
  }, [
    isProfileLoading,
    isSavingProfile,
    isUpdatingAvatar,
    persistPickedAvatar,
    profile,
    saveProfileUpdate,
    strings.profile.photoUpdateErrorTitle,
  ])

  const handleRemoveAvatarImmediate = useCallback(async () => {
    if (isProfileLoading || isSavingProfile || isUpdatingAvatar) {
      return
    }
    setIsUpdatingAvatar(true)
    try {
      deleteLocalAvatar(user?.id)
      if (user?.id) {
        await removeAvatarFromCloud(user.id)
      }
      await saveProfileUpdate({
        ...profile,
        avatarUri: null,
        avatarUrl: null,
      })
    } finally {
      setIsUpdatingAvatar(false)
    }
  }, [isProfileLoading, isSavingProfile, isUpdatingAvatar, profile, saveProfileUpdate, user])

  const handleAvatarPress = () => {
    if (isProfileLoading || isSavingProfile || isUpdatingAvatar) {
      return
    }
    if (!activeAvatarSource) {
      void handlePickAvatarImmediate()
      return
    }
    Alert.alert(strings.profile.photoMenuTitle, strings.profile.photoMenuMsg, [
      { text: strings.profile.pickGallery, onPress: () => void handlePickAvatarImmediate() },
      {
        text: strings.profile.removePhoto,
        style: 'destructive',
        onPress: () => void handleRemoveAvatarImmediate(),
      },
      { text: strings.common.cancel, style: 'cancel' },
    ])
  }

  const handlePickDraftAvatar = async () => {
    Keyboard.dismiss()
    if (isSavingProfile) {
      return
    }
    try {
      const picked = await pickAvatarFromGallery()
      if (picked.canceled) {
        return
      }
      setDraftAvatarPreview(picked.asset.uri)
      setPendingAvatarAsset(picked.asset)
      setPendingRemoveAvatar(false)
    } catch (error) {
      Alert.alert(
        strings.profile.galleryErrorTitle,
        error instanceof Error ? error.message : strings.profile.galleryErrorTitle,
      )
    }
  }

  // Save updated profile
  const handleSaveProfile = async () => {
    Keyboard.dismiss()
    if (isSavingProfile) {
      return
    }
    const trimmedName = draftName.trim() || strings.common.defaultUserName
    let nextAvatarUri = profile.avatarUri ?? null
    let nextAvatarUrl = profile.avatarUrl ?? null

    setIsSavingProfile(true)
    setIsUpdatingAvatar(true)
    try {
      if (pendingAvatarAsset) {
        const persisted = await persistPickedAvatar(pendingAvatarAsset)
        nextAvatarUri = persisted.avatarUri
        nextAvatarUrl = persisted.avatarUrl
      } else if (pendingRemoveAvatar) {
        deleteLocalAvatar(user?.id)
        if (user?.id) {
          await removeAvatarFromCloud(user.id)
        }
        nextAvatarUri = null
        nextAvatarUrl = null
      }

      const updated: UserProfile = {
        ...profile,
        name: trimmedName,
        email: draftEmail.trim(),
        bio: draftBio.trim(),
        avatarEmoji: draftEmoji,
        avatarUri: nextAvatarUri,
        avatarUrl: nextAvatarUrl,
      }
      if (await saveProfileUpdate(updated)) {
        setIsEditModalOpen(false)
      }
    } catch (error) {
      Alert.alert(
        strings.profile.photoUpdateErrorTitle,
        error instanceof Error ? error.message : strings.common.storageError,
      )
    } finally {
      setIsSavingProfile(false)
      setIsUpdatingAvatar(false)
    }
  }

  // Toggle notification preference
  const handleToggleNotifications = async (val: boolean) => {
    const updated = { ...profile, notificationsEnabled: val }
    await saveProfileUpdate(updated)
  }

  // Toggle sound preference
  const handleToggleSounds = async (val: boolean) => {
    const updated = { ...profile, soundsEnabled: val }
    await saveProfileUpdate(updated)
  }

  // Adjust daily goal
  const handleAdjustGoal = useCallback(
    async (delta: number) => {
      const newGoal = Math.max(1, Math.min(30, profile.dailyGoal + delta))
      if (newGoal === profile.dailyGoal) {
        return
      }
      const updated = { ...profile, dailyGoal: newGoal }
      await saveProfileUpdate(updated)
    },
    [profile, saveProfileUpdate],
  )

  // Clear completed tasks
  const handleClearCompleted = () => {
    if (tasksLoading || storageError) {
      Alert.alert(
        strings.profile.tasksUnavailable,
        storageError ?? strings.profile.waitTasksLoad,
      )
      return
    }

    const completedList = tasks.filter((t) => t.status === 'completed')
    if (completedList.length === 0) {
      Alert.alert(strings.profile.noTasksTitle, strings.profile.noCompletedMsg)
      return
    }

    Alert.alert(
      strings.profile.clearCompletedTitle,
      formatTemplate(strings.profile.clearCompletedMsg, { count: completedList.length }),
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.profile.clearBtn,
          style: 'destructive',
          onPress: async () => {
            try {
              for (const t of completedList) {
                await deleteTask(t.id)
              }
            } catch (error) {
              Alert.alert(
                strings.profile.clearErrorTitle,
                formatTemplate(strings.profile.clearErrorMsg, {
                  error:
                    error instanceof Error
                      ? error.message
                      : strings.common.storageError,
                }),
              )
            }
          },
        },
      ],
    )
  }

  const handleSignOut = () => {
    Alert.alert(strings.profile.signOutTitle, strings.profile.signOutMsg, [
      { text: strings.common.cancel, style: 'cancel' },
      {
        text: strings.profile.signOutBtn,
        style: 'destructive',
        onPress: async () => {
          await signOut()
        },
      },
    ])
  }

  // Reset all tasks
  const handleResetAllTasks = () => {
    if (tasksLoading || storageError) {
      Alert.alert(
        strings.profile.tasksUnavailable,
        storageError ?? strings.profile.waitTasksLoad,
      )
      return
    }

    if (tasks.length === 0) {
      Alert.alert(strings.profile.noTasksTitle, strings.profile.resetAllEmptyMsg)
      return
    }

    Alert.alert(
      strings.profile.resetAllTitle,
      strings.profile.resetAllMsg,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.profile.deleteAllBtn,
          style: 'destructive',
          onPress: async () => {
            try {
              for (const t of tasks) {
                await deleteTask(t.id)
              }
            } catch (error) {
              Alert.alert(
                strings.common.deleteTaskError,
                formatTemplate(strings.profile.clearErrorMsg, {
                  error:
                    error instanceof Error
                      ? error.message
                      : strings.common.storageError,
                }),
              )
            }
          },
        },
      ],
    )
  }

  const themeOptions: {
    mode: AppThemeMode
    label: string
    icon: keyof typeof Ionicons.glyphMap
  }[] = [
    { mode: 'system', label: strings.profile.themeSystem, icon: 'contrast-outline' },
    { mode: 'light', label: strings.profile.themeLight, icon: 'sunny-outline' },
    { mode: 'dark', label: strings.profile.themeDark, icon: 'moon-outline' },
  ]

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBar} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.accent]}
            tintColor={colors.accent}
          />
        }
        contentContainerStyle={styles.scrollContent}
      >
        {/* User Card Header */}
        <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.profile.photoLabel}
            onPress={handleAvatarPress}
            disabled={isProfileLoading || isSavingProfile || isUpdatingAvatar}
            style={styles.avatarWrap}
          >
            <View
              style={[
                styles.avatarCircle,
                { backgroundColor: colors.accentSoft, borderColor: colors.border },
              ]}
            >
              {activeAvatarSource ? (
                <Image
                  source={{ uri: activeAvatarSource }}
                  style={styles.avatarImage}
                  contentFit="cover"
                  transition={180}
                />
              ) : (
                <Text style={styles.avatarEmoji}>{profile.avatarEmoji}</Text>
              )}
              {isUpdatingAvatar ? (
                <View style={styles.avatarLoadingOverlay}>
                  <ActivityIndicator color="#FFFFFF" size="small" />
                </View>
              ) : null}
            </View>
            <View
              style={[
                styles.avatarEditBadge,
                { backgroundColor: colors.accent, borderColor: colors.card },
              ]}
            >
              <Ionicons name="camera" size={14} color="#FFFFFF" />
            </View>
          </Pressable>

          <View style={styles.userInfoWrap}>
            <Text style={[styles.userName, { color: colors.text }]}>{profile.name}</Text>
            {user?.email ? (
              <Text style={[styles.userEmail, { color: colors.textSecondary }]}>
                {user.email}
              </Text>
            ) : profile.email ? (
              <Text style={[styles.userEmail, { color: colors.textSecondary }]}>
                {profile.email}
              </Text>
            ) : null}
            {profile.bio ? (
              <Text style={[styles.userBio, { color: colors.textMuted }]}>
                «{profile.bio}»
              </Text>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={handleOpenEdit}
            disabled={isProfileLoading || isSavingProfile}
            style={[styles.editProfileButton, { backgroundColor: colors.accentSoft }]}
          >
            <Ionicons name="create-outline" size={16} color={colors.accent} />
            <Text style={[styles.editProfileButtonText, { color: colors.accent }]}>
              {strings.profile.editProfile}
            </Text>
          </Pressable>
        </View>

        {/* Level & XP Gamification Card */}
        <View style={styles.levelCard}>
          <View style={styles.levelHeader}>
            <View style={styles.levelBadgeWrap}>
              <View style={styles.levelIconBadge}>
                <Ionicons name="star" size={16} color="#FFD700" />
              </View>
              <View>
                <Text style={styles.levelSubtitle}>
                  {formatTemplate(strings.profile.levelLabel, { level: currentLevel })}
                </Text>
                <Text style={styles.levelTitle}>{levelTitle}</Text>
              </View>
            </View>
            <View style={styles.xpWrap}>
              <Text style={styles.xpText}>{xp} XP</Text>
            </View>
          </View>

          {/* XP Progress Bar */}
          <View style={styles.xpBarTrack}>
            <View
              style={[
                styles.xpBarFill,
                { width: `${Math.max(xpProgressPercent, 5)}%` },
              ]}
            />
          </View>

          <View style={styles.xpFooter}>
            <Text style={styles.xpFooterText}>
              {formatTemplate(strings.profile.levelProgress, {
                current: xpInCurrentLevel,
                target: xpPerLevel,
              })}
            </Text>
            <Text style={styles.xpFooterText}>
              {formatTemplate(strings.profile.toNextLevel, {
                remaining: xpPerLevel - xpInCurrentLevel,
              })}
            </Text>
          </View>
        </View>

        {/* 3 Stats Overview Columns */}
        <View style={styles.statsRow}>
          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statBoxValue, { color: colors.text }]}>{totalTasks}</Text>
            <Text style={[styles.statBoxLabel, { color: colors.textSecondary }]}>
              {strings.profile.totalTasks}
            </Text>
          </View>

          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statBoxValue, { color: colors.success }]}>
              {completedTasks}
            </Text>
            <Text style={[styles.statBoxLabel, { color: colors.textSecondary }]}>
              {strings.profile.completed}
            </Text>
          </View>

          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statBoxValue, { color: colors.accent }]}>
              {completionRate}%
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.statBoxLabel, { color: colors.textSecondary }]}
            >
              {strings.profile.efficiency}
            </Text>
          </View>
        </View>

        {/* Achievements Section */}
        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {strings.profile.achievements}
            </Text>
            <Text style={[styles.sectionSubCount, { color: colors.accent }]}>
              {formatTemplate(strings.profile.ofCount, {
                unlocked: achievements.filter((a) => a.unlocked).length,
                total: achievements.length,
              })}
            </Text>
          </View>

          <View style={styles.achievementsGrid}>
            {achievements.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.achievementItem,
                  { backgroundColor: colors.cardMuted, borderColor: colors.border },
                  !item.unlocked && styles.achievementItemLocked,
                ]}
              >
                <View
                  style={[
                    styles.achievementIconCircle,
                    {
                      backgroundColor: item.unlocked
                        ? `${item.color}24`
                        : colors.surface,
                    },
                  ]}
                >
                  <Ionicons
                    name={item.icon as keyof typeof Ionicons.glyphMap}
                    size={22}
                    color={item.unlocked ? item.color : colors.textMuted}
                  />
                </View>

                <View style={styles.achievementTextWrap}>
                  <Text
                    style={[
                      styles.achievementTitle,
                      { color: colors.text },
                      !item.unlocked && { color: colors.textSecondary },
                    ]}
                  >
                    {item.title}
                  </Text>
                  <Text style={[styles.achievementDesc, { color: colors.textSecondary }]}>
                    {item.description}
                  </Text>
                </View>

                {item.unlocked ? (
                  <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                ) : (
                  <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} />
                )}
              </View>
            ))}
          </View>
        </View>

        {/* Daily Goal Setting */}
        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {strings.profile.dailyGoal}
          </Text>
          <View style={styles.goalRow}>
            <View style={styles.goalInfo}>
              <Text style={[styles.goalCountText, { color: colors.accent }]}>
                {formatTemplate(strings.profile.tasksCount, { count: profile.dailyGoal })}
              </Text>
              <Text style={[styles.goalSubText, { color: colors.textSecondary }]}>
                {strings.profile.goalPlanSub}
              </Text>
            </View>

            <View style={styles.goalControls}>
              <Pressable
                onPress={() => handleAdjustGoal(-1)}
                style={[styles.goalBtn, { backgroundColor: colors.accentSoft }]}
                accessibilityRole="button"
                accessibilityLabel="-1"
                disabled={isProfileLoading || isSavingProfile}
              >
                <Ionicons name="remove" size={20} color={colors.accent} />
              </Pressable>

              <Pressable
                onPress={() => handleAdjustGoal(1)}
                style={[styles.goalBtn, { backgroundColor: colors.accentSoft }]}
                accessibilityRole="button"
                accessibilityLabel="+1"
                disabled={isProfileLoading || isSavingProfile}
              >
                <Ionicons name="add" size={20} color={colors.accent} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Settings & Preferences (Theme, Language, Notifications, Sounds) */}
        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {strings.profile.settings}
          </Text>

          {/* Theme Mode Selector */}
          <View style={[styles.themeBlock, { borderBottomColor: colors.borderSubtle }]}>
            <View style={styles.settingLeft}>
              <Ionicons name="color-palette-outline" size={22} color={colors.accent} />
              <Text style={[styles.settingTitle, { color: colors.text }]}>
                {strings.profile.appearance}
              </Text>
            </View>
            <View style={[styles.themeSegmentWrap, { backgroundColor: colors.barTrack }]}>
              {themeOptions.map((opt) => {
                const selected = themeMode === opt.mode
                return (
                  <Pressable
                    key={opt.mode}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setThemeMode(opt.mode)}
                    style={[
                      styles.themeSegmentBtn,
                      selected && { backgroundColor: colors.card },
                    ]}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={15}
                      color={selected ? colors.accent : colors.textSecondary}
                    />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.themeSegmentText,
                        { color: selected ? colors.accent : colors.textSecondary },
                        selected && { fontWeight: '700' },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          {/* Language Picker Row */}
          <Pressable
            accessibilityRole="button"
            onPress={() => setIsLanguageModalOpen(true)}
            style={[styles.settingRow, { borderBottomColor: colors.borderSubtle }]}
          >
            <View style={styles.settingLeft}>
              <Ionicons name="language-outline" size={22} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingTitle, { color: colors.text }]}>
                  {strings.profile.languageLabel}
                </Text>
                <Text style={[styles.settingSubtitle, { color: colors.textSecondary }]}>
                  {strings.profile.languageSub}
                </Text>
              </View>
            </View>
            <View style={[styles.langCurrentPill, { backgroundColor: colors.accentSoft }]}>
              <Text style={styles.langFlag}>{languageOption.flag}</Text>
              <Text style={[styles.langCurrentName, { color: colors.accent }]}>
                {languageOption.nativeName}
              </Text>
              <Ionicons name="chevron-forward" size={14} color={colors.accent} />
            </View>
          </Pressable>

          <View style={[styles.settingRow, { borderBottomColor: colors.borderSubtle }]}>
            <View style={styles.settingLeft}>
              <Ionicons name="notifications-outline" size={22} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingTitle, { color: colors.text }]}>
                  {strings.profile.notifications}
                </Text>
                <Text style={[styles.settingSubtitle, { color: colors.textSecondary }]}>
                  {strings.profile.notificationsSub}
                </Text>
              </View>
            </View>
            <Switch
              value={profile.notificationsEnabled}
              onValueChange={handleToggleNotifications}
              disabled={isProfileLoading || isSavingProfile}
              trackColor={{ false: colors.switchTrackOff, true: colors.switchTrackOn }}
              thumbColor={profile.notificationsEnabled ? colors.accent : colors.switchThumbOff}
            />
          </View>

          <View style={[styles.settingRow, { borderBottomWidth: 0 }]}>
            <View style={styles.settingLeft}>
              <Ionicons name="volume-medium-outline" size={22} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingTitle, { color: colors.text }]}>
                  {strings.profile.sounds}
                </Text>
                <Text style={[styles.settingSubtitle, { color: colors.textSecondary }]}>
                  {strings.profile.soundsSub}
                </Text>
              </View>
            </View>
            <Switch
              value={profile.soundsEnabled}
              onValueChange={handleToggleSounds}
              disabled={isProfileLoading || isSavingProfile}
              trackColor={{ false: colors.switchTrackOff, true: colors.switchTrackOn }}
              thumbColor={profile.soundsEnabled ? colors.accent : colors.switchThumbOff}
            />
          </View>
        </View>

        {/* Data & About Section */}
        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {strings.profile.dataAndApp}
          </Text>

          <Pressable
            onPress={handleClearCompleted}
            style={[styles.actionRow, { borderBottomColor: colors.borderSubtle }]}
          >
            <View style={styles.settingLeft}>
              <Ionicons name="checkmark-done-outline" size={22} color={colors.success} />
              <Text style={[styles.actionText, { color: colors.text }]}>
                {strings.profile.clearCompleted}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={handleResetAllTasks}
            style={[styles.actionRow, { borderBottomColor: colors.borderSubtle }]}
          >
            <View style={styles.settingLeft}>
              <Ionicons name="trash-outline" size={22} color={colors.danger} />
              <Text style={[styles.actionText, { color: colors.danger }]}>
                {strings.profile.resetAll}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => setIsAboutModalOpen(true)}
            style={[styles.actionRow, { borderBottomColor: colors.borderSubtle }]}
          >
            <View style={styles.settingLeft}>
              <Ionicons name="information-circle-outline" size={22} color={colors.accent} />
              <Text style={[styles.actionText, { color: colors.text }]}>
                {strings.profile.aboutApp}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>

          {user ? (
            <Pressable
              onPress={handleSignOut}
              style={[styles.actionRow, { borderBottomWidth: 0 }]}
            >
              <View style={styles.settingLeft}>
                <Ionicons name="log-out-outline" size={22} color={colors.danger} />
                <Text
                  numberOfLines={1}
                  style={[styles.actionText, { color: colors.danger, flex: 1 }]}
                >
                  {formatTemplate(strings.profile.signOutWithEmail, {
                    email: user.email ?? '',
                  })}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => router.push('/auth/login' as Href)}
              style={[styles.actionRow, { borderBottomWidth: 0 }]}
            >
              <View style={styles.settingLeft}>
                <Ionicons name="cloud-upload-outline" size={22} color={colors.accent} />
                <Text style={[styles.actionText, { color: colors.accent }]}>
                  {strings.profile.signInCloud}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={isEditModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          Keyboard.dismiss()
          setIsEditModalOpen(false)
        }}
      >
        <KeyboardAvoidingView
          behavior="padding"
          style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}
        >
          <View style={[styles.modalContent, { backgroundColor: colors.modalBg }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {strings.profile.editModalTitle}
              </Text>
              <View style={styles.modalHeaderActions}>
                {keyboardHeight > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() => Keyboard.dismiss()}
                    style={[styles.hideKeyboardPill, { backgroundColor: colors.surface }]}
                  >
                    <Ionicons name="chevron-down" size={14} color={colors.accent} />
                    <Text style={[styles.hideKeyboardText, { color: colors.accent }]}>
                      {strings.common.hideKeyboard}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => {
                    Keyboard.dismiss()
                    setIsEditModalOpen(false)
                  }}
                  hitSlop={10}
                  disabled={isSavingProfile}
                >
                  <Ionicons name="close" size={24} color={colors.textSecondary} />
                </Pressable>
              </View>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalBodyContent}
              style={styles.modalBody}
            >
              {/* Photo avatar selector */}
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                {strings.profile.photoLabel}
              </Text>
              <View
                style={[
                  styles.photoPickerRow,
                  { backgroundColor: colors.cardMuted, borderColor: colors.border },
                ]}
              >
                <View
                  style={[
                    styles.photoPreviewCircle,
                    { backgroundColor: colors.accentSoft, borderColor: colors.border },
                  ]}
                >
                  {draftAvatarPreview ? (
                    <Image
                      source={{ uri: draftAvatarPreview }}
                      style={styles.avatarImage}
                      contentFit="cover"
                    />
                  ) : (
                    <Text style={styles.photoPreviewEmoji}>{draftEmoji}</Text>
                  )}
                </View>
                <View style={styles.photoActionsCol}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={handlePickDraftAvatar}
                    disabled={isSavingProfile || isUpdatingAvatar}
                    style={[styles.photoPickBtn, { backgroundColor: colors.accent }]}
                  >
                    <Ionicons name="images-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.photoPickBtnText}>{strings.profile.pickGallery}</Text>
                  </Pressable>
                  {draftAvatarPreview ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        Keyboard.dismiss()
                        setDraftAvatarPreview(null)
                        setPendingAvatarAsset(null)
                        setPendingRemoveAvatar(true)
                      }}
                      disabled={isSavingProfile || isUpdatingAvatar}
                      style={[styles.photoRemoveBtn, { backgroundColor: colors.dangerBg }]}
                    >
                      <Ionicons name="trash-outline" size={15} color={colors.danger} />
                      <Text style={[styles.photoRemoveBtnText, { color: colors.danger }]}>
                        {strings.profile.removePhoto}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              {/* Emoji avatar selector */}
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                {strings.profile.orEmoji}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.emojiList}
              >
                {avatarPresets.map((emoji) => {
                  const selected = draftEmoji === emoji
                  return (
                    <Pressable
                      key={emoji}
                      onPress={() => {
                        Keyboard.dismiss()
                        setDraftEmoji(emoji)
                      }}
                      disabled={isSavingProfile}
                      style={[
                        styles.emojiPill,
                        { backgroundColor: colors.cardMuted },
                        selected && {
                          borderColor: colors.accent,
                          backgroundColor: colors.accentSoft,
                        },
                      ]}
                    >
                      <Text style={styles.emojiText}>{emoji}</Text>
                    </Pressable>
                  )
                })}
              </ScrollView>

              {/* Name input */}
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                {strings.profile.yourName}
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: colors.inputBorder,
                    color: colors.text,
                  },
                ]}
                value={draftName}
                onChangeText={setDraftName}
                editable={!isSavingProfile}
                placeholder={strings.profile.namePlaceholder}
                placeholderTextColor={colors.textMuted}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => emailInputRef.current?.focus()}
              />

              {/* Email input */}
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                {strings.profile.emailOrLogin}
              </Text>
              <TextInput
                ref={emailInputRef}
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: colors.inputBorder,
                    color: colors.text,
                  },
                ]}
                value={draftEmail}
                onChangeText={setDraftEmail}
                editable={!isSavingProfile}
                placeholder="example@mail.com"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => bioInputRef.current?.focus()}
              />

              {/* Bio input */}
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                {strings.profile.bioLabel}
              </Text>
              <TextInput
                ref={bioInputRef}
                style={[
                  styles.textInput,
                  styles.textArea,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: colors.inputBorder,
                    color: colors.text,
                  },
                ]}
                value={draftBio}
                onChangeText={setDraftBio}
                editable={!isSavingProfile}
                placeholder={strings.profile.bioPlaceholder}
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
              />
            </ScrollView>

            {/* Modal Buttons */}
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => {
                  Keyboard.dismiss()
                  setIsEditModalOpen(false)
                }}
                style={[styles.cancelModalBtn, { backgroundColor: colors.surface }]}
                disabled={isSavingProfile}
              >
                <Text style={[styles.cancelModalBtnText, { color: colors.textSecondary }]}>
                  {strings.common.cancel}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleSaveProfile}
                style={[styles.saveModalBtn, { backgroundColor: colors.accent }]}
                disabled={isSavingProfile || isUpdatingAvatar}
              >
                <Text style={styles.saveModalBtnText}>
                  {isSavingProfile || isUpdatingAvatar
                    ? strings.common.saving
                    : strings.common.save}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Language Picker Modal */}
      <Modal
        visible={isLanguageModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsLanguageModalOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.common.close}
            onPress={() => setIsLanguageModalOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.modalContent, { backgroundColor: colors.modalBg }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {strings.profile.chooseLanguage}
              </Text>
              <Pressable onPress={() => setIsLanguageModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ maxHeight: 420 }}
              contentContainerStyle={styles.languageList}
            >
              {SUPPORTED_LANGUAGES.map((item) => {
                const selected = item.code === languageOption.code
                return (
                  <Pressable
                    key={item.code}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setLanguage(item.code)
                      setIsLanguageModalOpen(false)
                    }}
                    style={[
                      styles.languageOptionRow,
                      {
                        backgroundColor: colors.cardMuted,
                        borderColor: colors.border,
                      },
                      selected && {
                        backgroundColor: colors.accentSoft,
                        borderColor: colors.accent,
                      },
                    ]}
                  >
                    <Text style={styles.languageOptionFlag}>{item.flag}</Text>
                    <Text
                      style={[
                        styles.languageOptionName,
                        { color: colors.text },
                        selected && { color: colors.accent, fontWeight: '700' },
                      ]}
                    >
                      {item.nativeName}
                    </Text>
                    {selected ? (
                      <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
                    ) : null}
                  </Pressable>
                )
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* About App Modal */}
      <Modal
        visible={isAboutModalOpen}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setIsAboutModalOpen(false)}
      >
        <View style={[styles.aboutModalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.aboutModalContent, { backgroundColor: colors.modalBg }]}>
            <View style={styles.aboutCenter}>
              <View style={[styles.aboutAppIcon, { backgroundColor: colors.accentSoft }]}>
                <AppLogo size={60} />
              </View>
              <Text style={[styles.aboutAppName, { color: colors.text }]}>Do-Daily</Text>
              <Text style={[styles.aboutVersion, { color: colors.textSecondary }]}>
                {strings.profile.aboutVersion}
              </Text>
              <Text style={[styles.aboutDescription, { color: colors.textSecondary }]}>
                {strings.profile.aboutDesc}
              </Text>
            </View>

            <Pressable
              onPress={() => setIsAboutModalOpen(false)}
              style={[styles.aboutCloseBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.aboutCloseBtnText}>{strings.common.close}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8F7FC',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 110,
    gap: 18,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: '#ECEBF3',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  avatarWrap: {
    position: 'relative',
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#F0ECFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#ECEBF3',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarLoadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(26, 20, 48, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 44,
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#6C5DD3',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  userInfoWrap: {
    alignItems: 'center',
    gap: 4,
  },
  userName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1F24',
    letterSpacing: -0.3,
  },
  userEmail: {
    fontSize: 14,
    color: '#717382',
    fontWeight: '500',
  },
  userBio: {
    fontSize: 13,
    color: '#8E91A4',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 12,
  },
  editProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#F0ECFF',
    marginTop: 4,
  },
  editProfileButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6C5DD3',
  },
  levelCard: {
    backgroundColor: '#6C5DD3',
    borderRadius: 20,
    padding: 20,
    gap: 14,
    shadowColor: '#6C5DD3',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  levelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  levelBadgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  levelIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelSubtitle: {
    fontSize: 12,
    color: '#E0DBFF',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  levelTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  xpWrap: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  xpText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  xpBarTrack: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  xpBarFill: {
    height: '100%',
    backgroundColor: '#FFD700',
    borderRadius: 4,
  },
  xpFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  xpFooterText: {
    fontSize: 12,
    color: '#E0DBFF',
    fontWeight: '500',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#ECEBF3',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  statBoxValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E1F24',
  },
  statBoxLabel: {
    fontSize: 11,
    color: '#717382',
    fontWeight: '600',
    textAlign: 'center',
    flexShrink: 0
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    gap: 16,
    borderWidth: 1,
    borderColor: '#ECEBF3',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1F24',
  },
  sectionSubCount: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6C5DD3',
  },
  achievementsGrid: {
    gap: 10,
  },
  achievementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FAF9FE',
    borderWidth: 1,
    borderColor: '#ECEBF3',
    gap: 12,
  },
  achievementItemLocked: {
    opacity: 0.65,
    backgroundColor: '#FBFBFD',
  },
  achievementIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementTextWrap: {
    flex: 1,
    gap: 2,
  },
  achievementTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E1F24',
  },
  achievementTitleLocked: {
    color: '#717382',
  },
  achievementDesc: {
    fontSize: 12,
    color: '#717382',
  },
  goalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalInfo: {
    gap: 2,
  },
  goalCountText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#6C5DD3',
  },
  goalSubText: {
    fontSize: 13,
    color: '#717382',
  },
  goalControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  goalBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F0ECFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F2F8',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E1F24',
  },
  settingSubtitle: {
    fontSize: 12,
    color: '#717382',
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F2F8',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E1F24',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  aboutModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    maxHeight: '90%',
    flexShrink: 1,
    gap: 16,
  },
  aboutModalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    gap: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  hideKeyboardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#EEEAFB',
  },
  hideKeyboardText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6C5DD3',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E1F24',
  },
  modalBody: {
    flexShrink: 1,
  },
  modalBodyContent: {
    paddingBottom: 12,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4B4D5A',
    marginTop: 14,
    marginBottom: 6,
  },
  photoPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#F8F7FC',
    borderWidth: 1,
    borderColor: '#ECEBF3',
  },
  photoPreviewCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F0ECFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#E1DDF6',
  },
  photoPreviewEmoji: {
    fontSize: 28,
  },
  photoActionsCol: {
    flex: 1,
    gap: 8,
  },
  photoPickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#6C5DD3',
  },
  photoPickBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  photoRemoveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#FDECEC',
  },
  photoRemoveBtnText: {
    color: '#D94B4B',
    fontSize: 12,
    fontWeight: '600',
  },
  emojiList: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 6,
  },
  emojiPill: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F3F2F8',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  emojiPillSelected: {
    borderColor: '#6C5DD3',
    backgroundColor: '#F0ECFF',
  },
  emojiText: {
    fontSize: 24,
  },
  textInput: {
    backgroundColor: '#F6F5FA',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1E1F24',
    borderWidth: 1,
    borderColor: '#E7E6F0',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  cancelModalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#F3F2F8',
    alignItems: 'center',
  },
  cancelModalBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#717382',
  },
  saveModalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#6C5DD3',
    alignItems: 'center',
  },
  saveModalBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  aboutCenter: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  aboutAppIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F0ECFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aboutAppName: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E1F24',
  },
  aboutVersion: {
    fontSize: 13,
    color: '#717382',
    fontWeight: '600',
  },
  aboutDescription: {
    fontSize: 14,
    color: '#555869',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 6,
  },
  aboutCloseBtn: {
    backgroundColor: '#6C5DD3',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  aboutCloseBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  themeBlock: {
    gap: 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  themeSegmentWrap: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  themeSegmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 11,
  },
  themeSegmentText: {
    fontSize: 12,
    fontWeight: '600',
  },
  langCurrentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  langFlag: {
    fontSize: 15,
  },
  langCurrentName: {
    fontSize: 12,
    fontWeight: '700',
  },
  languageList: {
    gap: 8,
    paddingBottom: 12,
  },
  languageOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  languageOptionFlag: {
    fontSize: 20,
  },
  languageOptionName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
})
