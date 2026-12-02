import type { Task, TaskStatus } from '../types/task'

const SHORT_DAYS_RU = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']

export type DayStreakDay = {
  dateKey: string
  label: string
  dayNumber: number
  completed: boolean
  isToday: boolean
}

export type DayStreakSummary = {
  streak: number
  completedToday: boolean
  bestHabitStreak: number
  recentDays: DayStreakDay[]
}

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseLocalDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  const parsed = new Date(year, month, day)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

function shiftLocalCalendarDays(date: Date, deltaDays: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + deltaDays)
}

export function formatDaysCountRu(count: number): string {
  const abs = Math.abs(count)
  const mod10 = abs % 10
  const mod100 = abs % 100
  if (mod10 === 1 && mod100 !== 11) return `${count} день`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} дня`
  }
  return `${count} дней`
}

export function getCompletedDateKeys(tasks: Task[]): Set<string> {
  const completedKeys = new Set<string>()

  for (const task of tasks) {
    if (task.status === 'completed') {
      const start = new Date(task.startAt)
      if (!Number.isNaN(start.getTime())) {
        completedKeys.add(toLocalDateKey(start))
      }
    }

    if (task.lastCompletedDate) {
      const lastDate = parseLocalDateKey(task.lastCompletedDate)
      if (lastDate) {
        completedKeys.add(task.lastCompletedDate)
        const streakDays = Math.min(Math.max(task.streak ?? 0, 0), 365)
        for (let offset = 1; offset < streakDays; offset += 1) {
          completedKeys.add(toLocalDateKey(shiftLocalCalendarDays(lastDate, -offset)))
        }
      }
    }
  }

  return completedKeys
}

/**
 * Summarizes the user's consecutive active day streak and last 7 days check-in history.
 */
export function getDayStreakSummary(
  tasks: Task[],
  now: Date = new Date(),
  shortDays: readonly string[] = SHORT_DAYS_RU,
): DayStreakSummary {
  const completedKeys = getCompletedDateKeys(tasks)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const todayKey = toLocalDateKey(today)
  const completedToday = completedKeys.has(todayKey)

  let streak = 0
  let offset = completedToday ? 0 : 1
  while (offset < 365) {
    const dayKey = toLocalDateKey(shiftLocalCalendarDays(today, -offset))
    if (!completedKeys.has(dayKey)) break
    streak += 1
    offset += 1
  }

  const recentDays: DayStreakDay[] = []
  for (let i = 6; i >= 0; i -= 1) {
    const date = shiftLocalCalendarDays(today, -i)
    const dateKey = toLocalDateKey(date)
    recentDays.push({
      dateKey,
      label: shortDays[date.getDay()] ?? SHORT_DAYS_RU[date.getDay()],
      dayNumber: date.getDate(),
      completed: completedKeys.has(dateKey),
      isToday: i === 0,
    })
  }

  const bestHabitStreak = tasks.reduce(
    (max, task) => Math.max(max, task.streak ?? 0),
    0,
  )

  return {
    streak,
    completedToday,
    bestHabitStreak,
    recentDays,
  }
}

export function isRecurringTask(task: Task): boolean {
  return task.scheduleType === 'daily' || task.scheduleType === 'habit'
}

/**
 * Checks whether a recurring task was completed on a specific local date key (`YYYY-MM-DD`).
 */
export function wasRecurringCompletedOnDate(
  task: Task,
  dateKey: string,
): boolean {
  if (!isRecurringTask(task) || !task.lastCompletedDate) {
    return false
  }
  if (dateKey === task.lastCompletedDate) {
    return true
  }
  const streakDays = Math.min(Math.max(task.streak ?? 0, 0), 365)
  if (streakDays <= 1) {
    return false
  }
  const lastDate = parseLocalDateKey(task.lastCompletedDate)
  if (!lastDate) {
    return false
  }
  const earliestKey = toLocalDateKey(
    shiftLocalCalendarDays(lastDate, -(streakDays - 1)),
  )
  return earliestKey <= dateKey && dateKey <= task.lastCompletedDate
}

/**
 * Determines whether a task should appear on a given calendar date (`YYYY-MM-DD`).
 * Daily and habit tasks repeat every day from their start date onward (and on past completed dates).
 */
export function isTaskScheduledOnDate(task: Task, dateKey: string): boolean {
  const startKey = toLocalDateKey(new Date(task.startAt))
  if (isRecurringTask(task)) {
    return dateKey >= startKey || wasRecurringCompletedOnDate(task, dateKey)
  }
  const endKey = toLocalDateKey(new Date(task.endAt))
  return startKey <= dateKey && dateKey <= endKey
}

/**
 * Projects a task's status accurately when inspecting a specific calendar date.
 */
export function getTaskForDisplayDate(
  task: Task,
  dateKey: string,
  now: Date = new Date(),
): Task {
  if (!isRecurringTask(task)) {
    return task
  }
  const todayKey = toLocalDateKey(now)
  if (dateKey === todayKey) {
    return task
  }
  if (dateKey > todayKey) {
    return { ...task, status: 'pending' }
  }
  return {
    ...task,
    status: wasRecurringCompletedOnDate(task, dateKey)
      ? 'completed'
      : 'pending',
  }
}

export function isTaskOverdueOnDate(
  task: Task,
  dateKey: string,
  now: Date = new Date(),
): boolean {
  if (task.status !== 'pending') {
    return false
  }
  const todayKey = toLocalDateKey(now)
  if (dateKey > todayKey) {
    return false
  }
  if (dateKey < todayKey) {
    return !isRecurringTask(task)
  }
  return Date.parse(task.endAt) < now.getTime()
}

function getTimeOfDayMinutes(isoString: string): number {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) {
    return 0
  }
  return date.getHours() * 60 + date.getMinutes()
}

export function getTasksForDate(
  tasks: Task[],
  dateKey: string,
  now: Date = new Date(),
): Task[] {
  return tasks
    .filter((task) => isTaskScheduledOnDate(task, dateKey))
    .map((task) => getTaskForDisplayDate(task, dateKey, now))
    .sort(
      (first, second) =>
        getTimeOfDayMinutes(first.startAt) -
        getTimeOfDayMinutes(second.startAt),
    )
}

/**
 * Resets recurring tasks ('daily' and 'habit') to 'pending' when a new local
 * calendar day begins, shifting their scheduled start/end times to today.
 */
export function resetRecurringTasksForDate(
  tasks: Task[],
  now: Date = new Date(),
): { tasks: Task[]; changedIds: string[] } {
  const todayKey = toLocalDateKey(now)
  const yesterday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 1,
  )
  const yesterdayKey = toLocalDateKey(yesterday)
  const changedIds: string[] = []

  const updated = tasks.map((task) => {
    if (!isRecurringTask(task)) {
      return task
    }

    const start = new Date(task.startAt)
    const end = new Date(task.endAt)
    const taskDateKey = toLocalDateKey(start)
    const isPastDay = taskDateKey < todayKey
    const completedBeforeToday =
      typeof task.lastCompletedDate === 'string' &&
      task.lastCompletedDate < todayKey

    if (!isPastDay && !(task.status !== 'pending' && completedBeforeToday)) {
      return task
    }

    let nextStartAt = task.startAt
    let nextEndAt = task.endAt
    if (isPastDay) {
      const durationMs = Math.max(0, end.getTime() - start.getTime())
      const shiftedStart = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        start.getHours(),
        start.getMinutes(),
        start.getSeconds(),
        start.getMilliseconds(),
      )
      const shiftedEnd = new Date(shiftedStart.getTime() + durationMs)
      nextStartAt = shiftedStart.toISOString()
      nextEndAt = shiftedEnd.toISOString()
    }

    const keptStreak =
      task.lastCompletedDate === todayKey ||
      task.lastCompletedDate === yesterdayKey
        ? (task.streak ?? 0)
        : 0

    changedIds.push(task.id)
    return {
      ...task,
      status: 'pending' as TaskStatus,
      startAt: nextStartAt,
      endAt: nextEndAt,
      streak: keptStreak,
    }
  })

  return { tasks: updated, changedIds }
}

/**
 * Computes status, lastCompletedDate, and streak updates when toggling a task's status.
 */
export function buildTaskStatusChanges(
  task: Task,
  nextStatus: TaskStatus,
  now: Date = new Date(),
): Partial<Omit<Task, 'id'>> {
  if (!isRecurringTask(task)) {
    return { status: nextStatus }
  }

  const todayKey = toLocalDateKey(now)
  if (nextStatus === 'completed') {
    if (task.lastCompletedDate === todayKey) {
      return { status: 'completed' }
    }
    return {
      status: 'completed',
      lastCompletedDate: todayKey,
      streak: (task.streak ?? 0) + 1,
    }
  }

  if (nextStatus === 'pending' && task.lastCompletedDate === todayKey) {
    return {
      status: 'pending',
      lastCompletedDate: null,
      streak: Math.max(0, (task.streak ?? 1) - 1),
    }
  }

  return { status: nextStatus }
}

