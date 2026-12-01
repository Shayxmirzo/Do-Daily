import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import { AppState } from 'react-native'
import { supabase } from '../api/supabase'
import { syncActiveTaskNotification } from '../services/task-notifications'
import { createTaskRecord, loadTasks, saveTasks } from '../storage/task-storage'
import type { NewTask, Task, TaskPriority, TaskScheduleType } from '../types/task'
import {
  buildTaskStatusChanges,
  resetRecurringTasksForDate,
} from '../utils/task-schedule'
import { useAuth } from './auth-context'
import { useUserProfile } from './user-profile-context'

type TaskContextValue = {
  tasks: Task[]
  loading: boolean
  storageError: string | null
  addTask: (input: NewTask) => Promise<Task>
  updateTask: (id: string, changes: Partial<Omit<Task, 'id'>>) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  refreshTasks: () => Promise<void>
}

const TaskContext = createContext<TaskContextValue | null>(null)
const EMPTY_TASKS: Task[] = []

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'An unexpected storage error occurred.'
}

interface SupabaseTaskRow {
  id: string
  user_id: string
  title: string
  description: string
  category: Task['category']
  priority?: TaskPriority
  schedule_type?: TaskScheduleType
  last_completed_date?: string | null
  streak?: number
  status: Task['status']
  start_at: string
  end_at: string
  created_at: string
  updated_at: string
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isUuid(id: string): boolean {
  return UUID_REGEX.test(id)
}

function mapRowToTask(row: SupabaseTaskRow): Task {
  return {
    id: row.id,
    title: row.title ?? '',
    description: row.description ?? '',
    category: row.category,
    priority: row.priority || 'medium',
    scheduleType: row.schedule_type || 'once',
    lastCompletedDate: row.last_completed_date ?? null,
    streak: row.streak ?? 0,
    status: row.status,
    startAt: row.start_at,
    endAt: row.end_at,
  }
}

async function insertTaskInCloud(task: Task, ownerId: string): Promise<Task | null> {
  let result = await supabase
    .from('tasks')
    .insert({
      user_id: ownerId,
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority || 'medium',
      schedule_type: task.scheduleType,
      last_completed_date: task.lastCompletedDate ?? null,
      streak: task.streak ?? 0,
      start_at: task.startAt,
      end_at: task.endAt,
      status: task.status,
    })
    .select()
    .single()

  if (result.error?.message?.includes('column')) {
    result = await supabase
      .from('tasks')
      .insert({
        user_id: ownerId,
        title: task.title,
        description: task.description,
        category: task.category,
        priority: task.priority || 'medium',
        start_at: task.startAt,
        end_at: task.endAt,
        status: task.status,
      })
      .select()
      .single()
  }

  if (result.error || !result.data) {
    console.warn(
      '[TaskSync] Cloud insert failed; task was saved locally:',
      result.error?.message || 'No task was returned.',
    )
    return null
  }

  return mapRowToTask(result.data as SupabaseTaskRow)
}

function buildTaskUpdatePayloads(changes: Partial<Omit<Task, 'id'>>) {
  const basePayload: Record<string, unknown> = {}
  if (changes.title !== undefined) basePayload.title = changes.title
  if (changes.description !== undefined) basePayload.description = changes.description
  if (changes.category !== undefined) basePayload.category = changes.category
  if (changes.priority !== undefined) basePayload.priority = changes.priority
  if (changes.status !== undefined) basePayload.status = changes.status
  if (changes.startAt !== undefined) basePayload.start_at = changes.startAt
  if (changes.endAt !== undefined) basePayload.end_at = changes.endAt

  const extendedPayload: Record<string, unknown> = { ...basePayload }
  if (changes.scheduleType !== undefined) {
    extendedPayload.schedule_type = changes.scheduleType
  }
  if (changes.lastCompletedDate !== undefined) {
    extendedPayload.last_completed_date = changes.lastCompletedDate
  }
  if (changes.streak !== undefined) {
    extendedPayload.streak = changes.streak
  }

  return { basePayload, extendedPayload }
}

async function syncTaskUpdateInCloud(
  id: string,
  changes: Partial<Omit<Task, 'id'>>,
  ownerId: string,
): Promise<void> {
  const { basePayload, extendedPayload } = buildTaskUpdatePayloads(changes)
  if (Object.keys(extendedPayload).length === 0) return

  try {
    let { error } = await supabase
      .from('tasks')
      .update(extendedPayload)
      .eq('id', id)
      .eq('user_id', ownerId)

    if (error?.message?.includes('column') && Object.keys(basePayload).length > 0) {
      const fallback = await supabase
        .from('tasks')
        .update(basePayload)
        .eq('id', id)
        .eq('user_id', ownerId)
      error = fallback.error
    }

    if (error) {
      console.warn('[TaskSync] Cloud update failed:', error.message)
    }
  } catch (error) {
    console.warn(
      '[TaskSync] Cloud update failed; task was saved locally:',
      errorMessage(error),
    )
  }
}

async function syncTaskDeleteInCloud(id: string, ownerId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', id)
      .eq('user_id', ownerId)
    if (error) {
      console.warn('[TaskSync] Cloud delete failed:', error.message)
    }
  } catch (error) {
    console.warn(
      '[TaskSync] Cloud delete failed; task was deleted locally:',
      errorMessage(error),
    )
  }
}

