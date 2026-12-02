import { supabase } from '../db/supabaseClient';

export type ComptableLevel = 'principal' | 'secondaire';
export type ComptableRoleCode = 'comptable_principal' | 'comptable_secondaire';

const ROLES_CONFIG_ID = 'config_isgi_comptable_roles';
const STORAGE_KEY_ROLES = 'isgi_comptable_roles_map';

function readCachedRolesMap(): Record<string, ComptableRoleCode> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ROLES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function writeCachedRolesMap(map: Record<string, ComptableRoleCode>): void {
  try {
    localStorage.setItem(STORAGE_KEY_ROLES, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export async function fetchComptableRolesMap(): Promise<Record<string, ComptableRoleCode>> {
  const cached = readCachedRolesMap();
  try {
    const { data, error } = await supabase
      .from('publications_academiques')
      .select('classe_id')
      .eq('id', ROLES_CONFIG_ID)
      .maybeSingle();

    if (!error && data?.classe_id) {
      const parsed = JSON.parse(data.classe_id);
      if (parsed && typeof parsed === 'object') {
        const merged: Record<string, ComptableRoleCode> = { ...cached, ...parsed };
        writeCachedRolesMap(merged);
        return merged;
      }
    }
  } catch {
    // fallback to local cache when offline
  }
  return cached;
}

export async function saveComptableRoleOverride(
  userId: string,
  email: string,
  targetRole: ComptableRoleCode
): Promise<{ ok: boolean; error?: string }> {
  const cleanEmail = (email || '').trim().toLowerCase();

  // 1. Tenter la mise à jour directe dans la table utilisateurs (peut être refusée si contrainte CHECK non migrée)
  if (userId) {
    try {
      await supabase.from('utilisateurs').update({ role: targetRole }).eq('id', userId);
    } catch {
      // ignoré silencieusement : le dictionnaire cloud garantit la persistance
    }
  }

  // 2. Toujours enregistrer dans publications_academiques (config_isgi_comptable_roles) + cache local
  try {
    const currentMap = await fetchComptableRolesMap();
    const updatedMap: Record<string, ComptableRoleCode> = { ...currentMap };
    if (userId) updatedMap[userId] = targetRole;
    if (cleanEmail) updatedMap[cleanEmail] = targetRole;

    writeCachedRolesMap(updatedMap);

    const { error } = await supabase.from('publications_academiques').upsert({
      id: ROLES_CONFIG_ID,
      type: 'system_roles',
      classe_id: JSON.stringify(updatedMap),
      annee_academique: 'SYSTEM',
      publie: true,
      publie_par: 'system',
      updated_at: new Date().toISOString()
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Erreur lors de la sauvegarde du rôle.' };
  }
}

export function resolveComptableLevel(
  profileRole?: string,
  userId?: string,
  email?: string,
  metadataRole?: string,
  rolesMap?: Record<string, string>
): ComptableLevel {
  const normProfile = (profileRole || '').trim().toLowerCase();
  if (
    normProfile === 'comptable_principal' ||
    normProfile === 'admin' ||
    normProfile === 'admin_principal' ||
    normProfile === 'gestionnaire_principal'
  ) {
    return 'principal';
  }
  if (normProfile === 'comptable_secondaire') {
    return 'secondaire';
  }

  const effectiveMap = rolesMap || readCachedRolesMap();
  const cleanEmail = (email || '').trim().toLowerCase();
  const mapRole = (userId && effectiveMap[userId]) || (cleanEmail && effectiveMap[cleanEmail]) || '';
  const normMapRole = mapRole.trim().toLowerCase();

  if (normMapRole === 'comptable_principal') return 'principal';
  if (normMapRole === 'comptable_secondaire') return 'secondaire';

  const normMeta = (metadataRole || '').trim().toLowerCase();
  if (normMeta === 'comptable_principal') return 'principal';

  return 'secondaire';
}

export function getComptableRoleLabel(level: ComptableLevel): string {
  return level === 'principal' ? 'Comptable Principal' : 'Comptable Secondaire';
}
