import Ionicons from '@expo/vector-icons/Ionicons'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { router, type Href } from 'expo-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { AppLogo } from '../../components/app-logo'
import { formatTaskClock, TaskCard } from '../../components/task-card'
import { useAppSettings } from '../../context/app-settings-context'
import { useAuth } from '../../context/auth-context'
import { useTasks } from '../../context/task-context'
import { useUserProfile } from '../../context/user-profile-context'
import { formatLocalizedDaysCount, formatTemplate } from '../../i18n'
import type { TaskStatus } from '../../types/task'
import {
  getDayStreakSummary,
  getTasksForDate,
  isRecurringTask,
} from '../../utils/task-schedule'

function toDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getCalendarDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1)
  const startDay = (firstDay.getDay() + 6) % 7
  const lastDay = new Date(year, month + 1, 0).getDate()
  const days: { date: Date; currentMonth: boolean }[] = []

  for (let offset = startDay; offset > 0; offset -= 1) {
    days.push({ date: new Date(year, month, 1 - offset), currentMonth: false })
  }
  for (let day = 1; day <= lastDay; day += 1) {
    days.push({ date: new Date(year, month, day), currentMonth: true })
  }
  while (days.length < 42) {
    const day = days.length - startDay - lastDay + 1
    days.push({ date: new Date(year, month + 1, day), currentMonth: false })
  }
  return days
}

