import { useState, useEffect, useCallback } from 'react';
import { db } from '../db/db';
import { supabase } from '../db/supabaseClient';

export interface Deduction {
  id: string;
  nom: string;
  type: 'pourcentage' | 'fixe';
  valeur: number;
}

export interface Tarifs {
  inscriptions: {
    nouvelle: number;
    reinscription: number;
    carteEtudiant: number;
    polo?: number;
    assurance?: number;
  };
  mensualites: Record<string, number>;
  cycleLocal: {
    gestion: Record<string, number>;
    gestionFrais: {
      s1_examen: number;
      s1_tp: number;
      s2_examen: number;
      s2_stage: number;
      s2_tp: number;
    };
    industrie: Record<string, number>;
    industrieFrais: {
      s1_tp: number;
      s1_examen: number;
      s2_tp: number;
      s2_examen: number;
      s2_stage: number;
    };
  };
  cycleInternational: {
    france: number;
    londres: Record<string, number>;
  };
  coursDuSoir: Record<string, number>;
  boursier: Record<string, number>;
}

export interface AppSettings {
  anneeAcademique: string;
  nomEcole: string;
  sigle: string;
  nomComptable: string;
  nomDG: string;
  tarifs: Tarifs;
  fraisScolarite?: Record<string, number>; // Legacy
  categoriesDepenses: string[];
  deductions: Deduction[];
}

export const DEFAULT_SETTINGS: AppSettings = {
  anneeAcademique: '2026-2027',
  nomEcole: "Institut Supérieur de Gestion et d'Ingénierie",
  sigle: 'ISGI',
  nomComptable: 'Le Comptable',
  nomDG: 'Le Directeur Général',
  tarifs: {
    inscriptions: {
      nouvelle: 25000,
      reinscription: 20000,
      carteEtudiant: 5000,
      polo: 10000,
      assurance: 5000
    },
    mensualites: {
      'Licence 1': 25000,
      'Licence 2': 30000,
      'Licence 3': 35000
    },
    cycleLocal: {
      gestion: {
        'Licence 1': 250000,
        'Licence 2': 300000,
        'Licence 3': 350000
      },
      gestionFrais: {
        s1_examen: 10000,
        s1_tp: 15000,
        s2_examen: 10000,
        s2_stage: 35000,
        s2_tp: 15000
      },
      industrie: {
        'Licence 1': 350000,
        'Licence 2': 400000,
        'Licence 3': 450000
      },
      industrieFrais: {
        s1_tp: 25000,
        s1_examen: 10000,
        s2_tp: 25000,
        s2_examen: 10000,
        s2_stage: 35000
      }
    },
    cycleInternational: {
      france: 2300000,
      londres: {
        'Cycle 1': 800000,
        'Cycle 2': 1000000
      }
    },
    coursDuSoir: {
      'Licence 1': 300000,
      'Licence 2': 350000,
      'Licence 3': 400000
    },
    boursier: {
      'Licence 1': 150000,
      'Licence 2': 150000,
      'Licence 3': 150000
    }
  },
  categoriesDepenses: [
    'Électricité et Eau',
    'Loyer',
    'Achats et Fournitures',
    'Salaires Personnel',
    'Salaires Professeurs',
    'Entretien et Réparations',
    'Marketing et Publicité',
    'Frais Bancaires',
    'Internet et Communications',
    'Transport et Déplacements'
  ],
  deductions: [
    { id: '1', nom: 'IRPP', type: 'pourcentage', valeur: 5 },
    { id: '2', nom: 'CNSS', type: 'pourcentage', valeur: 2.5 }
  ]
};

const SETTINGS_KEY = 'isgi_settings';
const SETTINGS_UPDATED_AT_KEY = 'isgi_settings_updated_at';
const SETTINGS_EVENT = 'isgi_settings_updated';
export const CONFIG_SETTINGS_ID = 'config_isgi_settings';

export function mergeSettings(parsed: any): AppSettings {
  if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS;
  const parsedTarifs = parsed.tarifs || {};
  const parsedCycleLocal = parsedTarifs.cycleLocal || {};
  const parsedCycleIntl = parsedTarifs.cycleInternational || {};

  return {
    ...DEFAULT_SETTINGS,
    ...parsed,
    categoriesDepenses: Array.isArray(parsed.categoriesDepenses)
      ? parsed.categoriesDepenses
      : DEFAULT_SETTINGS.categoriesDepenses,
    deductions: Array.isArray(parsed.deductions)
      ? parsed.deductions
      : DEFAULT_SETTINGS.deductions,
    tarifs: {
      ...DEFAULT_SETTINGS.tarifs,
      ...parsedTarifs,
      inscriptions: {
        ...DEFAULT_SETTINGS.tarifs.inscriptions,
        ...(parsedTarifs.inscriptions || {})
      },
      mensualites: {
        ...DEFAULT_SETTINGS.tarifs.mensualites,
        ...(parsedTarifs.mensualites || {})
      },
      cycleLocal: {
        ...DEFAULT_SETTINGS.tarifs.cycleLocal,
        ...parsedCycleLocal,
        gestion: {
          ...DEFAULT_SETTINGS.tarifs.cycleLocal.gestion,
          ...(parsedCycleLocal.gestion || {})
        },
        gestionFrais: {
          ...DEFAULT_SETTINGS.tarifs.cycleLocal.gestionFrais,
          ...(parsedCycleLocal.gestionFrais || {})
        },
        industrie: {
          ...DEFAULT_SETTINGS.tarifs.cycleLocal.industrie,
          ...(parsedCycleLocal.industrie || {})
        },
        industrieFrais: {
          ...DEFAULT_SETTINGS.tarifs.cycleLocal.industrieFrais,
          ...(parsedCycleLocal.industrieFrais || {})
        }
      },
      cycleInternational: {
        ...DEFAULT_SETTINGS.tarifs.cycleInternational,
        ...parsedCycleIntl,
        londres: {
          ...DEFAULT_SETTINGS.tarifs.cycleInternational.londres,
          ...(parsedCycleIntl.londres || {})
        }
      },
      coursDuSoir: {
        ...DEFAULT_SETTINGS.tarifs.coursDuSoir,
        ...(parsedTarifs.coursDuSoir || {})
      },
      boursier: {
        ...DEFAULT_SETTINGS.tarifs.boursier,
        ...(parsedTarifs.boursier || {})
      }
    }
  };
}

