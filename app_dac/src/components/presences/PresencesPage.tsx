import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardCheck,
  Users,
  UserCheck,
  UserX,
  Clock,
  Search,
  Filter,
  RefreshCw,
  BarChart2,
  Calendar,
  BookOpen,
  ChevronDown,
  ChevronUp,
  X,
  Plus,
  CheckCircle2,
  AlertCircle,
  FileText,
  UploadCloud,
  Check,
  GraduationCap,
  School,
  DoorOpen,
  CalendarDays,
  FileSpreadsheet
} from 'lucide-react';
import { db } from '../../db/db';
import { supabase } from '../../db/supabaseClient';
import type { 
  Classe, 
  Matiere, 
  Presence, 
  Etudiant, 
  ClasseEtudiant, 
  ClasseMatiere, 
  EmploiDuTempsItem, 
  Personnel, 
  Salle, 
  PresenceEnseignant 
} from '../../types';
import { fileToBase64 } from '../../utils/fileHelpers';

const MOIS_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
];

const JOURS_SEMAINE = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

type StatutPresence = 'present' | 'absent' | 'retard' | 'justifie';

type SeanceInfo = {
  key: string; // "date|matiere_id"
  date: string;
  matiere_id: string;
  matiere_nom: string;
  heure: string;
  totalPresents?: number;
  totalAbsents?: number;
};

type EtudiantSuivi = {
  etudiant: Etudiant;
  parSeance: Record<string, StatutPresence | null>;
  nbPresent: number;
  nbAbsent: number;
  nbRetard: number;
  nbJustifie: number;
  tauxPresence: number;
  parMois: Record<number, { present: number; absent: number; total: number }>;
};

