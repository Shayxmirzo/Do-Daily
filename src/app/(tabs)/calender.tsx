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
import { formatTaskClock, TaskCard } from '../../components/task-card'
import { useTasks } from '../../context/task-context'
import { TASK_CATEGORY_COLORS as CATEGORY_COLORS } from '../../constants/categories'
import type { TaskStatus } from '../../types/task'
import {
  getTasksForDate,
  isRecurringTask,
  isTaskOverdueOnDate,
  isTaskScheduledOnDate,
  toLocalDateKey,
} from '../../utils/task-schedule'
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

function formatTaskSchedule(startAt: string, endAt: string) {
  const start = new Date(startAt)
  const end = new Date(endAt)
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()

  if (sameDay) {
    return `${formatTaskClock(startAt)}–${formatTaskClock(endAt)}`
  }

  const dateOptions: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
  }
  return `${start.toLocaleDateString('ru-RU', dateOptions)}, ${formatTaskClock(startAt)} – ${end.toLocaleDateString('ru-RU', dateOptions)}, ${formatTaskClock(endAt)}`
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
    () => getTasksForDate(tasks, selectedKey, new Date(currentTime)),
    [tasks, selectedKey, currentTime],
  )

  /** Returns up to 3 unique category colors for the day (overdue tasks → red). */
  const taskColorsByDate = useMemo(() => {
    const now = new Date(currentTime)
    const colorMap = new Map<string, string[]>()
    for (const { date } of calendarDays) {
      const key = toDateKey(date)
      const tasksForDate = tasks.filter((task) =>
        isTaskScheduledOnDate(task, key),
      )
      if (tasksForDate.length === 0) continue
      const seen = new Set<string>()
      const palette: string[] = []
      for (const task of tasksForDate) {
        const color = isTaskOverdueOnDate(task, key, now)
          ? '#D94B4B'
          : CATEGORY_COLORS[task.category]
        if (!seen.has(color)) {
          seen.add(color)
          palette.push(color)
          if (palette.length === 3) break
        }
      }
      colorMap.set(key, palette)
    }
    return colorMap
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

  const handleUpdateStatus = useCallback(
    async (id: string, status: TaskStatus) => {
      const targetTask = tasks.find((item) => item.id === id)
      if (
        targetTask &&
        isRecurringTask(targetTask) &&
        selectedKey !== toLocalDateKey(new Date(currentTime))
      ) {
        Alert.alert(
          'Повторяющаяся задача',
          'Отметить выполнение ежедневной задачи или привычки можно только за сегодняшний день.',
        )
        return
      }
      try {
        await updateTask(id, { status })
      } catch (error) {
        Alert.alert(
          'Не удалось обновить задачу',
          error instanceof Error ? error.message : 'Произошла ошибка хранилища.',
        )
      }
    },
    [currentTime, selectedKey, tasks, updateTask],
  )

  const handleEditTask = useCallback((id: string) => {
    router.push({
      pathname: '/create-task',
      params: { taskId: id },
    } as Href)
  }, [])

  const handleDeleteTask = useCallback(
    (id: string) => {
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
    },
    [deleteTask],
  )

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
              const taskColors = taskColorsByDate.get(key) ?? []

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
                      isToday && !isSelected && styles.dateCircleToday,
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
                  {/* Coloured category dots — one per unique category */}
                  <View style={styles.dotsRow}>
                    {taskColors.map((color) => (
                      <View
                        key={color}
                        style={[styles.dot, { backgroundColor: isSelected ? 'rgba(255,255,255,0.75)' : color }]}
                      />
                    ))}
                  </View>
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
          <View style={styles.emptyCard}>
            <Ionicons name="calendar-clear-outline" size={26} color="#B4AED0" />
            <Text style={styles.emptyCardTitle}>На этот день задач нет</Text>
          </View>
        ) : null}
        {!storageError &&
          dayTasks.map((task) => (
            <View key={task.id} style={styles.taskCardGap}>
              <TaskCard
                task={task}
                timeLabel={formatTaskSchedule(task.startAt, task.endAt)}
                onToggleStatus={handleUpdateStatus}
                onEdit={handleEditTask}
                onDelete={handleDeleteTask}
              />
            </View>
          ))}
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
    paddingVertical: 4,
    gap: 3,
  },
  dateCircle: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCircleToday: {
    backgroundColor: '#EDE9FD',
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
  dotsRow: {
    flexDirection: 'row',
    gap: 3,
    minHeight: 6,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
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
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 22,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEAF6',
  },
  emptyCardTitle: {
    color: '#6C6880',
    fontSize: 14,
    fontWeight: '600',
  },
  taskCardGap: {
    marginBottom: 12,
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
