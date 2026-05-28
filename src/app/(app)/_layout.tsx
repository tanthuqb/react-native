import AsyncStorage from '@react-native-async-storage/async-storage';
import { Redirect, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { useAuth } from '@/contexts/auth';

const ONBOARDING_KEY = 'landmarks_onboarding_complete';

export default function AppLayout() {
  const { session, loading } = useAuth();
  const [onboardingDone, setOnboardingDone] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_KEY).then((value) => {
      setOnboardingDone(value === 'true');
    });
  }, []);

  if (loading || onboardingDone === null) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!session && !onboardingDone) {
    return <Redirect href={'/(auth)/onboarding' as Href} />;
  }

  if (!session) {
    return <Redirect href={'/(auth)/sign-in' as Href} />;
  }

  return <AppTabs />;
}
