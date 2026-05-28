import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { deletePost, getPost, getPostImagePublicUrl, type Post } from '@/utils/posts';

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const openMenu = () => {
    if (!post) return;
    Alert.alert('Post options', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: confirmDelete,
      },
    ]);
  };

  const confirmDelete = () => {
    if (!post) return;
    Alert.alert('Delete post?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: handleDelete },
    ]);
  };

  const handleDelete = async () => {
    if (!post) return;
    setDeleting(true);
    const { error } = await deletePost(post.id, post.image_url);
    setDeleting(false);
    if (error) {
      Alert.alert('Delete Error', error.message);
      return;
    }
    router.back();
  };

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await getPost(id);
      if (cancelled) return;
      if (error || !data) {
        setNotFound(true);
      } else {
        setPost(data);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.centered}>
          <ActivityIndicator size="large" />
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (notFound || !post) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.centered}>
          <ThemedText>Post not found.</ThemedText>
          <Pressable onPress={() => router.back()} style={styles.backFallback}>
            <ThemedText type="link">Go back</ThemedText>
          </Pressable>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const created = new Date(post.created_at);
  const timestamp = created.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <View style={styles.headerBar}>
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Back">
            <ThemedText style={styles.headerIcon}>‹</ThemedText>
          </Pressable>
          <View style={styles.flex} />
          <Pressable
            onPress={openMenu}
            disabled={deleting}
            hitSlop={12}
            accessibilityLabel="Post options">
            {deleting ? (
              <ActivityIndicator size="small" />
            ) : (
              <ThemedText style={styles.headerIcon}>⋯</ThemedText>
            )}
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Image
            source={{ uri: getPostImagePublicUrl(post.image_url) }}
            style={styles.image}
            contentFit="cover"
          />

          <View style={styles.meta}>
            <ThemedText type="subtitle" style={styles.parkName}>
              {post.park_name}
            </ThemedText>
            {post.caption ? (
              <ThemedText style={styles.caption}>{post.caption}</ThemedText>
            ) : null}
            <ThemedText type="small" themeColor="textSecondary">
              {timestamp}
            </ThemedText>
          </View>
        </ScrollView>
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
    gap: Spacing.three,
  },
  backFallback: {
    padding: Spacing.two,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  headerIcon: {
    fontSize: 32,
    lineHeight: 32,
  },
  scroll: {
    paddingBottom: Spacing.five,
  },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  meta: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  parkName: {
    fontSize: 24,
    lineHeight: 32,
  },
  caption: {
    fontSize: 16,
    lineHeight: 22,
  },
});