function Index() {
  const { colors, isDark, language, locale, strings } = useAppSettings()
  const [time, setTime] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [datePickerVisible, setDatePickerVisible] = useState(false)
  const [draftDate, setDraftDate] = useState(() => new Date())
  const [dateMonth, setDateMonth] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1)
  })
  const { user } = useAuth()
  const { tasks, loading, storageError, updateTask, deleteTask, refreshTasks } = useTasks()
  const { profile, loading: profileLoading, refreshProfile } = useUserProfile()
  const [refreshing, setRefreshing] = useState(false)

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await Promise.all([refreshTasks(), refreshProfile()])
    } finally {
      setRefreshing(false)
    }
  }, [refreshTasks, refreshProfile])

  useEffect(() => {
    const interval = setInterval(() => {
      setTime(new Date())
    }, 60_000)

    return () => clearInterval(interval)
  }, [])

  const calendarDays = useMemo(
    () => getCalendarDays(dateMonth.getFullYear(), dateMonth.getMonth()),
    [dateMonth],
  )
  const selectedDateKey = toDateKey(selectedDate)
  const selectedDayTasks = useMemo(
    () => getTasksForDate(tasks, selectedDateKey, time),
    [selectedDateKey, tasks, time],
  )

  /** Day-scoped stats — recomputed whenever the selected date or tasks change. */
  const dayStats = useMemo(() => {
    const now = time.getTime()
    const completed = selectedDayTasks.filter(
      (t) => t.status === 'completed',
    ).length
    const overdue = selectedDayTasks.filter(
      (t) => t.status === 'pending' && Date.parse(t.endAt) < now,
    ).length
    const remaining = selectedDayTasks.filter(
      (t) => t.status === 'pending' && Date.parse(t.endAt) >= now,
    ).length
    return { total: selectedDayTasks.length, completed, overdue, remaining }
  }, [selectedDayTasks, time])
  const dayStreak = useMemo(
    () => getDayStreakSummary(tasks, time, strings.weekdaysShortSun),
    [strings.weekdaysShortSun, tasks, time],
  )
  const hasActiveStreak = dayStreak.streak > 0
  const streakDaysLabel = formatLocalizedDaysCount(dayStreak.streak, language)

  const openDatePicker = () => {
    setDraftDate(selectedDate)
    setDateMonth(
      new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
    )
    setDatePickerVisible(true)
  }

  const selectDate = (date: Date, currentMonth: boolean) => {
    setDraftDate(date)
    if (!currentMonth) {
      setDateMonth(new Date(date.getFullYear(), date.getMonth(), 1))
    }
  }

  const selectToday = () => {
    const today = new Date()
    setDraftDate(today)
    setDateMonth(new Date(today.getFullYear(), today.getMonth(), 1))
  }

  const confirmDate = () => {
    setSelectedDate(draftDate)
    setDatePickerVisible(false)
  }

  const handleUpdateStatus = useCallback(
    async (id: string, status: TaskStatus) => {
      const targetTask = tasks.find((item) => item.id === id)
      if (
        targetTask &&
        isRecurringTask(targetTask) &&
        selectedDateKey !== toDateKey(time)
      ) {
        Alert.alert(
          strings.common.recurringTaskTitle,
          strings.common.recurringTaskOnlyToday,
        )
        return
      }
      try {
        await updateTask(id, { status })
      } catch (error) {
        Alert.alert(
          strings.common.updateTaskError,
          error instanceof Error ? error.message : strings.common.storageError,
        )
      }
    },
    [selectedDateKey, strings.common, tasks, time, updateTask],
  )

  const handleEditTask = useCallback((id: string) => {
    router.push({
      pathname: '/create-task',
      params: { taskId: id },
    } as Href)
  }, [])

  const handleDeleteTask = useCallback(
    (id: string) => {
      Alert.alert(strings.common.deleteTaskTitle, strings.common.deleteTaskMessage, [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.common.delete,
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTask(id)
            } catch (error) {
              Alert.alert(
                strings.common.deleteTaskError,
                error instanceof Error
                  ? error.message
                  : strings.common.storageError,
              )
            }
          },
        },
      ])
    },
    [deleteTask, strings.common],
  )

  const stats = [
    {
      label: strings.home.total,
      value: dayStats.total,
      icon: 'apps-outline',
      colors: ['#7464E8', '#9B7CF6'],
    },
    {
      label: strings.home.completed,
      value: dayStats.completed,
      icon: 'checkmark-circle',
      colors: ['#16A878', '#54C99A'],
    },
    {
      label: strings.home.remaining,
      value: dayStats.remaining,
      icon: 'time-outline',
      colors: ['#E38A32', '#F6B65B'],
    },
    {
      label: strings.home.overdue,
      value: dayStats.overdue,
      icon: 'alert-circle',
      colors: ['#D84D67', '#F17B82'],
    },
  ] as const

  const fallbackName = strings.common.friendFallback
  const userGreeting = profileLoading
    ? user?.user_metadata?.name || user?.email?.split('@')[0] || fallbackName
    : profile.name || user?.user_metadata?.name || user?.email?.split('@')[0] || fallbackName
  const selectedDateLabel = selectedDate.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  })
  const isSelectedToday = selectedDateKey === toDateKey(time)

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
        contentContainerStyle={styles.content}
      >
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <View
              style={[
                styles.logoFrame,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <AppLogo size={40} />
            </View>
            <Text style={[styles.brandName, { color: colors.text }]}>Do-Daily</Text>
          </View>
          <View style={styles.topRightActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${strings.home.streakTitle}: ${streakDaysLabel}`}
              onPress={() => router.push('/(tabs)/statistic' as Href)}
              style={[
                styles.topStreakPill,
                {
                  backgroundColor: isDark ? colors.card : '#FFF6EF',
                  borderColor: isDark ? colors.border : '#F4E4D8',
                },
                hasActiveStreak && {
                  backgroundColor: isDark ? '#3A2316' : '#FFF1E6',
                  borderColor: isDark ? '#704124' : '#FFD3B5',
                },
              ]}
            >
              <Ionicons
                name="flame"
                size={16}
                color={hasActiveStreak ? '#FF6B2B' : '#B7A79B'}
              />
              <Text
                style={[
                  styles.topStreakCount,
                  { color: colors.textSecondary },
                  hasActiveStreak && styles.topStreakCountActive,
                ]}
              >
                {dayStreak.streak}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.tabs.profile}
              onPress={() => router.push('/(tabs)/profile' as Href)}
              style={[
                styles.topAvatarBtn,
                { backgroundColor: colors.accentSoft, borderColor: colors.border },
              ]}
            >
              {profile.avatarUri || profile.avatarUrl ? (
                <Image
                  source={{ uri: profile.avatarUri || profile.avatarUrl || '' }}
                  style={styles.topAvatarImg}
                  contentFit="cover"
                />
              ) : (
                <Text style={styles.topAvatarEmoji}>{profile.avatarEmoji}</Text>
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.welcomeBlock}>
          <Text style={[styles.greeting, { color: colors.text }]}>
            {formatTemplate(strings.home.greeting, { name: userGreeting })} 👋
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {strings.splash.tagline}
          </Text>
        </View>

        {/* Highlighted Day Streak Banner */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${strings.home.streakTitle}: ${streakDaysLabel}`}
          onPress={() => router.push('/(tabs)/statistic' as Href)}
          style={[
            styles.streakCard,
            !hasActiveStreak && [
              styles.streakCardInactive,
              isDark && { borderColor: '#4D3222' },
            ],
          ]}
        >
          <LinearGradient
            colors={
              hasActiveStreak
                ? dayStreak.completedToday
                  ? ['#FF6422', '#FF8538', '#FFA54C']
                  : ['#DF6020', '#EE8434', '#F6A44C']
                : isDark
                  ? ['#2B1E18', '#221815']
                  : ['#FFF6EE', '#FFECDB']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.streakCardGradient}
          >
            <View style={styles.streakTopRow}>
              <View
                style={[
                  styles.streakFlameBadge,
                  !hasActiveStreak && [
                    styles.streakFlameBadgeInactive,
                    isDark && { backgroundColor: '#3D271E' },
                  ],
                ]}
              >
                <Ionicons
                  name="flame"
                  size={24}
                  color={hasActiveStreak ? '#FFFFFF' : '#EE6B2B'}
                />
              </View>

              <View style={styles.streakInfoCol}>
                <Text
                  style={[
                    styles.streakEyebrow,
                    !hasActiveStreak && [
                      styles.streakEyebrowInactive,
                      isDark && { color: '#F09A6A' },
                    ],
                  ]}
                >
                  {strings.home.streakTitle}
                </Text>
                <Text
                  style={[
                    styles.streakHeadline,
                    !hasActiveStreak && [
                      styles.streakHeadlineInactive,
                      isDark && { color: '#FCECE3' },
                    ],
                  ]}
                >
                  {formatTemplate(strings.home.streakHeadline, { days: streakDaysLabel })}
                </Text>
                <Text
                  style={[
                    styles.streakSubcaption,
                    !hasActiveStreak && [
                      styles.streakSubcaptionInactive,
                      isDark && { color: '#D3AEA0' },
                    ],
                  ]}
                >
                  {dayStreak.completedToday
                    ? strings.home.streakDoneToday
                    : hasActiveStreak
                      ? strings.home.streakKeepGoing
                      : strings.home.streakStart}
                </Text>
              </View>

              {dayStreak.bestHabitStreak > 0 ? (
                <View
                  style={[
                    styles.bestHabitPill,
                    !hasActiveStreak && [
                      styles.bestHabitPillInactive,
                      isDark && { backgroundColor: 'rgba(255,255,255,0.08)' },
                    ],
                  ]}
                >
                  <Ionicons
                    name="trophy-outline"
                    size={13}
                    color={hasActiveStreak ? '#FFFFFF' : '#EE6B2B'}
                  />
                  <Text
                    style={[
                      styles.bestHabitText,
                      !hasActiveStreak && [
                        styles.bestHabitTextInactive,
                        isDark && { color: '#F4AE82' },
                      ],
                    ]}
                  >
                    {dayStreak.bestHabitStreak}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* 7-day check-in strip */}
            <View
              style={[
                styles.streakWeekRow,
                !hasActiveStreak && [
                  styles.streakWeekRowInactive,
                  isDark && { backgroundColor: 'rgba(255,255,255,0.05)' },
                ],
              ]}
            >
              {dayStreak.recentDays.map((day) => {
                const isDone = day.completed
                return (
                  <View key={day.dateKey} style={styles.streakDayCol}>
                    <Text
                      style={[
                        styles.streakDayLabel,
                        !hasActiveStreak && [
                          styles.streakDayLabelInactive,
                          isDark && { color: '#B89E92' },
                        ],
                        day.isToday &&
                        (hasActiveStreak
                          ? styles.streakDayLabelToday
                          : [styles.streakDayLabelTodayInactive, isDark && { color: '#FF8C52' }]),
                      ]}
                    >
                      {day.label}
                    </Text>
                    <View
                      style={[
                        styles.streakDayCircle,
                        isDone
                          ? hasActiveStreak
                            ? styles.streakDayCircleDone
                            : styles.streakDayCircleDoneLight
                          : day.isToday
                            ? hasActiveStreak
                              ? styles.streakDayCircleTodayPending
                              : styles.streakDayCircleTodayPendingLight
                            : !hasActiveStreak && [
                                styles.streakDayCircleEmptyLight,
                                isDark && { backgroundColor: 'rgba(255,255,255,0.08)' },
                              ],
                      ]}
                    >
                      {isDone ? (
                        <Ionicons
                          name="checkmark"
                          size={14}
                          color={hasActiveStreak ? '#FF6A25' : '#FFFFFF'}
                        />
                      ) : (
                        <Text
                          style={[
                            styles.streakDayNumber,
                            !hasActiveStreak && [
                              styles.streakDayNumberInactive,
                              isDark && { color: '#B89E92' },
                            ],
                          ]}
                        >
                          {day.dayNumber}
                        </Text>
                      )}
                    </View>
                  </View>
                )
              })}
            </View>
          </LinearGradient>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={selectedDateLabel}
          onPress={openDatePicker}
          style={styles.dateCard}
        >
          <LinearGradient
            colors={['#594BC2', '#8069E8', '#9B7CF6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.dateCardGradient}
          >
            <View style={styles.dateIconWrap}>
              <Ionicons name="calendar-outline" size={24} color="#FFFFFF" />
            </View>
            <View style={styles.dateInfo}>
              <Text style={styles.dateEyebrow}>
                {isSelectedToday ? strings.common.today : strings.home.selectedDate}
              </Text>
              <Text style={styles.dateTitle}>{selectedDateLabel}</Text>
              <Text style={styles.dateTime}>
                {formatTaskClock(time.toISOString())}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={20} color="#FFFFFF" />
          </LinearGradient>
        </Pressable>

        <View style={styles.statsRow}>
          <View style={styles.statsHeader}>
            <Text style={[styles.statsTitle, { color: colors.text }]}>
              {strings.home.dayTasksTitle}
            </Text>
            <Text style={[styles.statsSubtitle, { color: colors.textSecondary }]}>
              {isSelectedToday
                ? strings.common.today
                : selectedDate.toLocaleDateString(locale, {
                    day: 'numeric',
                    month: 'short',
                  })}
            </Text>
          </View>
          <View style={styles.statsCards}>
            {stats.map((stat) => (
              <LinearGradient
                key={stat.label}
                colors={stat.colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.statCard}
              >
                <View style={styles.statIconWrap}>
                  <Ionicons name={stat.icon} size={21} color="#FFFFFF" />
                </View>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text numberOfLines={1} style={styles.statLabel}>
                  {stat.label}
                </Text>
              </LinearGradient>
            ))}
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {strings.home.myTasks}
            </Text>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
              {selectedDateLabel}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(tabs)/categories' as Href)}
            style={styles.allTasksButton}
          >
            <Text style={[styles.allTasksText, { color: colors.accent }]}>
              {strings.home.allBtn}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.accent} />
          </Pressable>
        </View>

        {storageError ? (
          <Text
            style={[
              styles.errorMessage,
              { color: colors.danger, backgroundColor: colors.dangerBg },
            ]}
          >
            {formatTemplate(strings.common.tasksLoadError, { error: storageError })}
          </Text>
        ) : null}
        {loading ? (
          <Text style={[styles.message, { color: colors.textSecondary }]}>
            {strings.common.loadingTasks}
          </Text>
        ) : null}
        {!loading && !storageError && selectedDayTasks.length === 0 ? (
          <View
            style={[
              styles.emptyState,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {strings.home.emptyTitle}
            </Text>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {strings.home.emptySubtitle}
            </Text>
          </View>
        ) : null}

        {!storageError &&
          selectedDayTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onToggleStatus={handleUpdateStatus}
              onEdit={handleEditTask}
              onDelete={handleDeleteTask}
            />
          ))}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={strings.common.addTaskA11y}
        onPress={() => router.push('/create-task' as Href)}
        style={[styles.addButton, { backgroundColor: colors.accent }]}
      >
        <Ionicons name="add" size={34} color="#FFFFFF" />
      </Pressable>

      <Modal
        animationType="slide"
        onRequestClose={() => setDatePickerVisible(false)}
        transparent
        visible={datePickerVisible}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.common.close}
            onPress={() => setDatePickerVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.datePickerSheet, { backgroundColor: colors.modalBg }]}>
            <View style={styles.pickerHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.common.previousMonth}
                hitSlop={10}
                onPress={() =>
                  setDateMonth(
                    (current) =>
                      new Date(current.getFullYear(), current.getMonth() - 1, 1),
                  )
                }
              >
                <Ionicons name="chevron-back" size={20} color={colors.accent} />
              </Pressable>
              <Text style={[styles.pickerMonth, { color: colors.text }]}>
                {strings.months[dateMonth.getMonth()]} {dateMonth.getFullYear()}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.common.nextMonth}
                hitSlop={10}
                onPress={() =>
                  setDateMonth(
                    (current) =>
                      new Date(current.getFullYear(), current.getMonth() + 1, 1),
                  )
                }
              >
                <Ionicons name="chevron-forward" size={20} color={colors.accent} />
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={selectToday}
              style={[styles.pickerTodayButton, { backgroundColor: colors.surface }]}
            >
              <Text style={[styles.pickerTodayText, { color: colors.accent }]}>
                {strings.home.chooseToday}
              </Text>
            </Pressable>

            <View style={styles.weekdaysRow}>
              {strings.weekdaysShortMon.map((day) => (
                <Text key={day} style={[styles.weekday, { color: colors.textMuted }]}>
                  {day}
                </Text>
              ))}
            </View>
            <View style={styles.calendarGrid}>
              {calendarDays.map(({ date, currentMonth }) => {
                const isSelected = toDateKey(date) === toDateKey(draftDate)

                return (
                  <Pressable
                    key={toDateKey(date)}
                    accessibilityRole="button"
                    accessibilityLabel={date.toLocaleDateString(locale)}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => selectDate(date, currentMonth)}
                    style={styles.calendarCell}
                  >
                    {isSelected ? (
                      <LinearGradient
                        colors={['#594BC2', '#8069E8']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={[styles.dateCircle, styles.dateCircleSelected]}
                      >
                        <Text
                          style={[styles.dateText, styles.dateTextSelected]}
                        >
                          {date.getDate()}
                        </Text>
                      </LinearGradient>
                    ) : (
                      <View style={styles.dateCircle}>
                        <Text
                          style={[
                            styles.dateText,
                            { color: colors.text },
                            !currentMonth && { color: colors.textMuted, opacity: 0.45 },
                          ]}
                        >
                          {date.getDate()}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                )
              })}
            </View>

            <View style={styles.pickerActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDatePickerVisible(false)}
                style={[styles.cancelButton, { backgroundColor: colors.surface }]}
              >
                <Text style={[styles.cancelButtonText, { color: colors.textSecondary }]}>
                  {strings.common.cancel}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={confirmDate}
                style={[styles.confirmButton, { backgroundColor: colors.accent }]}
              >
                <Text style={styles.confirmButtonText}>{strings.home.confirm}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

export default Index

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF9FE',
  },
  content: {
    padding: 16,
    paddingBottom: 100,
    gap: 18,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  logoFrame: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandName: {
    color: '#242136',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  topStreakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F3F1F8',
    borderWidth: 1,
    borderColor: '#E7E4F0',
  },
  topStreakPillActive: {
    backgroundColor: '#FFF1E6',
    borderColor: '#FFD6B8',
  },
  topStreakCount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#8D879E',
  },
  topStreakCountActive: {
    color: '#E55A1B',
  },
  topAvatarBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F0ECFF',
    borderWidth: 2,
    borderColor: '#E4DFFC',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  topAvatarImg: {
    width: '100%',
    height: '100%',
  },
  topAvatarEmoji: {
    fontSize: 19,
  },
  welcomeBlock: {
    gap: 6,
  },
  greeting: {
    color: '#252137',
    fontSize: 23,
    fontWeight: '800',
  },
  subtitle: {
    color: '#777483',
    fontSize: 14,
    fontWeight: '500',
  },
  streakCard: {
    width: '100%',
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#EA6320',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 5,
  },
  streakCardInactive: {
    borderWidth: 1,
    borderColor: '#FFE0C7',
    shadowColor: '#8B5E3C',
    shadowOpacity: 0.08,
    elevation: 2,
  },
  streakCardGradient: {
    padding: 16,
    gap: 14,
  },
  streakTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  streakFlameBadge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakFlameBadgeInactive: {
    backgroundColor: '#FFE4CE',
  },
  streakInfoCol: {
    flex: 1,
    gap: 2,
  },
  streakEyebrow: {
    color: '#FFE7D6',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  streakEyebrowInactive: {
    color: '#BA6B3B',
  },
  streakHeadline: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  streakHeadlineInactive: {
    color: '#2B1F19',
  },
  streakSubcaption: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
  },
  streakSubcaptionInactive: {
    color: '#7C5D49',
  },
  bestHabitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  bestHabitPillInactive: {
    backgroundColor: '#FFE6D1',
  },
  bestHabitText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  bestHabitTextInactive: {
    color: '#C85A1D',
  },
  streakWeekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
  },
  streakWeekRowInactive: {
    borderTopColor: 'rgba(217, 119, 66, 0.16)',
  },
  streakDayCol: {
    alignItems: 'center',
    gap: 5,
  },
  streakDayLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.8)',
  },
  streakDayLabelInactive: {
    color: '#9A7862',
  },
  streakDayLabelToday: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  streakDayLabelTodayInactive: {
    color: '#D95A1C',
    fontWeight: '800',
  },
  streakDayCircle: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakDayCircleEmptyLight: {
    backgroundColor: 'rgba(235, 130, 68, 0.12)',
  },
  streakDayCircleDone: {
    backgroundColor: '#FFFFFF',
  },
  streakDayCircleDoneLight: {
    backgroundColor: '#EE6B2B',
  },
  streakDayCircleTodayPending: {
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  streakDayCircleTodayPendingLight: {
    borderWidth: 1.5,
    borderColor: '#EE6B2B',
    backgroundColor: '#FFFFFF',
  },
  streakDayNumber: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
  },
  streakDayNumberInactive: {
    color: '#8D6953',
  },
  dateCard: {
    width: '100%',
    minHeight: 112,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#594BC2',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 5,
  },
  dateCardGradient: {
    flex: 1,
    minHeight: 112,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dateIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  dateInfo: {
    flex: 1,
    gap: 2,
  },
  dateEyebrow: {
    color: '#E4DEFF',
    fontSize: 11,
    fontWeight: '700',
  },
  dateTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  dateTime: {
    color: '#E4DEFF',
    fontSize: 12,
    fontWeight: '500',
  },
  statsRow: {
    gap: 10,
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  statsTitle: {
    color: '#252137',
    fontSize: 17,
    fontWeight: '700',
  },
  statsSubtitle: {
    color: '#8E8B99',
    fontSize: 13,
    fontWeight: '500',
  },
  statsCards: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: 10,
    rowGap: 10,
  },
  statCard: {
    width: '40%',
    flexGrow: 1,
    minHeight: 110,
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 20,
    shadowColor: '#35266E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 3,
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
  },
  statLabel: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: -8,
  },
  sectionTitle: {
    color: '#252137',
    fontSize: 21,
    fontWeight: '800',
  },
  sectionSubtitle: {
    color: '#8E8B99',
    fontSize: 12,
    marginTop: 2,
    textTransform: 'capitalize',
  },
  allTasksButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 8,
  },
  allTasksText: {
    color: '#6C5DD3',
    fontSize: 14,
    fontWeight: '700',
  },
  message: {
    color: '#777483',
    fontSize: 14,
    paddingVertical: 8,
  },
  errorMessage: {
    color: '#B42318',
    fontSize: 13,
    lineHeight: 19,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FDECEC',
  },
  emptyState: {
    alignItems: 'center',
    padding: 18,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  emptyTitle: {
    color: '#555263',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyText: {
    color: '#8E8B99',
    fontSize: 12,
    marginTop: 4,
  },
  addButton: {
    position: 'absolute',
    right: 20,
    bottom: 14,
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6C5DD3',
    shadowColor: '#6C5DD3',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(24, 20, 38, 0.4)',
  },
  datePickerSheet: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 30,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: '#FFFFFF',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pickerMonth: {
    color: '#292638',
    fontSize: 17,
    fontWeight: '700',
  },
  pickerTodayButton: {
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderRadius: 10,
    backgroundColor: '#F0ECFF',
  },
  pickerTodayText: {
    color: '#6C5DD3',
    fontSize: 12,
    fontWeight: '700',
  },
  weekdaysRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekday: {
    width: `${100 / 7}%`,
    color: '#999',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarCell: {
    width: `${100 / 7}%`,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCircleSelected: {
    borderRadius: 12,
  },
  dateText: {
    color: '#333',
    fontSize: 14,
    fontWeight: '500',
  },
  dateTextFaded: {
    color: '#C7C4CE',
  },
  dateTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  pickerActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
  },
  cancelButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: '#F1F0F5',
  },
  cancelButtonText: {
    color: '#555',
    fontSize: 15,
    fontWeight: '600',
  },
  confirmButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: '#7357E8',
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
})
