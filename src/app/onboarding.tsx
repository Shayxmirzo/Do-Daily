import Ionicons from '@expo/vector-icons/Ionicons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { LinearGradient } from 'expo-linear-gradient'
import { router, type Href } from 'expo-router'
import { useMemo, useRef, useState } from 'react'
import { AppLogo } from '../components/app-logo'
import { useAppSettings } from '../context/app-settings-context'
import {
  Dimensions,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

const { width: SCREEN_WIDTH } = Dimensions.get('window')

interface OnboardingSlide {
  id: string
  badgeText: string
  badgeIcon: keyof typeof Ionicons.glyphMap
  title: string
  highlightWord: string
  subtitle: string
  cardType: 'tasks' | 'balance' | 'gamification'
  gradientColors: [string, string]
}

export default function OnboardingScreen() {
  const { colors, isDark, strings } = useAppSettings()
  const [currentIndex, setCurrentIndex] = useState(0)
  const flatListRef = useRef<FlatList<OnboardingSlide>>(null)

  const localizedSlides: OnboardingSlide[] = useMemo(
    () => [
      {
        id: '1',
        badgeText: strings.onboarding.slide1Badge,
        badgeIcon: 'sparkles',
        title: strings.onboarding.slide1Title,
        highlightWord: strings.onboarding.slide1Highlight,
        subtitle: strings.onboarding.slide1Sub,
        cardType: 'tasks',
        gradientColors: ['#6C5DD3', '#8B7AE8'],
      },
      {
        id: '2',
        badgeText: strings.onboarding.slide2Badge,
        badgeIcon: 'infinite',
        title: strings.onboarding.slide2Title,
        highlightWord: strings.onboarding.slide2Highlight,
        subtitle: strings.onboarding.slide2Sub,
        cardType: 'balance',
        gradientColors: ['#7A5AF8', '#613AE8'],
      },
      {
        id: '3',
        badgeText: strings.onboarding.slide3Badge,
        badgeIcon: 'flame',
        title: strings.onboarding.slide3Title,
        highlightWord: strings.onboarding.slide3Highlight,
        subtitle: strings.onboarding.slide3Sub,
        cardType: 'gamification',
        gradientColors: ['#6C5DD3', '#9D4EDD'],
      },
    ],
    [strings.onboarding],
  )

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x
    const index = Math.round(offsetX / SCREEN_WIDTH)
    if (index !== currentIndex && index >= 0 && index < localizedSlides.length) {
      setCurrentIndex(index)
    }
  }

  const handleFinish = async () => {
    try {
      await AsyncStorage.setItem('has_seen_onboarding', 'true')
    } catch {
      // ignore storage errors
    }
    router.replace('/auth/login' as Href)
  }

  const handleNext = () => {
    if (currentIndex < localizedSlides.length - 1) {
      flatListRef.current?.scrollToIndex({
        index: currentIndex + 1,
        animated: true,
      })
    } else {
      handleFinish()
    }
  }

  const renderCardIllustration = (type: OnboardingSlide['cardType']) => {
    if (type === 'tasks') {
      return (
        <View style={styles.artContainer}>
          <View
            style={[
              styles.glowBlob,
              { backgroundColor: isDark ? '#2B2259' : '#E4DEFF' },
            ]}
          />

          <View
            style={[
              styles.mockCard,
              styles.mockCardBack,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.mockCardHeader}>
              <View style={[styles.mockCardCircle, { backgroundColor: colors.successBg }]}>
                <Ionicons name="heart" size={14} color={colors.success} />
              </View>
              <Text style={[styles.mockCardTitle, { color: colors.text }]}>
                {strings.onboarding.mockDoneTitle}
              </Text>
            </View>
            <View style={[styles.mockCardBadge, { backgroundColor: colors.successBg }]}>
              <Text style={[styles.mockCardBadgeText, { color: colors.success }]}>
                {strings.onboarding.mockDoneBadge}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.mockCard,
              styles.mockCardFront,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.heroCardTop}>
              <View style={[styles.mockCardCircle, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="book" size={18} color={colors.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.heroCardHeading, { color: colors.text }]}>
                  {strings.onboarding.mockHeroTitle}
                </Text>
                <Text style={[styles.heroCardSub, { color: colors.textSecondary }]}>
                  {strings.onboarding.mockHeroSub}
                </Text>
              </View>
              <View style={[styles.checkIconWrap, { backgroundColor: colors.accent }]}>
                <Ionicons name="checkmark" size={16} color="#FFFFFF" />
              </View>
            </View>

            <View style={styles.heroCardProgressWrap}>
              <View style={[styles.heroCardProgressBar, { backgroundColor: colors.barTrack }]}>
                <View
                  style={[
                    styles.heroCardProgressFill,
                    { width: '85%', backgroundColor: colors.accent },
                  ]}
                />
              </View>
              <Text style={[styles.heroCardProgressText, { color: colors.accent }]}>
                {strings.onboarding.mockFocus}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.floatingPill,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Ionicons name="alarm-outline" size={16} color={colors.accent} />
            <Text style={[styles.floatingPillText, { color: colors.text }]}>
              {strings.onboarding.mockReminder}
            </Text>
          </View>
        </View>
      )
    }

    if (type === 'balance') {
      return (
        <View style={styles.artContainer}>
          <View
            style={[
              styles.glowBlob,
              { backgroundColor: isDark ? '#3D2B1F' : '#FFEBD9' },
            ]}
          />

          <View style={styles.pillarsContainer}>
            <View
              style={[
                styles.pillarCard,
                {
                  backgroundColor: colors.card,
                  borderColor: isDark ? '#26533D' : '#B7EACD',
                },
              ]}
            >
              <View style={[styles.pillarIcon, { backgroundColor: colors.successBg }]}>
                <Ionicons name="heart" size={24} color={colors.success} />
              </View>
              <Text style={[styles.pillarTitle, { color: colors.text }]}>
                {strings.categories.health}
              </Text>
              <Text style={[styles.pillarDesc, { color: colors.textSecondary }]}>
                {strings.onboarding.pillarHealthDesc}
              </Text>
              <View style={[styles.pillarBar, { backgroundColor: colors.success }]} />
            </View>

            <View
              style={[
                styles.pillarCard,
                styles.pillarCardCenter,
                { backgroundColor: colors.card, borderColor: colors.accent },
              ]}
            >
              <View style={[styles.pillarIcon, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="school" size={26} color={colors.accent} />
              </View>
              <Text style={[styles.pillarTitle, { color: colors.accent }]}>
                {strings.categories.study}
              </Text>
              <Text style={[styles.pillarDesc, { color: colors.textSecondary }]}>
                {strings.onboarding.pillarStudyDesc}
              </Text>
              <View style={[styles.pillarBar, { backgroundColor: colors.accent, width: '80%' }]} />
            </View>

            <View
              style={[
                styles.pillarCard,
                {
                  backgroundColor: colors.card,
                  borderColor: isDark ? '#543A22' : '#FFE2CC',
                },
              ]}
            >
              <View style={[styles.pillarIcon, { backgroundColor: colors.warningBg }]}>
                <Ionicons name="sparkles" size={24} color={colors.warning} />
              </View>
              <Text style={[styles.pillarTitle, { color: colors.text }]}>
                {strings.categories.personal}
              </Text>
              <Text style={[styles.pillarDesc, { color: colors.textSecondary }]}>
                {strings.onboarding.pillarPersonalDesc}
              </Text>
              <View style={[styles.pillarBar, { backgroundColor: colors.warning }]} />
            </View>
          </View>

          <View
            style={[
              styles.floatingPill,
              {
                bottom: 10,
                alignSelf: 'center',
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name="checkmark-done-circle" size={18} color={colors.success} />
            <Text style={[styles.floatingPillText, { color: colors.text }]}>
              {strings.onboarding.pillarBalance}
            </Text>
          </View>
        </View>
      )
    }

    return (
      <View style={styles.artContainer}>
        <View
          style={[
            styles.glowBlob,
            { backgroundColor: isDark ? '#42202A' : '#FFE4E8' },
          ]}
        />

        <View
          style={[
            styles.streakShowcaseCard,
            {
              backgroundColor: colors.card,
              borderColor: isDark ? '#5C3820' : '#FFE2CC',
            },
          ]}
        >
          <LinearGradient
            colors={['#FF6B00', '#FF8E3C']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.streakFlameCircle}
          >
            <Ionicons name="flame" size={38} color="#FFFFFF" />
          </LinearGradient>

          <View style={{ alignItems: 'center', gap: 4 }}>
            <Text style={[styles.streakDayCount, { color: colors.text }]}>
              {strings.onboarding.streakDaysBadge}
            </Text>
            <Text style={[styles.streakDaySubtitle, { color: colors.textSecondary }]}>
              {strings.onboarding.streakSubBadge}
            </Text>
          </View>

          <View style={styles.streakXpRow}>
            <View style={[styles.streakXpBadge, { backgroundColor: colors.warningBg }]}>
              <Ionicons name="star" size={14} color="#FFD700" />
              <Text style={[styles.streakXpText, { color: colors.warning }]}>
                {strings.onboarding.streakXp}
              </Text>
            </View>
            <View style={[styles.streakLevelBadge, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.streakLevelText, { color: colors.accent }]}>
                {strings.onboarding.streakLevel}
              </Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.floatingPill,
            {
              top: 20,
              right: 15,
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <Ionicons name="trophy" size={16} color="#FF6B00" />
          <Text style={[styles.floatingPillText, { color: colors.text }]}>
            {strings.onboarding.streakMaster}
          </Text>
        </View>
      </View>
    )
  }

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <View style={[styles.brandLogo, { backgroundColor: colors.accentSoft }]}>
            <AppLogo size={30} />
          </View>
          <Text style={[styles.brandText, { color: colors.text }]}>Do-Daily</Text>
        </View>

        {currentIndex < localizedSlides.length - 1 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.onboarding.skip}
            onPress={handleFinish}
            style={[styles.skipBtn, { backgroundColor: colors.surface }]}
            hitSlop={12}
          >
            <Text style={[styles.skipBtnText, { color: colors.textSecondary }]}>
              {strings.onboarding.skip}
            </Text>
          </Pressable>
        ) : (
          <View style={{ width: 70 }} />
        )}
      </View>

      <FlatList
        ref={flatListRef}
        data={localizedSlides}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        decelerationRate="fast"
        bounces={false}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <View style={styles.illustrationWrap}>
              {renderCardIllustration(item.cardType)}
            </View>

            <View style={styles.contentWrap}>
              <View style={[styles.pillTag, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name={item.badgeIcon} size={15} color={colors.accent} />
                <Text style={[styles.pillTagText, { color: colors.accent }]}>
                  {item.badgeText}
                </Text>
              </View>

              <Text style={[styles.slideTitle, { color: colors.text }]}>
                {item.title}
                {'\n'}
                <Text style={[styles.slideTitleHighlight, { color: colors.accent }]}>
                  {item.highlightWord}
                </Text>
              </Text>

              <Text style={[styles.slideSubtitle, { color: colors.textSecondary }]}>
                {item.subtitle}
              </Text>
            </View>
          </View>
        )}
      />

      <View style={styles.bottomBar}>
        <View style={styles.paginationRow}>
          {localizedSlides.map((_, idx) => {
            const active = idx === currentIndex
            return (
              <View
                key={idx}
                style={[
                  styles.dot,
                  active
                    ? [styles.dotActive, { backgroundColor: colors.accent }]
                    : [
                        styles.dotInactive,
                        { backgroundColor: isDark ? '#322E4D' : '#DFDDE9' },
                      ],
                ]}
              />
            )
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={handleNext}
          style={styles.actionBtnWrap}
        >
          <LinearGradient
            colors={
              currentIndex === localizedSlides.length - 1
                ? ['#6C5DD3', '#9D4EDD']
                : ['#6C5DD3', '#7A68E8']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.actionBtn}
          >
            <Text style={styles.actionBtnText}>
              {currentIndex === localizedSlides.length - 1
                ? strings.onboarding.start
                : strings.onboarding.next}
            </Text>
            <Ionicons
              name={
                currentIndex === localizedSlides.length - 1
                  ? 'rocket'
                  : 'arrow-forward'
              }
              size={20}
              color="#FFFFFF"
            />
          </LinearGradient>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF9FE',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandLogo: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F0ECFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E1F24',
    letterSpacing: -0.5,
  },
  skipBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#EFEFF8',
  },
  skipBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#717382',
  },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: 'space-between',
    paddingBottom: 20,
  },
  illustrationWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    maxHeight: 330,
  },
  artContainer: {
    width: '100%',
    height: 290,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  glowBlob: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    opacity: 0.65,
  },
  mockCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECEBF3',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  mockCardBack: {
    position: 'absolute',
    top: 30,
    width: '85%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    opacity: 0.8,
    transform: [{ scale: 0.94 }],
  },
  mockCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mockCardCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mockCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333745',
  },
  mockCardBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#E8F6EE',
  },
  mockCardBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#18A765',
  },
  mockCardFront: {
    width: '94%',
    gap: 14,
    padding: 18,
    zIndex: 10,
  },
  heroCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroCardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1F24',
  },
  heroCardSub: {
    fontSize: 12,
    color: '#717382',
    fontWeight: '500',
  },
  checkIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#6C5DD3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCardProgressWrap: {
    gap: 6,
  },
  heroCardProgressBar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F0EFF8',
    overflow: 'hidden',
  },
  heroCardProgressFill: {
    height: '100%',
    backgroundColor: '#6C5DD3',
    borderRadius: 3,
  },
  heroCardProgressText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6C5DD3',
    alignSelf: 'flex-end',
  },
  floatingPill: {
    position: 'absolute',
    bottom: 15,
    left: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEBF3',
    shadowColor: '#6C5DD3',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  floatingPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E1F24',
  },
  pillarsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    width: '100%',
    justifyContent: 'center',
  },
  pillarCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: '#ECEBF3',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  pillarCardCenter: {
    paddingVertical: 20,
    borderColor: '#6C5DD3',
    transform: [{ translateY: -10 }],
    shadowColor: '#6C5DD3',
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  pillarIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  pillarTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E1F24',
  },
  pillarDesc: {
    fontSize: 11,
    color: '#8A8D9F',
    fontWeight: '500',
    textAlign: 'center',
  },
  pillarBar: {
    height: 4,
    width: '60%',
    borderRadius: 2,
    marginTop: 4,
  },
  streakShowcaseCard: {
    width: '92%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: '#FFE2CC',
    shadowColor: '#FF6B00',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 5,
  },
  streakFlameCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF6B00',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  streakDayCount: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1E1F24',
    letterSpacing: 0.5,
  },
  streakDaySubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#717382',
  },
  streakXpRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  streakXpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF7E6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  streakXpText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D97706',
  },
  streakLevelBadge: {
    backgroundColor: '#F0ECFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  streakLevelText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6C5DD3',
  },
  contentWrap: {
    gap: 12,
  },
  pillTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#F0ECFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  pillTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6C5DD3',
  },
  slideTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#1E1F24',
    lineHeight: 38,
    letterSpacing: -0.6,
  },
  slideTitleHighlight: {
    color: '#6C5DD3',
  },
  slideSubtitle: {
    fontSize: 15,
    color: '#606470',
    lineHeight: 22,
    fontWeight: '400',
  },
  bottomBar: {
    paddingHorizontal: 28,
    paddingBottom: 16,
    gap: 20,
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 28,
    backgroundColor: '#6C5DD3',
  },
  dotInactive: {
    width: 8,
    backgroundColor: '#DFDDE9',
  },
  actionBtnWrap: {
    borderRadius: 18,
    shadowColor: '#6C5DD3',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 5,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 18,
  },
  actionBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
})

