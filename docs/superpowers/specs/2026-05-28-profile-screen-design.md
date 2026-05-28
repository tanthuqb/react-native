# Profile Screen — Design Spec

**Date:** 2026-05-28
**Status:** Approved (pending user review of this doc)
**Scope:** v1, owner-only Instagram-style profile with photo grid + post detail/edit/delete

## Goal

Give the logged-in user a profile screen where they can see all their own posts as a 3-column photo grid (Instagram style), tap any photo to view it full-size, and edit or delete it from the detail view.

## Non-goals (v1)

- Public/other-user profile view — will land alongside the feed work.
- Likes/comments counts on the profile header.
- Sub-tabs within profile (e.g. "Posts" / "Saved" / "Tagged").
- Optimistic UI for delete or edit.
- Pagination — initial fetch returns all of the user's posts. A given user is not expected to have hundreds of posts in v1.

## Navigation changes

| Tab slot | Before          | After                            |
| -------- | --------------- | -------------------------------- |
| 1        | Home            | Home (unchanged)                 |
| 2        | Post            | Post (unchanged)                 |
| 3        | **Settings**    | **Profile**                      |

- `src/components/app-tabs.tsx`: replace the `name="settings"` trigger with `name="profile"`. Reuse the existing tab icon set; if no profile-specific asset exists yet, reuse `explore.png` as a placeholder.
- `src/app/(app)/settings.tsx` stays on disk and remains routable at `/settings`. It is reached by tapping a **gear icon** in the Profile header (`router.push('/settings')`). Expectation: routes inside `(app)/` that aren't declared as `<NativeTabs.Trigger>` are still routable but don't appear in the tab bar — verify on first run; if the tab bar shows a stray entry, declare settings as a hidden tab or move it to a sibling group.
- New screen: `src/app/(app)/post-detail/[id].tsx`. Named distinct from the `post.tsx` create-post tab to avoid route collisions.

## Screen — Profile (`src/app/(app)/profile.tsx`)

### Layout

Instagram-style:

```
┌──────────────────────────────────────┐
│                                  ⚙   │  ← gear icon → /settings
│                                      │
│   ◯           12          ─          │  ← avatar (80–96px) + post count
│  avatar      posts                   │
│                                      │
│   @username                          │
│   bio text wraps here…               │
│                                      │
├──────────────────────────────────────┤
│  ▣  ▣  ▣                             │  ← 3-column square grid, 1px gaps
│  ▣  ▣  ▣                             │
│  ▣  ▣  ▣                             │
└──────────────────────────────────────┘
```

- Header block contains: gear icon (top-right), avatar (left) + post count (right), then username + bio below.
- Avatar falls back to initials circle (same pattern as `settings.tsx:194-203`).
- Username displays as `@username`, or the email prefix if username is null (same fallback the profile insert trigger uses in `001_initial_schema.sql:81`).
- Bio: up to 4 lines, no truncation toggle in v1.

### Implementation

- Single `FlatList` with `numColumns={3}` and a `ListHeaderComponent` containing the profile block.
  - This avoids the "VirtualizedLists should never be nested inside plain ScrollViews" warning and gives free pull-to-refresh.
- Tile: `width = (screenWidth - 2 * gap) / 3`, square (`aspectRatio: 1`), 1px gap, `expo-image` with `contentFit="cover"`.
- Tile press: `router.push('/post-detail/' + id)`.
- Pull-to-refresh: `RefreshControl` wired to the same fetch used on mount.
- Refetch on focus: `useFocusEffect` re-runs the list query so deletes/edits made on the detail screen reflect on return.

### Empty state

Centered below the header: "No posts yet — tap **+** to share your first park." (No CTA button; the Post tab is already visible.)

### Loading state

`ActivityIndicator` centered in the screen on initial mount. Subsequent refetches use the `RefreshControl` spinner without blanking the grid.

### Error state

If the list query errors, render the header and a centered "Couldn't load your posts. Pull to retry." message in place of the grid.

## Screen — Post detail (`src/app/(app)/post-detail/[id].tsx`)

### View mode (default)

