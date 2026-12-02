import { Redirect, Tabs, type Href } from 'expo-router'
import Ionicons from '@expo/vector-icons/Ionicons'
import { ActivityIndicator, View } from 'react-native'
import { useAppSettings } from '../../context/app-settings-context'
import { useAuth } from '../../context/auth-context'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

function TabsLayout() {
  const { user, loading } = useAuth()
  const { colors, strings } = useAppSettings()
  const insets = useSafeAreaInsets()
  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    )
  }

  if (!user) {
    return <Redirect href={'/auth/login' as Href} />
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopWidth: 1,
          borderTopColor: colors.tabBarBorder,
          elevation: 10,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 8,
        },
        headerShown: false,
        tabBarShowLabel: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: strings.tabs.home,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              size={24}
              color={typeof color === 'number' ? colors.tabInactive : color ?? colors.tabInactive}
              name={focused ? 'home' : 'home-outline'}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="calender"
        options={{
          title: strings.tabs.calendar,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              size={24}
              color={typeof color === 'number' ? colors.tabInactive : color ?? colors.tabInactive}
              name={focused ? 'calendar' : 'calendar-outline'}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: strings.tabs.tasks,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              size={24}
              color={typeof color === 'number' ? colors.tabInactive : color ?? colors.tabInactive}
              name={focused ? 'grid' : 'grid-outline'}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="statistic"
        options={{
          title: strings.tabs.stats,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              size={24}
              color={typeof color === 'number' ? colors.tabInactive : color ?? colors.tabInactive}
              name={focused ? 'stats-chart' : 'stats-chart-outline'}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: strings.tabs.profile,
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              size={24}
              color={typeof color === 'number' ? colors.tabInactive : color ?? colors.tabInactive}
              name={focused ? 'person' : 'person-outline'}
            />
          ),
        }}
      />
    </Tabs>
  )
}

export default TabsLayout