function mergeTasks(remoteTasks: Task[], localTasks: Task[]): Task[] {
  const tasksById = new Map(remoteTasks.map((task) => [task.id, task]))
  for (const task of localTasks) {
    tasksById.set(task.id, task)
  }
  return Array.from(tasksById.values())
}

export function TaskProvider({ children }: PropsWithChildren) {
  const { user } = useAuth()
  const { profile } = useUserProfile()
  const userId = user?.id ?? null
  const activeUserIdRef = useRef(userId)
  const [tasks, setTasks] = useState<Task[]>([])
  const [tasksUserId, setTasksUserId] = useState<string | null | undefined>(
    undefined,
  )
  const [loading, setLoading] = useState(true)
  const [storageErrorState, setStorageErrorState] = useState<{
    ownerId: string | null
    message: string
  } | null>(null)
  const storageError =
    storageErrorState?.ownerId === userId ? storageErrorState.message : null
  const loadedUserIdRef = useRef<string | null | undefined>(undefined)
  const tasksStateRef = useRef<{ ownerId: string | null | undefined; tasks: Task[] }>({
    ownerId: undefined,
    tasks: EMPTY_TASKS,
  })
  const mutationQueueRef = useRef<Promise<void>>(Promise.resolve())

  const setMemoryTasks = useCallback(
    (updatedTasks: Task[], ownerId: string | null) => {
      if (activeUserIdRef.current !== ownerId) return
      tasksStateRef.current = { ownerId, tasks: updatedTasks }
      setTasks(updatedTasks)
      setTasksUserId(ownerId)
      setStorageErrorState(null)
    },
    [],
  )

  const persistTasks = useCallback(
    async (updatedTasks: Task[], ownerId: string | null) => {
      setMemoryTasks(updatedTasks, ownerId)
      await saveTasks(updatedTasks, ownerId)
    },
    [setMemoryTasks],
  )

  const enqueueDiskWrite = useCallback(
    (ownerId: string | null, snapshot: Task[]) => {
      const result = mutationQueueRef.current.then(() =>
        saveTasks(snapshot, ownerId),
      )
      mutationQueueRef.current = result.then(
        () => undefined,
        () => undefined,
      )
      return result
    },
    [],
  )

  const applyOptimisticUpdate = useCallback(
    <T,>(
      ownerId: string | null,
      updater: (currentTasks: Task[]) => { nextTasks: Task[]; value: T },
    ): { value: T; persistPromise: Promise<void> } => {
      if (loadedUserIdRef.current !== ownerId) {
        throw new Error('Tasks are still loading or could not be loaded.')
      }

      const currentTasks =
        tasksStateRef.current.ownerId === ownerId
          ? tasksStateRef.current.tasks
          : EMPTY_TASKS
      const { nextTasks, value } = updater(currentTasks)
      setMemoryTasks(nextTasks, ownerId)
      return {
        value,
        persistPromise: enqueueDiskWrite(ownerId, nextTasks),
      }
    },
    [enqueueDiskWrite, setMemoryTasks],
  )

  const promoteLocalTaskInBackground = useCallback(
    async (localTask: Task, ownerId: string) => {
      try {
        const syncedTask = await insertTaskInCloud(localTask, ownerId)
        if (!syncedTask) return

        if (loadedUserIdRef.current !== ownerId) {
          return
        }

        const currentTasks =
          tasksStateRef.current.ownerId === ownerId
            ? tasksStateRef.current.tasks
            : await loadTasks(ownerId)
        const latestLocal = currentTasks.find(
          (savedTask) => savedTask.id === localTask.id,
        )

        if (!latestLocal) {
          // User deleted this task while cloud insert was in flight
          void syncTaskDeleteInCloud(syncedTask.id, ownerId)
          return
        }

        const mergedTask: Task = {
          ...syncedTask,
          ...latestLocal,
          id: syncedTask.id,
        }
        const updatedList = currentTasks.map((savedTask) =>
          savedTask.id === localTask.id ? mergedTask : savedTask,
        )
        setMemoryTasks(updatedList, ownerId)
        await enqueueDiskWrite(ownerId, updatedList)

        const editedInFlight =
          latestLocal.title !== localTask.title ||
          latestLocal.description !== localTask.description ||
          latestLocal.category !== localTask.category ||
          latestLocal.priority !== localTask.priority ||
          latestLocal.scheduleType !== localTask.scheduleType ||
          latestLocal.status !== localTask.status ||
          latestLocal.startAt !== localTask.startAt ||
          latestLocal.endAt !== localTask.endAt ||
          latestLocal.lastCompletedDate !== localTask.lastCompletedDate ||
          latestLocal.streak !== localTask.streak

        if (editedInFlight) {
          void syncTaskUpdateInCloud(syncedTask.id, mergedTask, ownerId)
        }
      } catch (cloudError) {
        console.warn(
          '[TaskSync] Cloud insert failed; task was saved locally:',
          errorMessage(cloudError),
        )
      }
    },
    [enqueueDiskWrite, setMemoryTasks],
  )

  const enqueueMutation = useCallback(
    <T,>(ownerId: string | null, mutation: () => Promise<T>) => {
      if (loadedUserIdRef.current !== ownerId) {
        return Promise.reject(
          new Error('Tasks are still loading or could not be loaded.'),
        )
      }

      const result = mutationQueueRef.current.then(mutation)
      mutationQueueRef.current = result.then(
        () => undefined,
        () => undefined,
      )
      return result
    },
    [],
  )

  const syncRemoteTasks = useCallback(
    async (ownerId: string, isCancelled?: () => boolean) => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', ownerId)
        .order('start_at', { ascending: true })

      if (isCancelled?.()) return
      if (error) {
        console.warn('[TaskSync] Supabase fetch error:', error.message)
        return
      }
      if (!data) return

      const remoteTasks = (data as SupabaseTaskRow[]).map(mapRowToTask)
      let localOnlyTasks: Task[] = []

      await enqueueMutation(ownerId, async () => {
        if (isCancelled?.()) return
        const latestLocal =
          tasksStateRef.current.ownerId === ownerId
            ? tasksStateRef.current.tasks
            : await loadTasks(ownerId)
        localOnlyTasks = latestLocal.filter((task) => !isUuid(task.id))
        const { tasks: merged } = resetRecurringTasksForDate(
          mergeTasks(remoteTasks, latestLocal),
        )
        await persistTasks(merged, ownerId)
      })

      // Upload any tasks created offline or before cloud permissions were ready
      for (const localTask of localOnlyTasks) {
        if (isCancelled?.()) return
        await promoteLocalTaskInBackground(localTask, ownerId)
      }
    },
    [enqueueMutation, persistTasks, promoteLocalTaskInBackground],
  )

  const refreshTasks = useCallback(async () => {
    try {
      await enqueueMutation(userId, async () => {
        const local = await loadTasks(userId)
        const { tasks: normalized } = resetRecurringTasksForDate(local)
        await persistTasks(normalized, userId)
      })

      if (userId) {
        await syncRemoteTasks(userId)
      }
    } catch (error) {
      setStorageErrorState({ ownerId: userId, message: errorMessage(error) })
    }
  }, [enqueueMutation, persistTasks, syncRemoteTasks, userId])

  useEffect(() => {
    let active = true
    const ownerId = userId
    activeUserIdRef.current = ownerId
    loadedUserIdRef.current = undefined

    loadTasks(ownerId)
      .then(async (local) => {
        if (!active) return
        const { tasks: normalized, changedIds } =
          resetRecurringTasksForDate(local)
        if (changedIds.length > 0) {
          await saveTasks(normalized, ownerId)
        }
        if (!active) return
        tasksStateRef.current = { ownerId, tasks: normalized }
        setTasks(normalized)
        setTasksUserId(ownerId)
        loadedUserIdRef.current = ownerId
        setLoading(false)

        if (!ownerId) return

        // Sync remote tasks in the background so cached tasks render immediately.
        void syncRemoteTasks(ownerId, () => !active).catch((error: unknown) => {
          console.warn('[TaskSync] Supabase sync failed:', errorMessage(error))
        })
      })
      .catch((error: unknown) => {
        if (active) {
          setTasksUserId(ownerId)
          setStorageErrorState({ ownerId, message: errorMessage(error) })
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [syncRemoteTasks, userId])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return
      const ownerId = activeUserIdRef.current
      if (loadedUserIdRef.current !== ownerId) return

      void enqueueMutation(ownerId, async () => {
        const local =
          tasksStateRef.current.ownerId === ownerId
            ? tasksStateRef.current.tasks
            : await loadTasks(ownerId)
        const { tasks: normalized, changedIds } =
          resetRecurringTasksForDate(local)
        if (changedIds.length > 0) {
          await persistTasks(normalized, ownerId)
        }
      }).catch(() => {})
    })

    return () => {
      subscription.remove()
    }
  }, [enqueueMutation, persistTasks])

  const addTask = useCallback(
    async (input: NewTask) => {
      try {
        const task = createTaskRecord(input)
        const { persistPromise } = applyOptimisticUpdate(userId, (current) => ({
          nextTasks: [...current, task],
          value: task,
        }))

        if (userId) {
          void persistPromise.then(() =>
            promoteLocalTaskInBackground(task, userId),
          )
        }
        await persistPromise
        return task
      } catch (error) {
        setStorageErrorState({ ownerId: userId, message: errorMessage(error) })
        throw error
      }
    },
    [applyOptimisticUpdate, promoteLocalTaskInBackground, userId],
  )

  const updateTask = useCallback(
    async (id: string, changes: Partial<Omit<Task, 'id'>>) => {
      try {
        const { value: resolvedChanges, persistPromise } =
          applyOptimisticUpdate(userId, (current) => {
            const existingTask = current.find((task) => task.id === id)
            if (!existingTask) {
              throw new Error(`Task "${id}" was not found.`)
            }

            const nextChanges =
              changes.status !== undefined
                ? {
                    ...changes,
                    ...buildTaskStatusChanges(existingTask, changes.status),
                  }
                : changes

            return {
              nextTasks: current.map((task) =>
                task.id === id ? { ...task, ...nextChanges } : task,
              ),
              value: nextChanges,
            }
          })

        if (userId && isUuid(id)) {
          void syncTaskUpdateInCloud(id, resolvedChanges, userId)
        }
        await persistPromise
      } catch (error) {
        setStorageErrorState({ ownerId: userId, message: errorMessage(error) })
        throw error
      }
    },
    [applyOptimisticUpdate, userId],
  )

  const deleteTask = useCallback(
    async (id: string) => {
      try {
        const { persistPromise } = applyOptimisticUpdate(userId, (current) => ({
          nextTasks: current.filter((task) => task.id !== id),
          value: undefined,
        }))

        if (userId && isUuid(id)) {
          void syncTaskDeleteInCloud(id, userId)
        }
        await persistPromise
      } catch (error) {
        setStorageErrorState({ ownerId: userId, message: errorMessage(error) })
        throw error
      }
    },
    [applyOptimisticUpdate, userId],
  )

  const visibleTasks = useMemo(
    () => (tasksUserId === userId ? tasks : EMPTY_TASKS),
    [tasks, tasksUserId, userId],
  )

  const isLoading = loading || tasksUserId !== userId

  useEffect(() => {
    if (isLoading) return
    void syncActiveTaskNotification(
      visibleTasks,
      profile.notificationsEnabled,
    ).catch((error: unknown) => {
      console.warn('[Notifications] Sync failed:', errorMessage(error))
    })
  }, [isLoading, visibleTasks, profile.notificationsEnabled])

  const value = useMemo(
    () => ({
      tasks: visibleTasks,
      loading: isLoading,
      storageError,
      addTask,
      updateTask,
      deleteTask,
      refreshTasks,
    }),
    [
      visibleTasks,
      isLoading,
      storageError,
      addTask,
      updateTask,
      deleteTask,
      refreshTasks,
    ],
  )

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>
}

export function useTasks(): TaskContextValue {
  const context = useContext(TaskContext)
  if (context === null) {
    throw new Error('useTasks must be used within a TaskProvider.')
  }
  return context
}
