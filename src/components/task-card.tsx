import Ionicons from '@expo/vector-icons/Ionicons'
import { memo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import {
  TASK_CATEGORIES,
  TASK_SCHEDULE_LABELS,
} from '../constants/categories'
import type { Task, TaskCategory, TaskPriority, TaskStatus } from '../types/task'

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
}

const PRIORITY_STYLES: Record<
  TaskPriority,
  { color: string; background: string }
> = {
  low: { color: '#159A5E', background: '#E7F6EE' },
  medium: { color: '#C67D10', background: '#FFF3DA' },
  high: { color: '#D64545', background: '#FDECEC' },
}

const CATEGORY_META = Object.fromEntries(
  TASK_CATEGORIES.map((item) => [
    item.category,
    {
      label: item.label,
      color: item.color,
      background: item.background,
      icon: item.icon,
    },
  ]),
) as Record<
  TaskCategory,
  {
    label: string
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
  const isCompleted = task.status === 'completed'
  const nextStatus: TaskStatus = isCompleted ? 'pending' : 'completed'
  const categoryMeta = CATEGORY_META[task.category]
  const priorityStyle = PRIORITY_STYLES[task.priority]
  const resolvedTime = timeLabel ?? formatTaskClock(task.startAt)

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Задача ${task.title}`}
      onPress={() => onEdit(task.id)}
      style={({ pressed }) => [
        styles.card,
        isCompleted && styles.cardCompleted,
        pressed && styles.cardPressed,
      ]}
    >
      {/* Left accent bar + category badge */}
      <View
        style={[
          styles.accentBar,
          { backgroundColor: isCompleted ? '#D5D2E4' : categoryMeta.color },
        ]}
      />

      <View
        style={[
          styles.categoryIconWrap,
          {
            backgroundColor: isCompleted ? '#EFEFF5' : categoryMeta.background,
          },
        ]}
      >
        <Ionicons
          name={categoryMeta.icon}
          size={20}
          color={isCompleted ? '#ABA8BA' : categoryMeta.color}
        />
      </View>

      {/* Main text & meta */}
      <View style={styles.body}>
        <Text
          numberOfLines={1}
          style={[styles.title, isCompleted && styles.titleCompleted]}
        >
          {task.title}
        </Text>

        {task.description ? (
          <Text
            numberOfLines={2}
            style={[
              styles.description,
              isCompleted && styles.descriptionCompleted,
            ]}
          >
            {task.description}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          <View style={styles.timePill}>
            <Ionicons name="time-outline" size={11} color="#7268A6" />
            <Text style={styles.timeText}>{resolvedTime}</Text>
          </View>

          {showCategoryBadge ? (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: isCompleted
                    ? '#EFEFF5'
                    : categoryMeta.background,
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  { color: isCompleted ? '#908DA0' : categoryMeta.color },
                ]}
              >
                {categoryMeta.label}
              </Text>
            </View>
          ) : null}

          <View
            style={[
              styles.badge,
              {
                backgroundColor: isCompleted
                  ? '#EFEFF5'
                  : priorityStyle.background,
              },
            ]}
          >
            <View
              style={[
                styles.priorityDot,
                {
                  backgroundColor: isCompleted
                    ? '#ABA8BA'
                    : priorityStyle.color,
                },
              ]}
            />
            <Text
              style={[
                styles.badgeText,
                { color: isCompleted ? '#908DA0' : priorityStyle.color },
              ]}
            >
              {PRIORITY_LABELS[task.priority]}
            </Text>
          </View>

          {task.scheduleType !== 'once' ? (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor:
                    task.scheduleType === 'habit' ? '#FFF0E5' : '#EAF1FF',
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
                {TASK_SCHEDULE_LABELS[task.scheduleType]}
                {task.scheduleType === 'habit' && (task.streak ?? 0) > 0
                  ? ` · ${task.streak} дн.`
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
          accessibilityLabel={
            isCompleted
              ? `Вернуть задачу ${task.title} в активные`
              : `Отметить задачу ${task.title} выполненной`
          }
          onPress={() => onToggleStatus(task.id, nextStatus)}
          hitSlop={10}
          style={[styles.checkBtn, isCompleted && styles.checkBtnDone]}
        >
          {isCompleted ? (
            <Ionicons name="checkmark" size={15} color="#FFFFFF" />
          ) : null}
        </Pressable>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Редактировать задачу ${task.title}`}
            onPress={() => onEdit(task.id)}
            hitSlop={8}
            style={styles.actionIconBtn}
          >
            <Ionicons name="create-outline" size={15} color="#7B7599" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Удалить задачу ${task.title}`}
            onPress={() => onDelete(task.id)}
            hitSlop={8}
            style={styles.actionIconBtn}
          >
            <Ionicons name="trash-outline" size={15} color="#C3BACF" />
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

