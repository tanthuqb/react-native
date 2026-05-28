import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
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

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/utils/supabase';

export default function PostScreen() {
  const { session } = useAuth();
  const theme = useTheme();
  const router = useRouter();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [parkName, setParkName] = useState('');
  const [caption, setCaption] = useState('');
  const [publishing, setPublishing] = useState(false);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  const handlePublish = async () => {
    if (!session || !imageUri || !parkName.trim()) return;
    Keyboard.dismiss();
    setPublishing(true);

    const ext = imageUri.split('.').pop() ?? 'jpg';
    const fileName = `${Date.now()}.${ext}`;
    const path = `${session.user.id}/${fileName}`;

    const response = await fetch(imageUri);
    const blob = await response.blob();
    const arrayBuffer = await new Response(blob).arrayBuffer();

    const { error: uploadError } = await supabase.storage
      .from('post-images')
      .upload(path, arrayBuffer, {
        contentType: `image/${ext === 'png' ? 'png' : 'jpeg'}`,
      });

    if (uploadError) {
      Alert.alert('Upload Error', uploadError.message);
      setPublishing(false);
      return;
    }

    const { error } = await supabase.from('posts').insert({
      user_id: session.user.id,
      image_url: path,
      park_name: parkName.trim(),
      caption: caption.trim() || null,
    });

    setPublishing(false);

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      Alert.alert('Published!', 'Your post is now live.', [
        {
          text: 'OK',
          onPress: () => {
            setImageUri(null);
            setParkName('');
            setCaption('');
            router.navigate('/');
          },
        },
      ]);
    }
  };

  const canPublish = !!imageUri && !!parkName.trim();

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <SafeAreaView style={styles.safeArea}>
            <ThemedText type="subtitle">New Post</ThemedText>

            {/* Image picker */}
            <Pressable onPress={pickImage}>
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
                  style={styles.imagePreview}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={[
                    styles.imagePlaceholder,
                    { backgroundColor: theme.backgroundElement },
                  ]}>
                  <ThemedText style={styles.plusIcon}>+</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    Tap to add a photo
                  </ThemedText>
                </View>
              )}
            </Pressable>

            {/* Park name */}
            <View style={styles.formGroup}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                Park Name
              </ThemedText>
              <TextInput
                style={[
                  styles.input,
                  { color: theme.text, backgroundColor: theme.backgroundElement },
                ]}
                value={parkName}
                onChangeText={setParkName}
                placeholder="e.g. Yosemite National Park"
                placeholderTextColor={theme.textSecondary}
              />
            </View>

            {/* Caption */}
            <View style={styles.formGroup}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                Caption
              </ThemedText>
              <TextInput
                style={[
                  styles.input,
                  styles.captionInput,
                  { color: theme.text, backgroundColor: theme.backgroundElement },
                ]}
                value={caption}
                onChangeText={setCaption}
                placeholder="Share your experience..."
                placeholderTextColor={theme.textSecondary}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>

            {/* Publish */}
            <ThemedButton
              title="Publish"
              onPress={handlePublish}
              loading={publishing}
              disabled={!canPublish}
            />
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
  },
  safeArea: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  imagePreview: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 16,
  },
  imagePlaceholder: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.two,
  },
  plusIcon: {
    fontSize: 40,
    fontWeight: '300',
    color: '#999',
  },
  formGroup: {
    gap: 6,
  },
  label: {
    paddingLeft: 4,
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
