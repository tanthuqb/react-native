# Profile Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Settings tab with an Instagram-style Profile tab showing the owner's posts in a 3-column grid, with a detail screen supporting view, edit (park name / caption / image), and delete.

**Architecture:** A single `FlatList` (numColumns=3, ListHeaderComponent for the avatar/bio block) renders the profile. Tapping a tile pushes `/post-detail/[id]`, which is one screen with a `mode` state that flips between view and inline edit. A small `src/utils/posts.ts` wraps the supabase reads/writes both screens need. Settings stays on disk and is reached via a gear icon in the Profile header.

**Tech Stack:** Expo Router 6, React Native 0.81, expo-image, expo-image-picker, @supabase/supabase-js. No automated test framework is installed in this project — verification is done via manual smoke tests run on the simulator/device. Commits are made per task to keep history granular.

**Reference spec:** [docs/superpowers/specs/2026-05-28-profile-screen-design.md](../specs/2026-05-28-profile-screen-design.md)

---

## File Map

| File | Status | Responsibility |
| --- | --- | --- |
| `src/utils/posts.ts` | Create | Thin supabase wrappers: `listMyPosts`, `getPost`, `updatePost`, `deletePost`. Shared `Post` type. |
| `src/app/(app)/profile.tsx` | Create | Owner profile screen: avatar/bio header + 3-col grid, pull-to-refresh, focus refetch. |
| `src/app/(app)/post-detail/[id].tsx` | Create | Post detail with view mode and inline edit mode; `⋯` menu for Edit/Delete. |
| `src/components/app-tabs.tsx` | Modify | Replace `settings` tab trigger with `profile` trigger. |
| `src/components/app-tabs.web.tsx` | Modify | Same swap for the web custom tab list. |

---

## Conventions to follow

- Always read existing files with the Read tool before editing them.
- Match existing style: 2-space indent, single quotes, named exports for utilities, default export for screens.
- Use `@/` path alias (configured in `tsconfig.json`).
- Theming: `useTheme()` for colors, `Spacing` constants from `@/constants/theme`.
- Reuse the upload pattern from `src/app/(app)/post.tsx:36-72` for any image upload — same `fetch → blob → arrayBuffer → supabase.storage.upload` flow.
- Don't add `// comment` explanations of what code does. Code should be self-explanatory.

---

### Task 1: Add posts data helpers

**Files:**
- Create: `src/utils/posts.ts`

- [ ] **Step 1: Read the existing supabase util to confirm the export shape**

Run: open `src/utils/supabase.ts` with the Read tool and note that it exports `supabase` (the client).

- [ ] **Step 2: Create `src/utils/posts.ts`**

```ts
import { supabase } from '@/utils/supabase';

export type Post = {
  id: string;
  user_id: string;
  image_url: string;
  caption: string | null;
  park_name: string;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
};

export type PostThumbnail = Pick<Post, 'id' | 'image_url' | 'created_at'>;

export type UpdatePostPatch = {
  park_name?: string;
  caption?: string | null;
  image_url?: string;
};

export async function listMyPosts(userId: string) {
  return supabase
    .from('posts')
    .select('id, image_url, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .returns<PostThumbnail[]>();
}

export async function getPost(id: string) {
  return supabase
    .from('posts')
    .select('*')
    .eq('id', id)
    .single<Post>();
}

export async function updatePost(id: string, patch: UpdatePostPatch) {
  return supabase.from('posts').update(patch).eq('id', id);
}

export async function deletePost(id: string, imagePath: string) {
  const { error: storageError } = await supabase.storage
    .from('post-images')
    .remove([imagePath]);

  if (storageError) {
    return { error: storageError };
  }

  return supabase.from('posts').delete().eq('id', id);
}

export function getPostImagePublicUrl(path: string) {
  return supabase.storage.from('post-images').getPublicUrl(path).data.publicUrl;
}
```

- [ ] **Step 3: Manual smoke test — typecheck**

Run: `npx tsc --noEmit`
Expected: No new errors related to `src/utils/posts.ts`.

- [ ] **Step 4: Commit**

```bash
git add src/utils/posts.ts
git commit -m "feat(posts): add data helpers for profile/detail screens"
```

---

### Task 2: Swap Settings tab for Profile tab (with stub screen)

