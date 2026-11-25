import Ionicons from '@expo/vector-icons/Ionicons'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Pressable,
} from 'react-native'
import { useTasks } from '../../context/task-context'
import type { TaskCategory, TaskPriority, TaskStatus } from '../../types/task'
import { router, type Href } from 'expo-router'

const DAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

const MONTHS_RU = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
]

const WEEKDAYS_RU = [
  'воскресенье',
  'понедельник',
  'вторник',
  'среда',
  'четверг',
  'пятница',
  'суббота',
]

const MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
]

const CATEGORY_COLORS: Record<TaskCategory, string> = {
  health: '#18A765',
  study: '#7557E8',
  personal: '#E78A20',
}

const CATEGORY_LABELS: Record<TaskCategory, string> = {
  health: 'Здоровье',
  study: 'Учёба',
  personal: 'Личное',
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
}

const PRIORITY_COLORS: Record<
  TaskPriority,
  { color: string; background: string }
> = {
  low: { color: '#18A765', background: '#E8F6EE' },
  medium: { color: '#D28A16', background: '#FFF3D9' },
  high: { color: '#D94B4B', background: '#FDECEC' },
}

function toDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function buildCalendarDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const startDay = (firstDay.getDay() + 6) % 7
  const days: { date: Date; currentMonth: boolean }[] = []

  for (let offset = startDay; offset > 0; offset -= 1) {
    days.push({
      date: new Date(year, month, 1 - offset),
      currentMonth: false,
    })
  }

  for (let day = 1; day <= lastDay.getDate(); day += 1) {
    days.push({ date: new Date(year, month, day), currentMonth: true })
  }

  const remainingDays = 42 - days.length
  for (let day = 1; day <= remainingDays; day += 1) {
    days.push({ date: new Date(year, month + 1, day), currentMonth: false })
  }

  return days
}

function formatTaskTime(value: string) {
  return new Date(value).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatTaskSchedule(startAt: string, endAt: string) {
  const start = new Date(startAt)
  const end = new Date(endAt)
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()

  if (sameDay) {
    return `${formatTaskTime(startAt)}–${formatTaskTime(endAt)}`
  }

  const dateOptions: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
  }
  return `${start.toLocaleDateString('ru-RU', dateOptions)}, ${formatTaskTime(startAt)} – ${end.toLocaleDateString('ru-RU', dateOptions)}, ${formatTaskTime(endAt)}`
}