- Full image at `aspectRatio: 4/3` (matches the create-post preview).
- Park name (heading), caption (body), timestamp (small/secondary).
- Top-right `⋯` button. Tap opens an `Alert.alert` (both platforms for v1, no new dep) with buttons:
  - **Edit** → enters edit mode (in-place, no navigation).
  - **Delete** → confirmation alert. On confirm: delete storage object, then delete `posts` row, then `router.back()`.
  - **Cancel**.

### Edit mode (in-place)

Same screen, no route change. Replaces:

- Image → tappable image that re-opens `ImagePicker` (reuses the `pickImage` pattern from `post.tsx:36-47`).
- Park name → `TextInput`.
- Caption → multiline `TextInput`.
- Top-right `⋯` is replaced by **Cancel** (revert state, return to view mode) and **Save** (button at the bottom or in the header — see "Open questions").

Save flow:

1. If a new local image URI is set, upload to `post-images/{user_id}/{Date.now()}.{ext}` using the existing pattern in `post.tsx:54-72`, get its path.
2. Call `updatePost(id, { park_name, caption, image_url? })`.
3. If a new image was uploaded, **delete the old storage object** (`old.image_url`) — best-effort, ignore error so the user is never blocked.
4. Return to view mode with refreshed local state.

### Loading / error

- Initial fetch shows `ActivityIndicator`. If the row is missing (deleted from another device), render "Post not found" with a back button.
- Save errors: `Alert.alert('Save Error', message)`, stay in edit mode, keep the user's text.
- Delete errors: `Alert.alert('Delete Error', message)`, stay on screen.

## Data layer — `src/utils/posts.ts` (new)

Thin Supabase wrappers used by both screens. Each returns `{ data, error }` matching the supabase-js convention so call sites can branch without re-wrapping.

```ts
listMyPosts(userId: string)
  → select 'id, image_url, created_at' from posts where user_id = userId order by created_at desc

getPost(id: string)
  → select '*' from posts where id = id .single()

updatePost(id: string, patch: { park_name?: string; caption?: string | null; image_url?: string })
  → update posts set patch where id = id

deletePost(id: string, imagePath: string)
  → remove storage object from 'post-images' at imagePath, then delete posts row where id = id
```

Public URL resolution stays inline at call sites (it's a sync helper, no need to wrap):
`supabase.storage.from('post-images').getPublicUrl(path).data.publicUrl`.

## Files touched

**New:**
- `src/app/(app)/profile.tsx`
- `src/app/(app)/post-detail/[id].tsx`
- `src/utils/posts.ts`

**Modified:**
- `src/components/app-tabs.tsx` — swap settings trigger for profile trigger.
- `src/components/app-tabs.web.tsx` — same swap, web variant.

**Unchanged but reused:**
- `src/app/(app)/settings.tsx` — now reached via gear icon, no edits needed.
- `src/utils/supabase.ts`, `src/contexts/auth.tsx`, `src/hooks/use-theme.ts`, theme constants, themed components.

## RLS / security

Existing policies in `supabase/migrations/001_initial_schema.sql` already cover everything:
- `Posts are visible to everyone` (select)
- `Users can update their own posts` (update, scoped to `auth.uid() = user_id`)
- `Users can delete their own posts` (delete, same scope)
- Storage: `Users can update/delete their own post images` (scoped to first folder segment = `auth.uid()`)

No new migrations needed.

## Open questions (intentionally left to implementation)

- **Save button placement in edit mode**: header right vs. fixed bottom. Implementer's call based on what reads cleanly with the keyboard up.
- **Action sheet UX**: v1 uses `Alert.alert` on both platforms. iOS would feel nicer with `ActionSheetIOS` (built into React Native, no new dep) — revisit if it feels rough.

## Manual test plan

1. Sign in. Confirm Profile is the 3rd tab and Settings tab is gone.
2. Gear icon → Settings screen opens, back navigates to Profile.
3. With zero posts: empty state renders correctly.
4. Create a post via the Post tab → returning to Profile shows it in the grid (via focus refetch).
5. Pull-to-refresh the grid.
6. Tap a tile → detail screen with image, park name, caption, timestamp.
7. `⋯` → Edit → change park name + caption → Save → values update in view mode; back to grid still shows same thumbnail.
8. `⋯` → Edit → replace the image → Save → grid shows new thumbnail on return.
9. `⋯` → Delete → confirm → return to grid, tile is gone, old storage object is removed (verify in Supabase dashboard).
10. Cancel in edit mode discards changes.