**Files:**
- Modify: `src/components/app-tabs.tsx`
- Modify: `src/components/app-tabs.web.tsx`
- Create: `src/app/(app)/profile.tsx` (stub for routing only — built out in Task 3)

- [ ] **Step 1: Read the current tab files** (use Read tool)

Confirm:
- `app-tabs.tsx` uses `NativeTabs` with a `<NativeTabs.Trigger name="settings">` using `explore.png`.
- `app-tabs.web.tsx` uses `<TabTrigger name="settings" href="/settings">` with a `TabButton` label "Settings".

- [ ] **Step 2: Modify `src/components/app-tabs.tsx`**

Replace the `settings` trigger block with a `profile` trigger. Reuse `explore.png` as the icon for now (no profile-specific asset exists yet).

Find:
```tsx
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/explore.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
```

Replace with:
```tsx
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/explore.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
```

- [ ] **Step 3: Modify `src/components/app-tabs.web.tsx`**

Find:
```tsx
          <TabTrigger name="settings" href="/settings" asChild>
            <TabButton>Settings</TabButton>
          </TabTrigger>
```

Replace with:
```tsx
          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton>Profile</TabButton>
          </TabTrigger>
```

- [ ] **Step 4: Create `src/app/(app)/profile.tsx` as a routing stub**

```tsx
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

export default function ProfileScreen() {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedText type="subtitle">Profile</ThemedText>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
  },
});
```

- [ ] **Step 5: Manual smoke test — run the app**