export default function CalendarScreen() {
  const {
    tasks,
    loading,
    storageError,
    updateTask,
    deleteTask,
    refreshTasks,
  } = useTasks()
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const [refreshing, setRefreshing] = useState(false)
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const today = new Date()
    return { year: today.getFullYear(), month: today.getMonth() }
  })

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await refreshTasks()
    } finally {
      setRefreshing(false)
    }
  }, [refreshTasks])

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60_000)
    return () => clearInterval(interval)
  }, [])

  const calendarDays = useMemo(
    () => buildCalendarDays(visibleMonth.year, visibleMonth.month),
    [visibleMonth],
  )
  const selectedKey = toDateKey(selectedDate)

  const dayTasks = useMemo(
    () =>
      tasks
        .filter((task) => {
          const startKey = toDateKey(new Date(task.startAt))
          const endKey = toDateKey(new Date(task.endAt))
          return startKey <= selectedKey && selectedKey <= endKey
        })
        .sort(
          (first, second) =>
            new Date(first.startAt).getTime() -
            new Date(second.startAt).getTime(),
        ),
    [tasks, selectedKey],
  )

  const taskColorsByDate = useMemo(() => {
    const colors = new Map<string, string>()
    for (const { date } of calendarDays) {
      const key = toDateKey(date)
      const tasksForDate = tasks.filter((task) => {
        const startKey = toDateKey(new Date(task.startAt))
        const endKey = toDateKey(new Date(task.endAt))
        return startKey <= key && key <= endKey
      })
      const taskForDate =
        tasksForDate.find(
          (task) =>
            task.status === 'pending' && Date.parse(task.endAt) < currentTime,
        ) ?? tasksForDate[0]
      if (taskForDate) {
        colors.set(
          key,
          taskForDate.status === 'pending' &&
            Date.parse(taskForDate.endAt) < currentTime
            ? '#D94B4B'
            : CATEGORY_COLORS[taskForDate.category],
        )
      }
    }
    return colors
  }, [calendarDays, currentTime, tasks])

  const changeMonth = (amount: number) => {
    const nextMonth = new Date(
      visibleMonth.year,
      visibleMonth.month + amount,
      1,
    )
    const lastDay = new Date(
      nextMonth.getFullYear(),
      nextMonth.getMonth() + 1,
      0,
    ).getDate()
    const nextSelectedDate = new Date(
      nextMonth.getFullYear(),
      nextMonth.getMonth(),
      Math.min(selectedDate.getDate(), lastDay),
    )

    setVisibleMonth({
      year: nextMonth.getFullYear(),
      month: nextMonth.getMonth(),
    })
    setSelectedDate(nextSelectedDate)
  }

  const selectDate = (date: Date) => {
    setSelectedDate(date)
    setVisibleMonth({ year: date.getFullYear(), month: date.getMonth() })
  }

  const handleUpdateStatus = async (id: string, status: TaskStatus) => {
    try {
      await updateTask(id, { status })
    } catch (error) {
      Alert.alert(
        'Не удалось обновить задачу',
        error instanceof Error ? error.message : 'Произошла ошибка хранилища.',
      )
    }
  }

  const handleDeleteTask = (id: string) => {
    Alert.alert('Удалить задачу?', 'Это действие нельзя отменить.', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTask(id)
          } catch (error) {
            Alert.alert(
              'Не удалось удалить задачу',
              error instanceof Error
                ? error.message
                : 'Произошла ошибка хранилища.',
            )
          }
        },
      },
    ])
  }

  const selectedDateLabel = `${WEEKDAYS_RU[selectedDate.getDay()]}, ${selectedDate.getDate()} ${MONTHS_GENITIVE[selectedDate.getMonth()]}`

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#7B6FE8']}
            tintColor="#7B6FE8"
          />
        }
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.calCard}>
          <View style={styles.calHeader}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Предыдущий месяц"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => changeMonth(-1)}
            >
              <Ionicons name="chevron-back" size={20} color="#7B6FE8" />
            </TouchableOpacity>
            <Text style={styles.calHeaderText}>
              {MONTHS_RU[visibleMonth.month]} {visibleMonth.year}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Следующий месяц"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => changeMonth(1)}
            >
              <Ionicons name="chevron-forward" size={20} color="#7B6FE8" />
            </TouchableOpacity>
          </View>

          <View style={styles.daysRow}>
            {DAYS_SHORT.map((day) => (
              <Text key={day} style={styles.dayName}>
                {day}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {calendarDays.map((item) => {
              const key = toDateKey(item.date)
              const isSelected = key === selectedKey
              const isToday = key === toDateKey(new Date(currentTime))
              const taskColor = taskColorsByDate.get(key)

              return (
                <TouchableOpacity
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={item.date.toLocaleDateString('ru-RU')}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => selectDate(item.date)}
                  style={styles.cell}
                >
                  <View
                    style={[
                      styles.dateCircle,
                      isSelected && styles.dateCircleSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dateText,
                        !item.currentMonth && styles.dateTextFaded,
                        isToday && !isSelected && styles.dateTextToday,
                        isSelected && styles.dateTextSelected,
                      ]}
                    >
                      {item.date.getDate()}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: taskColor ?? 'transparent' },
                    ]}
                  />
                </TouchableOpacity>
              )
            })}
          </View>
        </View>

        <Text style={styles.dayLabel}>{selectedDateLabel}</Text>

        {storageError ? (
          <Text style={styles.messageError}>
            Не удалось загрузить задачи: {storageError}
          </Text>
        ) : null}
        {loading ? (
          <Text style={styles.message}>Загрузка задач…</Text>
        ) : null}
        {!loading && !storageError && dayTasks.length === 0 ? (
          <Text style={styles.message}>На этот день задач нет</Text>
        ) : null}
        {!storageError &&
          dayTasks.map((task) => {
            const nextStatus =
              task.status === 'pending' ? 'completed' : 'pending'
            const priorityColor = PRIORITY_COLORS[task.priority]

            return (
              <View key={task.id} style={styles.taskCard}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: task.status === 'completed' }}
                  accessibilityLabel={
                    task.status === 'completed'
                      ? `Вернуть задачу ${task.title} в активные`
                      : `Отметить задачу ${task.title} выполненной`
                  }
                  onPress={() => handleUpdateStatus(task.id, nextStatus)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={
                      task.status === 'completed'
                        ? 'checkmark-circle'
                        : 'ellipse-outline'
                    }
                    size={24}
                    color={task.status === 'completed' ? '#6C5DD3' : '#C9C7D1'}
                  />
                </Pressable>

                <View style={styles.taskInfo}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.taskTitle,
                      task.status === 'completed' && styles.taskTitleCompleted,
                    ]}
                  >
                    {task.title}
                  </Text>
                  {task.description ? (
                    <Text numberOfLines={1} style={styles.taskDescription}>
                      {task.description}
                    </Text>
                  ) : null}
                  <View style={styles.taskMetaRow}>
                    <Text style={styles.taskTime}>
                      {formatTaskSchedule(task.startAt, task.endAt)}
                    </Text>
                    <Text style={styles.metaSeparator}>·</Text>
                    <Text style={styles.taskCategory}>
                      {CATEGORY_LABELS[task.category]}
                    </Text>
                  </View>
                </View>

                <View style={styles.taskSide}>
                  <View
                    style={[
                      styles.priorityBadge,
                      { backgroundColor: priorityColor.background },
                    ]}
                  >
                    <Text
                      style={[
                        styles.priorityText,
                        { color: priorityColor.color },
                      ]}
                    >
                      {PRIORITY_LABELS[task.priority]}
                    </Text>
                  </View>
                  <View style={styles.taskActions}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Редактировать задачу ${task.title}`}
                      onPress={() =>
                        router.push({
                          pathname: '/create-task',
                          params: { taskId: task.id },
                        } as Href)
                      }
                      hitSlop={8}
                    >
                      <Ionicons name="create-outline" size={18} color="#6C5DD3" />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Удалить задачу ${task.title}`}
                      onPress={() => handleDeleteTask(task.id)}
                      hitSlop={8}
                    >
                      <Ionicons name="trash-outline" size={18} color="#AAA7B1" />
                    </Pressable>
                  </View>
                </View>
              </View>
            )
          })}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Добавить задачу"
        onPress={() => router.push('/create-task' as Href)}
        style={styles.addButton}
      >
        <Ionicons name="add" size={34} color="#FFFFFF" />
      </Pressable>
    </View>
  )
}

