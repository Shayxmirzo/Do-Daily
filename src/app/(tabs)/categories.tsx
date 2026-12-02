import Ionicons from '@expo/vector-icons/Ionicons'
import { router, type Href } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTasks } from '@/context/task-context'
import { TaskCard } from '../../components/task-card'
import { useAppSettings } from '../../context/app-settings-context'
import {
  TASK_CATEGORIES,
  TASK_SCHEDULE_TYPES,
} from '../../constants/categories'
import { formatTemplate } from '../../i18n'
import type {
  TaskCategory,
  TaskPriority,
  TaskScheduleType,
  TaskStatus,
} from '../../types/task'

type CategoryFilter = TaskCategory | 'all'
type PriorityFilter = TaskPriority | 'all'
type ScheduleFilter = TaskScheduleType | 'all'

function FilterColumn<T extends string>({
  title,
  options,
  selected,
  onSelect,
}: {
  title: string
  options: { value: T; label: string }[]
  selected: T
  onSelect: (value: T) => void
}) {
  const { colors } = useAppSettings()
  return (
    <View style={{ flex: 1, gap: 8 }}>
      <Text style={[styles.filterColTitle, { color: colors.textSecondary }]}>
        {title}
      </Text>
      {options.map((option) => {
        const isSelected = selected === option.value
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(option.value)}
            style={[
              styles.filterOption,
              {
                backgroundColor: colors.card,
                borderColor: colors.inputBorder,
              },
              isSelected && {
                borderColor: colors.accent,
                backgroundColor: colors.accentSoft,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.filterOptionText,
                { color: colors.text },
                isSelected && { fontWeight: '700', color: colors.accent },
              ]}
            >
              {option.label}
            </Text>
            {isSelected ? (
              <Ionicons name="checkmark" size={16} color={colors.accent} />
            ) : null}
          </Pressable>
        )
      })}
    </View>
  )
}

function Categories() {
  const { colors, strings } = useAppSettings()
  const [filtersVisible, setFiltersVisible] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all')
  const [selectedPriority, setSelectedPriority] = useState<PriorityFilter>('all')
  const [selectedSchedule, setSelectedSchedule] = useState<ScheduleFilter>('all')
  const [refreshing, setRefreshing] = useState(false)
  const { tasks, loading, storageError, updateTask, deleteTask, refreshTasks } =
    useTasks()

  const scheduleTabs: { value: ScheduleFilter; label: string }[] = useMemo(
    () => [
      { value: 'all', label: strings.common.all },
      ...TASK_SCHEDULE_TYPES.map((item) => ({
        value: item.value,
        label: strings.scheduleShort[item.value],
      })),
    ],
    [strings.common.all, strings.scheduleShort],
  )

  const categoryFilters: { value: CategoryFilter; label: string }[] = useMemo(
    () => [
      { value: 'all', label: strings.common.all },
      ...TASK_CATEGORIES.map((item) => ({
        value: item.category,
        label: strings.categories[item.category],
      })),
    ],
    [strings.categories, strings.common.all],
  )

  const priorityFilters: { value: PriorityFilter; label: string }[] = useMemo(
    () => [
      { value: 'all', label: strings.common.all },
      { value: 'low', label: strings.priorities.low },
      { value: 'medium', label: strings.priorities.medium },
      { value: 'high', label: strings.priorities.high },
    ],
    [strings.common.all, strings.priorities],
  )

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await refreshTasks()
    } finally {
      setRefreshing(false)
    }
  }, [refreshTasks])

  const filteredTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          (selectedCategory === 'all' || task.category === selectedCategory) &&
          (selectedPriority === 'all' || task.priority === selectedPriority) &&
          (selectedSchedule === 'all' ||
            task.scheduleType === selectedSchedule),
      ),
    [tasks, selectedCategory, selectedPriority, selectedSchedule],
  )

  const hasActiveModalFilters =
    selectedCategory !== 'all' || selectedPriority !== 'all'

  const handleUpdateStatus = useCallback(
    async (id: string, status: TaskStatus) => {
      try {
        await updateTask(id, { status })
      } catch (error) {
        Alert.alert(
          strings.common.updateTaskError,
          error instanceof Error
            ? error.message
            : strings.common.storageError,
        )
      }
    },
    [strings.common.storageError, strings.common.updateTaskError, updateTask],
  )

  const handleEditTask = useCallback((id: string) => {
    router.push({
      pathname: '/create-task',
      params: { taskId: id },
    } as Href)
  }, [])

  const handleDeleteTask = useCallback(
    (id: string) => {
      Alert.alert(strings.common.deleteTaskTitle, strings.common.deleteTaskMessage, [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.common.delete,
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTask(id)
            } catch (error) {
              Alert.alert(
                strings.common.deleteTaskError,
                error instanceof Error
                  ? error.message
                  : strings.common.storageError,
              )
            }
          },
        },
      ])
    },
    [deleteTask, strings.common],
  )

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBar} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.accent]}
            tintColor={colors.accent}
          />
        }
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: colors.text }]}>
              {strings.tasksScreen.title}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {formatTemplate(strings.tasksScreen.showingCount, {
                shown: filteredTasks.length,
                total: tasks.length,
              })}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.tasksScreen.filtersTitle}
            onPress={() => setFiltersVisible(true)}
            style={[
              styles.filterBtn,
              { backgroundColor: colors.card, borderColor: colors.border },
              hasActiveModalFilters && {
                backgroundColor: colors.accent,
                borderColor: colors.accent,
              },
            ]}
          >
            <Ionicons
              name="funnel-outline"
              size={20}
              color={hasActiveModalFilters ? '#FFFFFF' : colors.textSecondary}
            />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsList}
        >
          {scheduleTabs.map((tab) => {
            const isSelected = selectedSchedule === tab.value
            return (
              <Pressable
                key={tab.value}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => setSelectedSchedule(tab.value)}
                style={[
                  styles.tabPill,
                  { backgroundColor: colors.card, borderColor: colors.border },
                  isSelected && {
                    borderColor: colors.accent,
                    backgroundColor: colors.accent,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabPillText,
                    { color: colors.textSecondary },
                    isSelected && styles.tabPillTextSelected,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>

        {storageError ? (
          <Text
            style={[
              styles.errorText,
              { color: colors.danger, backgroundColor: colors.dangerBg },
            ]}
          >
            {formatTemplate(strings.common.tasksLoadError, { error: storageError })}
          </Text>
        ) : null}

        {loading ? (
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            {strings.common.loadingTasks}
          </Text>
        ) : null}

        {!loading && !storageError && tasks.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Ionicons name="checkmark-done-outline" size={32} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {strings.tasksScreen.emptyTitle}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              {strings.tasksScreen.emptySubtitle}
            </Text>
          </View>
        ) : null}

        {!loading &&
        !storageError &&
        tasks.length > 0 &&
        filteredTasks.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search-outline" size={30} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {strings.tasksScreen.filteredEmptyTitle}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              {strings.tasksScreen.filteredEmptySubtitle}
            </Text>
          </View>
        ) : null}

        <View style={styles.tasksList}>
          {filteredTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onToggleStatus={handleUpdateStatus}
              onEdit={handleEditTask}
              onDelete={handleDeleteTask}
            />
          ))}
        </View>
      </ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={() => setFiltersVisible(false)}
        transparent
        visible={filtersVisible}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.modalOverlay }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.common.close}
            onPress={() => setFiltersVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.modalSheet, { backgroundColor: colors.modalBg }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {strings.tasksScreen.filtersTitle}
              </Text>
              {hasActiveModalFilters ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setSelectedCategory('all')
                    setSelectedPriority('all')
                  }}
                >
                  <Text style={[styles.resetText, { color: colors.accent }]}>
                    {strings.tasksScreen.reset}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ maxHeight: 440 }}
            >
              <View style={{ flexDirection: 'row', gap: 14 }}>
                <FilterColumn
                  title={strings.tasksScreen.categoryCol}
                  options={categoryFilters}
                  selected={selectedCategory}
                  onSelect={setSelectedCategory}
                />
                <FilterColumn
                  title={strings.tasksScreen.priorityCol}
                  options={priorityFilters}
                  selected={selectedPriority}
                  onSelect={setSelectedPriority}
                />
              </View>
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              onPress={() => setFiltersVisible(false)}
              style={[styles.modalDoneBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.modalDoneText}>{strings.common.done}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={strings.common.addTaskA11y}
        onPress={() => router.push('/create-task' as Href)}
        style={[styles.addButton, { backgroundColor: colors.accent }]}
      >
        <Ionicons name="add" size={34} color="#FFFFFF" />
      </Pressable>
    </SafeAreaView>
  )
}

