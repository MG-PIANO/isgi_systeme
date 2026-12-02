import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getActiveCampus, getKnownCampuses, type CampusConfig } from '../db/campusConfig';
import { supabase } from '../db/supabaseClient';

export interface SiteEntry {
  id: string;
  nom: string;
  code: string;
  ville?: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  description?: string;
  dateCreation?: string;
}

export interface SiteFinancialSummary {
  site: SiteEntry;
  isOwnSite: boolean;
  online: boolean;
  error?: string;
  totalRevenus: number;
  totalDepenses: number;
  totalPaies: number;
  totalEmpruntsEnCours: number;
  soldeCaisse: number;
  nbEtudiants: number;
  nbPaiements: number;
  nbPersonnel: number;
  nbEnseignants: number;
  nbAdministratifs: number;
  fetchedAt: string;
}

export interface RemoteSiteFullData {
  etudiants: any[];
  paiements: any[];
  depenses: any[];
  paies: any[];
  emprunts: any[];
  personnel: any[];
  pointages: any[];
  rapports: any[];
  fetchedAt: string;
}

const STORAGE_KEY_SITES = 'isgi_comptable_multi_sites';
const SITES_CONFIG_ID = 'config_isgi_multi_sites';

const readOnlyClientCache = new Map<string, SupabaseClient>();

function normalizeUrl(url?: string): string {
  return (url || '').trim().replace(/\/+$/, '').toLowerCase();
}

export function isSameSite(a: Partial<SiteEntry>, b: Partial<SiteEntry>): boolean {
  const urlA = normalizeUrl(a.supabaseUrl);
  const urlB = normalizeUrl(b.supabaseUrl);
  if (urlA && urlB && urlA === urlB) return true;
  if (a.id && b.id && a.id === b.id) return true;
  return false;
}

function campusToSiteEntry(c: CampusConfig): SiteEntry {
  return {
    id: c.id,
    nom: c.nom,
    code: c.code,
    ville: c.ville,
    supabaseUrl: c.supabaseUrl,
    supabaseAnonKey: c.supabaseAnonKey
  };
}

function mergeUniqueSites(lists: SiteEntry[][], activeCampus: CampusConfig): SiteEntry[] {
  const result: SiteEntry[] = [campusToSiteEntry(activeCampus)];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || !item.supabaseUrl || !item.supabaseAnonKey) continue;
      if (!result.some(existing => isSameSite(existing, item))) {
        result.push({
          ...item,
          id: item.id || `site_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          code: item.code || 'ISGI-SITE',
          nom: item.nom || 'Site ISGI'
        });
      }
    }
  }
  return result;
}

export function getLocalSites(): SiteEntry[] {
  const activeCampus = getActiveCampus();
  const known = getKnownCampuses().map(campusToSiteEntry);
  let stored: SiteEntry[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SITES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) stored = parsed;
    }
  } catch {
    stored = [];
  }
  return mergeUniqueSites([stored, known], activeCampus);
}

export async function syncSitesFromSupabase(): Promise<SiteEntry[]> {
  const activeCampus = getActiveCampus();
  const localSites = getLocalSites();
  try {
    const { data, error } = await supabase
      .from('publications_academiques')
      .select('classe_id')
      .eq('id', SITES_CONFIG_ID)
      .maybeSingle();

    if (!error && data?.classe_id) {
      const remoteList = JSON.parse(data.classe_id);
      if (Array.isArray(remoteList)) {
        const merged = mergeUniqueSites([localSites, remoteList], activeCampus);
        localStorage.setItem(STORAGE_KEY_SITES, JSON.stringify(merged));
        return merged;
      }
    }
  } catch {
    // fallback to local list when offline
  }
  return localSites;
}

export async function saveSites(sites: SiteEntry[]): Promise<void> {
  const activeCampus = getActiveCampus();
  const merged = mergeUniqueSites([sites], activeCampus);
  localStorage.setItem(STORAGE_KEY_SITES, JSON.stringify(merged));
  window.dispatchEvent(new CustomEvent('isgi_multi_sites_updated'));

  try {
    await supabase.from('publications_academiques').upsert({
      id: SITES_CONFIG_ID,
      type: 'system_sites',
      classe_id: JSON.stringify(merged),
      annee_academique: 'SYSTEM',
      publie: true,
      publie_par: 'system',
      updated_at: new Date().toISOString()
    });
  } catch {
    // offline safe
  }
}

export async function addRemoteSite(
  input: Omit<SiteEntry, 'id' | 'dateCreation'>
): Promise<{ ok: boolean; sites: SiteEntry[]; error?: string }> {
  const current = getLocalSites();
  if (current.some(s => normalizeUrl(s.supabaseUrl) === normalizeUrl(input.supabaseUrl))) {
    return { ok: false, sites: current, error: 'Un site avec cette URL Supabase est déjà enregistré.' };
  }
  const newSite: SiteEntry = {
    ...input,
    id: `site_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    dateCreation: new Date().toISOString()
  };
  const next = [...current, newSite];
  await saveSites(next);
  return { ok: true, sites: next };
}

export async function updateRemoteSite(
  id: string,
  updates: Partial<SiteEntry>
): Promise<SiteEntry[]> {
  const next = getLocalSites().map(s => (s.id === id ? { ...s, ...updates } : s));
  await saveSites(next);
  return next;
}

export async function removeRemoteSite(id: string): Promise<{ ok: boolean; sites: SiteEntry[]; error?: string }> {
  const activeCampus = getActiveCampus();
  const current = getLocalSites();
  const target = current.find(s => s.id === id);
  if (target && isSameSite(target, activeCampus)) {
    return { ok: false, sites: current, error: 'Impossible de retirer votre propre site actif.' };
  }
  const next = current.filter(s => s.id !== id);
  await saveSites(next);
  return { ok: true, sites: next };
}

export function getReadOnlyClient(url: string, anonKey: string): SupabaseClient {
  const cleanUrl = url.trim();
  const cleanKey = anonKey.trim();
  const cacheKey = `${cleanUrl}::${cleanKey}`;
  if (!readOnlyClientCache.has(cacheKey)) {
    readOnlyClientCache.set(
      cacheKey,
      createClient(cleanUrl, cleanKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      })
    );
  }
  return readOnlyClientCache.get(cacheKey)!;
}

