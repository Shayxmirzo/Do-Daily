export type TaskCategory =
  | 'health'
  | 'study'
  | 'work'
  | 'personal'
  | 'finance'
  | 'home'
  | 'sport'
  | 'shopping'

export type TaskPriority = 'low' | 'medium' | 'high'

export type TaskScheduleType = 'once' | 'daily' | 'habit'

export type TaskStatus = 'pending' | 'completed' | 'failed'

export type Task = {
  id: string
  title: string
  description: string
  category: TaskCategory
  priority: TaskPriority
  scheduleType: TaskScheduleType
  lastCompletedDate?: string | null
  streak?: number
  startAt: string
  endAt: string
  status: TaskStatus
}

export type NewTask = Omit<Task, 'id' | 'status' | 'scheduleType'> & {
  scheduleType?: TaskScheduleType
}
