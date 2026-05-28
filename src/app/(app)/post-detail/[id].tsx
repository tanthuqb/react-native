import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  deletePost,
  getPost,
  getPostImagePublicUrl,
  updatePost,
  type Post,
} from '@/utils/posts';

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const theme = useTheme();

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftParkName, setDraftParkName] = useState('');
  const [draftCaption, setDraftCaption] = useState('');

  const openMenu = () => {
    if (!post) return;
    Alert.alert('Post options', '', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Edit', onPress: enterEdit },
      { text: 'Delete', style: 'destructive', onPress: confirmDelete },
    ]);
  };

  const enterEdit = () => {
    if (!post) return;
    setDraftParkName(post.park_name);
    setDraftCaption(post.caption ?? '');
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setDraftParkName('');
    setDraftCaption('');
  };

  const handleSave = async () => {
    if (!post) return;
    const trimmedPark = draftParkName.trim();
    if (!trimmedPark) {
      Alert.alert('Park name is required.');
      return;
    }
    const trimmedCaption = draftCaption.trim() || null;
    Keyboard.dismiss();
    setSaving(true);
    const { error } = await updatePost(post.id, {
      park_name: trimmedPark,
      caption: trimmedCaption,
    });
    setSaving(false);
    if (error) {
      Alert.alert('Save Error', error.message);
      return;
    }
    setPost({
      ...post,
      park_name: trimmedPark,
      caption: trimmedCaption,
    });
    setEditing(false);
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
          {editing ? (
            <>
              <Pressable onPress={cancelEdit} hitSlop={12} accessibilityLabel="Cancel edit">
                <ThemedText type="link">Cancel</ThemedText>
              </Pressable>
              <View style={styles.flex} />
              <Pressable
                onPress={handleSave}
                disabled={saving}
                hitSlop={12}
                accessibilityLabel="Save changes">
                {saving ? (
                  <ActivityIndicator size="small" />
                ) : (
                  <ThemedText type="link" style={styles.saveLink}>
                    Save
                  </ThemedText>
                )}
              </Pressable>
            </>
          ) : (
            <>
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
            </>
          )}
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled">
            <Image
              source={{ uri: getPostImagePublicUrl(post.image_url) }}
              style={styles.image}
              contentFit="cover"
            />

            <View style={styles.meta}>
              {editing ? (
                <>
                  <ThemedText type="small" themeColor="textSecondary">
                    Park Name
                  </ThemedText>
                  <TextInput
                    style={[
                      styles.input,
                      { color: theme.text, backgroundColor: theme.backgroundElement },
                    ]}
                    value={draftParkName}
                    onChangeText={setDraftParkName}
                    placeholder="Park name"
                    placeholderTextColor={theme.textSecondary}
                  />
                  <ThemedText type="small" themeColor="textSecondary">
                    Caption
                  </ThemedText>
                  <TextInput
                    style={[
                      styles.input,
                      styles.captionInput,
                      { color: theme.text, backgroundColor: theme.backgroundElement },
                    ]}
                    value={draftCaption}
                    onChangeText={setDraftCaption}
                    placeholder="Share your experience..."
                    placeholderTextColor={theme.textSecondary}
                    multiline
                    textAlignVertical="top"
                  />
                </>
              ) : (
                <>
                  <ThemedText type="subtitle" style={styles.parkName}>
                    {post.park_name}
                  </ThemedText>
                  {post.caption ? (
                    <ThemedText style={styles.caption}>{post.caption}</ThemedText>
                  ) : null}
                  <ThemedText type="small" themeColor="textSecondary">
                    {timestamp}
                  </ThemedText>
                </>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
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
  saveLink: {
    fontWeight: '600',
  },
  input: {
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    fontSize: 16,
  },
  captionInput: {
    minHeight: 100,
    paddingTop: 12,
  },
});
