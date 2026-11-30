import type { TaskCategory, TaskScheduleType } from '../types/task'

export type TaskScheduleMeta = {
  value: TaskScheduleType
  label: string
  shortLabel: string
  icon: 'calendar-outline' | 'repeat-outline' | 'flame-outline'
  color: string
  background: string
}

export const TASK_SCHEDULE_TYPES: TaskScheduleMeta[] = [
  {
    value: 'once',
    label: 'Однократно',
    shortLabel: 'Однодневно',
    icon: 'calendar-outline',
    color: '#5C5873',
    background: '#F1EFF8',
  },
  {
    value: 'daily',
    label: 'Ежедневно',
    shortLabel: 'Ежедневно',
    icon: 'repeat-outline',
    color: '#2F6FED',
    background: '#EAF1FF',
  },
  {
    value: 'habit',
    label: 'Привычка',
    shortLabel: 'Привычка',
    icon: 'flame-outline',
    color: '#D95F26',
    background: '#FFF0E6',
  },
]

export const TASK_SCHEDULE_LABELS = Object.fromEntries(
  TASK_SCHEDULE_TYPES.map((item) => [item.value, item.label]),
) as Record<TaskScheduleType, string>

export function isTaskScheduleType(value: unknown): value is TaskScheduleType {
  return value === 'once' || value === 'daily' || value === 'habit'
}

export type TaskCategoryMeta = {
  category: TaskCategory
  label: string
  icon:
    | 'heart-outline'
    | 'book-outline'
    | 'briefcase-outline'
    | 'person-outline'
    | 'wallet-outline'
    | 'home-outline'
    | 'fitness-outline'
    | 'cart-outline'
  color: string
  background: string
}

export const TASK_CATEGORIES: TaskCategoryMeta[] = [
  {
    category: 'health',
    label: 'Здоровье',
    icon: 'heart-outline',
    color: '#18A765',
    background: '#E8F6EE',
  },
  {
    category: 'study',
    label: 'Учёба',
    icon: 'book-outline',
    color: '#7557E8',
    background: '#F0ECFF',
  },
  {
    category: 'work',
    label: 'Работа',
    icon: 'briefcase-outline',
    color: '#2F6FED',
    background: '#EAF1FF',
  },
  {
    category: 'personal',
    label: 'Личное',
    icon: 'person-outline',
    color: '#E78A20',
    background: '#FFF3E5',
  },
  {
    category: 'finance',
    label: 'Финансы',
    icon: 'wallet-outline',
    color: '#0E9F6E',
    background: '#E6F7F1',
  },
  {
    category: 'home',
    label: 'Дом',
    icon: 'home-outline',
    color: '#D95F76',
    background: '#FDECEF',
  },
  {
    category: 'sport',
    label: 'Спорт',
    icon: 'fitness-outline',
    color: '#E0533C',
    background: '#FDECE9',
  },
  {
    category: 'shopping',
    label: 'Покупки',
    icon: 'cart-outline',
    color: '#8B5CF6',
    background: '#F3EEFF',
  },
]

export const TASK_CATEGORY_VALUES: TaskCategory[] = TASK_CATEGORIES.map(
  (item) => item.category,
)

export const TASK_CATEGORY_LABELS = Object.fromEntries(
  TASK_CATEGORIES.map((item) => [item.category, item.label]),
) as Record<TaskCategory, string>

export const TASK_CATEGORY_COLORS = Object.fromEntries(
  TASK_CATEGORIES.map((item) => [item.category, item.color]),
) as Record<TaskCategory, string>

export function isTaskCategory(value: unknown): value is TaskCategory {
  return (
    typeof value === 'string' &&
    TASK_CATEGORY_VALUES.includes(value as TaskCategory)
  )
}