const ACCENT = '#7B6FE8'

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F5F5FA',
  },
  scroll: {
    paddingTop: 60,
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  calCard: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  calHeaderText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  daysRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  dayName: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: '#aaa',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: `${100 / 7}%`,
    alignItems: 'center',
    paddingVertical: 3,
  },
  dateCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCircleSelected: {
    backgroundColor: ACCENT,
  },
  dateText: {
    fontSize: 14,
    color: '#1a1a2e',
    fontWeight: '500',
  },
  dateTextFaded: {
    color: '#ccc',
  },
  dateTextSelected: {
    color: 'white',
    fontWeight: '700',
  },
  dateTextToday: {
    color: ACCENT,
    fontWeight: '700',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 2,
  },
  dayLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1a1a2e',
    marginTop: 24,
    marginBottom: 14,
    marginLeft: 4,
  },
  message: {
    color: '#777',
    fontSize: 14,
    marginHorizontal: 4,
    marginBottom: 12,
  },
  messageError: {
    color: '#B42318',
    fontSize: 14,
    marginHorizontal: 4,
    marginBottom: 12,
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    backgroundColor: 'white',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EFEDF5',
    shadowColor: '#211B3A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 10,
  },
  taskInfo: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  taskTitle: {
    color: '#292638',
    fontSize: 14,
    fontWeight: '700',
  },
  taskTitleCompleted: {
    color: '#8C8995',
    textDecorationLine: 'line-through',
  },
  taskDescription: {
    color: '#898692',
    fontSize: 12,
  },
  taskMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  taskTime: {
    color: '#6C5DD3',
    fontSize: 12,
    fontWeight: '600',
  },
  metaSeparator: {
    color: '#B5B2BC',
    fontSize: 12,
  },
  taskCategory: {
    color: '#777483',
    fontSize: 12,
    fontWeight: '600',
  },
  taskSide: {
    alignItems: 'flex-end',
    gap: 4,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
  },
  priorityText: {
    fontSize: 10,
    fontWeight: '700',
  },
  taskActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
})
