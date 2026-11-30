export interface CampusConfig {
  id: string;
  nom: string;
  code: string;
  ville: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export const DEFAULT_CAMPUS: CampusConfig = {
  id: 'site_principal_bzv',
  nom: 'ISGI Brazzaville Poto-Poto',
  code: 'ISGI-BZV',
  ville: 'Brazzaville',
  supabaseUrl: 'https://vbdhmgrysrerlmgumafx.supabase.co',
  supabaseAnonKey: 'sb_publishable_sqJUSK-p5mF2Acy_bhxhAQ_nt_t6Fax'
};

const STORAGE_ACTIVE_CAMPUS = 'isgi_active_campus_config';
const STORAGE_KNOWN_CAMPUSES = 'isgi_known_campuses_list';

export function getActiveCampus(): CampusConfig {
  try {
    const saved = localStorage.getItem(STORAGE_ACTIVE_CAMPUS);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.supabaseUrl && parsed.supabaseAnonKey) {
        return parsed;
      }
    }
  } catch (e) {}
  return DEFAULT_CAMPUS;
}

export function setActiveCampus(campus: CampusConfig): void {
  localStorage.setItem(STORAGE_ACTIVE_CAMPUS, JSON.stringify(campus));
  const list = getKnownCampuses();
  if (!list.some(c => c.id === campus.id || c.code === campus.code)) {
    list.push(campus);
    localStorage.setItem(STORAGE_KNOWN_CAMPUSES, JSON.stringify(list));
  }
}

export function getKnownCampuses(): CampusConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KNOWN_CAMPUSES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (!parsed.some(c => c.id === DEFAULT_CAMPUS.id)) {
          parsed.unshift(DEFAULT_CAMPUS);
        }
        return parsed;
      }
    }
  } catch (e) {}
  return [DEFAULT_CAMPUS];
}