export const PresencesPage: React.FC = () => {
  const currentUser = JSON.parse(localStorage.getItem('dac_user') || '{"nom":"Direction Académique","role":"DAC"}');

  // Onglet principal : 'etudiants' ou 'profs'
  const [mainTab, setMainTab] = useState<'etudiants' | 'profs'>('etudiants');

  // Données de base
  const [classes, setClasses] = useState<Classe[]>([]);
  const [matieres, setMatieres] = useState<Matiere[]>([]);
  const [etudiants, setEtudiants] = useState<Etudiant[]>([]);
  const [presences, setPresences] = useState<Presence[]>([]);
  const [classeEtudiants, setClasseEtudiants] = useState<ClasseEtudiant[]>([]);
  const [classeMatieres, setClasseMatieres] = useState<ClasseMatiere[]>([]);
  const [emploisDuTemps, setEmploisDuTemps] = useState<EmploiDuTempsItem[]>([]);
  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [salles, setSalles] = useState<Salle[]>([]);
  const [presencesProfs, setPresencesProfs] = useState<PresenceEnseignant[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  // -------------------------------------------------------------
  // FILTRES PRÉSENCES ÉTUDIANTS
  // -------------------------------------------------------------
  const [selectedClasseId, setSelectedClasseId] = useState('');
  const [selectedMatiereId, setSelectedMatiereId] = useState('');
  const [selectedAnnee, setSelectedAnnee] = useState<string>('');
  const [selectedMois, setSelectedMois] = useState<number | ''>('');
  const [selectedJour, setSelectedJour] = useState<string>(''); // YYYY-MM-DD
  const [searchEtud, setSearchEtud] = useState('');

  // Mode d'affichage étudiant : 'etudiants' ou 'seances'
  const [viewMode, setViewMode] = useState<'etudiants' | 'seances'>('etudiants');
  const [expandedEtudId, setExpandedEtudId] = useState<string | null>(null);
  const [detailSeance, setDetailSeance] = useState<{ seance: SeanceInfo; data: EtudiantSuivi[] } | null>(null);

  // -------------------------------------------------------------
  // MODAL POINTAGE MANUEL ÉTUDIANT (DAC & SECRÉTAIRE)
  // -------------------------------------------------------------
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualClasseId, setManualClasseId] = useState('');
  const [manualMatiereId, setManualMatiereId] = useState('');
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [manualHeureDebut, setManualHeureDebut] = useState('08:00');
  const [manualHeureFin, setManualHeureFin] = useState('10:00');
  const [manualPresences, setManualPresences] = useState<Record<string, { statut: StatutPresence; motif: string }>>({});
  const [isSavingManual, setIsSavingManual] = useState(false);

  // -------------------------------------------------------------
  // FILTRES & ÉTAT SUIVI ENSEIGNANTS EN SALLE
  // -------------------------------------------------------------
  const [filterProfEnseignantId, setFilterProfEnseignantId] = useState('');
  const [filterProfClasseId, setFilterProfClasseId] = useState('');
  const [filterProfStatut, setFilterProfStatut] = useState('all');
  const [filterProfDate, setFilterProfDate] = useState('');
  const [filterProfMois, setFilterProfMois] = useState<number | ''>('');
  const [filterProfAnnee, setFilterProfAnnee] = useState<string>('');
  const [searchProf, setSearchProf] = useState('');

  // Modal Saisie Présence Enseignant en salle
  const [showModalProfPresence, setShowModalProfPresence] = useState(false);
  const [profFormEnseignantId, setProfFormEnseignantId] = useState('');
  const [profFormClasseId, setProfFormClasseId] = useState('');
  const [profFormMatiereId, setProfFormMatiereId] = useState('');
  const [profFormSalle, setProfFormSalle] = useState('');
  const [profFormDate, setProfFormDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [profFormHeureDebut, setProfFormHeureDebut] = useState('08:00');
  const [profFormHeureFin, setProfFormHeureFin] = useState('10:00');
  const [profFormStatut, setProfFormStatut] = useState<'present' | 'absent' | 'justifie' | 'rattrape'>('present');
  const [profFormMotif, setProfFormMotif] = useState('');
  const [profFormCahier, setProfFormCahier] = useState('');
  const [isSavingProf, setIsSavingProf] = useState(false);

  // Modal Import / Fichier d'émargement fourni
  const [showModalImportFichier, setShowModalImportFichier] = useState(false);
  const [importedFile, setImportedFile] = useState<{ nom: string; url: string; taille: number } | null>(null);
  const [importClasseId, setImportClasseId] = useState('');
  const [importEnseignantId, setImportEnseignantId] = useState('');
  const [importDate, setImportDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [importComment, setImportComment] = useState('');
  const [isSavingImport, setIsSavingImport] = useState(false);

  // -------------------------------------------------------------
  // CHARGEMENT INITIAL DES DONNÉES
  // -------------------------------------------------------------
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [
        cls,
        mats,
        etuds,
        presArr,
        ceArr,
        cmArr,
        edtArr,
        persArr,
        sallesArr,
        presProfsArr
      ] = await Promise.all([
        db.classes.toArray(),
        db.matieres.toArray(),
        db.etudiants.toArray(),
        db.presences.toArray(),
        db.classe_etudiants.toArray(),
        db.classe_matieres.toArray(),
        db.emplois_du_temps.toArray(),
        db.personnel.toArray(),
        db.salles.toArray(),
        db.presences_enseignants ? db.presences_enseignants.toArray() : Promise.resolve([])
      ]);

      setClasses(cls);
      setMatieres(mats);
      setEtudiants(etuds);
      setPresences(presArr);
      setClasseEtudiants(ceArr);
      setClasseMatieres(cmArr);
      setEmploisDuTemps(edtArr);
      setPersonnel(persArr);
      setSalles(sallesArr);
      setPresencesProfs(presProfsArr);

      if (cls.length > 0 && !selectedClasseId) {
        setSelectedClasseId(cls[0].id);
        setManualClasseId(cls[0].id);
      }
    } catch (e) {
      console.error('Erreur chargement données présences:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSyncSupabase = async () => {
    setIsSyncing(true);
    try {
      // 1. Sync presences etudiants
      const { data: dataPres, error: errPres } = await supabase
        .from('presences_etudiants')
        .select('*')
        .order('date_seance', { ascending: false });

      if (!errPres && dataPres && dataPres.length > 0) {
        await db.presences.bulkPut(dataPres);
        setPresences(dataPres);
      } else {
        // Fallback si la table s'appelle presences
        const { data: fallbackPres } = await supabase.from('presences').select('*').limit(1000);
        if (fallbackPres && fallbackPres.length > 0) {
          await db.presences.bulkPut(fallbackPres);
          setPresences(fallbackPres);
        }
      }

      // 2. Sync presences enseignants
      const { data: dataProf, error: errProf } = await supabase
        .from('presences_enseignants')
        .select('*')
        .order('date_cours', { ascending: false });

      if (!errProf && dataProf && dataProf.length > 0 && db.presences_enseignants) {
        await db.presences_enseignants.bulkPut(dataProf);
        setPresencesProfs(dataProf);
      }
    } catch (e) {
      console.error('Erreur sync Supabase:', e);
    } finally {
      setIsSyncing(false);
    }
  };

  // Enseignants uniquement
  const enseignants = useMemo(() => {
    return personnel.filter(p =>
      p.type_personnel?.toLowerCase() === 'enseignant' ||
      p.fonction?.toLowerCase().includes('enseignant') ||
      p.fonction?.toLowerCase().includes('prof')
    );
  }, [personnel]);

  // -------------------------------------------------------------
  // LOGIQUE PRÉSENCE ÉTUDIANTS
  // -------------------------------------------------------------
  const matieresDeLaClasse = useMemo(() => {
    return classeMatieres
      .filter(cm => cm.classe_id === selectedClasseId)
      .map(cm => matieres.find(m => m.id === cm.matiere_id))
      .filter(Boolean) as Matiere[];
  }, [classeMatieres, matieres, selectedClasseId]);

  const etudiantsDeLaClasse = useMemo(() => {
    return classeEtudiants
      .filter(ce => ce.classe_id === selectedClasseId && ce.statut === 'actif')
      .map(ce => etudiants.find(e => e.id === ce.etudiant_id))
      .filter(Boolean) as Etudiant[];
  }, [classeEtudiants, etudiants, selectedClasseId]);

  // Récupérer les années distinctes présentes dans les séances
  const anneesDisponibles = useMemo(() => {
    const set = new Set<string>();
    presences.forEach(p => {
      if (p.date_seance) {
        const yr = p.date_seance.substring(0, 4);
        if (yr) set.add(yr);
      }
    });
    set.add(new Date().getFullYear().toString());
    set.add((new Date().getFullYear() - 1).toString());
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [presences]);

  // Récupérer les mois disponibles
  const moisDisponibles = useMemo(() => {
    const set = new Set<number>();
    presences
      .filter(p => p.classe_id === selectedClasseId)
      .forEach(p => {
        if (p.date_seance) {
          const d = new Date(p.date_seance);
          if (!isNaN(d.getTime())) set.add(d.getMonth());
        }
      });
    if (set.size === 0) {
      return Array.from({ length: 12 }, (_, i) => i);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [presences, selectedClasseId]);

  // Dates/Jours distincts ayant des séances pour la classe sélectionnée
  const joursDisponibles = useMemo(() => {
    const set = new Set<string>();
    presences
      .filter(p => p.classe_id === selectedClasseId)
      .forEach(p => {
        if (p.date_seance) set.add(p.date_seance);
      });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [presences, selectedClasseId]);

  // Cours de la classe selon l'emploi du temps
  const coursEmploiDuTempsClasse = useMemo(() => {
    if (!selectedClasseId) return [];
    return emploisDuTemps.filter(item => item.classe_id === selectedClasseId);
  }, [emploisDuTemps, selectedClasseId]);

  // Déterminer le jour de la semaine du jour sélectionné
  const jourSemaineSelectionne = useMemo(() => {
    if (!selectedJour) return null;
    const dateObj = new Date(selectedJour);
    if (isNaN(dateObj.getTime())) return null;
    return JOURS_SEMAINE[dateObj.getDay()];
  }, [selectedJour]);

  // Cours prévus le jour sélectionné selon l'emploi du temps
  const coursDuJourSelonEdt = useMemo(() => {
    if (!jourSemaineSelectionne || !coursEmploiDuTempsClasse.length) return [];
    return coursEmploiDuTempsClasse.filter(c => c.jour_semaine.toLowerCase() === jourSemaineSelectionne.toLowerCase());
  }, [jourSemaineSelectionne, coursEmploiDuTempsClasse]);

  // Présences filtrées (Année, Mois, Jour, Matière, Classe)
  const presencesFiltrees = useMemo(() => {
    return presences.filter(p => {
      if (p.classe_id !== selectedClasseId) return false;
      if (selectedMatiereId && p.matiere_id !== selectedMatiereId) return false;

      if (p.date_seance) {
        const [anneeStr, moisStr] = p.date_seance.split('-');
        if (selectedAnnee && anneeStr !== selectedAnnee) return false;
        if (selectedMois !== '' && (parseInt(moisStr, 10) - 1) !== selectedMois) return false;
        if (selectedJour && p.date_seance !== selectedJour) return false;
      }
      return true;
    });
  }, [presences, selectedClasseId, selectedMatiereId, selectedAnnee, selectedMois, selectedJour]);

  // Séances distinctes
  const seances = useMemo<SeanceInfo[]>(() => {
    const map = new Map<string, SeanceInfo>();
    presencesFiltrees.forEach(p => {
      const key = `${p.date_seance}|${p.matiere_id || 'none'}`;
      if (!map.has(key)) {
        const mat = matieres.find(m => m.id === p.matiere_id);
        map.set(key, {
          key,
          date: p.date_seance,
          matiere_id: p.matiere_id || '',
          matiere_nom: mat ? `${mat.nom} (${mat.code})` : '—',
          heure: p.heure_debut || '08:00'
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [presencesFiltrees, matieres]);

  // Suivi par étudiant
  const suiviParEtudiant = useMemo<EtudiantSuivi[]>(() => {
    return etudiantsDeLaClasse
      .filter(e => !searchEtud || `${e.nom} ${e.prenom} ${e.matricule}`.toLowerCase().includes(searchEtud.toLowerCase()))
      .map(etud => {
        const parSeance: Record<string, StatutPresence | null> = {};
        const parMois: Record<number, { present: number; absent: number; total: number }> = {};

        seances.forEach(s => { parSeance[s.key] = null; });

        const presArr = presencesFiltrees.filter(p => p.etudiant_id === etud.id);

        presArr.forEach(p => {
          const key = `${p.date_seance}|${p.matiere_id || 'none'}`;
          parSeance[key] = p.statut as StatutPresence;

          if (p.date_seance) {
            const moisIdx = parseInt(p.date_seance.split('-')[1], 10) - 1;
            if (!parMois[moisIdx]) parMois[moisIdx] = { present: 0, absent: 0, total: 0 };
            parMois[moisIdx].total++;
            if (p.statut === 'present') parMois[moisIdx].present++;
            else parMois[moisIdx].absent++;
          }
        });

        const nbPresent  = presArr.filter(p => p.statut === 'present').length;
        const nbAbsent   = presArr.filter(p => p.statut === 'absent').length;
        const nbRetard   = presArr.filter(p => p.statut === 'retard').length;
        const nbJustifie = presArr.filter(p => p.statut === 'justifie').length;
        const total      = presArr.length;
        const tauxPresence = total > 0 ? Math.round((nbPresent / total) * 100) : 0;

        return { etudiant: etud, parSeance, nbPresent, nbAbsent, nbRetard, nbJustifie, tauxPresence, parMois };
      });
  }, [etudiantsDeLaClasse, presencesFiltrees, seances, searchEtud]);

  // KPIs
  const kpis = useMemo(() => {
    const total    = presencesFiltrees.length;
    const presents = presencesFiltrees.filter(p => p.statut === 'present').length;
    const absents  = presencesFiltrees.filter(p => p.statut === 'absent').length;
    const retards  = presencesFiltrees.filter(p => p.statut === 'retard').length;
    const taux     = total > 0 ? Math.round((presents / total) * 100) : 0;
    return { total, presents, absents, retards, taux, nbSeances: seances.length };
  }, [presencesFiltrees, seances]);

  // -------------------------------------------------------------
  // GESTION DU POINTAGE MANUEL (Saisie de la feuille de présence)
  // -------------------------------------------------------------
  const handleOpenManualModal = (prefillClasseId?: string, prefillMatiereId?: string, prefillDate?: string, prefillHeure?: string) => {
    const cId = prefillClasseId || selectedClasseId || (classes[0]?.id || '');
    setManualClasseId(cId);

    const classMats = classeMatieres.filter(cm => cm.classe_id === cId);
    const mId = prefillMatiereId || (classMats[0]?.matiere_id || '');
    setManualMatiereId(mId);

    if (prefillDate) setManualDate(prefillDate);
    if (prefillHeure) setManualHeureDebut(prefillHeure);

    // Initialiser les étudiants de la classe à "présent" par défaut
    const etuds = classeEtudiants
      .filter(ce => ce.classe_id === cId && ce.statut === 'actif')
      .map(ce => ce.etudiant_id);

    const initialMap: Record<string, { statut: StatutPresence; motif: string }> = {};
    etuds.forEach(id => {
      initialMap[id] = { statut: 'present', motif: '' };
    });
    setManualPresences(initialMap);

    setShowManualModal(true);
  };

  const handleManualStatusChange = (etudId: string, statut: StatutPresence) => {
    setManualPresences(prev => ({
      ...prev,
      [etudId]: {
        statut,
        motif: prev[etudId]?.motif || ''
      }
    }));
  };

  const handleSetAllManual = (statut: StatutPresence) => {
    setManualPresences(prev => {
      const next: Record<string, { statut: StatutPresence; motif: string }> = {};
      Object.keys(prev).forEach(id => {
        next[id] = { statut, motif: prev[id]?.motif || '' };
      });
      return next;
    });
  };

  const handleSaveManualPresence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualClasseId || !manualDate) {
      alert('Veuillez sélectionner la classe et la date.');
      return;
    }

    setIsSavingManual(true);
    try {
      const nowIso = new Date().toISOString();
      const recordsToInsert: Presence[] = [];
      const supabaseRecords: any[] = [];

      for (const [etudId, item] of Object.entries(manualPresences)) {
        const presId = `pres_${manualClasseId}_${etudId}_${manualDate}_${manualMatiereId || 'gen'}`;
        const record: Presence = {
          id: presId,
          classe_id: manualClasseId,
          matiere_id: manualMatiereId || undefined,
          etudiant_id: etudId,
          date_seance: manualDate,
          heure_debut: manualHeureDebut,
          statut: item.statut,
          motif: item.motif || undefined
        };
        recordsToInsert.push(record);

        supabaseRecords.push({
          id: presId,
          classe_id: manualClasseId,
          matiere_id: manualMatiereId || null,
          etudiant_id: etudId,
          date_seance: manualDate,
          statut: item.statut,
          motif: item.motif || null,
          enregistre_par: currentUser.nom || 'DAC',
          created_at: nowIso
        });
      }

      await db.presences.bulkPut(recordsToInsert);

      try {
        await supabase.from('presences_etudiants').upsert(supabaseRecords);
      } catch (sbErr) {
        console.warn('Sync Supabase presences_etudiants:', sbErr);
      }

      setPresences(prev => {
        const map = new Map(prev.map(p => [p.id, p]));
        recordsToInsert.forEach(r => map.set(r.id, r));
        return Array.from(map.values());
      });

      setShowManualModal(false);
      alert(`✅ Feuille de présence enregistrée avec succès pour ${recordsToInsert.length} étudiant(s) !`);
    } catch (err: any) {
      console.error(err);
      alert(`Erreur lors de l'enregistrement : ${err.message || err}`);
    } finally {
      setIsSavingManual(false);
    }
  };

  // -------------------------------------------------------------
  // LOGIQUE PRÉSENCE ENSEIGNANTS EN SALLE
  // -------------------------------------------------------------
  const presencesProfsFiltrees = useMemo(() => {
    return presencesProfs.filter(item => {
      if (filterProfEnseignantId && item.enseignant_id !== filterProfEnseignantId) return false;
      if (filterProfClasseId && item.classe_id !== filterProfClasseId) return false;
      if (filterProfStatut !== 'all' && item.statut !== filterProfStatut) return false;
      if (filterProfDate && item.date_cours !== filterProfDate) return false;

      if (item.date_cours) {
        const [anneeStr, moisStr] = item.date_cours.split('-');
        if (filterProfAnnee && anneeStr !== filterProfAnnee) return false;
        if (filterProfMois !== '' && (parseInt(moisStr, 10) - 1) !== filterProfMois) return false;
      }

      if (searchProf) {
        const q = searchProf.toLowerCase();
        const matchesName = item.enseignant_nom?.toLowerCase().includes(q);
        const matchesMat = item.matiere_nom?.toLowerCase().includes(q);
        const matchesClasse = item.classe_nom?.toLowerCase().includes(q);
        if (!matchesName && !matchesMat && !matchesClasse) return false;
      }

      return true;
    });
  }, [presencesProfs, filterProfEnseignantId, filterProfClasseId, filterProfStatut, filterProfDate, filterProfAnnee, filterProfMois, searchProf]);

  const kpisProfs = useMemo(() => {
    const total = presencesProfsFiltrees.length;
    const presents = presencesProfsFiltrees.filter(p => p.statut === 'present').length;
    const absents = presencesProfsFiltrees.filter(p => p.statut === 'absent').length;
    const rattrapes = presencesProfsFiltrees.filter(p => p.statut === 'rattrape' || p.statut === 'justifie').length;
    const taux = total > 0 ? Math.round((presents / total) * 100) : 0;
    return { total, presents, absents, rattrapes, taux };
  }, [presencesProfsFiltrees]);

  const handleSaveProfPresence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profFormEnseignantId || !profFormClasseId || !profFormDate) {
      alert('Veuillez sélectionner l’enseignant, la classe et la date.');
      return;
    }

    const selProf = personnel.find(p => p.id === profFormEnseignantId);
    const selClasse = classes.find(c => c.id === profFormClasseId);
    const selMatiere = matieres.find(m => m.id === profFormMatiereId);

    setIsSavingProf(true);
    try {
      const nowIso = new Date().toISOString();
      const recId = `prof_pres_${profFormEnseignantId}_${profFormClasseId}_${profFormDate}_${Date.now()}`;

      const newRecord: PresenceEnseignant = {
        id: recId,
        enseignant_id: profFormEnseignantId,
        enseignant_nom: selProf ? `${selProf.nom.toUpperCase()} ${selProf.prenom}` : 'Enseignant',
        classe_id: profFormClasseId,
        classe_nom: selClasse ? `${selClasse.nom} (${selClasse.code})` : 'Classe',
        matiere_id: profFormMatiereId || undefined,
        matiere_nom: selMatiere ? selMatiere.nom : undefined,
        salle: profFormSalle || undefined,
        date_cours: profFormDate,
        heure_debut: profFormHeureDebut,
        heure_fin: profFormHeureFin,
        statut: profFormStatut,
        motif_absence: profFormMotif || undefined,
        cahier_texte: profFormCahier || undefined,
        enregistre_par: currentUser.nom || 'DAC',
        created_at: nowIso
      };

      if (db.presences_enseignants) {
        await db.presences_enseignants.put(newRecord);
      }

      try {
        await supabase.from('presences_enseignants').upsert([newRecord]);
      } catch (sbErr) {
        console.warn('Sync Supabase presences_enseignants:', sbErr);
      }

      setPresencesProfs(prev => [newRecord, ...prev]);
      setShowModalProfPresence(false);
      setProfFormMotif('');
      setProfFormCahier('');
      alert('✅ Pointage de présence de l’enseignant enregistré avec succès !');
    } catch (err: any) {
      console.error(err);
      alert(`Erreur : ${err.message || err}`);
    } finally {
      setIsSavingProf(false);
    }
  };

  const handlePrechargerEdtAujourdhui = async () => {
    const today = new Date();
    const jourNom = JOURS_SEMAINE[today.getDay()];
    const todayIso = today.toISOString().split('T')[0];

    const coursDuJour = emploisDuTemps.filter(e => e.jour_semaine.toLowerCase() === jourNom.toLowerCase());
    if (coursDuJour.length === 0) {
      alert(`Aucun cours n'est programmé dans l'emploi du temps pour le ${jourNom}.`);
      return;
    }

    if (!confirm(`Pré-charger ${coursDuJour.length} séance(s) prévue(s) le ${jourNom} (${todayIso}) dans le registre des présences enseignants ?`)) {
      return;
    }

    setIsSavingProf(true);
    try {
      const records: PresenceEnseignant[] = [];
      const nowIso = new Date().toISOString();

      coursDuJour.forEach((c, idx) => {
        const selProf = personnel.find(p => p.id === c.enseignant_id);
        const selClasse = classes.find(cl => cl.id === c.classe_id);
        const selMatiere = matieres.find(m => m.id === c.matiere_id);

        records.push({
          id: `prof_pres_edt_${c.id}_${todayIso}_${idx}`,
          enseignant_id: c.enseignant_id || 'inconnu',
          enseignant_nom: selProf ? `${selProf.nom.toUpperCase()} ${selProf.prenom}` : 'Enseignant ISGI',
          classe_id: c.classe_id,
          classe_nom: selClasse ? `${selClasse.nom} (${selClasse.code})` : 'Classe',
          matiere_id: c.matiere_id,
          matiere_nom: selMatiere ? selMatiere.nom : 'Matière',
          salle: c.salle || 'Salle de cours',
          date_cours: todayIso,
          heure_debut: c.heure_debut || '08:00',
          heure_fin: c.heure_fin || '10:00',
          statut: 'present',
          cahier_texte: `Cours régulier programmé (${jourNom})`,
          enregistre_par: currentUser.nom || 'DAC',
          created_at: nowIso
        });
      });

      if (db.presences_enseignants) {
        await db.presences_enseignants.bulkPut(records);
      }

      try {
        await supabase.from('presences_enseignants').upsert(records);
      } catch {}

      setPresencesProfs(prev => [...records, ...prev]);
      alert(`✅ ${records.length} séance(s) préchargée(s) pour aujourd'hui ! Vous pouvez ajuster les statuts si nécessaire.`);
    } catch (err: any) {
      console.error(err);
      alert(`Erreur : ${err.message || err}`);
    } finally {
      setIsSavingProf(false);
    }
  };

  const handleSaveImportFichier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importedFile) {
      alert('Veuillez joindre le fichier d’émargement ou le rapport.');
      return;
    }

    setIsSavingImport(true);
    try {
      const nowIso = new Date().toISOString();
      const selProf = personnel.find(p => p.id === importEnseignantId);
      const selClasse = classes.find(c => c.id === importClasseId);

      const recId = `emargement_doc_${Date.now()}`;
      const record: PresenceEnseignant = {
        id: recId,
        enseignant_id: importEnseignantId || 'multiple',
        enseignant_nom: selProf ? `${selProf.nom.toUpperCase()} ${selProf.prenom}` : 'Rapport Global / Fichier Fourni',
        classe_id: importClasseId || 'all',
        classe_nom: selClasse ? `${selClasse.nom} (${selClasse.code})` : 'Toutes les classes',
        date_cours: importDate,
        statut: 'present',
        motif_absence: importComment || `Fiche d’émargement : ${importedFile.nom}`,
        cahier_texte: `Rapport transmis par le poste / surveillant : ${importedFile.nom}`,
        fichier_emargement: importedFile,
        enregistre_par: currentUser.nom || 'DAC',
        created_at: nowIso
      };

      if (db.presences_enseignants) {
        await db.presences_enseignants.put(record);
      }
      try {
        await supabase.from('presences_enseignants').upsert([record]);
      } catch {}

      setPresencesProfs(prev => [record, ...prev]);
      setShowModalImportFichier(false);
      setImportedFile(null);
      setImportComment('');
      alert('✅ Fiche d’émargement enregistrée avec succès dans le registre académique !');
    } catch (err: any) {
      console.error(err);
      alert(`Erreur lors du traitement : ${err.message || err}`);
    } finally {
      setIsSavingImport(false);
    }
  };

  const statutBadge = (s: StatutPresence | null) => {
    if (s === null) return <span className="text-[10px] text-on-surface-variant/40">—</span>;
    if (s === 'present') return <span className="w-6 h-6 rounded-full bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 flex items-center justify-center text-[10px] font-bold mx-auto" title="Présent">P</span>;
    if (s === 'retard') return <span className="w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 flex items-center justify-center text-[10px] font-bold mx-auto" title="Retard">R</span>;
    if (s === 'justifie') return <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 flex items-center justify-center text-[10px] font-bold mx-auto" title="Justifié">J</span>;
    return <span className="w-6 h-6 rounded-full bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 flex items-center justify-center text-[10px] font-bold mx-auto" title="Absent">A</span>;
  };

  const tauxColor = (pct: number) =>
    pct >= 75 ? 'text-green-600 dark:text-green-400' :
    pct >= 50 ? 'text-amber-600 dark:text-amber-400' :
    'text-red-600 dark:text-red-400';

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-6 h-6 text-primary animate-spin mr-2" />
        <span className="text-on-surface-variant">Chargement des registres de présence...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ============================================================== */}
      {/* EN-TÊTE & COMMUTATEUR ÉTUDIANTS / ENSEIGNANTS                  */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface-container-low p-5 rounded-3xl border border-outline-variant shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-7 h-7 text-primary" />
            <h2 className="text-2xl font-extrabold text-on-surface tracking-tight">Pointage & Suivi des Présences</h2>
          </div>
          <p className="text-on-surface-variant text-sm mt-1">
            Contrôle académique — Registre des présences étudiantes & effectivité des cours en salle par les professeurs
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleSyncSupabase}
            disabled={isSyncing}
            className="flex items-center gap-2 bg-surface-container-highest text-on-surface px-4 py-2.5 rounded-full font-semibold text-xs hover:bg-surface-container-high transition-colors disabled:opacity-50 border border-outline-variant"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Synchronisation...' : 'Synchroniser'}</span>
          </button>
        </div>
      </div>

      {/* TABS PRINCIPAUX */}
      <div className="flex items-center gap-2 border-b border-outline-variant pb-2">
        <button
          onClick={() => setMainTab('etudiants')}
          className={`px-5 py-2.5 rounded-full text-sm font-bold flex items-center gap-2 transition-all ${
            mainTab === 'etudiants'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>🎓 Présences des Étudiants</span>
        </button>

        <button
          onClick={() => setMainTab('profs')}
          className={`px-5 py-2.5 rounded-full text-sm font-bold flex items-center gap-2 transition-all ${
            mainTab === 'profs'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
          }`}
        >
          <School className="w-4 h-4" />
          <span>👨‍🏫 Présences des Profs en Salle (Émargements)</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* SECTION 1 : PRÉSENCES DES ÉTUDIANTS                            */}
      {/* ============================================================== */}
      {mainTab === 'etudiants' && (
        <div className="space-y-5">
          {/* BARRE D'ACTIONS : NOTER MANUELLEMENT */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-primary/10 border border-primary/20 p-4 rounded-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center font-bold">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-on-surface">Saisie Immédiate par la Direction / Secrétariat</h4>
                <p className="text-xs text-on-surface-variant">
                  Notez la feuille de présence d'une classe manuellement sans attendre la saisie automatique du professeur.
                </p>
              </div>
            </div>

            <button
              onClick={() => handleOpenManualModal()}
              className="bg-primary text-on-primary hover:bg-primary/90 px-5 py-2.5 rounded-full font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Noter les Présences Manuellement</span>
            </button>
          </div>

          {/* ===== FILTRES AVANCÉS : ANNÉE, MOIS, JOUR, CLASSE, MATIÈRE ===== */}
          <div className="bg-surface-container rounded-2xl border border-outline-variant p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-primary" />
                <span className="font-bold text-sm text-on-surface">Filtres de recherche académiques</span>
              </div>
              {(selectedAnnee || selectedMois !== '' || selectedJour || selectedMatiereId || searchEtud) && (
                <button
                  onClick={() => {
                    setSelectedAnnee('');
                    setSelectedMois('');
                    setSelectedJour('');
                    setSelectedMatiereId('');
                    setSearchEtud('');
                  }}
                  className="text-xs text-primary font-semibold hover:underline flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Réinitialiser les filtres</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {/* 1. Classe */}
              <div className="lg:col-span-2">
                <label className="text-xs font-semibold text-on-surface block mb-1">Classe *</label>
                <select
                  value={selectedClasseId}
                  onChange={(e) => {
                    setSelectedClasseId(e.target.value);
                    setSelectedMatiereId('');
                    setExpandedEtudId(null);
                  }}
                  className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none focus:ring-2 focus:ring-primary font-medium"
                >
                  <option value="">-- Choisir une classe --</option>
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nom} ({c.code || c.filiere})
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Matière */}
              <div className="lg:col-span-2">
                <label className="text-xs font-semibold text-on-surface block mb-1">Matière</label>
                <select
                  value={selectedMatiereId}
                  onChange={(e) => {
                    setSelectedMatiereId(e.target.value);
                    setExpandedEtudId(null);
                  }}
                  className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none focus:ring-2 focus:ring-primary font-medium"
                  disabled={!selectedClasseId}
                >
                  <option value="">Toutes les matières de la classe</option>
                  {matieresDeLaClasse.map(m => (
                    <option key={m.id} value={m.id}>
                      [{m.code}] {m.nom}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Année */}
              <div>
                <label className="text-xs font-semibold text-on-surface block mb-1">Année</label>
                <select
                  value={selectedAnnee}
                  onChange={(e) => setSelectedAnnee(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none focus:ring-2 focus:ring-primary font-medium"
                >
                  <option value="">Toutes les années</option>
                  {anneesDisponibles.map(yr => (
                    <option key={yr} value={yr}>
                      Année {yr}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Mois */}
              <div>
                <label className="text-xs font-semibold text-on-surface block mb-1">Mois</label>
                <select
                  value={selectedMois}
                  onChange={(e) => setSelectedMois(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                  className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none focus:ring-2 focus:ring-primary font-medium"
                >
                  <option value="">Tous les mois</option>
                  {moisDisponibles.map(m => (
                    <option key={m} value={m}>
                      {MOIS_FR[m]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-outline-variant/50">
              {/* 5. Jour spécifique (Date picker ou choix rapide) */}
              <div className="lg:col-span-2">
                <label className="text-xs font-semibold text-on-surface block mb-1">
                  Jour spécifique de cours (Date)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={selectedJour}
                    onChange={(e) => setSelectedJour(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface focus:ring-2 focus:ring-primary outline-none"
                  />
                  {selectedJour && (
                    <button
                      onClick={() => setSelectedJour('')}
                      className="p-2 text-xs rounded-xl border border-outline-variant hover:bg-surface-container-highest text-on-surface-variant shrink-0"
                      title="Effacer le jour"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* 6. Recherche étudiant */}
              <div className="lg:col-span-2">
                <label className="text-xs font-semibold text-on-surface block mb-1">
                  Rechercher un étudiant
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Nom, prénom, matricule..."
                    value={searchEtud}
                    onChange={(e) => setSearchEtud(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface focus:ring-2 focus:ring-primary outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ===== BANDEAU LIAISON EMPLOI DU TEMPS ===== */}
          {selectedClasseId && coursEmploiDuTempsClasse.length > 0 && (
            <div className="bg-surface-container-low rounded-2xl border border-outline-variant p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-primary" />
                  <span className="font-bold text-xs text-on-surface">
                    Emploi du temps de la classe ({coursEmploiDuTempsClasse.length} créneau(x) programmé(s))
                  </span>
                </div>
                {selectedJour && jourSemaineSelectionne && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                    Jour sélectionné : {jourSemaineSelectionne} ({new Date(selectedJour).toLocaleDateString('fr-FR')})
                  </span>
                )}
              </div>

              {selectedJour && coursDuJourSelonEdt.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {coursDuJourSelonEdt.map(cours => {
                    const mat = matieres.find(m => m.id === cours.matiere_id);
                    const prof = personnel.find(p => p.id === cours.enseignant_id);
                    return (
                      <div
                        key={cours.id}
                        className="p-3 rounded-xl bg-surface-container border border-outline-variant flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-xs text-on-surface truncate">
                            {mat?.nom || 'Matière'}
                          </p>
                          <p className="text-[10px] text-on-surface-variant font-mono">
                            ⏱ {cours.heure_debut} - {cours.heure_fin} · {cours.salle || 'Salle N/A'}
                          </p>
                          {prof && (
                            <p className="text-[10px] text-primary font-semibold truncate">
                              Prof : {prof.nom} {prof.prenom}
                            </p>
                          )}
                        </div>

                        <button
                          onClick={() => handleOpenManualModal(selectedClasseId, cours.matiere_id, selectedJour, cours.heure_debut)}
                          className="px-2.5 py-1.5 rounded-lg bg-primary text-on-primary text-[10px] font-bold hover:bg-primary/90 transition-colors shrink-0 flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Pointer</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
                  {['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'].map(jour => {
                    const seancesJour = coursEmploiDuTempsClasse.filter(c => c.jour_semaine.toLowerCase() === jour.toLowerCase());
                    if (seancesJour.length === 0) return null;
                    return (
                      <div key={jour} className="p-2 rounded-xl bg-surface-container border border-outline-variant shrink-0 min-w-[140px]">
                        <p className="font-bold text-[11px] text-primary mb-1">{jour}</p>
                        <div className="space-y-1">
                          {seancesJour.slice(0, 2).map(s => {
                            const mat = matieres.find(m => m.id === s.matiere_id);
                            return (
                              <p key={s.id} className="text-[10px] text-on-surface-variant truncate">
                                {s.heure_debut} : {mat?.nom || 'Cours'}
                              </p>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {!selectedClasseId ? (
            <div className="bg-surface-container rounded-2xl border border-outline-variant p-12 text-center">
              <ClipboardCheck className="w-12 h-12 mx-auto mb-3 text-on-surface-variant opacity-20" />
              <p className="text-on-surface-variant font-medium">Sélectionnez une classe pour afficher son registre de présence.</p>
            </div>
          ) : (
            <>
              {/* ===== KPIs ===== */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="bg-surface-container rounded-2xl border border-outline-variant p-4 text-center">
                  <p className="text-2xl font-black text-on-surface">{etudiantsDeLaClasse.length}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">Étudiants Inscrits</p>
                </div>
                <div className="bg-surface-container rounded-2xl border border-outline-variant p-4 text-center">
                  <p className="text-2xl font-black text-primary">{kpis.nbSeances}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">Séances Filtrées</p>
                </div>
                <div className="bg-green-50 dark:bg-green-950/30 rounded-2xl border border-green-200 dark:border-green-800 p-4 text-center">
                  <p className="text-2xl font-black text-green-600 dark:text-green-400">{kpis.presents}</p>
                  <p className="text-xs text-green-700 dark:text-green-300 mt-0.5">Présences (P)</p>
                </div>
                <div className="bg-red-50 dark:bg-red-950/30 rounded-2xl border border-red-200 dark:border-red-800 p-4 text-center">
                  <p className="text-2xl font-black text-red-600 dark:text-red-400">{kpis.absents}</p>
                  <p className="text-xs text-red-700 dark:text-red-300 mt-0.5">Absences (A)</p>
                </div>
                <div className="bg-blue-50 dark:bg-blue-950/30 rounded-2xl border border-blue-200 dark:border-blue-800 p-4 text-center">
                  <p className={`text-2xl font-black ${tauxColor(kpis.taux)}`}>{kpis.taux}%</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">Taux d'assiduité</p>
                </div>
              </div>

              {/* SÉLECTEUR DE VUE */}
              <div className="flex items-center gap-2 bg-surface-container rounded-full p-1 w-fit border border-outline-variant">
                <button
                  onClick={() => setViewMode('etudiants')}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                    viewMode === 'etudiants' ? 'bg-primary text-on-primary shadow-xs' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Suivi Individuel par Étudiant</span>
                </button>
                <button
                  onClick={() => setViewMode('seances')}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                    viewMode === 'seances' ? 'bg-primary text-on-primary shadow-xs' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Liste des Séances ({seances.length})</span>
                </button>
              </div>

              {/* VUE 1 : PAR ÉTUDIANT */}
              {viewMode === 'etudiants' && (
                <div className="bg-surface-container rounded-2xl border border-outline-variant overflow-hidden shadow-xs">
                  <div className="px-5 py-3.5 border-b border-outline-variant flex items-center justify-between bg-surface-container-low">
                    <div className="flex items-center gap-2">
                      <BarChart2 className="w-4 h-4 text-primary" />
                      <span className="font-bold text-sm text-on-surface">
                        Tableau de présence nominatif — {suiviParEtudiant.length} étudiant(s)
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-on-surface-variant font-bold">
                      <span className="flex items-center gap-1"><span className="w-4 h-4 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold">P</span>Présent</span>
                      <span className="flex items-center gap-1"><span className="w-4 h-4 rounded-full bg-red-100 text-red-700 flex items-center justify-center font-bold">A</span>Absent</span>
                      <span className="flex items-center gap-1"><span className="w-4 h-4 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold">R</span>Retard</span>
                      <span className="flex items-center gap-1"><span className="w-4 h-4 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold">J</span>Justifié</span>
                    </div>
                  </div>

                  {suiviParEtudiant.length === 0 ? (
                    <div className="p-12 text-center text-on-surface-variant text-sm">
                      Aucune donnée de présence disponible pour cette sélection.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-surface-container-highest text-on-surface-variant uppercase font-bold border-b border-outline-variant text-[11px]">
                            <th className="py-3 px-4 sticky left-0 bg-surface-container-highest z-10">Étudiant</th>
                            <th className="py-3 px-3 text-center">P</th>
                            <th className="py-3 px-3 text-center">A</th>
                            <th className="py-3 px-3 text-center">R</th>
                            <th className="py-3 px-3 text-center">Taux</th>
                            {/* Colonnes par mois */}
                            {moisDisponibles
                              .filter(m => selectedMois === '' || m === selectedMois)
                              .map(m => (
                                <th key={m} className="py-3 px-2 text-center whitespace-nowrap text-[10px]">
                                  {MOIS_FR[m].substring(0, 4)}
                                </th>
                              ))}
                            {/* Colonnes par séance */}
                            {seances.length <= 15 && seances.map(s => (
                              <th key={s.key} className="py-3 px-2 text-center whitespace-nowrap text-[10px]" title={s.matiere_nom}>
                                {new Date(s.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                                <br />
                                <span className="font-normal opacity-70 truncate block max-w-[60px]">{s.matiere_nom}</span>
                              </th>
                            ))}
                            <th className="py-3 px-3 text-center">Détail</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant bg-surface-container-lowest">
                          {suiviParEtudiant.map(row => {
                            const isExpanded = expandedEtudId === row.etudiant.id;
                            return (
                              <React.Fragment key={row.etudiant.id}>
                                <tr className={`hover:bg-surface-container-high/40 transition-colors ${isExpanded ? 'bg-primary/5' : ''}`}>
                                  <td className="py-2.5 px-4 sticky left-0 bg-surface-container-lowest z-10">
                                    <p className="font-bold text-on-surface leading-tight">{row.etudiant.nom.toUpperCase()} {row.etudiant.prenom}</p>
                                    <p className="font-mono text-[10px] text-on-surface-variant">{row.etudiant.matricule}</p>
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-bold text-green-600 dark:text-green-400">{row.nbPresent}</td>
                                  <td className="py-2.5 px-3 text-center font-bold text-red-600 dark:text-red-400">{row.nbAbsent}</td>
                                  <td className="py-2.5 px-3 text-center font-bold text-amber-600 dark:text-amber-400">{row.nbRetard}</td>
                                  <td className="py-2.5 px-3 text-center">
                                    <div className="flex flex-col items-center gap-0.5">
                                      <span className={`font-bold text-xs ${tauxColor(row.tauxPresence)}`}>{row.tauxPresence}%</span>
                                      <div className="w-12 h-1 rounded-full bg-outline-variant overflow-hidden">
                                        <div
                                          className={`h-full ${row.tauxPresence >= 75 ? 'bg-green-500' : row.tauxPresence >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                                          style={{ width: `${row.tauxPresence}%` }}
                                        />
                                      </div>
                                    </div>
                                  </td>
                                  {/* Par mois */}
                                  {moisDisponibles
                                    .filter(m => selectedMois === '' || m === selectedMois)
                                    .map(m => {
                                      const mData = row.parMois[m];
                                      if (!mData) return <td key={m} className="py-2.5 px-2 text-center text-on-surface-variant/30">—</td>;
                                      const mTaux = Math.round((mData.present / mData.total) * 100);
                                      return (
                                        <td key={m} className="py-2.5 px-2 text-center">
                                          <div className="flex flex-col items-center">
                                            <span className={`text-[11px] font-bold ${tauxColor(mTaux)}`}>{mTaux}%</span>
                                            <span className="text-[9px] text-on-surface-variant">{mData.present}/{mData.total}</span>
                                          </div>
                                        </td>
                                      );
                                    })}
                                  {/* Par séance */}
                                  {seances.length <= 15 && seances.map(s => (
                                    <td key={s.key} className="py-2.5 px-2 text-center">
                                      <div className="flex justify-center">
                                        {statutBadge(row.parSeance[s.key] ?? null)}
                                      </div>
                                    </td>
                                  ))}
                                  <td className="py-2.5 px-3 text-center">
                                    <button
                                      onClick={() => setExpandedEtudId(isExpanded ? null : row.etudiant.id)}
                                      className="p-1.5 rounded-lg text-primary hover:bg-primary/10 transition-colors"
                                    >
                                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                    </button>
                                  </td>
                                </tr>

                                {/* Déplié */}
                                {isExpanded && (
                                  <tr className="bg-primary/5">
                                    <td colSpan={99} className="px-6 py-4">
                                      <h5 className="font-bold text-xs text-on-surface mb-3 flex items-center gap-2">
                                        <span>Détail complet des séances pour {row.etudiant.nom.toUpperCase()} {row.etudiant.prenom}</span>
                                      </h5>
                                      {seances.length === 0 ? (
                                        <p className="text-xs text-on-surface-variant">Aucune séance dans cette période.</p>
                                      ) : (
                                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                                          {seances.map(s => {
                                            const statut = row.parSeance[s.key] ?? null;
                                            const bgCard =
                                              statut === 'present' ? 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800' :
                                              statut === 'absent' ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800' :
                                              statut === 'retard' ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800' :
                                              statut === 'justifie' ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800' :
                                              'bg-surface-container border-outline-variant';

                                            const labelColor =
                                              statut === 'present' ? 'text-green-700 dark:text-green-300' :
                                              statut === 'absent' ? 'text-red-700 dark:text-red-300' :
                                              statut === 'retard' ? 'text-amber-700 dark:text-amber-300' :
                                              statut === 'justifie' ? 'text-blue-700 dark:text-blue-300' :
                                              'text-on-surface-variant';

                                            const label = statut === 'present' ? 'Présent ✓' : statut === 'absent' ? 'Absent ✗' : statut === 'retard' ? 'Retard ⏱' : statut === 'justifie' ? 'Justifié' : 'Non pointé';

                                            return (
                                              <div key={s.key} className={`rounded-xl border p-2.5 ${bgCard}`}>
                                                <p className="text-[11px] font-bold text-on-surface">
                                                  {new Date(s.date).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short' })}
                                                </p>
                                                <p className="text-[10px] text-on-surface-variant truncate">{s.matiere_nom}</p>
                                                {s.heure !== '—' && <p className="text-[9px] text-on-surface-variant font-mono">{s.heure}</p>}
                                                <p className={`text-[11px] font-bold mt-1.5 ${labelColor}`}>{label}</p>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* VUE 2 : PAR SÉANCE */}
              {viewMode === 'seances' && (
                <div className="bg-surface-container rounded-2xl border border-outline-variant overflow-hidden shadow-xs">
                  <div className="px-5 py-3.5 border-b border-outline-variant flex items-center justify-between bg-surface-container-low">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-primary" />
                      <span className="font-bold text-sm text-on-surface">
                        {seances.length} séance(s) enregistrée(s)
                      </span>
                    </div>
                  </div>

                  {seances.length === 0 ? (
                    <div className="p-12 text-center text-on-surface-variant text-sm">
                      Aucune séance enregistrée pour cette sélection.
                    </div>
                  ) : (
                    <div className="divide-y divide-outline-variant">
                      {seances.map(seance => {
                        const presentsSeance = presencesFiltrees.filter(p =>
                          p.date_seance === seance.date && p.matiere_id === (seance.matiere_id || undefined)
                        );
                        const nbP = presentsSeance.filter(p => p.statut === 'present').length;
                        const nbA = presentsSeance.filter(p => p.statut === 'absent').length;
                        const nbR = presentsSeance.filter(p => p.statut === 'retard').length;
                        const total = presentsSeance.length;
                        const taux = total > 0 ? Math.round((nbP / total) * 100) : 0;

                        return (
                          <div
                            key={seance.key}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-surface-container-high/40 transition-colors"
                          >
                            <div className="flex items-center gap-4">
                              <div className="text-center shrink-0 w-12 bg-primary/10 rounded-xl p-2 border border-primary/20">
                                <p className="text-base font-black text-primary leading-none">
                                  {new Date(seance.date).getDate().toString().padStart(2, '0')}
                                </p>
                                <p className="text-[10px] text-primary font-bold uppercase mt-0.5">
                                  {MOIS_FR[new Date(seance.date).getMonth()].substring(0, 3)}
                                </p>
                              </div>

                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-sm text-on-surface">
                                    {new Date(seance.date).toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
                                  </span>
                                  {seance.heure && (
                                    <span className="text-[11px] font-mono bg-surface-container-highest px-2 py-0.5 rounded-md text-on-surface-variant">
                                      {seance.heure}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-on-surface-variant mt-0.5">
                                  <BookOpen className="w-3.5 h-3.5" />
                                  <span>{seance.matiere_nom}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <div className="flex items-center gap-3 text-center text-xs">
                                <div>
                                  <p className="font-bold text-green-600">{nbP}</p>
                                  <p className="text-[10px] text-on-surface-variant">Présents</p>
                                </div>
                                <div>
                                  <p className="font-bold text-red-600">{nbA}</p>
                                  <p className="text-[10px] text-on-surface-variant">Absents</p>
                                </div>
                                {nbR > 0 && (
                                  <div>
                                    <p className="font-bold text-amber-600">{nbR}</p>
                                    <p className="text-[10px] text-on-surface-variant">Retards</p>
                                  </div>
                                )}
                                <div>
                                  <p className={`font-bold ${tauxColor(taux)}`}>{taux}%</p>
                                  <p className="text-[10px] text-on-surface-variant">Taux</p>
                                </div>
                              </div>

                              {/* Modifier / Pointer à nouveau */}
                              <button
                                onClick={() => handleOpenManualModal(selectedClasseId, seance.matiere_id, seance.date, seance.heure)}
                                className="px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container hover:bg-surface-container-high text-xs font-bold text-primary transition-colors flex items-center gap-1"
                              >
                                <span>Modifier</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* SECTION 2 : PRÉSENCES DES PROFESSEURS EN SALLE (ÉMARGEMENT)    */}
      {/* ============================================================== */}
      {mainTab === 'profs' && (
        <div className="space-y-5">
          {/* BANDEAU D'ACTIONS ENSEIGNANTS */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-secondary/10 border border-secondary/20 p-4 rounded-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-secondary text-on-secondary flex items-center justify-center font-bold">
                <School className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-on-surface">Effectivité des Cours Dispensés dans les Salles</h4>
                <p className="text-xs text-on-surface-variant">
                  Contrôlez les cours réellement dispensés par les professeurs, justifiez les absences et enregistrez les rapports d'émargement.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handlePrechargerEdtAujourdhui}
                disabled={isSavingProf}
                className="px-4 py-2.5 rounded-full border border-secondary/30 bg-surface-container text-on-surface hover:bg-secondary/15 font-bold text-xs flex items-center gap-1.5 transition-colors"
                title="Charger tous les cours prévus aujourd'hui selon l'emploi du temps"
              >
                <CalendarDays className="w-4 h-4 text-secondary" />
                <span>Générer depuis EDT Aujourd'hui</span>
              </button>

              <button
                onClick={() => setShowModalImportFichier(true)}
                className="px-4 py-2.5 rounded-full border border-outline-variant bg-surface-container text-on-surface hover:bg-surface-container-high font-bold text-xs flex items-center gap-1.5 transition-colors"
              >
                <UploadCloud className="w-4 h-4 text-primary" />
                <span>Remplir via Fichier Fourni</span>
              </button>

              <button
                onClick={() => {
                  setProfFormEnseignantId(enseignants[0]?.id || '');
                  setProfFormClasseId(classes[0]?.id || '');
                  setProfFormMatiereId(matieres[0]?.id || '');
                  setProfFormSalle(salles[0]?.nom || '');
                  setShowModalProfPresence(true);
                }}
                className="bg-primary text-on-primary hover:bg-primary/90 px-4 py-2.5 rounded-full font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Pointer un Cours Prof</span>
              </button>
            </div>
          </div>

          {/* FILTRES SUIVI ENSEIGNANTS */}
          <div className="bg-surface-container rounded-2xl border border-outline-variant p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-on-surface flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-primary" /> Filtres d'émargement enseignants
              </span>
              {(filterProfEnseignantId || filterProfClasseId || filterProfStatut !== 'all' || filterProfDate || filterProfMois !== '' || filterProfAnnee || searchProf) && (
                <button
                  onClick={() => {
                    setFilterProfEnseignantId('');
                    setFilterProfClasseId('');
                    setFilterProfStatut('all');
                    setFilterProfDate('');
                    setFilterProfMois('');
                    setFilterProfAnnee('');
                    setSearchProf('');
                  }}
                  className="text-xs text-primary font-semibold hover:underline"
                >
                  Effacer filtres
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {/* Enseignant */}
              <div>
                <label className="text-[11px] font-semibold text-on-surface block mb-1">Enseignant</label>
                <select
                  value={filterProfEnseignantId}
                  onChange={(e) => setFilterProfEnseignantId(e.target.value)}
                  className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                >
                  <option value="">Tous les enseignants</option>
                  {enseignants.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.nom} {p.prenom}
                    </option>
                  ))}
                </select>
              </div>

              {/* Classe */}
              <div>
                <label className="text-[11px] font-semibold text-on-surface block mb-1">Classe</label>
                <select
                  value={filterProfClasseId}
                  onChange={(e) => setFilterProfClasseId(e.target.value)}
                  className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                >
                  <option value="">Toutes les classes</option>
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nom} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              {/* Statut */}
              <div>
                <label className="text-[11px] font-semibold text-on-surface block mb-1">Statut du cours</label>
                <select
                  value={filterProfStatut}
                  onChange={(e) => setFilterProfStatut(e.target.value)}
                  className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                >
                  <option value="all">Tous les statuts</option>
                  <option value="present">Présent / Cours dispensé</option>
                  <option value="absent">Absent non justifié</option>
                  <option value="justifie">Absent justifié / Reporté</option>
                  <option value="rattrape">Cours rattrapé / Remplacé</option>
                </select>
              </div>

              {/* Année */}
              <div>
                <label className="text-[11px] font-semibold text-on-surface block mb-1">Année</label>
                <select
                  value={filterProfAnnee}
                  onChange={(e) => setFilterProfAnnee(e.target.value)}
                  className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                >
                  <option value="">Toutes</option>
                  {anneesDisponibles.map(yr => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              {/* Mois */}
              <div>
                <label className="text-[11px] font-semibold text-on-surface block mb-1">Mois</label>
                <select
                  value={filterProfMois}
                  onChange={(e) => setFilterProfMois(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                  className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                >
                  <option value="">Tous les mois</option>
                  {MOIS_FR.map((m, idx) => (
                    <option key={m} value={idx}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date précise */}
              <div>
                <label className="text-[11px] font-semibold text-on-surface block mb-1">Date exacte</label>
                <input
                  type="date"
                  value={filterProfDate}
                  onChange={(e) => setFilterProfDate(e.target.value)}
                  className="w-full p-1.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                />
              </div>
            </div>
          </div>

          {/* KPIS ENSEIGNANTS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-surface-container rounded-2xl border border-outline-variant p-4 text-center">
              <p className="text-2xl font-black text-on-surface">{kpisProfs.total}</p>
              <p className="text-xs text-on-surface-variant mt-0.5">Séances Enregistrées</p>
            </div>
            <div className="bg-green-50 dark:bg-green-950/30 rounded-2xl border border-green-200 dark:border-green-800 p-4 text-center">
              <p className="text-2xl font-black text-green-600 dark:text-green-400">{kpisProfs.presents}</p>
              <p className="text-xs text-green-700 dark:text-green-300 mt-0.5">Cours Dispensés (Présents)</p>
            </div>
            <div className="bg-red-50 dark:bg-red-950/30 rounded-2xl border border-red-200 dark:border-red-800 p-4 text-center">
              <p className="text-2xl font-black text-red-600 dark:text-red-400">{kpisProfs.absents}</p>
              <p className="text-xs text-red-700 dark:text-red-300 mt-0.5">Absences Professeurs</p>
            </div>
            <div className="bg-blue-50 dark:bg-blue-950/30 rounded-2xl border border-blue-200 dark:border-blue-800 p-4 text-center">
              <p className={`text-2xl font-black ${tauxColor(kpisProfs.taux)}`}>{kpisProfs.taux}%</p>
              <p className="text-xs text-on-surface-variant mt-0.5">Taux d'Effectivité</p>
            </div>
          </div>

          {/* TABLEAU DES ÉMARGEMENTS ENSEIGNANTS */}
          <div className="bg-surface-container rounded-2xl border border-outline-variant overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 border-b border-outline-variant flex items-center justify-between bg-surface-container-low">
              <span className="font-bold text-sm text-on-surface flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-primary" />
                <span>Registre des cours dispensés ({presencesProfsFiltrees.length} entrée(s))</span>
              </span>
            </div>

            {presencesProfsFiltrees.length === 0 ? (
              <div className="p-12 text-center text-on-surface-variant text-sm">
                Aucun pointage d'enseignant enregistré pour ces critères.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-surface-container-highest text-on-surface-variant uppercase font-bold border-b border-outline-variant text-[11px]">
                      <th className="py-3 px-4">Date & Horaire</th>
                      <th className="py-3 px-4">Professeur</th>
                      <th className="py-3 px-4">Classe & Matière</th>
                      <th className="py-3 px-3">Salle</th>
                      <th className="py-3 px-3 text-center">Statut</th>
                      <th className="py-3 px-4">Cahier de Texte / Sujet</th>
                      <th className="py-3 px-3">Renseigné Par</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant bg-surface-container-lowest">
                    {presencesProfsFiltrees.map(item => {
                      const isPresent = item.statut === 'present';
                      const isAbsent = item.statut === 'absent';
                      const isJustifie = item.statut === 'justifie';
                      const isRattrape = item.statut === 'rattrape';

                      return (
                        <tr key={item.id} className="hover:bg-surface-container-high/40 transition-colors">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-bold text-on-surface">
                              {new Date(item.date_cours).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                            </p>
                            {(item.heure_debut || item.heure_fin) && (
                              <p className="text-[10px] text-on-surface-variant font-mono">
                                {item.heure_debut || '—'} - {item.heure_fin || '—'}
                              </p>
                            )}
                          </td>

                          <td className="py-3 px-4 font-bold text-on-surface">
                            {item.enseignant_nom}
                          </td>

                          <td className="py-3 px-4">
                            <p className="font-semibold text-on-surface">{item.classe_nom}</p>
                            <p className="text-[10px] text-on-surface-variant">{item.matiere_nom || '—'}</p>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-md bg-surface-container-highest text-[10px] font-mono text-on-surface">
                              {item.salle || 'N/A'}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-center">
                            {isPresent && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300">
                                ✓ Cours Dispensé
                              </span>
                            )}
                            {isAbsent && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
                                ✗ Absent non justifié
                              </span>
                            )}
                            {isJustifie && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                ℹ Absent Justifié
                              </span>
                            )}
                            {isRattrape && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                                ⏱ Cours Rattrapé
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4 max-w-xs truncate">
                            <p className="text-on-surface font-medium truncate" title={item.cahier_texte || item.motif_absence}>
                              {item.cahier_texte || item.motif_absence || '—'}
                            </p>
                            {item.fichier_emargement && (
                              <a
                                href={item.fichier_emargement.url}
                                download={item.fichier_emargement.nom}
                                className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline mt-0.5"
                              >
                                <FileText className="w-3 h-3" />
                                <span>{item.fichier_emargement.nom}</span>
                              </a>
                            )}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap text-[11px] text-on-surface-variant">
                            {item.enregistre_par || 'DAC'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 1 : FEUILLE DE PRÉSENCE MANUELLE ÉTUDIANTS               */}
      {/* ============================================================== */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs">
          <div className="bg-surface-container-lowest w-full max-w-3xl rounded-3xl border border-outline-variant shadow-2xl flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between bg-surface-container-low shrink-0 rounded-t-3xl">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center font-bold">
                  <ClipboardCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-on-surface">Feuille d'Appel Manuelle des Étudiants</h3>
                  <p className="text-xs text-on-surface-variant">
                    Saisie directe de la présence par la Direction Académique / Secrétariat
                  </p>
                </div>
              </div>
              <button onClick={() => setShowManualModal(false)} className="p-2 rounded-full hover:bg-surface-container-highest">
                <X className="w-5 h-5 text-on-surface-variant" />
              </button>
            </div>

            <form onSubmit={handleSaveManualPresence} className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-surface-container p-4 rounded-2xl border border-outline-variant">
                <div>
                  <label className="text-[11px] font-bold text-on-surface block mb-1">Classe *</label>
                  <select
                    value={manualClasseId}
                    onChange={(e) => {
                      const cId = e.target.value;
                      setManualClasseId(cId);
                      const etuds = classeEtudiants.filter(ce => ce.classe_id === cId && ce.statut === 'actif').map(ce => ce.etudiant_id);
                      const m: Record<string, { statut: StatutPresence; motif: string }> = {};
                      etuds.forEach(id => { m[id] = { statut: 'present', motif: '' }; });
                      setManualPresences(m);
                    }}
                    className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                    required
                  >
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.nom} ({c.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-on-surface block mb-1">Matière</label>
                  <select
                    value={manualMatiereId}
                    onChange={(e) => setManualMatiereId(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                  >
                    <option value="">-- Séance Générale / Toutes --</option>
                    {classeMatieres
                      .filter(cm => cm.classe_id === manualClasseId)
                      .map(cm => {
                        const m = matieres.find(mat => mat.id === cm.matiere_id);
                        return m ? <option key={m.id} value={m.id}>{m.nom}</option> : null;
                      })}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-on-surface block mb-1">Date Séance *</label>
                  <input
                    type="date"
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-on-surface block mb-1">Horaire</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={manualHeureDebut}
                      onChange={(e) => setManualHeureDebut(e.target.value)}
                      placeholder="08:00"
                      className="w-1/2 p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none font-mono text-center"
                    />
                    <span className="text-xs text-on-surface-variant">-</span>
                    <input
                      type="text"
                      value={manualHeureFin}
                      onChange={(e) => setManualHeureFin(e.target.value)}
                      placeholder="10:00"
                      className="w-1/2 p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none font-mono text-center"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-b border-outline-variant pb-2">
                <span className="text-xs font-bold text-on-surface">
                  Liste des étudiants ({Object.keys(manualPresences).length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSetAllManual('present')}
                    className="px-3 py-1 rounded-full text-[11px] font-bold bg-green-100 text-green-700 hover:bg-green-200 transition-colors"
                  >
                    ✓ Tous Présents
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllManual('absent')}
                    className="px-3 py-1 rounded-full text-[11px] font-bold bg-red-100 text-red-700 hover:bg-red-200 transition-colors"
                  >
                    ✗ Tous Absents
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                {Object.keys(manualPresences).length === 0 ? (
                  <p className="text-xs text-on-surface-variant text-center py-6">Aucun étudiant actif dans cette classe.</p>
                ) : (
                  Object.keys(manualPresences).map(etudId => {
                    const etud = etudiants.find(e => e.id === etudId);
                    const current = manualPresences[etudId];
                    if (!etud) return null;

                    return (
                      <div
                        key={etudId}
                        className="p-3 rounded-2xl bg-surface-container border border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-xs text-on-surface truncate">
                            {etud.nom.toUpperCase()} {etud.prenom}
                          </p>
                          <p className="font-mono text-[10px] text-on-surface-variant">{etud.matricule}</p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleManualStatusChange(etudId, 'present')}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all ${
                              current?.statut === 'present'
                                ? 'bg-green-600 text-white shadow-xs'
                                : 'bg-surface-container-highest text-on-surface-variant hover:bg-green-100'
                            }`}
                          >
                            P (Présent)
                          </button>

                          <button
                            type="button"
                            onClick={() => handleManualStatusChange(etudId, 'absent')}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all ${
                              current?.statut === 'absent'
                                ? 'bg-red-600 text-white shadow-xs'
                                : 'bg-surface-container-highest text-on-surface-variant hover:bg-red-100'
                            }`}
                          >
                            A (Absent)
                          </button>

                          <button
                            type="button"
                            onClick={() => handleManualStatusChange(etudId, 'retard')}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all ${
                              current?.statut === 'retard'
                                ? 'bg-amber-600 text-white shadow-xs'
                                : 'bg-surface-container-highest text-on-surface-variant hover:bg-amber-100'
                            }`}
                          >
                            R (Retard)
                          </button>

                          <button
                            type="button"
                            onClick={() => handleManualStatusChange(etudId, 'justifie')}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all ${
                              current?.statut === 'justifie'
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'bg-surface-container-highest text-on-surface-variant hover:bg-blue-100'
                            }`}
                          >
                            J (Justifié)
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-3 border-t border-outline-variant flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-5 py-2.5 rounded-full border border-outline-variant text-xs font-bold text-on-surface hover:bg-surface-container-highest"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSavingManual || Object.keys(manualPresences).length === 0}
                  className="bg-primary text-on-primary hover:bg-primary/90 px-6 py-2.5 rounded-full font-bold text-xs shadow-xs transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {isSavingManual ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>Enregistrer la Feuille de Présence</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2 : POINTER LA PRÉSENCE D'UN PROFESSEUR EN SALLE        */}
      {/* ============================================================== */}
      {showModalProfPresence && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs">
          <div className="bg-surface-container-lowest w-full max-w-xl rounded-3xl border border-outline-variant shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-outline-variant mb-4">
              <h3 className="font-extrabold text-base text-on-surface flex items-center gap-2">
                <School className="w-5 h-5 text-primary" />
                <span>Pointer la Présence d'un Professeur en Salle</span>
              </h3>
              <button onClick={() => setShowModalProfPresence(false)} className="p-2 rounded-full hover:bg-surface-container-highest">
                <X className="w-5 h-5 text-on-surface-variant" />
              </button>
            </div>

            <form onSubmit={handleSaveProfPresence} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-on-surface block mb-1">Enseignant *</label>
                <select
                  value={profFormEnseignantId}
                  onChange={(e) => setProfFormEnseignantId(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                  required
                >
                  <option value="">-- Choisir un enseignant --</option>
                  {enseignants.map(p => (
                    <option key={p.id} value={p.id}>{p.nom} {p.prenom} ({p.departement || p.type_personnel})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-on-surface block mb-1">Classe *</label>
                  <select
                    value={profFormClasseId}
                    onChange={(e) => setProfFormClasseId(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                    required
                  >
                    <option value="">-- Choisir une classe --</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.nom} ({c.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-on-surface block mb-1">Matière</label>
                  <select
                    value={profFormMatiereId}
                    onChange={(e) => setProfFormMatiereId(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                  >
                    <option value="">-- Matière --</option>
                    {matieres.map(m => (
                      <option key={m.id} value={m.id}>{m.nom} ({m.code})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-on-surface block mb-1">Date Cours *</label>
                  <input
                    type="date"
                    value={profFormDate}
                    onChange={(e) => setProfFormDate(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-on-surface block mb-1">Début</label>
                  <input
                    type="text"
                    value={profFormHeureDebut}
                    onChange={(e) => setProfFormHeureDebut(e.target.value)}
                    placeholder="08:00"
                    className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none font-mono text-center"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-on-surface block mb-1">Fin</label>
                  <input
                    type="text"
                    value={profFormHeureFin}
                    onChange={(e) => setProfFormHeureFin(e.target.value)}
                    placeholder="10:00"
                    className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none font-mono text-center"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-on-surface block mb-1">Salle</label>
                  <select
                    value={profFormSalle}
                    onChange={(e) => setProfFormSalle(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                  >
                    <option value="">Salle standard</option>
                    {salles.map(s => (
                      <option key={s.id} value={s.nom}>{s.nom} ({s.code || s.type_salle})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-on-surface block mb-1">Statut effectivité *</label>
                  <select
                    value={profFormStatut}
                    onChange={(e: any) => setProfFormStatut(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none font-bold"
                  >
                    <option value="present">✅ Présent / Cours dispensé</option>
                    <option value="absent">❌ Absent non justifié</option>
                    <option value="justifie">ℹ Absent justifié / Reporté</option>
                    <option value="rattrape">⏱ Cours rattrapé / Remplacé</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-on-surface block mb-1">Cahier de texte / Thème abordé</label>
                <input
                  type="text"
                  placeholder="Ex: Chapitre 3 - Algorithmique avancée et graphes..."
                  value={profFormCahier}
                  onChange={(e) => setProfFormCahier(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                />
              </div>

              {profFormStatut !== 'present' && (
                <div>
                  <label className="text-xs font-bold text-on-surface block mb-1">Motif d'absence ou observation</label>
                  <input
                    type="text"
                    placeholder="Ex: Mission officielle, maladie signalée..."
                    value={profFormMotif}
                    onChange={(e) => setProfFormMotif(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                  />
                </div>
              )}

              <div className="pt-3 border-t border-outline-variant flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowModalProfPresence(false)}
                  className="px-4 py-2 rounded-full border border-outline-variant text-xs font-bold text-on-surface hover:bg-surface-container-highest"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSavingProf}
                  className="bg-primary text-on-primary hover:bg-primary/90 px-5 py-2 rounded-full font-bold text-xs shadow-xs transition-all disabled:opacity-50"
                >
                  {isSavingProf ? 'Enregistrement...' : 'Valider le Pointage'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3 : REMPLIR À PARTIR DU FICHIER FOURNI                   */}
      {/* ============================================================== */}
      {showModalImportFichier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-xs">
          <div className="bg-surface-container-lowest w-full max-w-lg rounded-3xl border border-outline-variant shadow-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-outline-variant mb-4">
              <h3 className="font-extrabold text-base text-on-surface flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-primary" />
                <span>Remplir les Présences depuis le Fichier Fourni</span>
              </h3>
              <button onClick={() => setShowModalImportFichier(false)} className="p-2 rounded-full hover:bg-surface-container-highest">
                <X className="w-5 h-5 text-on-surface-variant" />
              </button>
            </div>

            <form onSubmit={handleSaveImportFichier} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-on-surface block mb-1">
                  Joindre le document / feuille d'émargement (.pdf, .xlsx, .csv, .jpg, .png)
                </label>
                <input
                  type="file"
                  accept=".pdf,.xlsx,.xls,.csv,.png,.jpg,.jpeg"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const b64 = await fileToBase64(f);
                    setImportedFile({ nom: f.name, url: b64, taille: f.size });
                  }}
                  className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface"
                  required
                />
                {importedFile && (
                  <p className="text-[11px] text-green-600 font-bold mt-1">
                    ✓ Fichier chargé : {importedFile.nom}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-on-surface block mb-1">Date concernée</label>
                  <input
                    type="date"
                    value={importDate}
                    onChange={(e) => setImportDate(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-on-surface block mb-1">Classe concernée</label>
                  <select
                    value={importClasseId}
                    onChange={(e) => setImportClasseId(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                  >
                    <option value="">Toutes les classes</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.nom} ({c.code})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-on-surface block mb-1">Enseignant (si fichier spécifique)</label>
                <select
                  value={importEnseignantId}
                  onChange={(e) => setImportEnseignantId(e.target.value)}
                  className="w-full p-2 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                >
                  <option value="">Rapport multi-enseignants</option>
                  {enseignants.map(p => (
                    <option key={p.id} value={p.id}>{p.nom} {p.prenom}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-on-surface block mb-1">Remarques ou observations du DAC</label>
                <textarea
                  rows={2}
                  placeholder="Ex: Fiche d'émargement transmise par la loge des surveillants du bloc A..."
                  value={importComment}
                  onChange={(e) => setImportComment(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface outline-none"
                />
              </div>

              <div className="pt-3 border-t border-outline-variant flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowModalImportFichier(false)}
                  className="px-4 py-2 rounded-full border border-outline-variant text-xs font-bold text-on-surface hover:bg-surface-container-highest"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSavingImport || !importedFile}
                  className="bg-primary text-on-primary hover:bg-primary/90 px-5 py-2 rounded-full font-bold text-xs shadow-xs transition-all disabled:opacity-50"
                >
                  {isSavingImport ? 'Enregistrement...' : 'Valider & Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
