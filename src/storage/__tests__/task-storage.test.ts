import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  addSavedTask,
  createTaskRecord,
  deleteSavedTask,
  loadTasks,
  saveTasks,
  updateSavedTask,
} from '../task-storage'
import type { NewTask, Task } from '../../types/task'

const mockStore = new Map<string, string>()

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItem: jest.fn(async (key: string, value: string) => {
    mockStore.set(key, value)
  }),
  removeItem: jest.fn(async (key: string) => {
    mockStore.delete(key)
  }),
}))

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    title: 'Morning run',
    description: 'Run 5km in the park',
    category: 'health',
    priority: 'medium',
    scheduleType: 'once',
    lastCompletedDate: null,
    streak: 0,
    startAt: '2026-11-30T08:00:00.000Z',
    endAt: '2026-11-30T09:00:00.000Z',
    status: 'pending',
    ...overrides,
  }
}

describe('task-storage', () => {
  beforeEach(() => {
    mockStore.clear()
    jest.clearAllMocks()
  })

  it('creates a task record with a generated id and pending status', () => {
    const input: NewTask = {
      title: 'Read TypeScript docs',
      description: 'Review strict mode options',
      category: 'study',
      priority: 'high',
      startAt: '2026-11-30T10:00:00.000Z',
      endAt: '2026-11-30T11:00:00.000Z',
    }

    const record = createTaskRecord(input)
    expect(record.id).toBeTruthy()
    expect(record.status).toBe('pending')
    expect(record.title).toBe(input.title)
    expect(record.priority).toBe('high')
  })

  it('scopes tasks separately for guests and signed-in users', async () => {
    const guestTask = makeTask({ id: 'guest-1', title: 'Guest task' })
    const userTask = makeTask({ id: 'user-1', title: 'User task' })

    await saveTasks([guestTask])
    await saveTasks([userTask], 'user-abc')

    expect(await loadTasks()).toEqual([guestTask])
    expect(await loadTasks('user-abc')).toEqual([userTask])
    expect(AsyncStorage.setItem).toHaveBeenCalled()
  })

  it('defaults missing legacy priority to medium when loading tasks', async () => {
    const legacyTask = {
      id: 'legacy-1',
      title: 'Legacy task',
      description: 'No priority field',
      category: 'personal',
      startAt: '2026-11-30T12:00:00.000Z',
      endAt: '2026-11-30T13:00:00.000Z',
      status: 'pending',
    }

    mockStore.set('@do-daily/task-scope-migration-v1', 'true')
    mockStore.set('@do-daily/tasks:guest', JSON.stringify([legacyTask]))

    const loaded = await loadTasks()
    expect(loaded).toHaveLength(1)
    expect(loaded[0].priority).toBe('medium')
  })

  it('throws on corrupted JSON or invalid task structure', async () => {
    mockStore.set('@do-daily/task-scope-migration-v1', 'true')
    mockStore.set('@do-daily/tasks:guest', '{invalid-json')
    await expect(loadTasks()).rejects.toThrow('stored data is invalid')

    mockStore.set('@do-daily/tasks:guest', JSON.stringify([{ id: 123 }]))
    await expect(loadTasks()).rejects.toThrow('invalid format')
  })

  it('adds, updates, and deletes tasks and prevents duplicate IDs', async () => {
    const task = makeTask({ id: 't-1' })

    await addSavedTask(task)
    await expect(addSavedTask(task)).rejects.toThrow('already exists')

    const updated = await updateSavedTask('t-1', { status: 'completed' })
    expect(updated[0].status).toBe('completed')

    await expect(updateSavedTask('missing', { title: 'Nope' })).rejects.toThrow('was not found')

    const remaining = await deleteSavedTask('t-1')
    expect(remaining).toEqual([])
  })
})

