import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedPublic: SupabaseClient | null = null;

export function getPublicSupabase(): SupabaseClient | null {
  if (cachedPublic) return cachedPublic;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  cachedPublic = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedPublic;
}

export function getAdminSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
