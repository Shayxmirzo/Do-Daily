import Ionicons from '@expo/vector-icons/Ionicons'
import { router, useLocalSearchParams } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { formatTaskClock } from '../components/task-card'
import { useAppSettings } from '../context/app-settings-context'
import { useTasks } from '../context/task-context'
import { TASK_CATEGORIES, TASK_SCHEDULE_TYPES } from '../constants/categories'
import { useKeyboardHeight } from '../hooks/use-keyboard-height'
import { formatTemplate } from '../i18n'
import type {
  Task,
  TaskCategory,
  TaskPriority,
  TaskScheduleType,
} from '../types/task'

const taskTypes = TASK_CATEGORIES

const priorities: {
  value: TaskPriority
  color: string
  background: string
  icon: 'arrow-down-outline' | 'remove-outline' | 'arrow-up-outline'
}[] = [
  { value: 'low', color: '#18A765', background: '#E8F6EE', icon: 'arrow-down-outline' },
  { value: 'medium', color: '#D28A16', background: '#FFF3D9', icon: 'remove-outline' },
  { value: 'high', color: '#D94B4B', background: '#FDECEC', icon: 'arrow-up-outline' },
]

type TimeField = 'start' | 'end'
type DateField = 'start' | 'end'

function getCalendarDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1)
  const startDay = (firstDay.getDay() + 6) % 7
  const lastDay = new Date(year, month + 1, 0).getDate()
  const days: { date: Date; currentMonth: boolean }[] = []

  for (let offset = startDay; offset > 0; offset -= 1) {
    days.push({ date: new Date(year, month, 1 - offset), currentMonth: false })
  }
  for (let day = 1; day <= lastDay; day += 1) {
    days.push({ date: new Date(year, month, day), currentMonth: true })
  }
  while (days.length < 42) {
    const day = days.length - startDay - lastDay + 1
    days.push({ date: new Date(year, month + 1, day), currentMonth: false })
  }
  return days
}

function formatTime(date: Date) {
  return formatTaskClock(date.toISOString())
}

function createTime(date: Date, hour: number, minute: number) {
  const updatedDate = new Date(date)
  updatedDate.setHours(hour, minute, 0, 0)
  return updatedDate
}

export default function CreateTaskScreen() {
  const { taskId } = useLocalSearchParams<{ taskId?: string }>()
  const { tasks, loading, storageError } = useTasks()
  const { strings } = useAppSettings()
  if (!taskId) {
    return <TaskForm key="new-task" />
  }
  if (loading) {
    return <TaskStatusView message={strings.common.loadingTasks} />
  }
  if (storageError) {
    return (
      <TaskStatusView
        message={formatTemplate(strings.common.tasksLoadError, {
          error: storageError,
        })}
      />
    )
  }

  const task = tasks.find((item) => item.id === taskId)
  if (!task) {
    return <TaskStatusView message={strings.tasksScreen.emptyTitle} />
  }

  return <TaskForm key={task.id} task={task} />
}

function TaskStatusView({ message }: { message: string }) {
  const { colors, strings } = useAppSettings()
  return (
    <SafeAreaView
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        padding: 24,
        backgroundColor: colors.background,
      }}
    >
      <StatusBar barStyle={colors.statusBar} />
      <Text style={{ color: colors.textSecondary, fontSize: 14, textAlign: 'center' }}>
        {message}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={{
          minHeight: 44,
          justifyContent: 'center',
          paddingHorizontal: 16,
          borderRadius: 12,
          backgroundColor: colors.surface,
        }}
      >
        <Text style={{ color: colors.accent, fontWeight: '600' }}>
          {strings.common.back}
        </Text>
      </Pressable>
    </SafeAreaView>
  )
}

