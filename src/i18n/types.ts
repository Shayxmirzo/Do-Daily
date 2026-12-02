import type { TaskCategory, TaskPriority, TaskScheduleType } from '../types/task'

export type AppLanguage =
  | 'ru'
  | 'en'
  | 'uz'
  | 'ar'
  | 'fr'
  | 'de'
  | 'es'
  | 'pt'
  | 'zh'
  | 'ja'
  | 'ko'

export type LanguageOption = {
  code: AppLanguage
  nativeName: string
  flag: string
  locale: string
  isRTL?: boolean
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'ru', nativeName: 'Русский', flag: '🇷🇺', locale: 'ru-RU' },
  { code: 'en', nativeName: 'English', flag: '🇺🇸', locale: 'en-US' },
  { code: 'uz', nativeName: 'Oʻzbekcha', flag: '🇺🇿', locale: 'uz-UZ' },
  { code: 'ar', nativeName: 'العربية', flag: '🇸🇦', locale: 'ar-SA', isRTL: true },
  { code: 'fr', nativeName: 'Français', flag: '🇫🇷', locale: 'fr-FR' },
  { code: 'de', nativeName: 'Deutsch', flag: '🇩🇪', locale: 'de-DE' },
  { code: 'es', nativeName: 'Español', flag: '🇪🇸', locale: 'es-ES' },
  { code: 'pt', nativeName: 'Português', flag: '🇵🇹', locale: 'pt-PT' },
  { code: 'zh', nativeName: '中文', flag: '🇨🇳', locale: 'zh-CN' },
  { code: 'ja', nativeName: '日本語', flag: '🇯🇵', locale: 'ja-JP' },
  { code: 'ko', nativeName: '한국어', flag: '🇰🇷', locale: 'ko-KR' },
]

