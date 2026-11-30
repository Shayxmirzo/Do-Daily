import {
  AndroidImportance,
  AndroidNotificationVisibility,
  cancelScheduledNotificationAsync,
  dismissNotificationAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications'
import { Platform } from 'react-native'
import type { Task } from '../types/task'

const ACTIVE_TASK_CHANNEL_ID = 'active-tasks'
const ACTIVE_TASK_NOTIFICATION_ID = 'do-daily-active-tasks'

let handlerConfigured = false
let channelConfigured = false
let lastSignature: string | null = null

function ensureNotificationHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') return
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: true,
    }),
  })
  handlerConfigured = true
}

async function ensureAndroidChannel(): Promise<void> {
  if (channelConfigured || Platform.OS !== 'android') return
  await setNotificationChannelAsync(ACTIVE_TASK_CHANNEL_ID, {
    name: 'Активные задачи',
    importance: AndroidImportance.DEFAULT,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
    enableVibrate: false,
    showBadge: true,
  })
  channelConfigured = true
}

async function ensurePermission(): Promise<boolean> {
  const current = await getPermissionsAsync()
  if (current.granted) return true
  const requested = await requestPermissionsAsync()
  return requested.granted
}

function formatDeadline(iso: string): string {
  return new Date(iso).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

async function clearActiveTaskNotification(): Promise<void> {
  if (Platform.OS === 'web') return
  lastSignature = null
  await Promise.allSettled([
    dismissNotificationAsync(ACTIVE_TASK_NOTIFICATION_ID),
    cancelScheduledNotificationAsync(ACTIVE_TASK_NOTIFICATION_ID),
  ])
}

/**
 * Keeps a persistent notification visible while there are pending tasks,
 * and dismisses it automatically once all tasks are completed or removed.
 */
export async function syncActiveTaskNotification(
  tasks: Task[],
  enabled: boolean,
): Promise<void> {
  if (Platform.OS === 'web') return

  ensureNotificationHandler()

  const pendingTasks = tasks
    .filter((task) => task.status === 'pending')
    .sort((a, b) => Date.parse(a.endAt) - Date.parse(b.endAt))

  if (!enabled || pendingTasks.length === 0) {
    await clearActiveTaskNotification()
    return
  }

  const hasPermission = await ensurePermission()
  if (!hasPermission) return

  await ensureAndroidChannel()

  const nearest = pendingTasks[0]
  const deadline = formatDeadline(nearest.endAt)
  const title =
    pendingTasks.length === 1
      ? 'Незавершённая задача'
      : `Активных задач: ${pendingTasks.length}`
  const body =
    pendingTasks.length === 1
      ? `${nearest.title} · до ${deadline}`
      : `Ближайшая: ${nearest.title} (до ${deadline})`

  const signature = `${title}|${body}`
  if (signature === lastSignature) return

  await scheduleNotificationAsync({
    identifier: ACTIVE_TASK_NOTIFICATION_ID,
    content: {
      title,
      body,
      sticky: true,
      autoDismiss: false,
      badge: pendingTasks.length,
      data: { route: '/(tabs)' },
      ...(Platform.OS === 'android'
        ? { channelId: ACTIVE_TASK_CHANNEL_ID }
        : {}),
    },
    trigger: null,
  })

  lastSignature = signature
}