export function loadSettingsFromStorage(): AppSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) {
      return mergeSettings(JSON.parse(saved));
    }
  } catch {}
  return DEFAULT_SETTINGS;
}

let pushTimer: ReturnType<typeof setTimeout> | null = null;

async function pushSettingsToSupabase(next: AppSettings, nowIso: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('publications_academiques').upsert({
      id: CONFIG_SETTINGS_ID,
      type: 'system_settings',
      classe_id: JSON.stringify(next),
      annee_academique: next.anneeAcademique || '2026-2027',
      publie: false,
      publie_par: 'Comptabilite',
      updated_at: nowIso
    }, { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

export async function syncSettingsFromSupabase(): Promise<AppSettings | null> {
  try {
    const { data, error } = await supabase
      .from('publications_academiques')
      .select('classe_id, updated_at')
      .eq('id', CONFIG_SETTINGS_ID)
      .maybeSingle();

    if (error || !data?.classe_id) return null;

    let parsed: any = null;
    try {
      parsed = JSON.parse(data.classe_id);
    } catch {
      return null;
    }
    if (!parsed || !parsed.tarifs) return null;

    const merged = mergeSettings(parsed);
    const remoteTs = data.updated_at || '';
    const localStr = localStorage.getItem(SETTINGS_KEY);
    const localTs = localStorage.getItem(SETTINGS_UPDATED_AT_KEY) || '';
    const remoteMs = remoteTs ? new Date(remoteTs).getTime() : 0;
    const localMs = localTs ? new Date(localTs).getTime() : 0;

    if (!localStr || !localTs || remoteMs >= localMs) {
      const effectiveTs = remoteTs || new Date().toISOString();
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
        localStorage.setItem(SETTINGS_UPDATED_AT_KEY, effectiveTs);
      } catch {}
      db.app_settings.put({ key: SETTINGS_KEY, value: merged, updated_at: effectiveTs }).catch(() => {});
      window.dispatchEvent(new Event(SETTINGS_EVENT));
    }

    return merged;
  } catch {
    return null;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettingsFromStorage());

  useEffect(() => {
    const onUpdate = () => {
      setSettings(loadSettingsFromStorage());
    };
    window.addEventListener(SETTINGS_EVENT, onUpdate);

    // 1. Hydratation locale depuis IndexedDB (Dexie) si plus récent
    (async () => {
      try {
        const stored = await db.app_settings.get(SETTINGS_KEY);
        if (stored && stored.value) {
          const localStr = localStorage.getItem(SETTINGS_KEY);
          const localTs = localStorage.getItem(SETTINGS_UPDATED_AT_KEY) || '';
          const storedMs = stored.updated_at ? new Date(stored.updated_at).getTime() : 0;
          const localMs = localTs ? new Date(localTs).getTime() : 0;
          if (!localStr || !localTs || storedMs > localMs) {
            const merged = mergeSettings(stored.value);
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
            localStorage.setItem(SETTINGS_UPDATED_AT_KEY, stored.updated_at || new Date().toISOString());
            setSettings(merged);
            window.dispatchEvent(new Event(SETTINGS_EVENT));
          }
        }
      } catch {}

      // 2. Synchronisation depuis Supabase pour recevoir les tarifs partagés
      await syncSettingsFromSupabase();
    })();

    return () => {
      window.removeEventListener(SETTINGS_EVENT, onUpdate);
    };
  }, []);

  const updateSettings = useCallback((newSettings: Partial<AppSettings>, immediatePush: boolean = false) => {
    const current = loadSettingsFromStorage();
    const next = mergeSettings({ ...current, ...newSettings });
    const nowIso = new Date().toISOString();
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      localStorage.setItem(SETTINGS_UPDATED_AT_KEY, nowIso);
    } catch {}
    db.app_settings.put({ key: SETTINGS_KEY, value: next, updated_at: nowIso }).catch(() => {});
    setSettings(next);
    window.dispatchEvent(new Event(SETTINGS_EVENT));

    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }
    if (immediatePush) {
      pushSettingsToSupabase(next, nowIso);
    } else {
      pushTimer = setTimeout(() => {
        pushSettingsToSupabase(next, nowIso);
      }, 400);
    }
  }, []);

  return { settings, updateSettings, DEFAULT_SETTINGS };
}