Run: `npm run ios` (or `npm run android`, `npm run web` — whichever target you're testing).

Expected:
- After sign-in, the 3rd tab is "Profile" (icon + label), Settings tab is gone.
- Tapping the Profile tab shows a screen with the "Profile" subtitle text.
- `settings.tsx` still exists at `/settings` (you can verify by typing the URL on web or via a deep link). On native, it should still be reachable via push later — we won't navigate there yet.

If the native tab bar still shows a stray "settings" entry: open `src/app/(app)/_layout.tsx` and declare settings as a hidden tab, OR move `settings.tsx` to a sibling directory. As of writing, expo-router native tabs auto-hides non-trigger routes; flag and fix if not the case.

- [ ] **Step 6: Commit**

```bash
git add src/components/app-tabs.tsx src/components/app-tabs.web.tsx "src/app/(app)/profile.tsx"
git commit -m "feat(tabs): swap Settings tab for Profile tab with stub screen"
```

---

### Task 3: Build the Profile header (avatar, username, bio, post count, gear icon)

**Files:**
- Modify: `src/app/(app)/profile.tsx`

- [ ] **Step 1: Read `src/app/(app)/settings.tsx`**

Note the avatar/initials fallback pattern at lines 158–161 and 187–207 — we'll mirror it.

- [ ] **Step 2: Replace `src/app/(app)/profile.tsx` with the header implementation**

```tsx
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

    const { data: profileRow } = await supabase
      .from('profiles')
      .select('username, bio, avatar_url')
      .eq('id', session.user.id)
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
      .eq('user_id', session.user.id);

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
```

- [ ] **Step 3: Manual smoke test**

Run the app. On the Profile tab, expect:
- Loading spinner briefly, then the header.
- Avatar (or initial-letter fallback), post count = 0 or actual count, `@username` and bio underneath, `⚙` icon top-right.
- Tap `⚙` → settings screen opens. Use the system back gesture/button to return. If there's no back affordance, note it — we may need a small follow-up to add a chevron to settings.tsx, but this is out of v1 scope per spec.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(app)/profile.tsx"
git commit -m "feat(profile): render header with avatar, stats, bio, settings link"
```

---

### Task 4: Add the 3-column photo grid with refresh + focus refetch

**Files:**
- Modify: `src/app/(app)/profile.tsx`

- [ ] **Step 1: Add types and the grid query alongside the existing profile query**

Replace the entire `src/app/(app)/profile.tsx` with the version below. This consolidates the profile + posts loads into a single `loadAll` and renders everything through a `FlatList` so we can attach pull-to-refresh and a ListHeaderComponent.

```tsx
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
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

  const loadAll = useCallback(async () => {
    if (!session) return;
    setErrored(false);

    const { data: profileRow } = await supabase
      .from('profiles')
      .select('username, bio, avatar_url')
      .eq('id', session.user.id)
      .single();

    if (profileRow) {
      setProfile(profileRow);
      if (profileRow.avatar_url) {
        setAvatarUri(
          supabase.storage.from('avatars').getPublicUrl(profileRow.avatar_url).data.publicUrl,
        );
      } else {
        setAvatarUri(null);
      }
    }

    const { data: postRows, error } = await listMyPosts(session.user.id);
    if (error) {
      setErrored(true);
    } else {
      setPosts(postRows ?? []);
    }
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        await loadAll();
        if (!cancelled) setLoading(false);
      })();
      return () => {
        cancelled = true;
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
    </View>
  );

  const renderEmpty = () => {
    if (errored) {
      return (
        <View style={styles.emptyWrap}>
          <ThemedText themeColor="textSecondary">
            Couldn&apos;t load your posts. Pull to retry.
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
});
```

- [ ] **Step 2: Manual smoke test — empty state**

Run the app, navigate to Profile. With zero posts, expect the header followed by the empty-state text below it.

- [ ] **Step 3: Manual smoke test — populated state**

Switch to the Post tab, create a post with a photo + park name, return to the Profile tab. Expect a single thumbnail in the top-left of the grid, count = "1 post". Pull down to refresh — spinner appears and dismisses.

- [ ] **Step 4: Manual smoke test — tile press**

Tap the thumbnail. Expected: route navigates to `/post-detail/<id>`. The screen will currently 404 because we haven't built it yet — that's fine, we'll add it in Task 5.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(app)/profile.tsx"
git commit -m "feat(profile): add photo grid with pull-to-refresh and focus refetch"
```

---

### Task 5: Create post-detail screen (view mode only)

**Files:**
- Create: `src/app/(app)/post-detail/[id].tsx`

- [ ] **Step 1: Create the file**

```tsx
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { getPost, getPostImagePublicUrl, type Post } from '@/utils/posts';

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data, error } = await getPost(id);
      if (error || !data) {
        setNotFound(true);
      } else {
        setPost(data);
      }
      setLoading(false);
    })();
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
```

- [ ] **Step 2: Manual smoke test**

Run the app. On Profile, tap a tile. Expect:
- Detail screen opens with the full image, park name, caption (if any), and date.
- Top-left `‹` back arrow returns to the profile grid.
- Verifying a bad id: in a browser (`expo start --web`), visit `/post-detail/not-a-real-id`. Expected: "Post not found" with a "Go back" link.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(app)/post-detail"
git commit -m "feat(post-detail): add view mode with image, park name, caption, date"
```

---

### Task 6: Add ⋯ menu with Delete

**Files:**
- Modify: `src/app/(app)/post-detail/[id].tsx`

- [ ] **Step 1: Add imports and delete handler**

At the top of the file, extend the imports:

Find:
```tsx
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
```

Replace with:
```tsx
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
```

Find:
```tsx
import { getPost, getPostImagePublicUrl, type Post } from '@/utils/posts';
```

Replace with:
```tsx
import { deletePost, getPost, getPostImagePublicUrl, type Post } from '@/utils/posts';
```

- [ ] **Step 2: Add `deleting` state and handlers inside the component**

Inside `PostDetailScreen`, just after the existing `useState` hooks, add:

```tsx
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
```

- [ ] **Step 3: Add the `⋯` button to the header bar**

Find:
```tsx
        <View style={styles.headerBar}>
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Back">
            <ThemedText style={styles.headerIcon}>‹</ThemedText>
          </Pressable>
          <View style={styles.flex} />
        </View>
```

Replace with:
```tsx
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
```

- [ ] **Step 4: Manual smoke test**

Run the app. On a post-detail screen:
- Tap `⋯` → see action sheet with Cancel + Delete.
- Tap Delete → second confirm dialog → tap Delete again.
- Returns to the profile grid; the tile is gone.
- Open Supabase dashboard → `post-images` bucket → confirm the file at `{user_id}/{filename}` is deleted.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(app)/post-detail/[id].tsx"
git commit -m "feat(post-detail): add ⋯ menu with delete"
```

---

### Task 7: Add inline edit mode for park name + caption

**Files:**
- Modify: `src/app/(app)/post-detail/[id].tsx`

- [ ] **Step 1: Extend imports**

Find:
```tsx
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
```

Replace with:
```tsx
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
```

Find:
```tsx
import { deletePost, getPost, getPostImagePublicUrl, type Post } from '@/utils/posts';
```

Replace with:
```tsx
import {
  deletePost,
  getPost,
  getPostImagePublicUrl,
  updatePost,
  type Post,
} from '@/utils/posts';
```

Add the theme hook import:
```tsx
import { useTheme } from '@/hooks/use-theme';
```

- [ ] **Step 2: Add edit-mode state and handlers**

Inside `PostDetailScreen`, after the existing `useState` calls, add:

```tsx
  const theme = useTheme();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftParkName, setDraftParkName] = useState('');
  const [draftCaption, setDraftCaption] = useState('');
```

- [ ] **Step 3: Update `openMenu` to include Edit**

Find:
```tsx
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
```

Replace with:
```tsx
  const openMenu = () => {
    if (!post) return;
    Alert.alert('Post options', undefined, [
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
  };

  const handleSave = async () => {
    if (!post) return;
    const trimmedPark = draftParkName.trim();
    if (!trimmedPark) {
      Alert.alert('Park name is required.');
      return;
    }
    Keyboard.dismiss();
    setSaving(true);
    const { error } = await updatePost(post.id, {
      park_name: trimmedPark,
      caption: draftCaption.trim() || null,
    });
    setSaving(false);
    if (error) {
      Alert.alert('Save Error', error.message);
      return;
    }
    setPost({
      ...post,
      park_name: trimmedPark,
      caption: draftCaption.trim() || null,
    });
    setEditing(false);
  };
```

- [ ] **Step 4: Swap the body to render view or edit conditionally**

Find the JSX block starting at the `<ScrollView` and replace the entire return-body inside the SafeAreaView with the version below.

Replace:
```tsx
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
```

With:
```tsx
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
```

- [ ] **Step 5: Add the new styles**

In the `StyleSheet.create({...})` block, append:

```ts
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
```

- [ ] **Step 6: Manual smoke test**

Run the app:
- Detail → `⋯` → Edit → fields appear pre-filled.
- Change the park name and caption → tap Save → header returns to view mode, new values render.
- Edit again → Cancel → original values still shown.
- Edit → clear park name → Save → "Park name is required." alert; stay in edit mode.
- Return to grid → tile is unchanged (text edits don't affect the thumbnail).

- [ ] **Step 7: Commit**

```bash
git add "src/app/(app)/post-detail/[id].tsx"
git commit -m "feat(post-detail): inline edit for park name and caption"
```

---

### Task 8: Allow replacing the image in edit mode

**Files:**
- Modify: `src/app/(app)/post-detail/[id].tsx`

- [ ] **Step 1: Add imports**

Find:
```tsx
import { Image } from 'expo-image';
```

Replace with (the picker import is new):
```tsx
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
```

Bring in the `supabase` client (needed for uploads and old-object cleanup) and the `useAuth` hook. Add these two new import lines anywhere in the import block:

```tsx
import { useAuth } from '@/contexts/auth';
import { supabase } from '@/utils/supabase';
```

(Order them alongside the other `@/contexts/...` and `@/utils/...` imports — leave the existing `useTheme` and `posts` imports from Task 7 alone.)

- [ ] **Step 2: Add the local-image state and helpers**

Inside the component, after the other `useState` declarations, add:

```tsx
  const { session } = useAuth();
  const [newImageLocal, setNewImageLocal] = useState<string | null>(null);
```

Update `enterEdit` to clear any prior local pick:

Find:
```tsx
  const enterEdit = () => {
    if (!post) return;
    setDraftParkName(post.park_name);
    setDraftCaption(post.caption ?? '');
    setEditing(true);
  };
```

Replace with:
```tsx
  const enterEdit = () => {
    if (!post) return;
    setDraftParkName(post.park_name);
    setDraftCaption(post.caption ?? '');
    setNewImageLocal(null);
    setEditing(true);
  };
```

Update `cancelEdit` similarly:

Find:
```tsx
  const cancelEdit = () => {
    setEditing(false);
  };
```

Replace with:
```tsx
  const cancelEdit = () => {
    setEditing(false);
    setNewImageLocal(null);
  };
```

- [ ] **Step 3: Add the pickImage helper**

Add inside the component, near the other handlers:

```tsx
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
```

- [ ] **Step 4: Update `handleSave` to upload + swap + cleanup old image**

Find:
```tsx
  const handleSave = async () => {
    if (!post) return;
    const trimmedPark = draftParkName.trim();
    if (!trimmedPark) {
      Alert.alert('Park name is required.');
      return;
    }
    Keyboard.dismiss();
    setSaving(true);
    const { error } = await updatePost(post.id, {
      park_name: trimmedPark,
      caption: draftCaption.trim() || null,
    });
    setSaving(false);
    if (error) {
      Alert.alert('Save Error', error.message);
      return;
    }
    setPost({
      ...post,
      park_name: trimmedPark,
      caption: draftCaption.trim() || null,
    });
    setEditing(false);
  };
```

Replace with:
```tsx
  const handleSave = async () => {
    if (!post || !session) return;
    const trimmedPark = draftParkName.trim();
    if (!trimmedPark) {
      Alert.alert('Park name is required.');
      return;
    }
    Keyboard.dismiss();
    setSaving(true);

    let newImagePath: string | undefined;

    if (newImageLocal) {
      const ext = newImageLocal.split('.').pop() ?? 'jpg';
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
      caption: draftCaption.trim() || null,
      ...(newImagePath ? { image_url: newImagePath } : {}),
    });

    if (error) {
      setSaving(false);
      Alert.alert('Save Error', error.message);
      return;
    }

    if (newImagePath) {
      await supabase.storage.from('post-images').remove([post.image_url]);
    }

    setPost({
      ...post,
      park_name: trimmedPark,
      caption: draftCaption.trim() || null,
      image_url: newImagePath ?? post.image_url,
    });
    setNewImageLocal(null);
    setSaving(false);
    setEditing(false);
  };
```

- [ ] **Step 5: Make the image tappable in edit mode**

Find the `<Image>` block inside the `<ScrollView>` (the one rendered for both view and edit):

```tsx
            <Image
              source={{ uri: getPostImagePublicUrl(post.image_url) }}
              style={styles.image}
              contentFit="cover"
            />
```

Replace with:
```tsx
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
```

- [ ] **Step 6: Add the overlay styles**

In the `StyleSheet.create({...})` block, append:

```ts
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
```

- [ ] **Step 7: Manual smoke test**

Run the app:
- Detail → ⋯ → Edit → image now has a "Tap to replace" overlay.
- Tap the image, pick a new photo from the library, crop to 4:3.
- Image preview updates to the new pick.
- Tap Save → spinner → returns to view mode with the new image.
- Pop back to the profile grid → the thumbnail reflects the new image (allow a moment for cache).
- In Supabase dashboard → `post-images` bucket: the old file is gone, the new file exists at `{user_id}/{timestamp}.{ext}`.
- Edit again → tap image → Cancel the system picker → no overlay change; preview stays on current image.
- Edit again → pick a new image → tap Cancel → discard works, no upload happens.

- [ ] **Step 8: Commit**

```bash
git add "src/app/(app)/post-detail/[id].tsx"
git commit -m "feat(post-detail): allow replacing the image in edit mode"
```

---

## Final manual regression sweep

After Task 8, run through the spec's manual test plan end-to-end:

1. Sign in. Profile is the 3rd tab; Settings tab is gone. ✓
2. Gear icon → Settings opens; back to Profile. ✓
3. Empty profile renders the empty-state copy. ✓
4. Create a post on the Post tab → return to Profile → grid shows it. ✓
5. Pull-to-refresh works. ✓
6. Tap a tile → detail screen with full image + park name + caption + timestamp. ✓
7. ⋯ → Edit → change park name + caption → Save → values update. ✓
8. ⋯ → Edit → replace image → Save → grid thumbnail updates on return. ✓
9. ⋯ → Delete → confirm → grid tile is gone, storage object removed. ✓
10. Cancel in edit mode discards changes. ✓

If any step fails, file it as a follow-up rather than expanding the v1 scope.
