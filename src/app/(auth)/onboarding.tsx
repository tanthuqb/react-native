import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewToken,
} from 'react-native';

import { Spacing } from '@/constants/theme';

const { width, height } = Dimensions.get('window');

const ONBOARDING_KEY = 'landmarks_onboarding_complete';

const slides = [
  {
    id: '1',
    image: require('@/assets/images/onboarding/discover.jpg'),
    title: 'Discover Landmarks',
    summary:
      'Explore stunning national parks and discover hidden gems across America.',
  },
  {
    id: '2',
    image: require('@/assets/images/onboarding/explore.jpg'),
    title: 'Plan Your Trip',
    summary: 'Create itineraries and save your favorite spots for later.',
  },
  {
    id: '3',
    image: require('@/assets/images/onboarding/community.jpg'),
    title: 'Share Memories',
    summary: 'Capture moments and share your experiences with friends.',
  },
];

export default function OnboardingScreen() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const router = useRouter();

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index != null) {
        setCurrentIndex(viewableItems[0].index);
      }
    },
  ).current;

  const handleNext = async () => {
    if (currentIndex < slides.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1 });
    } else {
      await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
      router.replace('/(auth)/sign-in' as Href);
    }
  };

  const isLast = currentIndex === slides.length - 1;

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={slides}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <Image source={item.image} style={styles.image} contentFit="cover" />
          </View>
        )}
      />

      <View style={styles.bottomOverlay}>
        <View style={styles.textBlock}>
          <Text style={styles.title}>{slides[currentIndex].title}</Text>
          <Text style={styles.summary}>{slides[currentIndex].summary}</Text>
        </View>

        <View style={styles.controls}>
          <View style={styles.dots}>
            {slides.map((_, index) => (
              <View
                key={index}
                style={[styles.dot, index === currentIndex && styles.dotActive]}
              />
            ))}
          </View>

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            onPress={handleNext}>
            <Text style={styles.buttonText}>{isLast ? 'Get Started' : 'Next'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export { ONBOARDING_KEY };

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  slide: {
    width,
    height,
  },
  image: {
    ...StyleSheet.absoluteFillObject,
    width,
    height,
  },
  bottomOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: Spacing.five,
    paddingBottom: 50,
    paddingHorizontal: Spacing.four,
    gap: Spacing.five,
  },
  textBlock: {
    gap: Spacing.two,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  summary: {
    fontSize: 15,
    lineHeight: 22,
    color: '#666',
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ccc',
  },
  dotActive: {
    backgroundColor: '#1a8a8a',
    width: 8,
  },
  button: {
    backgroundColor: '#1a8a8a',
    borderRadius: 24,
    paddingVertical: 12,
    paddingHorizontal: 28,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});