function TaskForm({ task }: { task?: Task }) {
  const { colors, isDark, locale, strings } = useAppSettings()
  const { addTask, updateTask, loading, storageError } = useTasks()
  const now = new Date()
  const defaultEndTime = new Date(now.getTime() + 60 * 60 * 1000)
  const initialStartTime = task ? new Date(task.startAt) : now
  const initialEndTime = task ? new Date(task.endAt) : defaultEndTime
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [selectedType, setSelectedType] = useState<TaskCategory>(
    task?.category ?? 'study',
  )
  const [priority, setPriority] = useState<TaskPriority>(
    task?.priority ?? 'medium',
  )
  const [scheduleType, setScheduleType] = useState<TaskScheduleType>(
    task?.scheduleType ?? 'once',
  )
  const [startTime, setStartTime] = useState(initialStartTime)
  const [endTime, setEndTime] = useState(initialEndTime)
  const [hasEndDate, setHasEndDate] = useState(
    initialEndTime.getFullYear() !== initialStartTime.getFullYear() ||
      initialEndTime.getMonth() !== initialStartTime.getMonth() ||
      initialEndTime.getDate() !== initialStartTime.getDate(),
  )
  const [datePickerVisible, setDatePickerVisible] = useState(false)
  const [draftDate, setDraftDate] = useState(initialStartTime)
  const [dateField, setDateField] = useState<DateField>('start')
  const [dateMonth, setDateMonth] = useState(
    () =>
      new Date(
        initialStartTime.getFullYear(),
        initialStartTime.getMonth(),
        1,
      ),
  )
  const [timeField, setTimeField] = useState<TimeField | null>(null)
  const [draftTime, setDraftTime] = useState(initialStartTime)
  const keyboardHeight = useKeyboardHeight()
  const descriptionInputRef = useRef<ComponentRef<typeof TextInput>>(null)
  const isEditing = Boolean(task)
  const calendarDays = getCalendarDays(
    dateMonth.getFullYear(),
    dateMonth.getMonth(),
  )

  const openDatePicker = (field: DateField) => {
    Keyboard.dismiss()
    const date = field === 'start' ? startTime : endTime
    setDateField(field)
    setDraftDate(date)
    setDateMonth(new Date(date.getFullYear(), date.getMonth(), 1))
    setDatePickerVisible(true)
  }

  const confirmDate = () => {
    if (dateField === 'start') {
      const dayDelta =
        (Date.UTC(
          draftDate.getFullYear(),
          draftDate.getMonth(),
          draftDate.getDate(),
        ) -
          Date.UTC(
            startTime.getFullYear(),
            startTime.getMonth(),
            startTime.getDate(),
          )) /
        86400000
      const updatedStart = new Date(draftDate)
      updatedStart.setHours(startTime.getHours(), startTime.getMinutes(), 0, 0)
      const updatedEnd = new Date(endTime)
      updatedEnd.setDate(updatedEnd.getDate() + dayDelta)
      setStartTime(updatedStart)
      setEndTime(updatedEnd)
    } else {
      const updatedEnd = new Date(draftDate)
      updatedEnd.setHours(endTime.getHours(), endTime.getMinutes(), 0, 0)
      const startDay = new Date(
        startTime.getFullYear(),
        startTime.getMonth(),
        startTime.getDate(),
      )
      const endDay = new Date(
        updatedEnd.getFullYear(),
        updatedEnd.getMonth(),
        updatedEnd.getDate(),
      )
      if (endDay < startDay) {
        Alert.alert(
          strings.createTask.checkDatesAlert,
          strings.createTask.checkDatesMsg,
        )
        return
      }
      setEndTime(updatedEnd)
    }
    setDatePickerVisible(false)
  }

  const removeEndDate = () => {
    const updatedEnd = new Date(endTime)
    updatedEnd.setFullYear(
      startTime.getFullYear(),
      startTime.getMonth(),
      startTime.getDate(),
    )
    if (updatedEnd <= startTime) {
      Alert.alert(
        strings.createTask.checkTimeAlert,
        strings.createTask.singleDayTimeMsg,
      )
      return
    }
    setEndTime(updatedEnd)
    setHasEndDate(false)
  }

  const openTimePicker = (field: TimeField) => {
    Keyboard.dismiss()
    setTimeField(field)
    setDraftTime(field === 'start' ? startTime : endTime)
  }

  const confirmTime = () => {
    if (timeField === 'start') {
      setStartTime(draftTime)
    } else if (timeField === 'end') {
      setEndTime(draftTime)
    }
    setTimeField(null)
  }

  const handleSaveTask = async () => {
    Keyboard.dismiss()
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      Alert.alert(strings.createTask.noTitleAlert, strings.createTask.noTitleMsg)
      return
    }

    if (endTime <= startTime) {
      Alert.alert(
        strings.createTask.checkTimeAlert,
        strings.createTask.checkTimeMsg,
      )
      return
    }

    try {
      const taskChanges = {
        title: trimmedTitle,
        description: description.trim(),
        category: selectedType,
        priority,
        scheduleType,
        startAt: startTime.toISOString(),
        endAt: endTime.toISOString(),
      }

      if (task) {
        await updateTask(task.id, taskChanges)
      } else {
        await addTask(taskChanges)
      }
      router.back()
    } catch (error) {
      Alert.alert(
        isEditing ? strings.createTask.saveFailed : strings.createTask.createFailed,
        error instanceof Error ? error.message : strings.common.storageError,
      )
    }
  }

  const getChipBg = (lightBg: string, hexColor: string) =>
    isDark ? `${hexColor}26` : lightBg

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar barStyle={colors.statusBar} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{
            padding: 20,
            paddingBottom: 40 + (Platform.OS === 'android' ? keyboardHeight : 0),
            gap: 22,
          }}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={{ fontSize: 28, fontWeight: '700', color: colors.text }}>
              {isEditing ? strings.createTask.editTitle : strings.createTask.newTitle}
            </Text>
            <Text style={{ fontSize: 14, color: colors.textSecondary }}>
              {isEditing
                ? strings.createTask.editSubtitle
                : formatTemplate(strings.createTask.newSubtitle, {
                    date: now.toLocaleDateString(locale, {
                      day: 'numeric',
                      month: 'long',
                    }),
                  })}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.common.back}
            onPress={() => router.back()}
            style={{
              width: 44,
              height: 44,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 14,
              backgroundColor: colors.surface,
            }}
          >
            <Ionicons name="arrow-back" size={21} color={colors.accent} />
          </Pressable>
        </View>

        <View style={{ gap: 18 }}>
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
              {strings.createTask.titleLabel}
            </Text>
            <TextInput
              accessibilityLabel={strings.createTask.titleLabel}
              onChangeText={setTitle}
              onSubmitEditing={() => descriptionInputRef.current?.focus()}
              placeholder={strings.createTask.titlePlaceholder}
              placeholderTextColor={colors.textMuted}
              returnKeyType="next"
              submitBehavior="submit"
              value={title}
              style={{
                minHeight: 54,
                paddingHorizontal: 16,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.inputBorder,
                backgroundColor: colors.inputBg,
                color: colors.text,
                fontSize: 15,
              }}
            />
          </View>

          <View style={{ gap: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                {strings.createTask.descLabel}
              </Text>
              {keyboardHeight > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => Keyboard.dismiss()}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: colors.surface,
                  }}
                >
                  <Ionicons name="chevron-down" size={14} color={colors.accent} />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.accent }}>
                    {strings.common.hideKeyboard}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <TextInput
              ref={descriptionInputRef}
              accessibilityLabel={strings.createTask.descLabel}
              multiline
              numberOfLines={3}
              onChangeText={setDescription}
              placeholder={strings.createTask.descPlaceholder}
              placeholderTextColor={colors.textMuted}
              textAlignVertical="top"
              value={description}
              style={{
                minHeight: 96,
                padding: 16,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.inputBorder,
                backgroundColor: colors.inputBg,
                color: colors.text,
                fontSize: 15,
              }}
            />
          </View>

          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
              {strings.createTask.dateLabel}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={startTime.toLocaleDateString(locale)}
              onPress={() => openDatePicker('start')}
              style={{
                minHeight: 54,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingHorizontal: 14,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.inputBorder,
                backgroundColor: colors.inputBg,
              }}
            >
              <Ionicons name="calendar-outline" size={19} color={colors.accent} />
              <Text style={{ flex: 1, fontSize: 15, color: colors.text }}>
                {startTime.toLocaleDateString(locale, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
            {hasEndDate ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={endTime.toLocaleDateString(locale)}
                  onPress={() => openDatePicker('end')}
                  style={{
                    flex: 1,
                    minHeight: 50,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    paddingHorizontal: 14,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: colors.inputBorder,
                    backgroundColor: colors.inputBg,
                  }}
                >
                  <Ionicons name="calendar-outline" size={18} color={colors.accent} />
                  <Text style={{ flex: 1, fontSize: 14, color: colors.text }}>
                    {formatTemplate(strings.createTask.untilDate, {
                      date: endTime.toLocaleDateString(locale, {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      }),
                    })}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={strings.common.delete}
                  onPress={removeEndDate}
                  style={{
                    width: 50,
                    minHeight: 50,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 14,
                    backgroundColor: colors.surface,
                  }}
                >
                  <Ionicons name="close" size={19} color={colors.textSecondary} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => setHasEndDate(true)}
                style={{
                  alignSelf: 'flex-start',
                  minHeight: 40,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                  paddingHorizontal: 10,
                }}
              >
                <Ionicons name="add-circle-outline" size={18} color={colors.accent} />
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.accent }}>
                  {strings.createTask.addEndDate}
                </Text>
              </Pressable>
            )}
          </View>

          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
              {strings.createTask.scheduleLabel}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {TASK_SCHEDULE_TYPES.map((item) => {
                const isSelected = scheduleType === item.value
                return (
                  <Pressable
                    key={item.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      Keyboard.dismiss()
                      setScheduleType(item.value)
                    }}
                    style={{
                      flex: 1,
                      minHeight: 68,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      paddingHorizontal: 6,
                      borderRadius: 14,
                      borderWidth: isSelected ? 2 : 1,
                      borderColor: isSelected ? item.color : 'transparent',
                      backgroundColor: getChipBg(item.background, item.color),
                    }}
                  >
                    <Ionicons name={item.icon} size={20} color={item.color} />
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        fontWeight: isSelected ? '700' : '500',
                        color: item.color,
                      }}
                    >
                      {strings.schedule[item.value]}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
              {strings.createTask.categoryLabel}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {taskTypes.map((type) => {
                const isSelected = selectedType === type.category

                return (
                  <Pressable
                    key={type.category}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      Keyboard.dismiss()
                      setSelectedType(type.category)
                    }}
                    style={{
                      width: '22.8%',
                      minWidth: 74,
                      minHeight: 74,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      paddingHorizontal: 4,
                      borderRadius: 14,
                      borderWidth: isSelected ? 2 : 1,
                      borderColor: isSelected ? type.color : 'transparent',
                      backgroundColor: getChipBg(type.background, type.color),
                    }}
                  >
                    <Ionicons name={type.icon} size={21} color={type.color} />
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        fontWeight: isSelected ? '700' : '500',
                        color: type.color,
                      }}
                    >
                      {strings.categories[type.category]}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
              {strings.createTask.priorityLabel}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {priorities.map((item) => {
                const isSelected = priority === item.value

                return (
                  <Pressable
                    key={item.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      Keyboard.dismiss()
                      setPriority(item.value)
                    }}
                    style={{
                      flex: 1,
                      minHeight: 72,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      borderRadius: 14,
                      borderWidth: isSelected ? 2 : 1,
                      borderColor: isSelected ? item.color : colors.inputBorder,
                      backgroundColor: getChipBg(item.background, item.color),
                    }}
                  >
                    <Ionicons name={item.icon} size={19} color={item.color} />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: isSelected ? '700' : '500',
                        color: item.color,
                      }}
                    >
                      {strings.priorities[item.value]}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
              {strings.createTask.timeLabel}
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {([
                ['start', strings.createTask.startLabel, startTime],
                ['end', strings.createTask.endLabel, endTime],
              ] as const).map(([field, label, value]) => (
                <View key={field} style={{ flex: 1, gap: 7 }}>
                  <Text style={{ fontSize: 13, color: colors.textSecondary }}>{label}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${label}: ${formatTime(value)}`}
                    onPress={() => openTimePicker(field)}
                    style={{
                      minHeight: 54,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingHorizontal: 12,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: colors.inputBorder,
                      backgroundColor: colors.inputBg,
                    }}
                  >
                    <Ionicons name="time-outline" size={19} color={colors.accent} />
                    <Text style={{ fontSize: 15, color: colors.text }}>
                      {formatTime(value)}
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{
            disabled: loading || storageError !== null,
          }}
          disabled={loading || storageError !== null}
          onPress={handleSaveTask}
          style={{
            minHeight: 54,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 15,
            backgroundColor:
              loading || storageError !== null
                ? isDark
                  ? '#473D78'
                  : '#AFA6D8'
                : colors.accentStrong,
          }}
        >
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#FFFFFF' }}>
            {loading
              ? strings.common.loadingTasks
              : isEditing
                ? strings.createTask.saveChangesBtn
                : strings.createTask.createBtn}
          </Text>
        </Pressable>
        {storageError ? (
          <Text style={{ color: colors.danger, fontSize: 13 }}>
            {formatTemplate(strings.common.tasksLoadError, { error: storageError })}
          </Text>
        ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        animationType="slide"
        onRequestClose={() => setDatePickerVisible(false)}
        transparent
        visible={datePickerVisible}
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: colors.modalOverlay,
          }}
        >
          <View
            style={{
              paddingHorizontal: 20,
              paddingTop: 22,
              paddingBottom: 30,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              backgroundColor: colors.modalBg,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 20,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.common.previousMonth}
                hitSlop={10}
                onPress={() =>
                  setDateMonth(
                    (current) =>
                      new Date(current.getFullYear(), current.getMonth() - 1, 1),
                  )
                }
              >
                <Ionicons name="chevron-back" size={20} color={colors.accent} />
              </Pressable>
              <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>
                {dateField === 'start'
                  ? strings.createTask.startDateModalPrefix
                  : strings.createTask.endDateModalPrefix}
                {strings.months[dateMonth.getMonth()]} {dateMonth.getFullYear()}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.common.nextMonth}
                hitSlop={10}
                onPress={() =>
                  setDateMonth(
                    (current) =>
                      new Date(current.getFullYear(), current.getMonth() + 1, 1),
                  )
                }
              >
                <Ionicons name="chevron-forward" size={20} color={colors.accent} />
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row', marginBottom: 8 }}>
              {strings.weekdaysShortMon.map((day) => (
                <Text
                  key={day}
                  style={{
                    width: `${100 / 7}%`,
                    textAlign: 'center',
                    fontSize: 12,
                    fontWeight: '600',
                    color: colors.textMuted,
                  }}
                >
                  {day}
                </Text>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {calendarDays.map(({ date, currentMonth }) => {
                const isSelected =
                  date.getFullYear() === draftDate.getFullYear() &&
                  date.getMonth() === draftDate.getMonth() &&
                  date.getDate() === draftDate.getDate()

                return (
                  <Pressable
                    key={`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`}
                    accessibilityRole="button"
                    accessibilityLabel={date.toLocaleDateString(locale)}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      setDraftDate(date)
                      if (!currentMonth) {
                        setDateMonth(
                          new Date(date.getFullYear(), date.getMonth(), 1),
                        )
                      }
                    }}
                    style={{
                      width: `${100 / 7}%`,
                      height: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 12,
                        backgroundColor: isSelected ? colors.accentStrong : 'transparent',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: isSelected ? '700' : '500',
                          color: isSelected
                            ? '#FFFFFF'
                            : currentMonth
                              ? colors.text
                              : colors.textMuted,
                          opacity: !isSelected && !currentMonth ? 0.45 : 1,
                        }}
                      >
                        {date.getDate()}
                      </Text>
                    </View>
                  </Pressable>
                )
              })}
            </View>

            <View style={{ flexDirection: 'row', gap: 12, marginTop: 20 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDatePickerVisible(false)}
                style={{
                  flex: 1,
                  minHeight: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 13,
                  backgroundColor: colors.surface,
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textSecondary }}>
                  {strings.common.cancel}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={confirmDate}
                style={{
                  flex: 1,
                  minHeight: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 13,
                  backgroundColor: colors.accentStrong,
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#FFF' }}>
                  {strings.createTask.pickDateBtn}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setTimeField(null)}
        transparent
        visible={timeField !== null}
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: colors.modalOverlay,
          }}
        >
          <View
            style={{
              paddingHorizontal: 22,
              paddingTop: 22,
              paddingBottom: 30,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              backgroundColor: colors.modalBg,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 18,
              }}
            >
              <Text style={{ fontSize: 20, fontWeight: '700', color: colors.text }}>
                {timeField === 'start'
                  ? strings.createTask.startTimeModal
                  : strings.createTask.endTimeModal}
              </Text>
              <Text style={{ fontSize: 24, fontWeight: '700', color: colors.accent }}>
                {formatTime(draftTime)}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              {[
                {
                  label: strings.createTask.hoursLabel,
                  values: Array.from({ length: 24 }, (_, index) => index),
                  selected: draftTime.getHours(),
                  update: (value: number) =>
                    setDraftTime((current) =>
                      createTime(current, value, current.getMinutes()),
                    ),
                },
                {
                  label: strings.createTask.minutesLabel,
                  values: Array.from({ length: 60 }, (_, index) => index),
                  selected: draftTime.getMinutes(),
                  update: (value: number) =>
                    setDraftTime((current) =>
                      createTime(current, current.getHours(), value),
                    ),
                },
              ].map((column) => (
                <View key={column.label} style={{ flex: 1, gap: 8 }}>
                  <Text
                    style={{
                      textAlign: 'center',
                      fontSize: 13,
                      fontWeight: '600',
                      color: colors.textSecondary,
                    }}
                  >
                    {column.label}
                  </Text>
                  <ScrollView
                    style={{ height: 210 }}
                    showsVerticalScrollIndicator={false}
                  >
                    {column.values.map((value) => {
                      const isSelected = value === column.selected
                      const displayValue = String(value).padStart(2, '0')

                      return (
                        <Pressable
                          key={value}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected }}
                          onPress={() => column.update(value)}
                          style={{
                            minHeight: 42,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: 10,
                            backgroundColor: isSelected ? colors.surface : colors.modalBg,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 17,
                              fontWeight: isSelected ? '700' : '400',
                              color: isSelected ? colors.accent : colors.textSecondary,
                            }}
                          >
                            {displayValue}
                          </Text>
                        </Pressable>
                      )
                    })}
                  </ScrollView>
                </View>
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 12, marginTop: 20 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setTimeField(null)}
                style={{
                  flex: 1,
                  minHeight: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 13,
                  backgroundColor: colors.surface,
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textSecondary }}>
                  {strings.common.cancel}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={confirmTime}
                style={{
                  flex: 1,
                  minHeight: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 13,
                  backgroundColor: colors.accentStrong,
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#FFF' }}>
                  {strings.common.done}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}
