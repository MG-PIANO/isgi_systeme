import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getActiveCampus, DEFAULT_CAMPUS } from './campusConfig';

const clientCache = new Map<string, SupabaseClient>();

export function getSupabaseClient(): SupabaseClient {
  const campus = getActiveCampus() || DEFAULT_CAMPUS;
  const key = `${campus.supabaseUrl}::${campus.supabaseAnonKey}`;
  if (!clientCache.has(key)) {
    clientCache.set(
      key,
      createClient(campus.supabaseUrl, campus.supabaseAnonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: true
        }
      })
    );
  }
  return clientCache.get(key)!;
}

export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getSupabaseClient();
    const val = (client as any)[prop];
    if (typeof val === 'function') {
      return val.bind(client);
    }
    return val;
  }
});
