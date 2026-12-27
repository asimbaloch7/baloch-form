import type { SupabaseClient } from '@supabase/supabase-js';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key, VITE_TURNSTILE_SITE_KEY: siteKey } = import.meta.env;

// Missing configuration fails closed. There is no public/demo administrator.
export const configured = Boolean(url && key && siteKey);
export const turnstileSiteKey = siteKey || '';
export const backendUrl = configured ? `${url.replace(/\/$/, '')}/functions/v1/student-voice` : '';
export const anonymousKey = key || '';
export const adminStorageKey = 'student-voice-admin-auth';

let clientPromise: Promise<SupabaseClient> | null = null;
export async function getAdminClient(): Promise<SupabaseClient> {
  if (!configured) throw new Error('Live Supabase configuration is incomplete.');
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, key, { auth: {
      persistSession: true, detectSessionInUrl: false, storage: window.sessionStorage, storageKey: adminStorageKey,
    } }));
  return clientPromise;
}
