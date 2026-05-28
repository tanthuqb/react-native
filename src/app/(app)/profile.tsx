import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/utils/supabase';

type ProfileData = {
  username: string | null;
  bio: string | null;
  avatar_url: string | null;
};

export default function ProfileScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const theme = useTheme();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [postCount, setPostCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session) return;
    loadProfile();
  }, [session]);

  const loadProfile = async () => {
    if (!session) return;
    const userId = session.user.id;

    const { data: profileRow } = await supabase
      .from('profiles')
      .select('username, bio, avatar_url')
      .eq('id', userId)
      .single();

    if (profileRow) {
      setProfile(profileRow);
      if (profileRow.avatar_url) {
        const url = supabase.storage
          .from('avatars')
          .getPublicUrl(profileRow.avatar_url).data.publicUrl;
        setAvatarUri(url);
      }
    }

    const { count } = await supabase
      .from('posts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);

    setPostCount(count ?? 0);
    setLoading(false);
  };

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.centered}>
          <ActivityIndicator size="large" />
        </SafeAreaView>
      </ThemedView>
    );
  }

  const username = profile?.username ?? session?.user.email?.split('@')[0] ?? 'user';
  const bio = profile?.bio ?? '';
  const initial = username.charAt(0).toUpperCase();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.headerRow}>
          <View style={styles.flex} />
          <Pressable
            onPress={() => router.push('/settings')}
            hitSlop={12}
            accessibilityLabel="Open settings">
            <ThemedText style={styles.gearIcon}>⚙</ThemedText>
          </Pressable>
        </View>

        <View style={styles.topRow}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View
              style={[
                styles.avatar,
                styles.avatarFallback,
                { backgroundColor: theme.backgroundElement },
              ]}>
              <ThemedText style={styles.initials}>{initial}</ThemedText>
            </View>
          )}

          <View style={styles.statBlock}>
            <ThemedText style={styles.statNumber}>{postCount}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {postCount === 1 ? 'post' : 'posts'}
            </ThemedText>
          </View>
        </View>

        <View style={styles.bioBlock}>
          <ThemedText style={styles.username}>@{username}</ThemedText>
          {bio ? <ThemedText type="small">{bio}</ThemedText> : null}
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  flex: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.three,
  },
  gearIcon: {
    fontSize: 24,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
    marginBottom: Spacing.three,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  avatarFallback: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  initials: {
    fontSize: 36,
    fontWeight: '600',
  },
  statBlock: {
    alignItems: 'center',
    gap: 2,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '600',
  },
  bioBlock: {
    gap: Spacing.one,
    marginBottom: Spacing.four,
  },
  username: {
    fontSize: 16,
    fontWeight: '600',
  },
});
