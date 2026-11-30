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

function mapRowToTask(row: SupabaseTaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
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
  const mutationQueueRef = useRef<Promise<void>>(Promise.resolve())

  const persistTasks = useCallback(
    async (updatedTasks: Task[], ownerId: string | null) => {
      await saveTasks(updatedTasks, ownerId)
      if (activeUserIdRef.current === ownerId) {
        setTasks(updatedTasks)
        setTasksUserId(ownerId)
        setStorageErrorState(null)
      }
    },
    [],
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

  const refreshTasks = useCallback(async () => {
    try {
      await enqueueMutation(userId, async () => {
        const local = await loadTasks(userId)
        const { tasks: normalized } = resetRecurringTasksForDate(local)
        await persistTasks(normalized, userId)
      })

      if (userId) {
        const { data, error } = await supabase
          .from('tasks')
          .select('*')
          .eq('user_id', userId)
          .order('start_at', { ascending: true })

        if (error) {
          console.warn('[TaskSync] Supabase fetch error:', error.message)
        } else if (data) {
          const remoteTasks = (data as SupabaseTaskRow[]).map(mapRowToTask)
          await enqueueMutation(userId, async () => {
            const local = await loadTasks(userId)
            const { tasks: merged } = resetRecurringTasksForDate(
              mergeTasks(remoteTasks, local),
            )
            await persistTasks(merged, userId)
          })
        }
      }
    } catch (error) {
      setStorageErrorState({ ownerId: userId, message: errorMessage(error) })
    }
  }, [enqueueMutation, persistTasks, userId])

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
        setTasks(normalized)
        setTasksUserId(ownerId)
        loadedUserIdRef.current = ownerId
        setLoading(false)

        if (!ownerId) return

        // Sync remote tasks in the background so cached tasks render immediately.
        void (async () => {
          try {
            const { data, error } = await supabase
              .from('tasks')
              .select('*')
              .eq('user_id', ownerId)
              .order('start_at', { ascending: true })

            if (!active) return
            if (error) {
              console.warn('[TaskSync] Supabase fetch error:', error.message)
              return
            }
            if (data) {
              const remoteTasks = (data as SupabaseTaskRow[]).map(mapRowToTask)
              await enqueueMutation(ownerId, async () => {
                if (!active) return
                const latestLocal = await loadTasks(ownerId)
                const { tasks: merged } = resetRecurringTasksForDate(
                  mergeTasks(remoteTasks, latestLocal),
                )
                await persistTasks(merged, ownerId)
              })
            }
          } catch (error: unknown) {
            console.warn('[TaskSync] Supabase sync failed:', errorMessage(error))
          }
        })()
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
  }, [enqueueMutation, persistTasks, userId])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return
      const ownerId = activeUserIdRef.current
      if (loadedUserIdRef.current !== ownerId) return

      void enqueueMutation(ownerId, async () => {
        const local = await loadTasks(ownerId)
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
        await enqueueMutation(userId, async () => {
          const local = await loadTasks(userId)
          await persistTasks([...local, task], userId)
        })

        if (!userId) return task

        let data: SupabaseTaskRow | null
        let error: { message: string } | null
        try {
          let result = await supabase
            .from('tasks')
            .insert({
              user_id: userId,
              title: input.title,
              description: input.description,
              category: input.category,
              priority: input.priority || 'medium',
              schedule_type: task.scheduleType,
              last_completed_date: task.lastCompletedDate ?? null,
              streak: task.streak ?? 0,
              start_at: input.startAt,
              end_at: input.endAt,
              status: 'pending',
            })
            .select()
            .single()

          if (result.error?.message?.includes('column')) {
            result = await supabase
              .from('tasks')
              .insert({
                user_id: userId,
                title: input.title,
                description: input.description,
                category: input.category,
                priority: input.priority || 'medium',
                start_at: input.startAt,
                end_at: input.endAt,
                status: 'pending',
              })
              .select()
              .single()
          }
          data = result.data as SupabaseTaskRow | null
          error = result.error
        } catch (cloudError) {
          console.warn(
            '[TaskSync] Cloud insert failed; task was saved locally:',
            errorMessage(cloudError),
          )
          return task
        }

        if (error || !data) {
          console.warn(
            '[TaskSync] Cloud insert failed; task was saved locally:',
            error?.message || 'No task was returned.',
          )
          return task
        }

        const syncedTask = mapRowToTask(data)
        await enqueueMutation(userId, async () => {
          const local = await loadTasks(userId)
          const currentTask = local.find(
            (savedTask) => savedTask.id === task.id,
          )
          if (!currentTask) return

          await persistTasks(
            local.map((savedTask) =>
              savedTask.id === task.id
                ? { ...syncedTask, ...currentTask, id: syncedTask.id }
                : savedTask,
            ),
            userId,
          )
        })

        return syncedTask
      } catch (error) {
        setStorageErrorState({ ownerId: userId, message: errorMessage(error) })
        throw error
      }
    },
    [userId, enqueueMutation, persistTasks],
  )

  const updateTask = useCallback(
    async (id: string, changes: Partial<Omit<Task, 'id'>>) => {
      try {
        let resolvedChanges = changes
        await enqueueMutation(userId, async () => {
          const local = await loadTasks(userId)
          const existingTask = local.find((task) => task.id === id)
          if (!existingTask) {
            throw new Error(`Task "${id}" was not found.`)
          }

          resolvedChanges =
            changes.status !== undefined
              ? { ...changes, ...buildTaskStatusChanges(existingTask, changes.status) }
              : changes

          await persistTasks(
            local.map((task) =>
              task.id === id ? { ...task, ...resolvedChanges } : task,
            ),
            userId,
          )
        })

        if (userId) {
          const basePayload: Record<string, unknown> = {}
          if (resolvedChanges.title !== undefined) basePayload.title = resolvedChanges.title
          if (resolvedChanges.description !== undefined) basePayload.description = resolvedChanges.description
          if (resolvedChanges.category !== undefined) basePayload.category = resolvedChanges.category
          if (resolvedChanges.priority !== undefined) basePayload.priority = resolvedChanges.priority
          if (resolvedChanges.status !== undefined) basePayload.status = resolvedChanges.status
          if (resolvedChanges.startAt !== undefined) basePayload.start_at = resolvedChanges.startAt
          if (resolvedChanges.endAt !== undefined) basePayload.end_at = resolvedChanges.endAt

          const extendedPayload: Record<string, unknown> = { ...basePayload }
          if (resolvedChanges.scheduleType !== undefined) {
            extendedPayload.schedule_type = resolvedChanges.scheduleType
          }
          if (resolvedChanges.lastCompletedDate !== undefined) {
            extendedPayload.last_completed_date = resolvedChanges.lastCompletedDate
          }
          if (resolvedChanges.streak !== undefined) {
            extendedPayload.streak = resolvedChanges.streak
          }

          try {
            let { error } = await supabase
              .from('tasks')
              .update(extendedPayload)
              .eq('id', id)
              .eq('user_id', userId)
            if (error?.message?.includes('column') && Object.keys(basePayload).length > 0) {
              const fallback = await supabase
                .from('tasks')
                .update(basePayload)
                .eq('id', id)
                .eq('user_id', userId)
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
      } catch (error) {
        setStorageErrorState({ ownerId: userId, message: errorMessage(error) })
        throw error
      }
    },
    [userId, enqueueMutation, persistTasks],
  )

  const deleteTask = useCallback(
    async (id: string) => {
      try {
        await enqueueMutation(userId, async () => {
          const local = await loadTasks(userId)
          await persistTasks(
            local.filter((task) => task.id !== id),
            userId,
          )
        })

        if (userId) {
          try {
            const { error } = await supabase
              .from('tasks')
              .delete()
              .eq('id', id)
              .eq('user_id', userId)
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
      } catch (error) {
        setStorageErrorState({ ownerId: userId, message: errorMessage(error) })
        throw error
      }
    },
    [userId, enqueueMutation, persistTasks],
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
