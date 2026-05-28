import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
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
import { useAuth } from '@/contexts/auth';
import { useTheme } from '@/hooks/use-theme';
import {
  deletePost,
  getPost,
  getPostImagePublicUrl,
  updatePost,
  type Post,
} from '@/utils/posts';
import { supabase } from '@/utils/supabase';

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const theme = useTheme();
  const { session } = useAuth();

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftParkName, setDraftParkName] = useState('');
  const [draftCaption, setDraftCaption] = useState('');
  const [newImageLocal, setNewImageLocal] = useState<string | null>(null);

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
    setNewImageLocal(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setDraftParkName('');
    setDraftCaption('');
    setNewImageLocal(null);
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setNewImageLocal(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!post || !session) return;
    const trimmedPark = draftParkName.trim();
    if (!trimmedPark) {
      Alert.alert('Park name is required.');
      return;
    }
    const trimmedCaption = draftCaption.trim() || null;
    Keyboard.dismiss();
    setSaving(true);

    let newImagePath: string | undefined;

    if (newImageLocal) {
      const rawExt = newImageLocal.split('?')[0].split('.').pop()?.toLowerCase() ?? 'jpg';
      const ext = rawExt === 'heic' || rawExt === 'heif' ? 'jpg' : rawExt;
      const fileName = `${Date.now()}.${ext}`;
      const path = `${session.user.id}/${fileName}`;

      const response = await fetch(newImageLocal);
      const blob = await response.blob();
      const arrayBuffer = await new Response(blob).arrayBuffer();

      const { error: uploadError } = await supabase.storage
        .from('post-images')
        .upload(path, arrayBuffer, {
          contentType: `image/${ext === 'png' ? 'png' : 'jpeg'}`,
        });

      if (uploadError) {
        setSaving(false);
        Alert.alert('Upload Error', uploadError.message);
        return;
      }
      newImagePath = path;
    }

    const { error } = await updatePost(post.id, {
      park_name: trimmedPark,
      caption: trimmedCaption,
      ...(newImagePath ? { image_url: newImagePath } : {}),
    });

    if (error) {
      setSaving(false);
      // TODO: best-effort remove newImagePath from storage to avoid orphan on partial failure
      Alert.alert('Save Error', error.message);
      return;
    }

    if (newImagePath) {
      await supabase.storage.from('post-images').remove([post.image_url]);
    }

    setPost({
      ...post,
      park_name: trimmedPark,
      caption: trimmedCaption,
      image_url: newImagePath ?? post.image_url,
    });
    setNewImageLocal(null);
    setSaving(false);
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
            {editing ? (
              <Pressable onPress={pickImage}>
                <Image
                  source={{
                    uri: newImageLocal ?? getPostImagePublicUrl(post.image_url),
                  }}
                  style={styles.image}
                  contentFit="cover"
                />
                <View style={styles.imageOverlay}>
                  <ThemedText style={styles.imageOverlayText}>
                    Tap to replace
                  </ThemedText>
                </View>
              </Pressable>
            ) : (
              <Image
                source={{ uri: getPostImagePublicUrl(post.image_url) }}
                style={styles.image}
                contentFit="cover"
              />
            )}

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
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingVertical: Spacing.two,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
  },
  imageOverlayText: {
    color: '#fff',
    fontWeight: '600',
  },
});
