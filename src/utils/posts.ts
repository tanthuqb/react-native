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

export function listMyPosts(userId: string) {
  return supabase
    .from('posts')
    .select('id, image_url, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .returns<PostThumbnail[]>();
}

export function getPost(id: string) {
  return supabase
    .from('posts')
    .select('*')
    .eq('id', id)
    .single<Post>();
}

export function updatePost(id: string, patch: UpdatePostPatch) {
  return supabase.from('posts').update(patch).eq('id', id);
}

export async function deletePost(id: string, imagePath: string) {
  const { error: dbError } = await supabase.from('posts').delete().eq('id', id);
  if (dbError) return { error: dbError };
  await supabase.storage.from('post-images').remove([imagePath]);
  return { error: null };
}

export function getPostImagePublicUrl(path: string) {
  return supabase.storage.from('post-images').getPublicUrl(path).data.publicUrl;
}