export async function testRemoteSiteConnection(
  url: string,
  anonKey: string
): Promise<{ ok: boolean; message: string }> {
  try {
    const client = createClient(url.trim(), anonKey.trim(), {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { error } = await client.from('etudiants').select('id', { count: 'exact', head: true });
    if (error) {
      const { error: err2 } = await client.from('classes').select('id', { count: 'exact', head: true });
      if (err2) {
        return { ok: false, message: `Erreur API Supabase : ${err2.message}` };
      }
    }
    return { ok: true, message: 'Connexion en lecture seule vérifiée avec succès.' };
  } catch (e: any) {
    return { ok: false, message: e?.message || 'Impossible de joindre le serveur Supabase.' };
  }
}

async function safeSelect<T = any>(
  queryPromise: PromiseLike<{ data: T[] | null; error: any }>
): Promise<T[]> {
  try {
    const { data, error } = await queryPromise;
    if (error || !Array.isArray(data)) return [];
    return data;
  } catch {
    return [];
  }
}

export async function fetchSiteSummary(
  site: SiteEntry,
  isOwnSite: boolean
): Promise<SiteFinancialSummary> {
  const fetchedAt = new Date().toISOString();
  try {
    const client = isOwnSite ? supabase : getReadOnlyClient(site.supabaseUrl, site.supabaseAnonKey);

    const [etudiantsRes, paiementsData, depensesData, paiesData, empruntsData, personnelData] =
      await Promise.all([
        client.from('etudiants').select('id', { count: 'exact', head: true }),
        safeSelect(client.from('paiements').select('montant, statut')),
        safeSelect(client.from('depenses').select('montant')),
        safeSelect(client.from('paies').select('montant_net')),
        safeSelect(client.from('emprunts').select('montant, statut')),
        safeSelect(client.from('personnel').select('id, type_personnel'))
      ]);

    const online = !etudiantsRes.error;
    const nbEtudiants = etudiantsRes.count ?? 0;

    const validPaiements = paiementsData.filter((p: any) => p.statut !== 'Échoué');
    const totalRevenus = validPaiements.reduce((sum: number, p: any) => sum + (Number(p.montant) || 0), 0);
    const totalDepenses = depensesData.reduce((sum: number, d: any) => sum + (Number(d.montant) || 0), 0);
    const totalPaies = paiesData.reduce((sum: number, p: any) => sum + (Number(p.montant_net) || 0), 0);
    const totalEmpruntsEnCours = empruntsData
      .filter((e: any) => e.statut === 'en_cours')
      .reduce((sum: number, e: any) => sum + (Number(e.montant) || 0), 0);

    const soldeCaisse = totalRevenus - totalDepenses - totalPaies;

    const nbPersonnel = personnelData.length;
    const nbEnseignants = personnelData.filter(
      (p: any) => String(p.type_personnel || '').toLowerCase() === 'enseignant'
    ).length;
    const nbAdministratifs = nbPersonnel - nbEnseignants;

    return {
      site,
      isOwnSite,
      online,
      error: etudiantsRes.error ? etudiantsRes.error.message : undefined,
      totalRevenus,
      totalDepenses,
      totalPaies,
      totalEmpruntsEnCours,
      soldeCaisse,
      nbEtudiants,
      nbPaiements: validPaiements.length,
      nbPersonnel,
      nbEnseignants,
      nbAdministratifs,
      fetchedAt
    };
  } catch (err: any) {
    return {
      site,
      isOwnSite,
      online: false,
      error: err?.message || 'Site inaccessible',
      totalRevenus: 0,
      totalDepenses: 0,
      totalPaies: 0,
      totalEmpruntsEnCours: 0,
      soldeCaisse: 0,
      nbEtudiants: 0,
      nbPaiements: 0,
      nbPersonnel: 0,
      nbEnseignants: 0,
      nbAdministratifs: 0,
      fetchedAt
    };
  }
}

export async function fetchAllSitesSummaries(
  sites: SiteEntry[],
  ownCampus: CampusConfig
): Promise<SiteFinancialSummary[]> {
  return Promise.all(
    sites.map(site => fetchSiteSummary(site, isSameSite(site, ownCampus)))
  );
}

export async function fetchRemoteSiteFullData(site: SiteEntry): Promise<RemoteSiteFullData> {
  const activeCampus = getActiveCampus();
  const client = isSameSite(site, activeCampus)
    ? supabase
    : getReadOnlyClient(site.supabaseUrl, site.supabaseAnonKey);

  const [
    etudiants,
    paiementsOrdered,
    depensesOrdered,
    paiesJoined,
    empruntsJoined,
    personnel,
    pointages,
    rapports
  ] = await Promise.all([
    safeSelect(client.from('etudiants').select('*').order('nom', { ascending: true })),
    client.from('paiements').select('*').order('created_at', { ascending: false }),
    client.from('depenses').select('*').order('date_depense', { ascending: false }),
    client.from('paies').select('*, personnel(nom, prenom, matricule, type_personnel)').order('date_paiement', { ascending: false }),
    client.from('emprunts').select('*, personnel(nom, prenom, matricule)').order('date_emprunt', { ascending: false }),
    safeSelect(client.from('personnel').select('*').order('nom', { ascending: true })),
    safeSelect(client.from('pointages_acces_personnel').select('*').order('date_jour', { ascending: false }).limit(200)),
    safeSelect(client.from('rapports_journaliers_personnel').select('*').order('date_jour', { ascending: false }).limit(200))
  ]);

  const paiements = !paiementsOrdered.error && Array.isArray(paiementsOrdered.data)
    ? paiementsOrdered.data
    : await safeSelect(client.from('paiements').select('*'));

  const depenses = !depensesOrdered.error && Array.isArray(depensesOrdered.data)
    ? depensesOrdered.data
    : await safeSelect(client.from('depenses').select('*'));

  const paies = !paiesJoined.error && Array.isArray(paiesJoined.data)
    ? paiesJoined.data
    : await safeSelect(client.from('paies').select('*'));

  const emprunts = !empruntsJoined.error && Array.isArray(empruntsJoined.data)
    ? empruntsJoined.data
    : await safeSelect(client.from('emprunts').select('*'));

  return {
    etudiants,
    paiements,
    depenses,
    paies,
    emprunts,
    personnel,
    pointages,
    rapports,
    fetchedAt: new Date().toISOString()
  };
}