export default Categories

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF9FE',
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 110,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1F1B33',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    color: '#827E95',
    marginTop: 2,
    fontWeight: '500',
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEAF6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnActive: {
    backgroundColor: '#6C5DD3',
    borderColor: '#6C5DD3',
  },
  tabsList: {
    gap: 8,
    paddingVertical: 2,
  },
  tabPill: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E7E4F3',
    backgroundColor: '#FFFFFF',
  },
  tabPillSelected: {
    borderColor: '#6C5DD3',
    backgroundColor: '#6C5DD3',
  },
  tabPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#57536A',
  },
  tabPillTextSelected: {
    color: '#FFFFFF',
  },
  errorText: {
    color: '#B42318',
    fontSize: 13,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FDECEC',
  },
  loadingText: {
    color: '#777483',
    fontSize: 14,
  },
  emptyBox: {
    marginTop: 8,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEAF6',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3F3B52',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#8A869B',
    textAlign: 'center',
  },
  tasksList: {
    gap: 12,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(24, 20, 38, 0.4)',
  },
  modalSheet: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 30,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: '#FFFFFF',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1F1B33',
  },
  resetText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6C5DD3',
  },
  filterColTitle: {
    marginBottom: 2,
    fontSize: 13,
    fontWeight: '700',
    color: '#7A768C',
  },
  filterOption: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8E6ED',
    backgroundColor: '#FFFFFF',
  },
  filterOptionSelected: {
    borderColor: '#6C5DD3',
    backgroundColor: '#F0ECFF',
  },
  filterOptionText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#444156',
  },
  filterOptionTextSelected: {
    fontWeight: '700',
    color: '#6C5DD3',
  },
  modalDoneBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    borderRadius: 14,
    backgroundColor: '#6C5DD3',
  },
  modalDoneText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  addButton: {
    position: 'absolute',
    right: 20,
    bottom: 14,
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6C5DD3',
    shadowColor: '#6C5DD3',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
})