export type TranslationSchema = {
  common: {
    cancel: string
    delete: string
    done: string
    save: string
    saving: string
    close: string
    all: string
    back: string
    ok: string
    today: string
    hideKeyboard: string
    loadingTasks: string
    tasksLoadError: string
    storageError: string
    deleteTaskTitle: string
    deleteTaskMessage: string
    deleteTaskError: string
    updateTaskError: string
    recurringTaskTitle: string
    recurringTaskOnlyToday: string
    addTaskA11y: string
    previousMonth: string
    nextMonth: string
    friendFallback: string
    defaultUserName: string
    defaultBio: string
  }
  tabs: {
    home: string
    calendar: string
    tasks: string
    stats: string
    profile: string
  }
  categories: Record<TaskCategory, string>
  priorities: Record<TaskPriority, string>
  schedule: Record<TaskScheduleType, string>
  scheduleShort: Record<TaskScheduleType, string>
  weekdaysShortMon: [string, string, string, string, string, string, string]
  weekdaysShortSun: [string, string, string, string, string, string, string]
  months: [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ]
  splash: {
    badge: string
    tagline: string
    quote: string
    version: string
  }
  onboarding: {
    skip: string
    next: string
    start: string
    slide1Badge: string
    slide1Title: string
    slide1Highlight: string
    slide1Sub: string
    slide2Badge: string
    slide2Title: string
    slide2Highlight: string
    slide2Sub: string
    slide3Badge: string
    slide3Title: string
    slide3Highlight: string
    slide3Sub: string
    mockDoneTitle: string
    mockDoneBadge: string
    mockHeroTitle: string
    mockHeroSub: string
    mockFocus: string
    mockReminder: string
    pillarHealthDesc: string
    pillarStudyDesc: string
    pillarPersonalDesc: string
    pillarBalance: string
    streakDaysBadge: string
    streakSubBadge: string
    streakXp: string
    streakLevel: string
    streakMaster: string
  }
  auth: {
    loginTitle: string
    loginSubtitle: string
    registerTitle: string
    registerSubtitle: string
    nameLabel: string
    namePlaceholder: string
    emailLabel: string
    passwordLabel: string
    passwordPlaceholder: string
    passwordHint: string
    passwordMinLabel: string
    signInBtn: string
    signUpBtn: string
    noAccount: string
    createAccountLink: string
    hasAccount: string
    signInLink: string
    fillFieldsTitle: string
    fillFieldsMsg: string
    shortPasswordTitle: string
    shortPasswordMsg: string
    loginErrorTitle: string
    registerErrorTitle: string
    registerSuccessTitle: string
    registerSuccessMsg: string
    invalidCredentials: string
    emailNotConfirmed: string
    tooManyRequests: string
  }
  home: {
    greeting: string
    streakTitle: string
    streakHeadline: string
    streakDoneToday: string
    streakKeepGoing: string
    streakStart: string
    selectedDate: string
    dayTasksTitle: string
    total: string
    completed: string
    remaining: string
    overdue: string
    myTasks: string
    allBtn: string
    emptyTitle: string
    emptySubtitle: string
    pickDateTitle: string
    chooseToday: string
    confirm: string
  }
  calendar: {
    emptyDay: string
  }
  tasksScreen: {
    title: string
    showingCount: string
    emptyTitle: string
    emptySubtitle: string
    filteredEmptyTitle: string
    filteredEmptySubtitle: string
    filtersTitle: string
    reset: string
    categoryCol: string
    priorityCol: string
  }
  statistics: {
    title: string
    subtitle: string
    filterDay: string
    filterWeek: string
    filterMonth: string
    filterAll: string
    productivity: string
    completedSummary: string
    totalTasks: string
    completedTasks: string
    inProgress: string
    overdue: string
    activity7Days: string
    doneLegend: string
    byCategory: string
    emptyTitle: string
    emptySubtitle: string
    createTaskBtn: string
    motivationEmpty: string
    motivationHigh: string
    motivationMedium: string
    motivationLow: string
    daysSuffix: string
  }
  profile: {
    editProfile: string
    levelLabel: string
    levels: [string, string, string, string, string]
    levelProgress: string
    toNextLevel: string
    totalTasks: string
    completed: string
    efficiency: string
    achievements: string
    ofCount: string
    achFirstTitle: string
    achFirstDesc: string
    achFireTitle: string
    achFireDesc: string
    achScholarTitle: string
    achScholarDesc: string
    achChampionTitle: string
    achChampionDesc: string
    dailyGoal: string
    goalPlanSub: string
    tasksCount: string
    settings: string
    appearance: string
    themeSystem: string
    themeLight: string
    themeDark: string
    languageLabel: string
    languageSub: string
    chooseLanguage: string
    notifications: string
    notificationsSub: string
    sounds: string
    soundsSub: string
    dataAndApp: string
    clearCompleted: string
    resetAll: string
    aboutApp: string
    signOutWithEmail: string
    signInCloud: string
    editModalTitle: string
    photoLabel: string
    pickGallery: string
    removePhoto: string
    orEmoji: string
    yourName: string
    namePlaceholder: string
    emailOrLogin: string
    bioLabel: string
    bioPlaceholder: string
    aboutVersion: string
    aboutDesc: string
    photoMenuTitle: string
    photoMenuMsg: string
    noTasksTitle: string
    noCompletedMsg: string
    clearCompletedTitle: string
    clearCompletedMsg: string
    clearBtn: string
    clearErrorTitle: string
    clearErrorMsg: string
    resetAllEmptyMsg: string
    resetAllTitle: string
    resetAllMsg: string
    deleteAllBtn: string
    signOutTitle: string
    signOutMsg: string
    signOutBtn: string
    tasksUnavailable: string
    waitTasksLoad: string
    saveErrorTitle: string
    photoUpdateErrorTitle: string
    galleryErrorTitle: string
    profileLoadErrorTitle: string
  }
  createTask: {
    editTitle: string
    newTitle: string
    editSubtitle: string
    newSubtitle: string
    titleLabel: string
    titlePlaceholder: string
    descLabel: string
    descPlaceholder: string
    dateLabel: string
    untilDate: string
    addEndDate: string
    scheduleLabel: string
    categoryLabel: string
    priorityLabel: string
    timeLabel: string
    startLabel: string
    endLabel: string
    saveChangesBtn: string
    createBtn: string
    startDateModalPrefix: string
    endDateModalPrefix: string
    pickDateBtn: string
    startTimeModal: string
    endTimeModal: string
    hoursLabel: string
    minutesLabel: string
    noTitleAlert: string
    noTitleMsg: string
    checkTimeAlert: string
    checkTimeMsg: string
    checkDatesAlert: string
    checkDatesMsg: string
    singleDayTimeMsg: string
    saveFailed: string
    createFailed: string
  }
}

