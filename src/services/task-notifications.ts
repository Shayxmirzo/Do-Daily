import { Platform } from 'react-native'
import type { Task } from '../types/task'

const ACTIVE_TASK_CHANNEL_ID = 'active-tasks'
const ACTIVE_TASK_NOTIFICATION_ID = 'do-daily-active-tasks'

type NotificationsModule = typeof import('expo-notifications')

let notificationsModulePromise: Promise<NotificationsModule> | null = null
let handlerConfigured = false
let channelConfigured = false
let lastSignature: string | null = null

async function getNotifications(): Promise<NotificationsModule> {
  if (!notificationsModulePromise) {
    notificationsModulePromise = import('expo-notifications')
  }
  return notificationsModulePromise
}

function ensureNotificationHandler(notifications: NotificationsModule): void {
  if (handlerConfigured || Platform.OS === 'web') return
  notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: true,
    }),
  })
  handlerConfigured = true
}

async function ensureAndroidChannel(
  notifications: NotificationsModule,
): Promise<void> {
  if (channelConfigured || Platform.OS !== 'android') return
  await notifications.setNotificationChannelAsync(ACTIVE_TASK_CHANNEL_ID, {
    name: 'Активные задачи',
    importance: notifications.AndroidImportance.DEFAULT,
    lockscreenVisibility: notifications.AndroidNotificationVisibility.PUBLIC,
    enableVibrate: false,
    showBadge: true,
  })
  channelConfigured = true
}

async function ensurePermission(
  notifications: NotificationsModule,
): Promise<boolean> {
  const current = await notifications.getPermissionsAsync()
  if (current.granted) return true
  const requested = await notifications.requestPermissionsAsync()
  return requested.granted
}

function formatDeadline(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return '--:--'
  }
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

async function clearActiveTaskNotification(): Promise<void> {
  if (Platform.OS === 'web' || lastSignature === null) return
  const notifications = await getNotifications()
  lastSignature = null
  await Promise.allSettled([
    notifications.dismissNotificationAsync(ACTIVE_TASK_NOTIFICATION_ID),
    notifications.cancelScheduledNotificationAsync(ACTIVE_TASK_NOTIFICATION_ID),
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

  const pendingTasks = tasks
    .filter((task) => task.status === 'pending')
    .sort((a, b) => Date.parse(a.endAt) - Date.parse(b.endAt))

  if (!enabled || pendingTasks.length === 0) {
    await clearActiveTaskNotification()
    return
  }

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

  const notifications = await getNotifications()
  ensureNotificationHandler(notifications)

  const hasPermission = await ensurePermission(notifications)
  if (!hasPermission) return

  await ensureAndroidChannel(notifications)

  await notifications.scheduleNotificationAsync({
    identifier: ACTIVE_TASK_NOTIFICATION_ID,
    content: {
      title,
      body,
      sticky: true,
      autoDismiss: false,
      badge: pendingTasks.length,
      data: { route: '/(tabs)' },
    },
    trigger:
      Platform.OS === 'android'
        ? { channelId: ACTIVE_TASK_CHANNEL_ID }
        : null,
  })

  lastSignature = signature
}
