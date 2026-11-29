import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import {
  GraduationCap,
  Users,
  UserCheck,
  Award,
  FileCheck,
  Calendar,
  Clock,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Eye,
  FileDown,
  ChevronRight,
  BookOpen,
  Building,
  School,
  FileSpreadsheet,
  Download
} from 'lucide-react';
import type {
  PresenceEtudiant,
  PresenceEnseignant,
  Note,
  SoumissionNotes,
  SujetEvaluation,
  Classe,
  Matiere,
  Personnel
} from '../../types/academic';

export function SupervisionAcademiquePage() {
  const [activeTab, setActiveTab] = useState<'presences_etudiants' | 'presences_profs' | 'notes' | 'sujets' | 'emplois_du_temps'>('presences_etudiants');

  // Données Dexie synchronisées depuis Supabase
  const classes = useLiveQuery(() => db.classes.toArray()) || [];
  const matieres = useLiveQuery(() => db.matieres.toArray()) || [];
  const personnel = useLiveQuery(() => db.personnel.toArray()) || [];
  const etudiants = useLiveQuery(() => db.etudiants.toArray()) || [];
  const presencesEtudiants = useLiveQuery(() => db.presences_etudiants.toArray()) || [];
  const presencesProfs = useLiveQuery(() => db.presences_enseignants.toArray()) || [];
  const notes = useLiveQuery(() => db.notes.toArray()) || [];
  const soumissionsNotes = useLiveQuery(() => db.soumissions_notes.toArray()) || [];
  const sujets = useLiveQuery(() => db.sujets_evaluations.toArray()) || [];
  const emploisDuTemps = useLiveQuery(() => db.emplois_du_temps.toArray()) || [];
  const calendriers = useLiveQuery(() => db.calendriers_academiques.toArray()) || [];

  // Filtres globaux
  const [selectedClasse, setSelectedClasse] = useState<string>('all');
  const [selectedSemestre, setSelectedSemestre] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedMois, setSelectedMois] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Détail / Modal consultation
  const [viewSoumission, setViewSoumission] = useState<SoumissionNotes | null>(null);
  const [viewSujet, setViewSujet] = useState<SujetEvaluation | null>(null);

  // Map d'aides
  const classeMap = new Map<string, Classe>(classes.map(c => [c.id, c]));
  const matiereMap = new Map<string, Matiere>(matieres.map(m => [m.id, m]));
  const profMap = new Map<string, Personnel>(personnel.map(p => [p.id, p]));
  const etudiantMap = new Map<string, any>(etudiants.map(e => [e.id || e.matricule, e]));

  // 1. Filtrage Présences Étudiants
  const filteredPresencesEtudiants = presencesEtudiants.filter(p => {
    if (selectedClasse !== 'all' && p.classe_id !== selectedClasse) return false;
    if (selectedDate && p.date_seance !== selectedDate) return false;
    if (selectedMois !== 'all' && p.date_seance) {
      const mois = p.date_seance.slice(5, 7);
      if (mois !== selectedMois) return false;
    }
    if (searchTerm) {
      const etu = etudiantMap.get(p.etudiant_id);
      const str = `${etu?.nom || ''} ${etu?.prenom || ''} ${etu?.matricule || p.etudiant_id}`.toLowerCase();
      if (!str.includes(searchTerm.toLowerCase())) return false;
    }
    return true;
  });

  // Calcul KPI Étudiants
  const totalPresences = filteredPresencesEtudiants.length;
  const countPresents = filteredPresencesEtudiants.filter(p => p.statut === 'present').length;
  const countAbsents = filteredPresencesEtudiants.filter(p => p.statut === 'absent').length;
  const countRetards = filteredPresencesEtudiants.filter(p => p.statut === 'retard').length;
  const tauxAssiduite = totalPresences > 0 ? Math.round((countPresents / totalPresences) * 100) : 100;

  // 2. Filtrage Présences Profs en salle
  const filteredPresencesProfs = presencesProfs.filter(p => {
    if (selectedClasse !== 'all' && p.classe_id !== selectedClasse) return false;
    if (selectedDate && p.date_cours !== selectedDate) return false;
    if (selectedMois !== 'all' && p.date_cours) {
      const mois = p.date_cours.slice(5, 7);
      if (mois !== selectedMois) return false;
    }
    if (searchTerm) {
      const str = `${p.enseignant_nom || ''} ${p.matiere_nom || ''} ${p.classe_nom || ''}`.toLowerCase();
      if (!str.includes(searchTerm.toLowerCase())) return false;
    }
    return true;
  });

  // KPI Profs
  const totalSeancesProfs = filteredPresencesProfs.length;
  const profsPresents = filteredPresencesProfs.filter(p => p.statut === 'present').length;
  const profsAbsents = filteredPresencesProfs.filter(p => p.statut === 'absent').length;
  const tauxPresenceProfs = totalSeancesProfs > 0 ? Math.round((profsPresents / totalSeancesProfs) * 100) : 100;

  // 3. Filtrage Notes & Délibérations
  const filteredSoumissions = soumissionsNotes.filter(s => {
    if (selectedClasse !== 'all' && s.classe_id !== selectedClasse) return false;
    if (selectedSemestre !== 'all' && s.semestre !== selectedSemestre) return false;
    if (searchTerm) {
      const str = `${s.classe_nom} ${s.matiere_nom} ${s.enseignant_nom}`.toLowerCase();
      if (!str.includes(searchTerm.toLowerCase())) return false;
    }
    return true;
  });

  // 4. Filtrage Sujets
  const filteredSujets = sujets.filter(s => {
    if (selectedClasse !== 'all' && s.classe_id !== selectedClasse) return false;
    if (searchTerm) {
      const str = `${s.titre} ${s.classe_nom} ${s.matiere_nom} ${s.enseignant_nom}`.toLowerCase();
      if (!str.includes(searchTerm.toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* En-tête officiel de supervision DG */}
      <div className="bg-surface-container rounded-2xl p-6 border border-outline/10 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-primary font-semibold text-sm mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Direction Générale • Audit & Supervision
            </span>
            <span className="text-on-surface-variant">• Mode Lecture Seule Certifié</span>
          </div>
          <h1 className="text-2xl font-bold text-on-surface tracking-tight flex items-center gap-2">
            Supervision Pédagogique & Académique (DAC)
          </h1>
          <p className="text-on-surface-variant text-sm mt-1">
            Contrôle global des présences des étudiants, émargements des professeurs, validations des notes et sujets d'évaluations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-xs text-on-surface-variant font-medium">Statut de la synchronisation</p>
            <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">Direct DAC & Enseignants</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold">
            <School className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Navigation par Onglets */}
      <div className="flex flex-wrap gap-2 border-b border-outline/10 pb-2">
        <button
          onClick={() => setActiveTab('presences_etudiants')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
            activeTab === 'presences_etudiants'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          Présences Étudiants ({totalPresences})
        </button>

        <button
          onClick={() => setActiveTab('presences_profs')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
            activeTab === 'presences_profs'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          Émargements Profs en Salle ({totalSeancesProfs})
        </button>

        <button
          onClick={() => setActiveTab('notes')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
            activeTab === 'notes'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant'
          }`}
        >
          <Award className="w-4 h-4" />
          Notes & Délibérations Validées ({filteredSoumissions.length})
        </button>

        <button
          onClick={() => setActiveTab('sujets')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
            activeTab === 'sujets'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          Sujets d'Examens & Projets ({filteredSujets.length})
        </button>

        <button
          onClick={() => setActiveTab('emplois_du_temps')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
            activeTab === 'emplois_du_temps'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant'
          }`}
        >
          <Calendar className="w-4 h-4" />
          Emplois du Temps & Salles ({emploisDuTemps.length})
        </button>
      </div>

      {/* Barre de filtres interactive */}
      <div className="bg-surface-container rounded-2xl p-4 border border-outline/10 shadow-sm grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-on-surface-variant" />
          <input
            type="text"
            placeholder="Rechercher (nom, cours, prof...)"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-surface rounded-xl border border-outline/20 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div>
          <select
            value={selectedClasse}
            onChange={e => setSelectedClasse(e.target.value)}
            className="w-full px-3 py-2 bg-surface rounded-xl border border-outline/20 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">Toutes les classes</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.nom} ({c.filiere} {c.niveau})</option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={selectedMois}
            onChange={e => setSelectedMois(e.target.value)}
            className="w-full px-3 py-2 bg-surface rounded-xl border border-outline/20 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">Tous les mois</option>
            <option value="01">Janvier</option>
            <option value="02">Février</option>
            <option value="03">Mars</option>
            <option value="04">Avril</option>
            <option value="05">Mai</option>
            <option value="06">Juin</option>
            <option value="07">Juillet</option>
            <option value="08">Août</option>
            <option value="09">Septembre</option>
            <option value="10">Octobre</option>
            <option value="11">Novembre</option>
            <option value="12">Décembre</option>
          </select>
        </div>

        <div>
          <input
            type="date"
            value={selectedDate}
            onChange={e => setSelectedDate(e.target.value)}
            className="w-full px-3 py-2 bg-surface rounded-xl border border-outline/20 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. ONGLET PRÉSENCES ÉTUDIANTS                                             */}
      {/* ========================================================================= */}
      {activeTab === 'presences_etudiants' && (
        <div className="space-y-6">
          {/* Cartes KPI Étudiants */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface-container rounded-2xl p-5 border border-outline/10 shadow-sm">
              <p className="text-xs text-on-surface-variant font-medium">Taux Global d'Assiduité</p>
              <h3 className="text-2xl font-bold text-on-surface mt-1">{tauxAssiduite}%</h3>
              <div className="w-full bg-surface-container-high h-2 rounded-full mt-3 overflow-hidden">
                <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${tauxAssiduite}%` }} />
              </div>
            </div>

            <div className="bg-surface-container rounded-2xl p-5 border border-outline/10 shadow-sm">
              <p className="text-xs text-on-surface-variant font-medium">Présences Recensées</p>
              <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{countPresents}</h3>
              <p className="text-xs text-on-surface-variant mt-2">Ponctuels et en règle</p>
            </div>

            <div className="bg-surface-container rounded-2xl p-5 border border-outline/10 shadow-sm">
              <p className="text-xs text-on-surface-variant font-medium">Absences Signalées</p>
              <h3 className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">{countAbsents}</h3>
              <p className="text-xs text-on-surface-variant mt-2">Nécessitant suivi des tuteurs</p>
            </div>

            <div className="bg-surface-container rounded-2xl p-5 border border-outline/10 shadow-sm">
              <p className="text-xs text-on-surface-variant font-medium">Retards Notés</p>
              <h3 className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{countRetards}</h3>
              <p className="text-xs text-on-surface-variant mt-2">Arrivées après l'appel</p>
            </div>
          </div>

          {/* Tableau des présences */}
          <div className="bg-surface-container rounded-2xl border border-outline/10 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-outline/10 flex items-center justify-between">
              <h3 className="font-semibold text-on-surface text-base">Pointages des Séances Étudiants</h3>
              <span className="text-xs text-on-surface-variant bg-surface px-3 py-1 rounded-full border border-outline/10">
                {filteredPresencesEtudiants.length} enregistrements
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline/10 text-xs text-on-surface-variant uppercase tracking-wider bg-surface-container-high/40">
                    <th className="py-3 px-4 font-semibold">Date & Séance</th>
                    <th className="py-3 px-4 font-semibold">Classe & Filière</th>
                    <th className="py-3 px-4 font-semibold">Étudiant (Matricule & Nom)</th>
                    <th className="py-3 px-4 font-semibold">Statut</th>
                    <th className="py-3 px-4 font-semibold">Motif / Obs</th>
                    <th className="py-3 px-4 font-semibold">Opérateur</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline/10 text-sm">
                  {filteredPresencesEtudiants.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-on-surface-variant">
                        Aucun pointage étudiant correspondant aux filtres sélectionnés.
                      </td>
                    </tr>
                  ) : (
                    filteredPresencesEtudiants.slice(0, 50).map(p => {
                      const cl = classeMap.get(p.classe_id);
                      const etu = etudiantMap.get(p.etudiant_id);
                      return (
                        <tr key={p.id} className="hover:bg-surface-container-high/30 transition-colors">
                          <td className="py-3 px-4 font-medium text-on-surface">
                            <div>{p.date_seance}</div>
                            {p.heure_debut && <div className="text-xs text-on-surface-variant flex items-center gap-1"><Clock className="w-3 h-3" /> {p.heure_debut}</div>}
                          </td>
                          <td className="py-3 px-4 text-on-surface">
                            <span className="font-semibold">{cl?.nom || p.classe_id}</span>
                            <div className="text-xs text-on-surface-variant">{cl?.filiere} {cl?.niveau}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-on-surface">{etu ? `${etu.nom} ${etu.prenom}` : p.etudiant_id}</div>
                            <div className="text-xs text-primary font-mono">{etu?.matricule || '-'}</div>
                          </td>
                          <td className="py-3 px-4">
                            {p.statut === 'present' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                <CheckCircle2 className="w-3 h-3" /> Présent
                              </span>
                            )}
                            {p.statut === 'absent' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                <AlertCircle className="w-3 h-3" /> Absent
                              </span>
                            )}
                            {p.statut === 'retard' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                <Clock className="w-3 h-3" /> Retard
                              </span>
                            )}
                            {p.statut === 'justifie' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                Justifié
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-on-surface-variant">
                            {p.motif || '-'}
                          </td>
                          <td className="py-3 px-4 text-xs text-on-surface-variant font-mono">
                            {p.enregistre_par || 'DAC/Prof'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. ONGLET ÉMARGEMENTS DES PROFESSEURS EN SALLE                           */}
      {/* ========================================================================= */}
      {activeTab === 'presences_profs' && (
        <div className="space-y-6">
          {/* KPI Profs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-surface-container rounded-2xl p-5 border border-outline/10 shadow-sm">
              <p className="text-xs text-on-surface-variant font-medium">Taux d'Exécution des Cours</p>
              <h3 className="text-2xl font-bold text-on-surface mt-1">{tauxPresenceProfs}%</h3>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-2 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Séances tenues avec succès
              </p>
            </div>

            <div className="bg-surface-container rounded-2xl p-5 border border-outline/10 shadow-sm">
              <p className="text-xs text-on-surface-variant font-medium">Séances Dispensées (Présents)</p>
              <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{profsPresents} cours</h3>
              <p className="text-xs text-on-surface-variant mt-2">Émargement validé en salle</p>
            </div>

            <div className="bg-surface-container rounded-2xl p-5 border border-outline/10 shadow-sm">
              <p className="text-xs text-on-surface-variant font-medium">Cours Reportés ou Absences</p>
              <h3 className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">{profsAbsents} cours</h3>
              <p className="text-xs text-on-surface-variant mt-2">À reprogrammer par le DAC</p>
            </div>
          </div>

          {/* Tableau des cours des professeurs */}
          <div className="bg-surface-container rounded-2xl border border-outline/10 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-outline/10 flex items-center justify-between">
              <h3 className="font-semibold text-on-surface text-base">Suivi des Présences des Enseignants en Classe</h3>
              <span className="text-xs text-on-surface-variant bg-surface px-3 py-1 rounded-full border border-outline/10">
                {filteredPresencesProfs.length} cours répertoriés
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline/10 text-xs text-on-surface-variant uppercase tracking-wider bg-surface-container-high/40">
                    <th className="py-3 px-4 font-semibold">Date & Horaires</th>
                    <th className="py-3 px-4 font-semibold">Professeur</th>
                    <th className="py-3 px-4 font-semibold">Matière & Classe</th>
                    <th className="py-3 px-4 font-semibold">Salle</th>
                    <th className="py-3 px-4 font-semibold">Statut</th>
                    <th className="py-3 px-4 font-semibold">Cahier de Texte / Sujet</th>
                    <th className="py-3 px-4 font-semibold">Fiche d'Émargement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline/10 text-sm">
                  {filteredPresencesProfs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-on-surface-variant">
                        Aucun cours enseignant enregistré pour ces filtres.
                      </td>
                    </tr>
                  ) : (
                    filteredPresencesProfs.map(p => (
                      <tr key={p.id} className="hover:bg-surface-container-high/30 transition-colors">
                        <td className="py-3 px-4 font-medium text-on-surface">
                          <div>{p.date_cours}</div>
                          <div className="text-xs text-on-surface-variant">
                            {p.heure_debut && p.heure_fin ? `${p.heure_debut} - ${p.heure_fin}` : 'Horaire régulier'}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-medium text-on-surface">
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center text-xs">
                              {p.enseignant_nom ? p.enseignant_nom.charAt(0) : 'P'}
                            </div>
                            <div>
                              <div className="font-semibold">{p.enseignant_nom}</div>
                              <div className="text-xs text-on-surface-variant font-mono">Enseignant ISGI</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-on-surface">{p.matiere_nom || 'Cours programmé'}</div>
                          <div className="text-xs text-primary font-medium">{p.classe_nom}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-on-surface-variant">
                          <span className="px-2 py-1 rounded bg-surface border border-outline/10">
                            {p.salle || 'Salle assignée'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {p.statut === 'present' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              <CheckCircle2 className="w-3 h-3" /> Cours Donné
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                              <AlertCircle className="w-3 h-3" /> Absent / Report
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-on-surface-variant max-w-xs truncate">
                          {p.cahier_texte || p.motif_absence || 'Aucune observation saisie'}
                        </td>
                        <td className="py-3 px-4">
                          {p.fichier_emargement?.url ? (
                            <a
                              href={p.fichier_emargement.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              Fiche signée
                            </a>
                          ) : (
                            <span className="text-xs text-on-surface-variant italic">Non requise</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. ONGLET NOTES & DÉLIBÉRATIONS VALIDÉES PAR LE DAC                        */}
      {/* ========================================================================= */}
      {activeTab === 'notes' && (
        <div className="space-y-6">
          <div className="bg-surface-container rounded-2xl border border-outline/10 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-outline/10 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-on-surface text-base">Procès-Verbaux de Notes Transmis et Validés</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Consultation des soumissions officielles visées par la Direction Académique
                </p>
              </div>
              <span className="text-xs text-on-surface-variant bg-surface px-3 py-1 rounded-full border border-outline/10">
                {filteredSoumissions.length} relevés de notes
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline/10 text-xs text-on-surface-variant uppercase tracking-wider bg-surface-container-high/40">
                    <th className="py-3 px-4 font-semibold">Classe & Semestre</th>
                    <th className="py-3 px-4 font-semibold">Matière & Code</th>
                    <th className="py-3 px-4 font-semibold">Enseignant Titulaire</th>
                    <th className="py-3 px-4 font-semibold">Effectif & Moyenne</th>
                    <th className="py-3 px-4 font-semibold">Statut DAC</th>
                    <th className="py-3 px-4 font-semibold">Date Validation</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline/10 text-sm">
                  {filteredSoumissions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-on-surface-variant">
                        Aucun relevé de notes validé pour le moment.
                      </td>
                    </tr>
                  ) : (
                    filteredSoumissions.map(s => (
                      <tr key={s.id} className="hover:bg-surface-container-high/30 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-on-surface">{s.classe_nom}</div>
                          <div className="text-xs text-primary font-mono">{s.semestre} • {s.annee_academique}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-on-surface">{s.matiere_nom}</div>
                          <div className="text-xs text-on-surface-variant font-mono">{s.matiere_code}</div>
                        </td>
                        <td className="py-3 px-4 font-medium text-on-surface">
                          {s.enseignant_nom}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-on-surface">{s.nombre_etudiants} étudiants</div>
                          {s.moyenne_classe && (
                            <div className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                              Moy. {s.moyenne_classe.toFixed(2)} / 20
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {s.statut === 'VALIDE' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              <CheckCircle2 className="w-3 h-3" /> Validé & Publié
                            </span>
                          ) : s.statut === 'EN_ATTENTE' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                              <Clock className="w-3 h-3" /> En cours d'examen DAC
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                              Rejeté / À corriger
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-on-surface-variant">
                          {s.date_validation ? s.date_validation.slice(0, 10) : s.date_soumission.slice(0, 10)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => setViewSoumission(s)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium bg-surface-container-high hover:bg-primary hover:text-white transition-all text-on-surface"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Voir Fiche
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. ONGLET SUJETS D'EXAMENS & PROJETS                                      */}
      {/* ========================================================================= */}
      {activeTab === 'sujets' && (
        <div className="space-y-6">
          <div className="bg-surface-container rounded-2xl border border-outline/10 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-outline/10 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-on-surface text-base">Banque des Sujets d'Évaluations & Projets</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Suivi des dépôts de sujets par les enseignants et conformité des épreuves
                </p>
              </div>
              <span className="text-xs text-on-surface-variant bg-surface px-3 py-1 rounded-full border border-outline/10">
                {filteredSujets.length} sujets répertoriés
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline/10 text-xs text-on-surface-variant uppercase tracking-wider bg-surface-container-high/40">
                    <th className="py-3 px-4 font-semibold">Titre de l'Épreuve</th>
                    <th className="py-3 px-4 font-semibold">Matière & Classe</th>
                    <th className="py-3 px-4 font-semibold">Enseignant</th>
                    <th className="py-3 px-4 font-semibold">Date Limite / Dépôt</th>
                    <th className="py-3 px-4 font-semibold">Statut</th>
                    <th className="py-3 px-4 font-semibold text-right">Fichiers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline/10 text-sm">
                  {filteredSujets.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-on-surface-variant">
                        Aucun sujet d'évaluation enregistré.
                      </td>
                    </tr>
                  ) : (
                    filteredSujets.map(s => (
                      <tr key={s.id} className="hover:bg-surface-container-high/30 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-on-surface">{s.titre}</div>
                          <div className="text-xs text-primary font-medium">{s.type_evaluation}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-on-surface">{s.matiere_nom}</div>
                          <div className="text-xs text-on-surface-variant">{s.classe_nom}</div>
                        </td>
                        <td className="py-3 px-4 font-medium text-on-surface">
                          {s.enseignant_nom}
                        </td>
                        <td className="py-3 px-4 text-xs text-on-surface-variant">
                          <div>Limite: {s.date_limite}</div>
                          {s.date_depot && <div className="text-emerald-600 dark:text-emerald-400 font-medium">Déposé le: {s.date_depot.slice(0, 10)}</div>}
                        </td>
                        <td className="py-3 px-4">
                          {s.statut === 'valide' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              <CheckCircle2 className="w-3 h-3" /> Validé DAC
                            </span>
                          ) : s.statut === 'depose' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                              Déposé par le prof
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                              En attente de dépôt
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          {s.sujet_url && (
                            <a
                              href={s.sujet_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Sujet final
                            </a>
                          )}
                          {s.modele_url && (
                            <a
                              href={s.modele_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest"
                            >
                              Modèle DAC
                            </a>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. ONGLET EMPLOIS DU TEMPS & SALLES                                      */}
      {/* ========================================================================= */}
      {activeTab === 'emplois_du_temps' && (
        <div className="space-y-6">
          <div className="bg-surface-container rounded-2xl p-6 border border-outline/10 shadow-sm">
            <h3 className="font-semibold text-on-surface text-base mb-4">Grille des Créneaux Programmés par le DAC</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {emploisDuTemps.slice(0, 30).map(item => {
                const cl = classeMap.get(item.classe_id);
                const mat = matiereMap.get(item.matiere_id);
                const prof = profMap.get(item.enseignant_id);
                return (
                  <div key={item.id} className="bg-surface rounded-xl p-4 border border-outline/10 shadow-sm space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-primary/10 text-primary">
                        {item.jour_semaine}
                      </span>
                      <span className="text-xs font-mono text-on-surface-variant">
                        {item.heure_debut} - {item.heure_fin}
                      </span>
                    </div>
                    <div className="font-semibold text-on-surface text-sm">
                      {mat?.nom || 'Matière programmée'}
                    </div>
                    <div className="text-xs text-on-surface-variant flex items-center justify-between">
                      <span>Classe: <strong>{cl?.nom || item.classe_id}</strong></span>
                      <span>Salle: <strong>{item.salle || 'Non spécifiée'}</strong></span>
                    </div>
                    <div className="text-xs text-primary pt-1 border-t border-outline/10">
                      Prof. {prof ? `${prof.nom} ${prof.prenom}` : 'Enseignant assigné'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL FICHE SOUMISSION DE NOTES (CONSULTATION DG) */}
      {viewSoumission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-surface rounded-2xl max-w-2xl w-full p-6 border border-outline/10 shadow-xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-outline/10 pb-3">
              <div>
                <h3 className="text-lg font-bold text-on-surface">Procès-Verbal de Notes • {viewSoumission.classe_nom}</h3>
                <p className="text-xs text-on-surface-variant">{viewSoumission.matiere_nom} ({viewSoumission.matiere_code})</p>
              </div>
              <button
                onClick={() => setViewSoumission(null)}
                className="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm bg-surface-container p-4 rounded-xl">
              <div>
                <span className="text-xs text-on-surface-variant">Enseignant Titulaire:</span>
                <p className="font-semibold text-on-surface">{viewSoumission.enseignant_nom}</p>
              </div>
              <div>
                <span className="text-xs text-on-surface-variant">Période:</span>
                <p className="font-semibold text-on-surface">{viewSoumission.semestre} • {viewSoumission.annee_academique}</p>
              </div>
              <div>
                <span className="text-xs text-on-surface-variant">Effectif évalué:</span>
                <p className="font-semibold text-on-surface">{viewSoumission.nombre_etudiants} étudiants</p>
              </div>
              <div>
                <span className="text-xs text-on-surface-variant">Moyenne générale de la classe:</span>
                <p className="font-bold text-emerald-600 dark:text-emerald-400">
                  {viewSoumission.moyenne_classe ? `${viewSoumission.moyenne_classe.toFixed(2)} / 20` : 'En attente'}
                </p>
              </div>
            </div>

            {viewSoumission.notes && viewSoumission.notes.length > 0 ? (
              <div className="border border-outline/10 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-container-high/60 sticky top-0">
                    <tr>
                      <th className="p-2">Matricule</th>
                      <th className="p-2">Nom & Prénom</th>
                      <th className="p-2">CC</th>
                      <th className="p-2">Examen</th>
                      <th className="p-2">Moyenne Finale</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline/10">
                    {viewSoumission.notes.map((n, idx) => (
                      <tr key={idx} className="hover:bg-surface-container-high/20">
                        <td className="p-2 font-mono">{n.matricule}</td>
                        <td className="p-2 font-semibold">{n.nom} {n.prenom}</td>
                        <td className="p-2">{n.note_cc ?? '-'}</td>
                        <td className="p-2">{n.note_examen ?? '-'}</td>
                        <td className="p-2 font-bold text-primary">{n.note_finale ?? '-'} / 20</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant italic text-center py-4">
                Détail nominatif des notes archivé dans les registres académiques officiels du DAC.
              </p>
            )}

            <div className="flex justify-end pt-3 border-t border-outline/10">
              <button
                onClick={() => setViewSoumission(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium bg-surface-container-high hover:bg-surface-container-highest text-on-surface"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
