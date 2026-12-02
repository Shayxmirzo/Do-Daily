import Ionicons from '@expo/vector-icons/Ionicons'
import { memo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { TASK_CATEGORIES } from '../constants/categories'
import { useAppSettings } from '../context/app-settings-context'
import type { Task, TaskCategory, TaskPriority, TaskStatus } from '../types/task'

const PRIORITY_COLORS: Record<TaskPriority, { color: string; background: string }> = {
  low: { color: '#159A5E', background: '#E7F6EE' },
  medium: { color: '#C67D10', background: '#FFF3DA' },
  high: { color: '#D64545', background: '#FDECEC' },
}

const CATEGORY_META = Object.fromEntries(
  TASK_CATEGORIES.map((item) => [
    item.category,
    {
      color: item.color,
      background: item.background,
      icon: item.icon,
    },
  ]),
) as Record<
  TaskCategory,
  {
    color: string
    background: string
    icon: (typeof TASK_CATEGORIES)[number]['icon']
  }
>

export function formatTaskClock(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '--:--'
  }
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

export interface TaskCardProps {
  task: Task
  timeLabel?: string
  showCategoryBadge?: boolean
  onToggleStatus: (id: string, nextStatus: TaskStatus) => void
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}

/** Elegant unified task card shared across Home, Tasks, and Calendar screens. */
export const TaskCard = memo(function TaskCard({
  task,
  timeLabel,
  showCategoryBadge = true,
  onToggleStatus,
  onEdit,
  onDelete,
}: TaskCardProps) {
  const { colors, isDark, strings } = useAppSettings()
  const isCompleted = task.status === 'completed'
  const nextStatus: TaskStatus = isCompleted ? 'pending' : 'completed'
  const categoryMeta = CATEGORY_META[task.category]
  const priorityStyle = PRIORITY_COLORS[task.priority]
  const resolvedTime = timeLabel ?? formatTaskClock(task.startAt)

  const badgeInactiveBg = isDark ? colors.cardMuted : '#EFEFF5'
  const getTintedBg = (lightBg: string, hexColor: string) =>
    isDark ? `${hexColor}26` : lightBg

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={task.title}
      onPress={() => onEdit(task.id)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: isCompleted ? colors.cardCompleted : colors.card,
          borderColor: colors.border,
        },
        pressed && {
          backgroundColor: isDark ? colors.cardMuted : '#FAF8FF',
          borderColor: isDark ? colors.accent : '#DCD5F7',
        },
      ]}
    >
      {/* Left accent bar + category badge */}
      <View
        style={[
          styles.accentBar,
          {
            backgroundColor: isCompleted
              ? isDark
                ? '#454166'
                : '#D5D2E4'
              : categoryMeta.color,
          },
        ]}
      />

      <View
        style={[
          styles.categoryIconWrap,
          {
            backgroundColor: isCompleted
              ? badgeInactiveBg
              : getTintedBg(categoryMeta.background, categoryMeta.color),
          },
        ]}
      >
        <Ionicons
          name={categoryMeta.icon}
          size={20}
          color={isCompleted ? colors.textMuted : categoryMeta.color}
        />
      </View>

      {/* Main text & meta */}
      <View style={styles.body}>
        <Text
          numberOfLines={1}
          style={[
            styles.title,
            { color: isCompleted ? colors.textMuted : colors.text },
            isCompleted && styles.titleCompleted,
          ]}
        >
          {task.title}
        </Text>

        {task.description ? (
          <Text
            numberOfLines={2}
            style={[
              styles.description,
              {
                color: isCompleted ? colors.textMuted : colors.textSecondary,
              },
            ]}
          >
            {task.description}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          <View
            style={[
              styles.timePill,
              { backgroundColor: isDark ? colors.surface : '#F4F1FD' },
            ]}
          >
            <Ionicons name="time-outline" size={11} color={colors.accentText} />
            <Text style={[styles.timeText, { color: colors.accentText }]}>
              {resolvedTime}
            </Text>
          </View>

          {showCategoryBadge ? (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: isCompleted
                    ? badgeInactiveBg
                    : getTintedBg(categoryMeta.background, categoryMeta.color),
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  { color: isCompleted ? colors.textMuted : categoryMeta.color },
                ]}
              >
                {strings.categories[task.category]}
              </Text>
            </View>
          ) : null}

          <View
            style={[
              styles.badge,
              {
                backgroundColor: isCompleted
                  ? badgeInactiveBg
                  : getTintedBg(priorityStyle.background, priorityStyle.color),
              },
            ]}
          >
            <View
              style={[
                styles.priorityDot,
                {
                  backgroundColor: isCompleted
                    ? colors.textMuted
                    : priorityStyle.color,
                },
              ]}
            />
            <Text
              style={[
                styles.badgeText,
                { color: isCompleted ? colors.textMuted : priorityStyle.color },
              ]}
            >
              {strings.priorities[task.priority]}
            </Text>
          </View>

          {task.scheduleType !== 'once' ? (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor:
                    task.scheduleType === 'habit'
                      ? getTintedBg('#FFF0E5', '#D95F26')
                      : getTintedBg('#EAF1FF', '#2F6FED'),
                },
              ]}
            >
              <Ionicons
                name={
                  task.scheduleType === 'habit'
                    ? 'flame-outline'
                    : 'repeat-outline'
                }
                size={11}
                color={task.scheduleType === 'habit' ? '#D95F26' : '#2F6FED'}
              />
              <Text
                style={[
                  styles.badgeText,
                  {
                    color:
                      task.scheduleType === 'habit' ? '#D95F26' : '#2F6FED',
                  },
                ]}
              >
                {strings.schedule[task.scheduleType]}
                {task.scheduleType === 'habit' && (task.streak ?? 0) > 0
                  ? ` · ${task.streak} ${strings.statistics.daysSuffix}`
                  : ''}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Right controls */}
      <View style={styles.side}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isCompleted }}
          accessibilityLabel={task.title}
          onPress={() => onToggleStatus(task.id, nextStatus)}
          hitSlop={10}
          style={[
            styles.checkBtn,
            { borderColor: colors.accent, backgroundColor: colors.card },
            isCompleted && {
              backgroundColor: colors.accent,
              borderColor: colors.accent,
            },
          ]}
        >
          {isCompleted ? (
            <Ionicons name="checkmark" size={15} color="#FFFFFF" />
          ) : null}
        </Pressable>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={task.title}
            onPress={() => onEdit(task.id)}
            hitSlop={8}
            style={[
              styles.actionIconBtn,
              { backgroundColor: isDark ? colors.cardMuted : '#F5F4FA' },
            ]}
          >
            <Ionicons name="create-outline" size={15} color={colors.textSecondary} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={task.title}
            onPress={() => onDelete(task.id)}
            hitSlop={8}
            style={[
              styles.actionIconBtn,
              { backgroundColor: isDark ? colors.cardMuted : '#F5F4FA' },
            ]}
          >
            <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  )
})

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 14,
    paddingRight: 13,
    paddingLeft: 10,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEAF6',
    shadowColor: '#23184A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  cardCompleted: {
    backgroundColor: '#F9F8FD',
    borderColor: '#EFEDF6',
    shadowOpacity: 0.02,
    elevation: 1,
  },
  cardPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.992 }],
  },
  accentBar: {
    width: 4,
    alignSelf: 'stretch',
    marginVertical: 4,
    borderRadius: 4,
  },
  categoryIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  title: {
    color: '#1F1B33',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  titleCompleted: {
    color: '#A7A3B8',
    textDecorationLine: 'line-through',
  },
  description: {
    color: '#7E7B8E',
    fontSize: 12,
    lineHeight: 16,
  },
  descriptionCompleted: {
    color: '#B5B2C2',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: '#F4F2FA',
  },
  timeText: {
    color: '#62598C',
    fontSize: 11,
    fontWeight: '600',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  priorityDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  side: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  checkBtn: {
    width: 28,
    height: 28,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#D5CFE8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkBtnDone: {
    backgroundColor: '#6C5DD3',
    borderColor: '#6C5DD3',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#F6F5FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
})

