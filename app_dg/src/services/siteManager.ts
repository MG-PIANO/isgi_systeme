import type { SiteConfig, MultiSiteStatItem } from '../types/site';
export type { SiteConfig, MultiSiteStatItem };
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const STORAGE_KEY_SITES = 'isgi_dg_multi_sites_list';
const STORAGE_KEY_ACTIVE_SITE = 'isgi_dg_active_site_id';

// Site par défaut configuré avec le Supabase initial
export const DEFAULT_SITE: SiteConfig = {
  id: 'site_principal_bzv',
  nom: 'ISGI Brazzaville Poto-Poto',
  code: 'ISGI-BZV-01',
  ville: 'Brazzaville',
  supabaseUrl: 'https://vbdhmgrysrerlmgumafx.supabase.co',
  supabaseAnonKey: 'sb_publishable_sqJUSK-p5mF2Acy_bhxhAQ_nt_t6Fax',
  isDefault: true,
  actif: true,
  dateCreation: '2026-01-01T00:00:00.000Z',
  description: 'Campus principal et siège historique de l\'ISGI à Brazzaville (Poto-Poto).'
};

// Cache en mémoire des instances de clients Supabase
const clientCache = new Map<string, SupabaseClient>();

export function getClientForConfig(url: string, key: string): SupabaseClient {
  const cacheKey = `${url}::${key}`;
  if (!clientCache.has(cacheKey)) {
    clientCache.set(cacheKey, createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    }));
  }
  return clientCache.get(cacheKey)!;
}

export function getAllSites(): SiteConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SITES);
    if (!raw) {
      // Initialisation avec le site par défaut
      const initial = [DEFAULT_SITE];
      localStorage.setItem(STORAGE_KEY_SITES, JSON.stringify(initial));
      return initial;
    }
    const parsed: SiteConfig[] = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [DEFAULT_SITE];
    }
    return parsed;
  } catch (e) {
    console.error('Erreur lecture sites:', e);
    return [DEFAULT_SITE];
  }
}

export function saveSites(sites: SiteConfig[]): void {
  localStorage.setItem(STORAGE_KEY_SITES, JSON.stringify(sites));
  notifySiteChange();
}

export function addSite(site: Omit<SiteConfig, 'id' | 'dateCreation'>): SiteConfig {
  const sites = getAllSites();
  const newSite: SiteConfig = {
    ...site,
    id: `site_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    dateCreation: new Date().toISOString()
  };
  sites.push(newSite);
  saveSites(sites);
  return newSite;
}

export function updateSite(id: string, updates: Partial<SiteConfig>): void {
  const sites = getAllSites().map(s => {
    if (s.id === id) {
      return { ...s, ...updates };
    }
    // Si on définit ce site par défaut, retirer le défaut des autres
    if (updates.isDefault && s.id !== id) {
      return { ...s, isDefault: false };
    }
    return s;
  });
  saveSites(sites);
}

export function deleteSite(id: string): boolean {
  const sites = getAllSites();
  if (sites.length <= 1) {
    alert("Impossible de supprimer le seul campus restant.");
    return false;
  }
  const filtered = sites.filter(s => s.id !== id);
  saveSites(filtered);

  // Si on a supprimé le site actif, basculer sur le premier site disponible
  const activeId = getActiveSiteId();
  if (activeId === id) {
    setActiveSiteId(filtered[0].id);
  }
  return true;
}

export function getActiveSiteId(): string {
  const saved = localStorage.getItem(STORAGE_KEY_ACTIVE_SITE);
  if (saved) return saved;
  const sites = getAllSites();
  const defaultSite = sites.find(s => s.isDefault) || sites[0] || DEFAULT_SITE;
  return defaultSite.id;
}

export function setActiveSiteId(id: string): void {
  localStorage.setItem(STORAGE_KEY_ACTIVE_SITE, id);
  notifySiteChange();
}

export function getActiveSite(): SiteConfig {
  const activeId = getActiveSiteId();
  const sites = getAllSites();
  const found = sites.find(s => s.id === activeId);
  return found || sites[0] || DEFAULT_SITE;
}

export async function testSiteConnection(url: string, anonKey: string): Promise<{ ok: boolean; message: string }> {
  try {
    const tempClient = createClient(url, anonKey, { auth: { persistSession: false } });
    // Requête HEAD / ping rapide sur la table classes ou etudiants
    const { error } = await tempClient.from('classes').select('count', { count: 'exact', head: true });
    if (error) {
      // Tester avec etudiants
      const { error: err2 } = await tempClient.from('etudiants').select('count', { count: 'exact', head: true });
      if (err2) {
        return { ok: false, message: `Erreur API: ${err2.message}` };
      }
    }
    return { ok: true, message: 'Connexion établie avec succès ! La base de données répond correctement.' };
  } catch (e: any) {
    return { ok: false, message: e.message || 'Impossible de joindre le serveur Supabase' };
  }
}

// Système d'événements pour réactivité
const listeners: Array<() => void> = [];

export function subscribeToSiteChanges(callback: () => void): () => void {
  listeners.push(callback);
  return () => {
    const idx = listeners.indexOf(callback);
    if (idx !== -1) listeners.splice(idx, 1);
  };
}

function notifySiteChange() {
  window.dispatchEvent(new CustomEvent('isgi-site-changed', { detail: { activeSiteId: getActiveSiteId() } }));
  listeners.forEach(cb => {
    try { cb(); } catch (e) { console.error(e); }
  });
}
