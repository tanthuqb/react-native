import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth';
import { useTheme } from '@/hooks/use-theme';
import { getPostImagePublicUrl, listMyPosts, type PostThumbnail } from '@/utils/posts';
import { supabase } from '@/utils/supabase';

type ProfileData = {
  username: string | null;
  bio: string | null;
  avatar_url: string | null;
};

const GRID_GAP = 1;
const COLUMNS = 3;
const TILE_SIZE = (Dimensions.get('window').width - GRID_GAP * (COLUMNS - 1)) / COLUMNS;

export default function ProfileScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const theme = useTheme();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [posts, setPosts] = useState<PostThumbnail[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errored, setErrored] = useState(false);

  const cancelledRef = useRef(false);

  const loadAll = useCallback(async () => {
    if (!session) return;
    const userId = session.user.id;
    setErrored(false);

    const { data: profileRow, error: profileError } = await supabase
      .from('profiles')
      .select('username, bio, avatar_url')
      .eq('id', userId)
      .single();
    if (cancelledRef.current) return;

    if (profileError) {
      setErrored(true);
    } else if (profileRow) {
      setProfile(profileRow);
      if (profileRow.avatar_url) {
        setAvatarUri(
          supabase.storage.from('avatars').getPublicUrl(profileRow.avatar_url).data.publicUrl,
        );
      } else {
        setAvatarUri(null);
      }
    }

    const { data: postRows, error } = await listMyPosts(userId);
    if (cancelledRef.current) return;

    if (error) {
      setErrored(true);
    } else {
      setPosts(postRows ?? []);
    }
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      cancelledRef.current = false;
      (async () => {
        await loadAll();
        if (!cancelledRef.current) setLoading(false);
      })();
      return () => {
        cancelledRef.current = true;
      };
    }, [loadAll]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const username = profile?.username ?? session?.user.email?.split('@')[0] ?? 'user';
  const bio = profile?.bio ?? '';
  const initial = username.charAt(0).toUpperCase();

  const renderHeader = () => (
    <View style={styles.headerWrap}>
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
          <ThemedText style={styles.statNumber}>{posts.length}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {posts.length === 1 ? 'post' : 'posts'}
          </ThemedText>
        </View>
      </View>

      <View style={styles.bioBlock}>
        <ThemedText style={styles.username}>@{username}</ThemedText>
        {bio ? <ThemedText type="small">{bio}</ThemedText> : null}
      </View>
      {errored && posts.length > 0 ? (
        <View style={styles.errorBanner}>
          <ThemedText type="small" themeColor="textSecondary">
            Couldn&apos;t refresh. Showing last loaded posts.
          </ThemedText>
        </View>
      ) : null}
    </View>
  );

  const renderEmpty = () => {
    if (errored) {
      return (
        <View style={styles.emptyWrap}>
          <ThemedText themeColor="textSecondary">
            Couldn&apos;t load your profile. Pull to retry.
          </ThemedText>
        </View>
      );
    }
    return (
      <View style={styles.emptyWrap}>
        <ThemedText themeColor="textSecondary">
          No posts yet — tap + to share your first park.
        </ThemedText>
      </View>
    );
  };

  const renderTile = ({ item }: { item: PostThumbnail }) => (
    <Pressable
      onPress={() => router.push(`/post-detail/${item.id}`)}
      style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}>
      <Image
        source={{ uri: getPostImagePublicUrl(item.image_url) }}
        style={styles.tileImage}
        contentFit="cover"
      />
    </Pressable>
  );

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.centered}>
          <ActivityIndicator size="large" />
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          numColumns={COLUMNS}
          renderItem={renderTile}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={renderEmpty}
          columnWrapperStyle={posts.length > 0 ? styles.row : undefined}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerWrap: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
  },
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
  },
  username: {
    fontSize: 16,
    fontWeight: '600',
  },
  row: {
    gap: GRID_GAP,
    marginBottom: GRID_GAP,
  },
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
  },
  tilePressed: {
    opacity: 0.7,
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  emptyWrap: {
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
  },
  errorBanner: {
    marginTop: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 8,
    backgroundColor: 'rgba(255,69,58,0.12)',
    alignItems: 'center',
  },
});
