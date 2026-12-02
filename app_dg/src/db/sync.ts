import { db, type Etudiant } from './db';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from './supabaseClient';
import { syncSettingsFromSupabase } from '../hooks/useSettings';

export interface SyncResult {
  ok: boolean;
  etudiantsCount?: number;
  error?: string;
}

export async function syncData(forcePull: boolean = false): Promise<SyncResult> {
  try {
    // 0. Purger localement toute fiche de démonstration MAT-2026* (@example.com)
    const allLocalEtuds = await db.etudiants.toArray();
    const demoIds = allLocalEtuds
      .filter((e: any) => e.id && String(e.matricule || '').startsWith('MAT-') && String(e.email || '').endsWith('@example.com'))
      .map((e: any) => e.id as string);
    if (demoIds.length > 0) {
      await db.etudiants.bulkDelete(demoIds);
    }

    // 1. PUSH: Get all local changes where is_synced = 0
    const pendingEtudiants = await db.etudiants.where('is_synced').equals(0).toArray();
    const pendingPaiements = await db.paiements.where('is_synced').equals(0).toArray();

    if (pendingEtudiants.length > 0) {
      let toPush = pendingEtudiants.map(({ is_synced, deleted_at, ...rest }: any) => {
        if (rest.id && rest.id.toString().length !== 36) {
          rest.id = uuidv4();
        }
        return rest;
      });
      
      toPush = toPush.filter((student: any, index: number, self: any[]) => 
        index === self.findIndex((s) => s.matricule === student.matricule)
      );

      // Ne pas écraser une fiche plus récente déjà présente sur Supabase
      const { data: remoteMeta, error: remoteMetaErr } = await supabase
        .from('etudiants')
        .select('id, matricule, last_modified_at');
      if (remoteMetaErr) {
        return { ok: false, error: remoteMetaErr.message || 'Serveur Supabase inaccessible' };
      }

      const remoteByMatricule = new Map<string, any>();
      const remoteById = new Map<string, any>();
      if (Array.isArray(remoteMeta)) {
        for (const rm of remoteMeta) {
          if (rm.matricule) remoteByMatricule.set(rm.matricule, rm);
          if (rm.id) remoteById.set(rm.id, rm);
        }
      }

      const stalePendingIds: string[] = [];
      const filteredToPush = toPush.filter((student: any) => {
        if (String(student.matricule || '').startsWith('MAT-') && String(student.email || '').endsWith('@example.com')) {
          return false;
        }
        const remote = remoteById.get(student.id) || remoteByMatricule.get(student.matricule);
        if (!remote || !remote.last_modified_at) return true;
        const localTs = student.last_modified_at ? new Date(student.last_modified_at).getTime() : 0;
        const remoteTs = new Date(remote.last_modified_at).getTime();
        if (localTs > remoteTs) return true;
        if (student.id) stalePendingIds.push(student.id);
        return false;
      });

      for (const sid of stalePendingIds) {
        await db.etudiants.update(sid, { is_synced: 1 });
      }

      if (filteredToPush.length > 0) {
        const { error } = await supabase.from('etudiants').upsert(filteredToPush, { onConflict: 'matricule' });
        if (!error) {
          const pushedIds = new Set(filteredToPush.map((s: any) => s.id));
          for (const e of pendingEtudiants) {
            if (e.id && pushedIds.has(e.id)) await db.etudiants.update(e.id, { is_synced: 1 });
          }
        } else {
          console.error("Error pushing etudiants to Supabase:", error);
        }
      }
    }

    if (pendingPaiements.length > 0) {
      const { data: remotePIds } = await supabase.from('paiements').select('id');
      const existingPSet = new Set(Array.isArray(remotePIds) ? remotePIds.map((r: any) => r.id) : []);
      const alreadySyncedPIds: string[] = [];
      const toPushP: any[] = [];

      for (const item of pendingPaiements) {
        const { is_synced, deleted_at, ...rest }: any = item;
        if (rest.id && existingPSet.has(rest.id)) {
          alreadySyncedPIds.push(rest.id);
          continue;
        }
        if (rest.montant) {
          rest.montant = Math.round(Number(rest.montant));
        }
        if (rest.id && rest.id.toString().length !== 36) {
          rest.id = uuidv4();
        }
        toPushP.push(rest);
      }

      for (const pid of alreadySyncedPIds) {
        await db.paiements.update(pid, { is_synced: 1 });
      }

      if (toPushP.length > 0) {
        const { error } = await supabase.from('paiements').upsert(toPushP);
        if (!error) {
          for (const p of toPushP) {
            if (p.id) await db.paiements.update(p.id, { is_synced: 1 });
          }
        } else {
          console.error("Error pushing paiements to Supabase:", error);
        }
      }
    }

    // 2. PULL: Get latest changes from server
    let lastPaiementSyncTime = '2000-01-01T00:00:00.000Z';
    if (!forcePull) {
      const lastPaiement = await db.paiements.orderBy('last_modified_at').last();
      if (lastPaiement?.last_modified_at) lastPaiementSyncTime = lastPaiement.last_modified_at;
    }

    if (forcePull) {
      await db.etudiants.where('is_synced').equals(1).delete();
      await db.paiements.where('is_synced').equals(1).delete();
    }

    // Pull Etudiants (complet pour synchroniser les corrections et purger les suppressions)
    const { data: etudiantsData, error: etudiantsError } = await supabase
      .from('etudiants')
      .select('*');

    if (etudiantsError || !Array.isArray(etudiantsData)) {
      return { ok: false, error: etudiantsError?.message || 'Erreur lors de la récupération des étudiants' };
    }

    const remoteIds = new Set(etudiantsData.map((e: any) => e.id));
    const localEtuds = await db.etudiants.toArray();
    const staleIds = localEtuds
      .filter((e: any) => e.id && !remoteIds.has(e.id) && e.is_synced !== 0)
      .map((e: any) => e.id as string);
    if (staleIds.length > 0) {
      await db.etudiants.bulkDelete(staleIds);
    }
    if (etudiantsData.length > 0) {
      await db.etudiants.bulkPut(etudiantsData.map((e: any) => ({ ...e, is_synced: 1 })));
    }

    // Pull Paiements
    const { data: paiementsData, error: paiementsError } = forcePull
      ? await supabase.from('paiements').select('*')
      : await supabase.from('paiements').select('*').gt('last_modified_at', lastPaiementSyncTime);

    if (paiementsData && !paiementsError) {
      for (const p of paiementsData) {
        await db.paiements.put({ ...p, is_synced: 1 });
      }
    }

    // 3. PULL ACADÉMIQUE & MESSENGER (Pour consultation synchronisée avec le DAC)
    try {
      const { data: classesData } = await supabase.from('classes').select('*');
      if (classesData && classesData.length > 0) await db.classes.bulkPut(classesData);
    } catch {}

    try {
      const { data: matieresData } = await supabase.from('matieres').select('*');
      if (matieresData && matieresData.length > 0) await db.matieres.bulkPut(matieresData);
    } catch {}

    try {
      const { data: personnelData } = await supabase.from('personnel').select('*');
      if (personnelData && personnelData.length > 0) await db.personnel.bulkPut(personnelData);
    } catch {}

    try {
      const { data: sallesData } = await supabase.from('salles').select('*');
      if (sallesData && sallesData.length > 0) await db.salles.bulkPut(sallesData);
    } catch {}

    try {
      const { data: calData } = await supabase.from('calendriers_academiques').select('*');
      if (calData && calData.length > 0) await db.calendriers_academiques.bulkPut(calData);
    } catch {}

    try {
      const { data: edtData } = await supabase.from('emplois_du_temps').select('*');
      if (edtData && edtData.length > 0) await db.emplois_du_temps.bulkPut(edtData);
    } catch {}

    try {
      await syncSettingsFromSupabase();
      const { data: pubData } = await supabase.from('publications_academiques').select('*');
      if (pubData && pubData.length > 0) {
        const academicPubs = pubData.filter((p: any) => !String(p.id || '').startsWith('config_isgi_'));
        if (academicPubs.length > 0) await db.publications_academiques.bulkPut(academicPubs);
      }
    } catch {}

    try {
      const { data: convData } = await supabase.from('conversations').select('*');
      if (convData && convData.length > 0) await db.conversations.bulkPut(convData);
    } catch {}

    try {
      const { data: partData } = await supabase.from('conversation_participants').select('*');
      if (partData && partData.length > 0) await db.conversation_participants.bulkPut(partData);
    } catch {}

    try {
      const { data: msgData } = await supabase.from('messages').select('*');
      if (msgData && msgData.length > 0) await db.messages.bulkPut(msgData);
    } catch {}

    try {
      const { data: notifData } = await supabase.from('notifications').select('*');
      if (notifData && notifData.length > 0) await db.notifications.bulkPut(notifData);
    } catch {}

    try {
      const { data: presData } = await supabase.from('user_presences').select('*');
      if (presData && presData.length > 0) await db.user_presences.bulkPut(presData);
    } catch {}

    // 4. PULL SUPERVISION ACADÉMIQUE & GRH (Vue Direction Générale)
    try {
      const { data: presEtudiants } = await supabase.from('presences_etudiants').select('*');
      if (presEtudiants && presEtudiants.length > 0) await db.presences_etudiants.bulkPut(presEtudiants);
    } catch {}

    try {
      const { data: presProfs } = await supabase.from('presences_enseignants').select('*');
      if (presProfs && presProfs.length > 0) await db.presences_enseignants.bulkPut(presProfs);
    } catch {}

    try {
      const { data: notesData } = await supabase.from('notes').select('*');
      if (notesData && notesData.length > 0) await db.notes.bulkPut(notesData);
    } catch {}

    try {
      const { data: soumissionsData } = await supabase.from('soumissions_notes').select('*');
      if (soumissionsData && soumissionsData.length > 0) await db.soumissions_notes.bulkPut(soumissionsData);
    } catch {}

    try {
      const { data: sujetsData } = await supabase.from('sujets_evaluations').select('*');
      if (sujetsData && sujetsData.length > 0) await db.sujets_evaluations.bulkPut(sujetsData);
    } catch {}

    try {
      const { data: pointagesData } = await supabase.from('pointages_acces_personnel').select('*');
      if (pointagesData && pointagesData.length > 0) await db.pointages_acces_personnel.bulkPut(pointagesData);
    } catch {}

    try {
      const { data: rapportsData } = await supabase.from('rapports_journaliers_personnel').select('*');
      if (rapportsData && rapportsData.length > 0) await db.rapports_journaliers_personnel.bulkPut(rapportsData);
    } catch {}

    return { ok: true, etudiantsCount: etudiantsData.length };
  } catch (error: any) {
    console.error("Sync failed.", error);
    return { ok: false, error: String(error?.message || error || 'Erreur de synchronisation') };
  }
}

// Automatically sync when coming back online
export function autoSyncInit() {
  window.addEventListener('online', () => {
    console.log('App is back online. Starting auto-sync...');
    syncData(false);
  });

  console.log('App started. Synchronizing...');
  syncData(false);
}

export async function createEtudiantLocal(data: Omit<Etudiant, 'id' | 'is_synced' | 'last_modified_at'>) {
  const id = uuidv4();
  const etudiant: Etudiant = {
    ...data,
    id,
    is_synced: 0,
    last_modified_at: new Date().toISOString()
  };
  await db.etudiants.add(etudiant);
  syncData();
  return etudiant;
}
