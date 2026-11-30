import type { Task } from '../../types/task'
import {
  buildTaskStatusChanges,
  formatDaysCountRu,
  getDayStreakSummary,
  getTasksForDate,
  isTaskOverdueOnDate,
  isTaskScheduledOnDate,
  resetRecurringTasksForDate,
} from '../task-schedule'

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    title: 'Morning stretch',
    description: '',
    category: 'health',
    priority: 'medium',
    scheduleType: 'once',
    lastCompletedDate: null,
    streak: 0,
    startAt: '2026-12-01T09:00:00.000Z',
    endAt: '2026-12-01T10:00:00.000Z',
    status: 'pending',
    ...overrides,
  }
}

describe('task-schedule', () => {
  it('formats Russian day counts properly', () => {
    expect(formatDaysCountRu(0)).toBe('0 дней')
    expect(formatDaysCountRu(1)).toBe('1 день')
    expect(formatDaysCountRu(2)).toBe('2 дня')
    expect(formatDaysCountRu(5)).toBe('5 дней')
    expect(formatDaysCountRu(11)).toBe('11 дней')
    expect(formatDaysCountRu(21)).toBe('21 день')
  })

  it('keeps an active streak when yesterday was completed and today is pending', () => {
    const now = new Date(2026, 11, 1, 10, 0, 0)
    const habit = makeTask({
      scheduleType: 'habit',
      status: 'pending',
      lastCompletedDate: '2026-11-30',
      streak: 3,
      startAt: new Date(2026, 11, 1, 9, 0, 0).toISOString(),
      endAt: new Date(2026, 11, 1, 10, 0, 0).toISOString(),
    })

    const summary = getDayStreakSummary([habit], now)
    expect(summary.streak).toBe(3)
    expect(summary.completedToday).toBe(false)
    expect(summary.bestHabitStreak).toBe(3)
    expect(summary.recentDays).toHaveLength(7)
    expect(summary.recentDays[6].isToday).toBe(true)
    expect(summary.recentDays[6].completed).toBe(false)
    expect(summary.recentDays[5].completed).toBe(true)
  })

  it('does not double count today when today has completed tasks', () => {
    const now = new Date(2026, 11, 1, 14, 0, 0)
    const yesterdayTask = makeTask({
      id: 't-yest',
      status: 'completed',
      startAt: new Date(2026, 10, 30, 9, 0, 0).toISOString(),
      endAt: new Date(2026, 10, 30, 10, 0, 0).toISOString(),
    })
    const todayTask = makeTask({
      id: 't-today',
      status: 'completed',
      startAt: new Date(2026, 11, 1, 11, 0, 0).toISOString(),
      endAt: new Date(2026, 11, 1, 12, 0, 0).toISOString(),
    })

    const summary = getDayStreakSummary([yesterdayTask, todayTask], now)
    expect(summary.streak).toBe(2)
    expect(summary.completedToday).toBe(true)
  })

  it('resets recurring tasks for a new day and updates streak on toggle', () => {
    const now = new Date(2026, 11, 1, 9, 0, 0)
    const dailyTask = makeTask({
      scheduleType: 'daily',
      status: 'completed',
      lastCompletedDate: '2026-11-30',
      streak: 2,
      startAt: new Date(2026, 10, 30, 8, 30, 0).toISOString(),
      endAt: new Date(2026, 10, 30, 9, 30, 0).toISOString(),
    })

    const { tasks: resetList, changedIds } = resetRecurringTasksForDate(
      [dailyTask],
      now,
    )
    expect(changedIds).toEqual(['task-1'])
    expect(resetList[0].status).toBe('pending')
    expect(resetList[0].streak).toBe(2)

    const completedChanges = buildTaskStatusChanges(
      resetList[0],
      'completed',
      now,
    )
    expect(completedChanges.status).toBe('completed')
    expect(completedChanges.streak).toBe(3)
    expect(completedChanges.lastCompletedDate).toBe('2026-12-01')
  })

  it('shows daily and habit tasks on future calendar dates as pending and past completed dates as completed', () => {
    const now = new Date(2026, 11, 1, 15, 0, 0)
    const daily = makeTask({
      id: 'daily-1',
      scheduleType: 'daily',
      status: 'completed',
      lastCompletedDate: '2026-12-01',
      streak: 2,
      startAt: new Date(2026, 11, 1, 8, 0, 0).toISOString(),
      endAt: new Date(2026, 11, 1, 9, 0, 0).toISOString(),
    })
    const habit = makeTask({
      id: 'habit-1',
      scheduleType: 'habit',
      status: 'pending',
      lastCompletedDate: null,
      streak: 0,
      startAt: new Date(2026, 11, 1, 10, 0, 0).toISOString(),
      endAt: new Date(2026, 11, 1, 11, 0, 0).toISOString(),
    })

    // Future date (Dec 5): both recurring tasks appear as pending and are not overdue
    const futureTasks = getTasksForDate([daily, habit], '2026-12-05', now)
    expect(futureTasks.map((t) => t.id)).toEqual(['daily-1', 'habit-1'])
    expect(futureTasks.every((t) => t.status === 'pending')).toBe(true)
    expect(isTaskOverdueOnDate(habit, '2026-12-05', now)).toBe(false)

    // Past streak date (Nov 30): daily appears as completed due to streak=2 ending Dec 1
    expect(isTaskScheduledOnDate(daily, '2026-11-30')).toBe(true)
    const pastTasks = getTasksForDate([daily, habit], '2026-11-30', now)
    expect(pastTasks.map((t) => t.id)).toEqual(['daily-1'])
    expect(pastTasks[0].status).toBe('completed')
  })
})

