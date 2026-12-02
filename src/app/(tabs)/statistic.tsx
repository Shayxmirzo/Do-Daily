import Ionicons from '@expo/vector-icons/Ionicons'
import { router, type Href } from 'expo-router'
import { useMemo, useState } from 'react'
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAppSettings } from '../../context/app-settings-context'
import { useTasks } from '../../context/task-context'
import { TASK_CATEGORIES, TASK_CATEGORY_VALUES } from '../../constants/categories'
import { formatTemplate } from '../../i18n'
import type { TaskCategory } from '../../types/task'
import { getDayStreakSummary } from '../../utils/task-schedule'

type TimeFilter = 'day' | 'week' | 'month' | 'all'

const categoryConfig = Object.fromEntries(
  TASK_CATEGORIES.map((item) => [
    item.category,
    { icon: item.icon, color: item.color, bg: item.background },
  ]),
) as Record<
  TaskCategory,
  { icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }
>

export default function StatisticScreen() {
  const { colors, isDark, strings } = useAppSettings()
  const { tasks, loading } = useTasks()
  const [selectedFilter, setSelectedFilter] = useState<TimeFilter>('week')

  const filterOptions: { id: TimeFilter; label: string }[] = useMemo(
    () => [
      { id: 'day', label: strings.statistics.filterDay },
      { id: 'week', label: strings.statistics.filterWeek },
      { id: 'month', label: strings.statistics.filterMonth },
      { id: 'all', label: strings.statistics.filterAll },
    ],
    [strings.statistics],
  )

  const now = useMemo(() => new Date(), [])

  // Filter tasks based on selected time window
  const filteredTasks = useMemo(() => {
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const todayEnd = todayStart + 24 * 60 * 60 * 1000

    return tasks.filter((task) => {
      const taskTime = Date.parse(task.startAt)
      if (Number.isNaN(taskTime)) return true

      switch (selectedFilter) {
        case 'day':
          return taskTime >= todayStart && taskTime < todayEnd
        case 'week': {
          const sevenDaysAgo = todayStart - 6 * 24 * 60 * 60 * 1000
          return taskTime >= sevenDaysAgo && taskTime <= now.getTime() + 24 * 60 * 60 * 1000
        }
        case 'month': {
          const thirtyDaysAgo = todayStart - 29 * 24 * 60 * 60 * 1000
          return taskTime >= thirtyDaysAgo && taskTime <= now.getTime() + 24 * 60 * 60 * 1000
        }
        case 'all':
        default:
          return true
      }
    })
  }, [tasks, selectedFilter, now])

  // Core metrics calculation
  const totalCount = filteredTasks.length
  const completedCount = filteredTasks.filter((t) => t.status === 'completed').length
  const pendingCount = filteredTasks.filter(
    (t) => t.status === 'pending' && Date.parse(t.endAt) >= now.getTime(),
  ).length
  const overdueCount = filteredTasks.filter(
    (t) => t.status === 'pending' && Date.parse(t.endAt) < now.getTime(),
  ).length

  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  // Category breakdown
  const categoryStats = useMemo(() => {
    return TASK_CATEGORY_VALUES.map((cat) => {
      const catTasks = filteredTasks.filter((t) => t.category === cat)
      const catCompleted = catTasks.filter((t) => t.status === 'completed').length
      const percent = catTasks.length > 0 ? Math.round((catCompleted / catTasks.length) * 100) : 0
      return {
        category: cat,
        total: catTasks.length,
        completed: catCompleted,
        percent,
      }
    })
  }, [filteredTasks])

  // 7-day activity bar chart data
  const weekChartData = useMemo(() => {
    const days = []
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()

    for (let i = 6; i >= 0; i--) {
      const dayStart = startOfToday - i * 24 * 60 * 60 * 1000
      const dayEnd = dayStart + 24 * 60 * 60 * 1000
      const dateObj = new Date(dayStart)

      const dayTasks = tasks.filter((t) => {
        const time = Date.parse(t.startAt)
        return time >= dayStart && time < dayEnd
      })

      const completed = dayTasks.filter((t) => t.status === 'completed').length
      const total = dayTasks.length
      const isToday = i === 0

      days.push({
        dayName: strings.weekdaysShortSun[dateObj.getDay()],
        dayNumber: dateObj.getDate(),
        total,
        completed,
        isToday,
      })
    }
    return days
  }, [tasks, now, strings.weekdaysShortSun])

  const maxChartCount = useMemo(() => {
    const max = Math.max(...weekChartData.map((d) => d.total), 1)
    return Math.max(max, 4) // minimum 4 for visual proportions
  }, [weekChartData])

  // Current streak (consecutive days with at least one completed task)
  const currentStreak = useMemo(
    () => getDayStreakSummary(tasks, now, strings.weekdaysShortSun).streak,
    [tasks, now, strings.weekdaysShortSun],
  )

  // Motivational message based on rate
  const motivationText = useMemo(() => {
    if (totalCount === 0) return strings.statistics.motivationEmpty
    if (completionRate >= 80) return strings.statistics.motivationHigh
    if (completionRate >= 50) return strings.statistics.motivationMedium
    return strings.statistics.motivationLow
  }, [completionRate, strings.statistics, totalCount])

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBar} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Screen Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              {strings.statistics.title}
            </Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              {strings.statistics.subtitle}
            </Text>
          </View>
          <View
            style={[
              styles.streakBadge,
              {
                backgroundColor: colors.warningBg,
                borderColor: isDark ? '#543A22' : '#FFE2CC',
              },
            ]}
          >
            <Ionicons name="flame" size={18} color="#FF6B00" />
            <Text style={styles.streakText}>
              {currentStreak} {strings.statistics.daysSuffix}
            </Text>
          </View>
        </View>

        {/* Time Filter Pills */}
        <View style={[styles.filterContainer, { backgroundColor: colors.barTrack }]}>
          {filterOptions.map((opt) => {
            const active = selectedFilter === opt.id
            return (
              <Pressable
                key={opt.id}
                onPress={() => setSelectedFilter(opt.id)}
                style={[
                  styles.filterPill,
                  active && [styles.filterPillActive, { backgroundColor: colors.card }],
                ]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    { color: colors.textSecondary },
                    active && { color: colors.accent, fontWeight: '700' },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            )
          })}
        </View>

        {/* Hero Progress Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroInfo}>
              <Text style={styles.heroLabel}>{strings.statistics.productivity}</Text>
              <Text style={styles.heroRate}>{completionRate}%</Text>
              <Text style={styles.heroMotivation}>{motivationText}</Text>
            </View>
            <View style={styles.progressCircleContainer}>
              <View style={styles.progressRingOuter}>
                <Ionicons
                  name={completionRate >= 80 ? 'trophy' : completionRate >= 50 ? 'trending-up' : 'speedometer-outline'}
                  size={32}
                  color="#6C5DD3"
                />
              </View>
            </View>
          </View>

          {/* Progress bar */}
          <View style={styles.progressBarTrack}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${Math.min(Math.max(completionRate, 3), 100)}%` },
              ]}
            />
          </View>

          <View style={styles.heroBottomRow}>
            <Text style={styles.heroBottomText}>
              {formatTemplate(strings.statistics.completedSummary, {
                completed: completedCount,
                total: totalCount,
              })}
            </Text>
          </View>
        </View>

        {/* 2x2 Key Metric Grid */}
        <View style={styles.grid}>
          {/* Total */}
          <View style={[styles.gridCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="layers-outline" size={22} color={colors.accent} />
            </View>
            <Text style={[styles.gridValue, { color: colors.text }]}>{totalCount}</Text>
            <Text style={[styles.gridLabel, { color: colors.textSecondary }]}>
              {strings.statistics.totalTasks}
            </Text>
          </View>

          {/* Completed */}
          <View style={[styles.gridCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.iconCircle, { backgroundColor: colors.successBg }]}>
              <Ionicons name="checkmark-done-circle-outline" size={22} color={colors.success} />
            </View>
            <Text style={[styles.gridValue, { color: colors.success }]}>{completedCount}</Text>
            <Text style={[styles.gridLabel, { color: colors.textSecondary }]}>
              {strings.statistics.completedTasks}
            </Text>
          </View>

          {/* In Progress */}
          <View style={[styles.gridCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.iconCircle, { backgroundColor: colors.warningBg }]}>
              <Ionicons name="time-outline" size={22} color={colors.warning} />
            </View>
            <Text style={[styles.gridValue, { color: colors.warning }]}>{pendingCount}</Text>
            <Text style={[styles.gridLabel, { color: colors.textSecondary }]}>
              {strings.statistics.inProgress}
            </Text>
          </View>

          {/* Overdue */}
          <View style={[styles.gridCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.iconCircle, { backgroundColor: colors.dangerBg }]}>
              <Ionicons name="alert-circle-outline" size={22} color={colors.danger} />
            </View>
            <Text style={[styles.gridValue, { color: colors.danger }]}>{overdueCount}</Text>
            <Text style={[styles.gridLabel, { color: colors.textSecondary }]}>
              {strings.statistics.overdue}
            </Text>
          </View>
        </View>

        {/* 7-Day Activity Chart */}
        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {strings.statistics.activity7Days}
            </Text>
            <View style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: colors.accent }]} />
              <Text style={[styles.legendText, { color: colors.textSecondary }]}>
                {strings.statistics.doneLegend}
              </Text>
            </View>
          </View>

          <View style={styles.chartContainer}>
            {weekChartData.map((day, idx) => {
              const barHeightPct = day.total > 0 ? (day.completed / maxChartCount) * 100 : 0
              const backgroundBarPct = day.total > 0 ? (day.total / maxChartCount) * 100 : 10

              return (
                <View key={idx} style={styles.chartColumn}>
                  <Text style={[styles.chartCountLabel, { color: colors.accent }]}>
                    {day.completed > 0 ? day.completed : ''}
                  </Text>
                  <View style={[styles.chartBarTrack, { backgroundColor: colors.barTrack }]}>
                    <View
                      style={[
                        styles.chartBarTotal,
                        {
                          height: `${Math.min(backgroundBarPct, 100)}%`,
                          backgroundColor: colors.barTotal,
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.chartBarCompleted,
                        {
                          height: `${Math.min(barHeightPct, 100)}%`,
                          backgroundColor: day.isToday ? colors.accent : '#8E7FE8',
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.chartDayName,
                      { color: colors.textSecondary },
                      day.isToday && { color: colors.accent, fontWeight: '800' },
                    ]}
                  >
                    {day.dayName}
                  </Text>
                  <Text
                    style={[
                      styles.chartDayNumber,
                      { color: colors.textMuted },
                      day.isToday && { color: colors.accent, fontWeight: '700' },
                    ]}
                  >
                    {day.dayNumber}
                  </Text>
                </View>
              )
            })}
          </View>
        </View>

        {/* Category Breakdown */}
        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {strings.statistics.byCategory}
          </Text>
          <View style={styles.categoryList}>
            {categoryStats.map(({ category, total, completed, percent }) => {
              const conf = categoryConfig[category]
              return (
                <View key={category} style={styles.categoryRow}>
                  <View style={styles.categoryHeader}>
                    <View style={styles.categoryLeft}>
                      <View
                        style={[
                          styles.categoryIconWrap,
                          { backgroundColor: isDark ? `${conf.color}26` : conf.bg },
                        ]}
                      >
                        <Ionicons name={conf.icon} size={18} color={conf.color} />
                      </View>
                      <Text style={[styles.categoryLabel, { color: colors.text }]}>
                        {strings.categories[category]}
                      </Text>
                    </View>
                    <Text style={[styles.categoryRatio, { color: colors.textSecondary }]}>
                      {completed} / {total}{' '}
                      <Text style={[styles.categoryPercent, { color: colors.text }]}>
                        ({percent}%)
                      </Text>
                    </Text>
                  </View>

                  <View style={[styles.categoryBarTrack, { backgroundColor: colors.barTrack }]}>
                    <View
                      style={[
                        styles.categoryBarFill,
                        {
                          width: `${total > 0 ? Math.min(Math.max(percent, 4), 100) : 0}%`,
                          backgroundColor: conf.color,
                        },
                      ]}
                    />
                  </View>
                </View>
              )
            })}
          </View>
        </View>

        {/* Empty State Banner if no tasks exist */}
        {!loading && tasks.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="sparkles-outline" size={36} color={colors.accent} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {strings.statistics.emptyTitle}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              {strings.statistics.emptySubtitle}
            </Text>
            <Pressable
              onPress={() => router.push('/create-task' as Href)}
              style={[styles.emptyButton, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.emptyButtonText}>{strings.statistics.createTaskBtn}</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1E1F24',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#717382',
    marginTop: 2,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1E5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
    borderWidth: 1,
    borderColor: '#FFE2CC',
  },
  streakText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FF6B00',
  },
  filterContainer: {
    flexDirection: 'row',
    backgroundColor: '#EDEBF5',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  filterPillActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#717382',
  },
  filterPillTextActive: {
    color: '#6C5DD3',
    fontWeight: '700',
  },
  heroCard: {
    backgroundColor: '#6C5DD3',
    borderRadius: 20,
    padding: 20,
    gap: 16,
    shadowColor: '#6C5DD3',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroInfo: {
    flex: 1,
    gap: 4,
  },
  heroLabel: {
    fontSize: 13,
    color: '#E0DBFF',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroRate: {
    fontSize: 38,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroMotivation: {
    fontSize: 13,
    color: '#EBE8FF',
    fontWeight: '500',
  },
  progressCircleContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRingOuter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
  },
  heroBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroBottomText: {
    fontSize: 13,
    color: '#E0DBFF',
  },
  boldText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  gridCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: '#ECEBF3',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E1F24',
  },
  gridLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#717382',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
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
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12,
    color: '#717382',
    fontWeight: '500',
  },
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 140,
    paddingTop: 16,
    paddingHorizontal: 4,
  },
  chartColumn: {
    alignItems: 'center',
    flex: 1,
    gap: 4,
  },
  chartCountLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6C5DD3',
    minHeight: 14,
  },
  chartBarTrack: {
    width: 14,
    height: 85,
    backgroundColor: '#F0ECFA',
    borderRadius: 7,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    position: 'relative',
  },
  chartBarTotal: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    backgroundColor: '#E2DEF5',
    borderRadius: 7,
  },
  chartBarCompleted: {
    width: '100%',
    borderRadius: 7,
  },
  chartDayName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8A8D9F',
    marginTop: 4,
  },
  chartDayToday: {
    color: '#6C5DD3',
    fontWeight: '800',
  },
  chartDayNumber: {
    fontSize: 10,
    color: '#B0B2C0',
  },
  chartDayNumberToday: {
    color: '#6C5DD3',
    fontWeight: '700',
  },
  categoryList: {
    gap: 14,
  },
  categoryRow: {
    gap: 6,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  categoryIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E1F24',
  },
  categoryRatio: {
    fontSize: 13,
    fontWeight: '600',
    color: '#717382',
  },
  categoryPercent: {
    color: '#1E1F24',
    fontWeight: '700',
  },
  categoryBarTrack: {
    height: 8,
    backgroundColor: '#F1F0F7',
    borderRadius: 4,
    overflow: 'hidden',
  },
  categoryBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#ECEBF3',
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E1F24',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#717382',
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyButton: {
    marginTop: 6,
    backgroundColor: '#6C5DD3',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
})
