import { type SupabaseClient } from '@supabase/supabase-js';
import { getActiveSite, getClientForConfig, DEFAULT_SITE } from '../services/siteManager';

/**
 * Retourne dynamiquement le client Supabase correspondant au site actif sélectionné par le DG.
 */
export function getActiveSupabaseClient(): SupabaseClient {
  try {
    const activeSite = getActiveSite();
    if (activeSite && activeSite.supabaseUrl && activeSite.supabaseAnonKey) {
      return getClientForConfig(activeSite.supabaseUrl, activeSite.supabaseAnonKey);
    }
  } catch (e) {
    console.error("Erreur récupération client Supabase actif:", e);
  }
  return getClientForConfig(DEFAULT_SITE.supabaseUrl, DEFAULT_SITE.supabaseAnonKey);
}

/**
 * Proxy universel exportant 'supabase' :
 * Toute méthode ou propriété appelée dessus (from, channel, auth, rpc...) est
 * automatiquement redirigée vers le client Supabase du site actuellement sélectionné par le DG.
 */
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getActiveSupabaseClient();
    const value = (client as any)[prop];
    if (typeof value === 'function') {
      return value.bind(client);
    }
    return value;
  }
});
