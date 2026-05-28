import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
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

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/utils/supabase';

type Profile = {
  username: string | null;
  bio: string | null;
  avatar_url: string | null;
};

export default function SettingsScreen() {
  const { session, signOut } = useAuth();
  const theme = useTheme();

  const [profile, setProfile] = useState<Profile>({
    username: null,
    bio: null,
    avatar_url: null,
  });
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [newAvatarLocal, setNewAvatarLocal] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (session) fetchProfile();
  }, [session]);

  const fetchProfile = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('username, bio, avatar_url')
      .eq('id', session!.user.id)
      .single();

    if (data && !error) {
      setProfile(data);
      setUsername(data.username ?? '');
      setBio(data.bio ?? '');
      if (data.avatar_url) {
        const { data: urlData } = supabase.storage
          .from('avatars')
          .getPublicUrl(data.avatar_url);
        setAvatarUri(urlData.publicUrl);
      }
    }
    setLoading(false);
  };

  const hasChanges =
    username !== (profile.username ?? '') ||
    bio !== (profile.bio ?? '') ||
    newAvatarLocal !== null;

  const pickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets[0]) {
      setNewAvatarLocal(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!session) return;
    Keyboard.dismiss();
    setSaving(true);

    let avatarPath = profile.avatar_url;

    if (newAvatarLocal) {
      const ext = newAvatarLocal.split('.').pop() ?? 'jpg';
      const path = `${session.user.id}/avatar.${ext}`;

      const response = await fetch(newAvatarLocal);
      const blob = await response.blob();
      const arrayBuffer = await new Response(blob).arrayBuffer();

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, arrayBuffer, {
          contentType: `image/${ext === 'png' ? 'png' : 'jpeg'}`,
          upsert: true,
        });

      if (uploadError) {
        Alert.alert('Upload Error', uploadError.message);
        setSaving(false);
        return;
      }
      avatarPath = path;
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        username: username.trim() || null,
        bio: bio.trim() || null,
        avatar_url: avatarPath,
      })
      .eq('id', session.user.id);

    setSaving(false);

    if (error) {
      Alert.alert('Save Error', error.message);
    } else {
      setProfile({
        username: username.trim() || null,
        bio: bio.trim() || null,
        avatar_url: avatarPath,
      });
      setNewAvatarLocal(null);
      if (avatarPath) {
        const { data: urlData } = supabase.storage
          .from('avatars')
          .getPublicUrl(avatarPath);
        setAvatarUri(urlData.publicUrl);
      }
      Alert.alert('Saved', 'Your profile has been updated.');
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);
  };

  const displayAvatar = newAvatarLocal ?? avatarUri;
  const initials = (username || session?.user.email || '?')
    .charAt(0)
    .toUpperCase();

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
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <SafeAreaView style={styles.safeArea}>
            <ThemedText type="subtitle" style={styles.header}>
              Settings
            </ThemedText>

            {/* Avatar */}
            <Pressable onPress={pickAvatar} style={styles.avatarContainer}>
              {displayAvatar ? (
                <Image
                  source={{ uri: displayAvatar }}
                  style={styles.avatar}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={[
                    styles.avatar,
                    styles.avatarFallback,
                    { backgroundColor: theme.backgroundElement },
                  ]}>
                  <ThemedText style={styles.initials}>{initials}</ThemedText>
                </View>
              )}
              <ThemedText type="small" style={styles.changePhoto}>
                Change Photo
              </ThemedText>
            </Pressable>

            {/* Form */}
            <View style={styles.formGroup}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                Username
              </ThemedText>
              <TextInput
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    backgroundColor: theme.backgroundElement,
                  },
                ]}
                value={username}
                onChangeText={setUsername}
                placeholder="Username"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.formGroup}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                Bio
              </ThemedText>
              <TextInput
                style={[
                  styles.input,
                  styles.bioInput,
                  {
                    color: theme.text,
                    backgroundColor: theme.backgroundElement,
                  },
                ]}
                value={bio}
                onChangeText={setBio}
                placeholder="Tell us about yourself..."
                placeholderTextColor={theme.textSecondary}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>

            {/* Save */}
            <ThemedButton
              title="Save Changes"
              onPress={handleSave}
              loading={saving}
              disabled={!hasChanges}
              style={styles.saveMargin}
            />

            {/* Email info */}
            <View style={styles.emailRow}>
              <ThemedText type="small" themeColor="textSecondary">
                {session?.user.email}
              </ThemedText>
            </View>

            <View style={styles.spacer} />

            {/* Sign Out */}
            <ThemedButton
              title="Sign Out"
              onPress={handleSignOut}
              variant="ghost"
              style={styles.signOutButton}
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
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scroll: {
    flexGrow: 1,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.four,
  },
  header: {
    marginBottom: Spacing.four,
  },
  avatarContainer: {
    alignItems: 'center',
    marginBottom: Spacing.five,
    gap: Spacing.two,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarFallback: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  initials: {
    fontSize: 36,
    fontWeight: '600',
  },
  changePhoto: {
    color: '#1B5E20',
    fontWeight: '500',
  },
  formGroup: {
    marginBottom: Spacing.three,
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
  bioInput: {
    minHeight: 100,
    paddingTop: 12,
  },
  saveMargin: {
    marginTop: Spacing.two,
  },
  emailRow: {
    alignItems: 'center',
    marginTop: Spacing.three,
  },
  spacer: {
    flex: 1,
  },
  signOutButton: {
    alignSelf: 'flex-start',
  },
});
