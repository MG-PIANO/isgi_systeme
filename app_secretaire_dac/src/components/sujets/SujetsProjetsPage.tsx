import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { 
  FolderKanban, 
  Send, 
  UploadCloud, 
  FileText, 
  FileCheck, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertCircle, 
  Plus, 
  Search, 
  Filter, 
  Download, 
  Eye, 
  Edit3, 
  Trash2, 
  School, 
  BookOpen, 
  User, 
  Calendar, 
  MessageSquare,
  Sparkles,
  Paperclip,
  Check,
  X,
  ExternalLink,
  HelpCircle,
  Users,
  CheckSquare,
  Square,
  Layers,
  ArrowRight
} from 'lucide-react';
import { db } from '../../db/db';
import { supabase } from '../../db/supabaseClient';
import type { SujetEvaluation, Classe, Matiere, Personnel } from '../../types';
import { cn } from '../../lib/utils';
import { fileToBase64, formatFileSize, downloadAttachment } from '../../utils/fileHelpers';
import {
  TOUS_LES_SEMESTRES,
  getSemestresForClasse,
  getDefaultSemestreForClasse,
  formatSemestreLabel
} from '../../utils/academicSemestres';

export function SujetsProjetsPage() {
  const currentUser = JSON.parse(localStorage.getItem('secretaire_dac_user') || '{"id":"sec_dac_default","nom":"Mme KOUBÉMBI (Secrétaire DAC)","role":"Secrétaire DAC"}');

  const [activeTab, setActiveTab] = useState<'liste' | 'nouvelle_demande'>('liste');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatut, setFilterStatut] = useState<string>('all');
  const [filterClasse, setFilterClasse] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');

  // Modal d'examen & validation DAC / Secrétaire DAC
  const [selectedSujetToReview, setSelectedSujetToReview] = useState<SujetEvaluation | null>(null);
  const [reviewComments, setReviewComments] = useState('');

  // Modal de simulation de dépôt professeur
  const [selectedSujetToSimulate, setSelectedSujetToSimulate] = useState<SujetEvaluation | null>(null);
  const [simulatedFile, setSimulatedFile] = useState<{ nom: string; url: string; taille: number } | null>(null);
  const [simulatedComment, setSimulatedComment] = useState('');

  // Mode d'envoi de la demande
  const [modeEnvoi, setModeEnvoi] = useState<'groupe' | 'individuel'>('groupe');
  
  // Sélection multiple pour l'envoi groupé
  const [selectedProfIds, setSelectedProfIds] = useState<string[]>([]);
  const [searchProfFilter, setSearchProfFilter] = useState('');
  const [multiAssignmentMode, setMultiAssignmentMode] = useState<'auto' | 'custom'>('auto');

  // Formulaire nouvelle demande vers Prof
  const [formClasseId, setFormClasseId] = useState('');
  const [formMatiereId, setFormMatiereId] = useState('');
  const [formEnseignantId, setFormEnseignantId] = useState('');
  const [formSemestre, setFormSemestre] = useState('S1');
  const [formTypeEval, setFormTypeEval] = useState<'Examen Final' | 'Projet' | 'DST' | 'Rattrapage'>('Examen Final');
  const [formTitre, setFormTitre] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDateLimite, setFormDateLimite] = useState('');
  const [modeleFile, setModeleFile] = useState<{ nom: string; url: string; taille: number } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Données Dexie en direct
  const sujets = useLiveQuery(() => db.sujets_evaluations.toArray()) || [];
  const classes = useLiveQuery(() => db.classes.toArray()) || [];
  const matieres = useLiveQuery(() => db.matieres.toArray()) || [];
  const personnel = useLiveQuery(() => db.personnel.toArray()) || [];
  const classeMatieres = useLiveQuery(() => db.classe_matieres.toArray()) || [];

  // Enseignants filtrés
  const enseignants = personnel.filter(p => 
    p.type_personnel?.toLowerCase() === 'enseignant' || 
    p.fonction?.toLowerCase().includes('enseignant') || 
    p.fonction?.toLowerCase().includes('prof') ||
    p.departement?.toLowerCase().includes('enseign')
  );

  // Liste des profs filtrés par la barre de recherche dans l'envoi groupé
  const filteredProfsForMulti = enseignants.filter(p => {
    if (!searchProfFilter.trim()) return true;
    const q = searchProfFilter.toLowerCase();
    const fullName = `${p.nom} ${p.prenom}`.toLowerCase();
    const dept = (p.departement || '').toLowerCase();
    const phone = (p.telephone || '').toLowerCase();
    const email = (p.email || '').toLowerCase();
    return fullName.includes(q) || dept.includes(q) || phone.includes(q) || email.includes(q);
  });

  const handleSelectAllProfs = () => {
    const ids = filteredProfsForMulti.map(p => p.id);
    setSelectedProfIds(Array.from(new Set([...selectedProfIds, ...ids])));
  };

  const handleDeselectAllProfs = () => {
    setSelectedProfIds([]);
  };

  const handleToggleProf = (profId: string) => {
    if (selectedProfIds.includes(profId)) {
      setSelectedProfIds(selectedProfIds.filter(id => id !== profId));
    } else {
      setSelectedProfIds([...selectedProfIds, profId]);
    }
  };

  // Quand on choisit une classe et matière en mode individuel, auto-détecter le prof associé
  const handleClasseOrMatiereChange = (cId: string, mId: string) => {
    if (cId && mId) {
      const link = classeMatieres.find(cm => cm.classe_id === cId && cm.matiere_id === mId);
      if (link && link.enseignant_id) {
        setFormEnseignantId(link.enseignant_id);
        return;
      }
    }
  };

  // Upload du fichier modèle
  const handleUploadModele = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      alert('Le fichier ne doit pas dépasser 20 Mo.');
      return;
    }

    try {
      const base64Url = await fileToBase64(file);
      setModeleFile({
        nom: file.name,
        url: base64Url,
        taille: file.size
      });
    } catch (err) {
      console.error(err);
      alert('Erreur lors du chargement du fichier modèle.');
    }
  };

  // Upload du sujet par le professeur (simulateur)
  const handleUploadSujetSimulate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const base64Url = await fileToBase64(file);
      setSimulatedFile({
        nom: file.name,
        url: base64Url,
        taille: file.size
      });
    } catch (err) {
      console.error(err);
      alert('Erreur lors du chargement du sujet.');
    }
  };

  // Création / Envoi de la demande (Mode Individuel ou Mode Groupé)
  const handleCreateDemande = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formDateLimite) {
      alert('Veuillez renseigner une date limite impérative pour le dépôt du sujet.');
      return;
    }

    const now = new Date().toISOString();
    setIsSubmitting(true);

    try {
      if (modeEnvoi === 'groupe') {
        // ENVOI GROUPÉ À PLUSIEURS ENSEIGNANTS
        if (selectedProfIds.length === 0) {
          alert('Veuillez sélectionner au moins un enseignant destinataire.');
          setIsSubmitting(false);
          return;
        }

        const newSujetsToInsert: SujetEvaluation[] = [];

        for (const profId of selectedProfIds) {
          const prof = personnel.find(p => p.id === profId);
          if (!prof) continue;

          // Recherche des matières & classes attribuées à ce professeur
          const profAssignments = classeMatieres.filter(cm => cm.enseignant_id === profId);
          let assignedClasseId = 'multi';
          let assignedClasseNom = 'Toutes classes concernées';
          let assignedMatiereId = 'multi';
          let assignedMatiereNom = prof.departement || prof.fonction || 'Matière enseignée';

          if (multiAssignmentMode === 'custom' && formClasseId) {
            const cl = classes.find(c => c.id === formClasseId);
            if (cl) {
              assignedClasseId = cl.id;
              assignedClasseNom = `${cl.nom} (${cl.code})`;
            }
            if (formMatiereId) {
              const mt = matieres.find(m => m.id === formMatiereId);
              if (mt) {
                assignedMatiereId = mt.id;
                assignedMatiereNom = mt.nom;
              }
            }
          } else if (profAssignments.length > 0) {
            const first = profAssignments[0];
            const cl = classes.find(c => c.id === first.classe_id);
            const mt = matieres.find(m => m.id === first.matiere_id);
            if (cl) {
              assignedClasseId = cl.id;
              assignedClasseNom = `${cl.nom} (${cl.code})`;
            }
            if (mt) {
              assignedMatiereId = mt.id;
              assignedMatiereNom = mt.nom;
            }
          }

          const newId = `sujet_${Date.now()}_${profId.slice(-6)}_${Math.random().toString(36).substring(2, 6)}`;
          const titreFinal = formTitre.trim() 
            ? `${formTitre.trim()} - ${assignedMatiereNom}` 
            : `${formTypeEval} ${formSemestre} - ${assignedMatiereNom}`;

          const newSujet: SujetEvaluation = {
            id: newId,
            classe_id: assignedClasseId,
            classe_nom: assignedClasseNom,
            matiere_id: assignedMatiereId,
            matiere_nom: assignedMatiereNom,
            enseignant_id: profId,
            enseignant_nom: `${prof.nom.toUpperCase()} ${prof.prenom}`,
            type_evaluation: formTypeEval,
            semestre: formSemestre,
            titre: titreFinal,
            description: formDescription,
            date_limite: formDateLimite,
            modele_nom: modeleFile ? modeleFile.nom : 'Canevas_Officiel_Sujet_Examen_ISGI.docx',
            modele_url: modeleFile ? modeleFile.url : '#',
            modele_taille: modeleFile ? modeleFile.taille : 48500,
            statut: 'en_attente_depot',
            created_by: currentUser.id,
            created_at: now,
            updated_at: now
          };

          newSujetsToInsert.push(newSujet);

          // Notification pour chaque enseignant
          await db.notifications.add({
            id: `notif_sujet_req_${newId}`,
            user_id: profId,
            type: 'demande_sujet',
            titre: `Demande de sujet : ${formTypeEval} (${formSemestre})`,
            description: `Le Secrétariat Académique vous invite à télécharger le modèle d'examen et à soumettre votre sujet avant le ${new Date(formDateLimite).toLocaleDateString('fr-FR')}.`,
            auteur_nom: currentUser.nom,
            auteur_role: currentUser.role || 'Secrétaire DAC',
            lien_tab: 'sujets',
            lien_id: newId,
            lu: false,
            created_at: now
          });
        }

        // Ajout en masse dans Dexie
        await db.sujets_evaluations.bulkAdd(newSujetsToInsert);

        // Synchronisation Supabase en arrière-plan
        try {
          await supabase.from('sujets_evaluations').upsert(newSujetsToInsert);
        } catch (supaErr) {
          console.warn('Sync Supabase sujets:', supaErr);
        }

        alert(`✅ Modèle et demande d'évaluation envoyés avec succès à ${newSujetsToInsert.length} enseignant(s) !`);
      } else {
        // ENVOI INDIVIDUEL (CIBLÉ)
        if (!formClasseId || !formMatiereId || !formEnseignantId) {
          alert('Veuillez sélectionner la Classe, la Matière et le Professeur.');
          setIsSubmitting(false);
          return;
        }

        const selClasse = classes.find(c => c.id === formClasseId);
        const selMatiere = matieres.find(m => m.id === formMatiereId);
        const selProf = personnel.find(p => p.id === formEnseignantId);

        const newId = `sujet_${Date.now()}`;
        const newSujet: SujetEvaluation = {
          id: newId,
          classe_id: formClasseId,
          classe_nom: selClasse ? `${selClasse.nom} (${selClasse.code})` : 'Classe',
          matiere_id: formMatiereId,
          matiere_nom: selMatiere ? selMatiere.nom : 'Matière',
          enseignant_id: formEnseignantId,
          enseignant_nom: selProf ? `${selProf.nom.toUpperCase()} ${selProf.prenom}` : 'Enseignant',
          type_evaluation: formTypeEval,
          semestre: formSemestre,
          titre: formTitre || `${formTypeEval} - ${selMatiere?.nom || ''}`,
          description: formDescription,
          date_limite: formDateLimite,
          modele_nom: modeleFile ? modeleFile.nom : 'Canevas_Officiel_Sujet_Examen_ISGI.docx',
          modele_url: modeleFile ? modeleFile.url : '#',
          modele_taille: modeleFile ? modeleFile.taille : 48500,
          statut: 'en_attente_depot',
          created_by: currentUser.id,
          created_at: now,
          updated_at: now
        };

        await db.sujets_evaluations.add(newSujet);

        // Notification pour le professeur
        await db.notifications.add({
          id: `notif_sujet_req_${newId}`,
          user_id: formEnseignantId,
          type: 'demande_sujet',
          titre: `Demande de sujet : ${formTypeEval}`,
          description: `Le Secrétariat Académique vous invite à déposer le sujet pour ${selMatiere?.nom} (${selClasse?.code}). Date limite : ${new Date(formDateLimite).toLocaleDateString('fr-FR')}.`,
          auteur_nom: currentUser.nom,
          auteur_role: currentUser.role || 'Secrétaire DAC',
          lien_tab: 'sujets',
          lien_id: newId,
          lu: false,
          created_at: now
        });

        try {
          await supabase.from('sujets_evaluations').upsert([newSujet]);
        } catch (supaErr) {
          console.warn('Sync Supabase sujet:', supaErr);
        }

        alert('✅ Demande de sujet transmise avec succès au professeur !');
      }

      // Reset form
      setFormTitre('');
      setFormDescription('');
      setFormDateLimite('');
      setModeleFile(null);
      setSelectedProfIds([]);
      setActiveTab('liste');
    } catch (err) {
      console.error(err);
      alert('Erreur lors de la création de la demande.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Validation ou Rejet
  const handleValiderSujet = async (statut: 'valide' | 'a_corriger') => {
    if (!selectedSujetToReview) return;
    try {
      const now = new Date().toISOString();
      await db.sujets_evaluations.update(selectedSujetToReview.id, {
        statut,
        commentaires_dac: reviewComments.trim() || undefined,
        updated_at: now
      });

      // Notification envoyée au professeur
      await db.notifications.add({
        id: `notif_val_${selectedSujetToReview.id}_${Date.now()}`,
        user_id: selectedSujetToReview.enseignant_id,
        type: statut === 'valide' ? 'sujet_valide' : 'sujet_rejet',
        titre: statut === 'valide' ? 'Sujet validé par le Secrétariat Académique' : 'Demande de correction sur votre sujet',
        description: statut === 'valide' 
          ? `Votre sujet de ${selectedSujetToReview.matiere_nom} (${selectedSujetToReview.classe_nom}) a été validé.`
          : `Remarques DAC / Secrétariat : ${reviewComments.trim() || 'Des ajustements sont attendus sur le sujet déposé.'}`,
        auteur_nom: currentUser.nom,
        auteur_role: currentUser.role || 'Secrétaire DAC',
        lien_tab: 'sujets',
        lien_id: selectedSujetToReview.id,
        lu: false,
        created_at: now
      });

      try {
        await supabase.from('sujets_evaluations').update({
          statut,
          commentaires_dac: reviewComments.trim() || null,
          updated_at: now
        }).eq('id', selectedSujetToReview.id);
      } catch (e) {
        console.warn('Sync supabase err:', e);
      }

      setSelectedSujetToReview(null);
      setReviewComments('');
    } catch (err) {
      console.error(err);
      alert('Erreur lors de la mise à jour du statut.');
    }
  };

  // Simulation de dépôt de sujet par le professeur
  const handleConfirmSimulationDepot = async () => {
    if (!selectedSujetToSimulate || !simulatedFile) {
      alert('Veuillez joindre un fichier de sujet pour simuler le dépôt.');
      return;
    }

    try {
      const now = new Date().toISOString();
      await db.sujets_evaluations.update(selectedSujetToSimulate.id, {
        statut: 'depose',
        sujet_nom: simulatedFile.nom,
        sujet_url: simulatedFile.url,
        sujet_taille: simulatedFile.taille,
        date_depot: now,
        updated_at: now
      });

      // Notification envoyée au DAC / Secrétaire
      await db.notifications.add({
        id: `notif_depot_${selectedSujetToSimulate.id}_${Date.now()}`,
        user_id: currentUser.id,
        type: 'sujet_depose',
        titre: `Nouveau sujet déposé : ${selectedSujetToSimulate.matiere_nom}`,
        description: `L'enseignant ${selectedSujetToSimulate.enseignant_nom} a déposé son sujet d'examen pour la classe ${selectedSujetToSimulate.classe_nom}.`,
        auteur_nom: selectedSujetToSimulate.enseignant_nom,
        auteur_role: 'Enseignant',
        lien_tab: 'sujets',
        lien_id: selectedSujetToSimulate.id,
        lu: false,
        created_at: now
      });

      try {
        await supabase.from('sujets_evaluations').update({
          statut: 'depose',
          sujet_nom: simulatedFile.nom,
          sujet_url: simulatedFile.url,
          sujet_taille: simulatedFile.taille,
          date_depot: now,
          updated_at: now
        }).eq('id', selectedSujetToSimulate.id);
      } catch (e) {
        console.warn('Sync supabase err:', e);
      }

      setSelectedSujetToSimulate(null);
      setSimulatedFile(null);
      setSimulatedComment('');
      alert('Dépôt simulé avec succès ! Le sujet apparaît maintenant comme "Déposé (À valider)" dans la boîte de réception.');
    } catch (err) {
      console.error(err);
      alert('Erreur lors du dépôt.');
    }
  };

  // Supprimer un enregistrement
  const handleDeleteSujet = async (id: string, titre: string) => {
    if (confirm(`Confirmez-vous la suppression de l'enregistrement "${titre}" ?`)) {
      await db.sujets_evaluations.delete(id);
      try {
        await supabase.from('sujets_evaluations').delete().eq('id', id);
      } catch (e) {
        console.warn('Sync supabase delete err:', e);
      }
    }
  };

  // Filtrage de la liste
  const filteredSujets = sujets.filter(s => {
    if (filterStatut !== 'all' && s.statut !== filterStatut) return false;
    if (filterClasse !== 'all' && s.classe_id !== filterClasse) return false;
    if (filterType !== 'all' && s.type_evaluation !== filterType) return false;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchMatiere = (s.matiere_nom || '').toLowerCase().includes(q);
      const matchClasse = (s.classe_nom || '').toLowerCase().includes(q);
      const matchProf = (s.enseignant_nom || '').toLowerCase().includes(q);
      const matchTitre = (s.titre || '').toLowerCase().includes(q);
      return matchMatiere || matchClasse || matchProf || matchTitre;
    }
    return true;
  });

  // Statistiques
  const countTotal = sujets.length;
  const countEnAttente = sujets.filter(s => s.statut === 'en_attente_depot').length;
  const countDeposes = sujets.filter(s => s.statut === 'depose').length;
  const countValides = sujets.filter(s => s.statut === 'valide').length;

  return (
    <div className="space-y-6">
      {/* En-tête principal */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container-low p-6 rounded-3xl border border-outline-variant/60 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold">
            <FolderKanban className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-on-surface">Sujets d’Examens & Projets Académiques</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-primary/15 text-primary border border-primary/20">
                Secrétariat DAC
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Envoi des modèles d'épreuves (individuel ou groupé à plusieurs enseignants) et réception sécurisée des sujets.
            </p>
          </div>
        </div>

        {/* Boutons d'action tabs */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('liste')}
            className={cn(
              "px-4 py-2 text-xs font-semibold rounded-xl transition-all flex items-center gap-2",
              activeTab === 'liste'
                ? "bg-primary text-on-primary shadow-xs"
                : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
            )}
          >
            <FileText className="w-4 h-4" />
            <span>Suivi & Réception ({sujets.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('nouvelle_demande')}
            className={cn(
              "px-4 py-2 text-xs font-semibold rounded-xl transition-all flex items-center gap-2",
              activeTab === 'nouvelle_demande'
                ? "bg-primary text-on-primary shadow-xs"
                : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
            )}
          >
            <Send className="w-4 h-4" />
            <span>Envoyer un Modèle aux Profs</span>
          </button>
        </div>
      </div>

      {/* Cartes de Synthèse / KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/50 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center font-bold">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-on-surface-variant font-medium">Total Sujets Demandés</p>
            <p className="text-xl font-black text-on-surface">{countTotal}</p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/50 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-on-surface-variant font-medium">En Attente de Dépôt</p>
            <p className="text-xl font-black text-on-surface">{countEnAttente}</p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/50 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center font-bold relative">
            <UploadCloud className="w-5 h-5" />
            {countDeposes > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-indigo-600 animate-ping" />
            )}
          </div>
          <div>
            <p className="text-[11px] text-on-surface-variant font-medium">Reçus (À Valider)</p>
            <p className="text-xl font-black text-indigo-600 dark:text-indigo-400">{countDeposes}</p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/50 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-on-surface-variant font-medium">Sujets Validés ISGI</p>
            <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">{countValides}</p>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* VUE 1 : TABLEAU DE BORD & LISTE DES SUJETS REÇUS */}
      {/* ==================================================================== */}
      {activeTab === 'liste' && (
        <div className="space-y-4">
          {/* Barre de filtres */}
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/50 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[220px] relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
              <input
                type="text"
                placeholder="Rechercher par matière, classe, professeur ou titre..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary"
              />
            </div>

            {/* Filtre Statut */}
            <select
              value={filterStatut}
              onChange={(e) => setFilterStatut(e.target.value)}
              className="px-3 py-2 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary"
            >
              <option value="all">Tous les Statuts</option>
              <option value="en_attente_depot">En Attente de Dépôt</option>
              <option value="depose">Déposé (À Valider)</option>
              <option value="valide">Validé</option>
              <option value="a_corriger">À Corriger</option>
            </select>

            {/* Filtre Classe */}
            <select
              value={filterClasse}
              onChange={(e) => setFilterClasse(e.target.value)}
              className="px-3 py-2 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary"
            >
              <option value="all">Toutes les Classes</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>{c.nom} ({c.code})</option>
              ))}
            </select>

            {/* Filtre Type */}
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-2 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary"
            >
              <option value="all">Tous les Types</option>
              <option value="Examen Final">Examen Final</option>
              <option value="Projet">Projet</option>
              <option value="DST">DST</option>
              <option value="Rattrapage">Rattrapage</option>
            </select>
          </div>

          {/* Tableau des sujets */}
          <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-3xl overflow-hidden shadow-xs">
            {filteredSujets.length === 0 ? (
              <div className="py-16 text-center text-on-surface-variant">
                <FolderKanban className="w-12 h-12 mx-auto text-outline-variant mb-2 opacity-50" />
                <p className="font-semibold text-sm">Aucun sujet trouvé</p>
                <p className="text-xs text-on-surface-variant mt-1">
                  Lancez une nouvelle demande en envoyant le modèle de sujet aux professeurs.
                </p>
                <button
                  onClick={() => setActiveTab('nouvelle_demande')}
                  className="mt-4 px-4 py-2 bg-primary text-on-primary text-xs font-bold rounded-xl hover:bg-primary/90 transition-colors shadow-xs"
                >
                  Envoyer un Modèle
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-container-low/70 border-b border-outline-variant text-on-surface-variant uppercase text-[10px] font-bold tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4">Épreuve & Titre</th>
                      <th className="py-3.5 px-4">Classe</th>
                      <th className="py-3.5 px-4">Matière</th>
                      <th className="py-3.5 px-4">Professeur Assigné</th>
                      <th className="py-3.5 px-4">Date Limite</th>
                      <th className="py-3.5 px-4">Statut</th>
                      <th className="py-3.5 px-4">Fichiers (Modèle & Sujet)</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/40 text-on-surface">
                    {filteredSujets.map((sujet) => {
                      const isPastDeadline = new Date(sujet.date_limite).getTime() < Date.now();

                      return (
                        <tr key={sujet.id} className="hover:bg-surface-container-low/40 transition-colors">
                          {/* Titre & Type */}
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-on-surface">{sujet.titre}</div>
                            <span className={cn(
                              "inline-block mt-1 text-[9px] font-bold px-2 py-0.5 rounded-full",
                              sujet.type_evaluation === 'Examen Final' && "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
                              sujet.type_evaluation === 'Projet' && "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300",
                              sujet.type_evaluation === 'DST' && "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
                              sujet.type_evaluation === 'Rattrapage' && "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                            )}>
                              {sujet.type_evaluation} • {sujet.semestre || 'S1'}
                            </span>
                          </td>

                          {/* Classe */}
                          <td className="py-3.5 px-4 font-medium text-on-surface-variant">
                            {sujet.classe_nom}
                          </td>

                          {/* Matière */}
                          <td className="py-3.5 px-4 font-bold text-primary">
                            {sujet.matiere_nom}
                          </td>

                          {/* Professeur */}
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-on-surface">{sujet.enseignant_nom}</div>
                          </td>

                          {/* Date Limite */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className={cn(
                              "font-semibold flex items-center gap-1",
                              isPastDeadline && sujet.statut === 'en_attente_depot' ? "text-error font-bold" : "text-on-surface"
                            )}>
                              <Calendar className="w-3.5 h-3.5 opacity-70" />
                              <span>{new Date(sujet.date_limite).toLocaleDateString('fr-FR')}</span>
                            </div>
                            {isPastDeadline && sujet.statut === 'en_attente_depot' && (
                              <span className="text-[10px] text-error font-semibold flex items-center gap-0.5 mt-0.5">
                                <AlertCircle className="w-3 h-3" /> Délai dépassé
                              </span>
                            )}
                          </td>

                          {/* Statut */}
                          <td className="py-3.5 px-4">
                            {sujet.statut === 'en_attente_depot' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                                <Clock className="w-3 h-3" />
                                <span>En attente dépôt</span>
                              </span>
                            )}
                            {sujet.statut === 'depose' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/20">
                                <UploadCloud className="w-3 h-3" />
                                <span>Reçu (À valider)</span>
                              </span>
                            )}
                            {sujet.statut === 'valide' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Validé</span>
                              </span>
                            )}
                            {sujet.statut === 'a_corriger' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
                                <XCircle className="w-3 h-3" />
                                <span>À Corriger</span>
                              </span>
                            )}
                          </td>

                          {/* Fichiers Modèle & Sujet Déposé */}
                          <td className="py-3.5 px-4">
                            <div className="flex flex-col gap-1.5">
                              {/* Modèle fourni */}
                              {sujet.modele_nom && (
                                <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
                                  <Paperclip className="w-3.5 h-3.5 text-primary" />
                                  <span className="truncate max-w-[130px] font-medium" title={sujet.modele_nom}>
                                    Modèle : {sujet.modele_nom}
                                  </span>
                                  <button
                                    onClick={() => downloadAttachment(sujet.modele_url || '#', sujet.modele_nom || 'Modele.docx')}
                                    className="p-1 hover:text-primary transition-colors"
                                    title="Télécharger le modèle"
                                  >
                                    <Download className="w-3 h-3" />
                                  </button>
                                </div>
                              )}

                              {/* Sujet déposé par le prof */}
                              {sujet.sujet_nom ? (
                                <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
                                  <FileText className="w-3.5 h-3.5" />
                                  <span className="truncate max-w-[130px]" title={sujet.sujet_nom}>
                                    Sujet : {sujet.sujet_nom}
                                  </span>
                                  <button
                                    onClick={() => downloadAttachment(sujet.sujet_url || '#', sujet.sujet_nom || 'Sujet.pdf')}
                                    className="p-1 hover:text-emerald-900 transition-colors"
                                    title="Télécharger le sujet déposé"
                                  >
                                    <Download className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[10px] text-on-surface-variant italic">Pas encore déposé</span>
                              )}
                            </div>
                          </td>

                          {/* Actions */}
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Bouton Valider / Examiner (si déposé) */}
                              {sujet.statut === 'depose' && (
                                <button
                                  onClick={() => {
                                    setSelectedSujetToReview(sujet);
                                    setReviewComments(sujet.commentaires_dac || '');
                                  }}
                                  className="px-2.5 py-1.5 bg-primary text-on-primary text-[11px] font-bold rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-1 shadow-xs"
                                  title="Examiner et valider ce sujet"
                                >
                                  <FileCheck className="w-3.5 h-3.5" />
                                  <span>Valider</span>
                                </button>
                              )}

                              {/* Bouton Simuler Dépôt Professeur (si en attente) */}
                              {sujet.statut === 'en_attente_depot' && (
                                <button
                                  onClick={() => {
                                    setSelectedSujetToSimulate(sujet);
                                    setSimulatedFile(null);
                                    setSimulatedComment('');
                                  }}
                                  className="px-2.5 py-1.5 bg-surface-container-highest text-primary text-[11px] font-semibold rounded-lg hover:bg-primary/10 transition-colors flex items-center gap-1"
                                  title="Simuler le dépôt du sujet côté professeur"
                                >
                                  <UploadCloud className="w-3.5 h-3.5" />
                                  <span>Simuler Dépôt</span>
                                </button>
                              )}

                              {/* Voir détails & remarques */}
                              <button
                                onClick={() => {
                                  setSelectedSujetToReview(sujet);
                                  setReviewComments(sujet.commentaires_dac || '');
                                }}
                                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container transition-colors"
                                title="Voir les détails"
                              >
                                <Eye className="w-4 h-4" />
                              </button>

                              {/* Supprimer */}
                              <button
                                onClick={() => handleDeleteSujet(sujet.id, sujet.titre)}
                                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors"
                                title="Supprimer cette demande"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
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

      {/* ==================================================================== */}
      {/* VUE 2 : NOUVELLE DEMANDE DE SUJET (INDIVIDUELLE OU GROUPÉE) */}
      {/* ==================================================================== */}
      {activeTab === 'nouvelle_demande' && (
        <div className="max-w-4xl mx-auto bg-surface-container-lowest border border-outline-variant/60 rounded-3xl p-6 sm:p-8 shadow-xs">
          {/* En-tête formulaire */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 border-b border-outline-variant/60 mb-6 gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-on-surface">Envoyer un Modèle de Sujet aux Enseignants</h2>
                <p className="text-xs text-on-surface-variant">
                  Transmettez le canevas officiel Word/PDF à un ou plusieurs professeurs en une seule opération.
                </p>
              </div>
            </div>

            {/* Sélecteur de Mode : Groupé ou Individuel */}
            <div className="flex items-center p-1 bg-surface-container rounded-2xl border border-outline-variant/60">
              <button
                type="button"
                onClick={() => setModeEnvoi('groupe')}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5",
                  modeEnvoi === 'groupe'
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                )}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Envoi groupé (Plusieurs profs)</span>
              </button>
              <button
                type="button"
                onClick={() => setModeEnvoi('individuel')}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5",
                  modeEnvoi === 'individuel'
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                )}
              >
                <User className="w-3.5 h-3.5" />
                <span>Envoi ciblé (1 seul prof)</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleCreateDemande} className="space-y-6 text-xs">
            {/* ============================================================== */}
            {/* SECTION 1 : SÉLECTION DES DESTINATAIRES */}
            {/* ============================================================== */}
            {modeEnvoi === 'groupe' ? (
              <div className="p-5 rounded-2xl bg-surface-container-low/70 border border-outline-variant/60 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                      <Users className="w-4 h-4 text-primary" />
                      <span>1. Sélectionner les Professeurs Destinataires ({selectedProfIds.length} sélectionnés)</span>
                    </h3>
                    <p className="text-[11px] text-on-surface-variant mt-0.5">
                      Cochez les enseignants qui doivent recevoir cette demande et la trame d'évaluation.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAllProfs}
                      className="px-3 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant text-[11px] font-bold text-primary flex items-center gap-1.5 transition-colors"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>Tout sélectionner ({enseignants.length})</span>
                    </button>
                    {selectedProfIds.length > 0 && (
                      <button
                        type="button"
                        onClick={handleDeselectAllProfs}
                        className="px-3 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant text-[11px] font-bold text-error flex items-center gap-1.5 transition-colors"
                      >
                        <Square className="w-3.5 h-3.5" />
                        <span>Désélectionner tout</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Recherche rapide parmi les profs */}
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                  <input
                    type="text"
                    placeholder="Filtrer les enseignants par nom, prénom, matière ou département..."
                    value={searchProfFilter}
                    onChange={(e) => setSearchProfFilter(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary"
                  />
                </div>

                {/* Grille / Liste scrollable des enseignants */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
                  {filteredProfsForMulti.length === 0 ? (
                    <div className="col-span-2 py-6 text-center text-on-surface-variant italic">
                      Aucun enseignant ne correspond à votre recherche.
                    </div>
                  ) : (
                    filteredProfsForMulti.map((prof) => {
                      const isSelected = selectedProfIds.includes(prof.id);
                      const profCM = classeMatieres.filter(cm => cm.enseignant_id === prof.id);
                      const matieresNoms = profCM.map(cm => matieres.find(m => m.id === cm.matiere_id)?.nom).filter(Boolean);

                      return (
                        <div
                          key={prof.id}
                          onClick={() => handleToggleProf(prof.id)}
                          className={cn(
                            "flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition-all text-left select-none",
                            isSelected
                              ? "bg-primary/10 border-primary text-on-surface shadow-xs"
                              : "bg-surface-container hover:bg-surface-container-high border-outline-variant/60 text-on-surface-variant"
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}} // géré par le parent div
                            className="w-4 h-4 rounded-md text-primary accent-primary cursor-pointer shrink-0"
                          />

                          <div className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center font-bold text-[11px] text-primary shrink-0">
                            {prof.prenom?.[0] || 'P'}{prof.nom?.[0] || 'P'}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-xs text-on-surface truncate">
                              {prof.nom.toUpperCase()} {prof.prenom}
                            </p>
                            <p className="text-[10px] text-on-surface-variant truncate">
                              {matieresNoms.length > 0 
                                ? matieresNoms.slice(0, 2).join(', ') + (matieresNoms.length > 2 ? '...' : '') 
                                : (prof.departement || prof.fonction || 'Corps professoral')}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Mode d'attribution de classe pour l'envoi groupé */}
                <div className="pt-3 border-t border-outline-variant/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer font-medium text-xs text-on-surface">
                      <input
                        type="radio"
                        name="multiAssign"
                        checked={multiAssignmentMode === 'auto'}
                        onChange={() => setMultiAssignmentMode('auto')}
                        className="accent-primary"
                      />
                      <span>Associer automatiquement selon les matières affectées à chaque professeur (Recommandé)</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer font-medium text-xs text-on-surface">
                      <input
                        type="radio"
                        name="multiAssign"
                        checked={multiAssignmentMode === 'custom'}
                        onChange={() => setMultiAssignmentMode('custom')}
                        className="accent-primary"
                      />
                      <span>Attribuer une classe commune</span>
                    </label>
                  </div>

                  {multiAssignmentMode === 'custom' && (
                    <div className="flex items-center gap-2">
                      <select
                        value={formClasseId}
                        onChange={(e) => setFormClasseId(e.target.value)}
                        className="px-3 py-1.5 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface"
                      >
                        <option value="">-- Choisir une classe cible --</option>
                        {classes.map(c => (
                          <option key={c.id} value={c.id}>{c.nom} ({c.code})</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* SECTION MODE INDIVIDUEL */
              <div className="p-5 rounded-2xl bg-surface-container-low/70 border border-outline-variant/60 space-y-4">
                <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                  <User className="w-4 h-4 text-primary" />
                  <span>1. Sélectionner la Classe, la Matière et le Professeur</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1.5">
                      Classe *
                    </label>
                    <select
                      required
                      value={formClasseId}
                      onChange={(e) => {
                        const cId = e.target.value;
                        setFormClasseId(cId);
                        const targetCl = classes.find(c => c.id === cId);
                        if (targetCl) {
                          setFormSemestre(getDefaultSemestreForClasse(targetCl));
                        }
                        handleClasseOrMatiereChange(cId, formMatiereId);
                      }}
                      className="w-full px-3.5 py-2.5 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary"
                    >
                      <option value="">-- Choisir une classe --</option>
                      {classes.map(c => (
                        <option key={c.id} value={c.id}>{c.nom} ({c.code}) - {c.filiere}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1.5">
                      Matière *
                    </label>
                    <select
                      required
                      value={formMatiereId}
                      onChange={(e) => {
                        const mId = e.target.value;
                        setFormMatiereId(mId);
                        handleClasseOrMatiereChange(formClasseId, mId);
                      }}
                      className="w-full px-3.5 py-2.5 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary"
                    >
                      <option value="">-- Choisir une matière --</option>
                      {matieres.map(m => (
                        <option key={m.id} value={m.id}>{m.nom} ({m.code})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-1.5">
                      Professeur Assigné *
                    </label>
                    <select
                      required
                      value={formEnseignantId}
                      onChange={(e) => setFormEnseignantId(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary font-semibold"
                    >
                      <option value="">-- Choisir l'enseignant --</option>
                      {enseignants.map(p => (
                        <option key={p.id} value={p.id}>{p.nom.toUpperCase()} {p.prenom} ({p.departement || p.fonction || 'Enseignant'})</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* SECTION 2 : PARAMÈTRES DE L'ÉPREUVE */}
            {/* ============================================================== */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">
                  Type d'Épreuve / Projet *
                </label>
                <select
                  value={formTypeEval}
                  onChange={(e) => setFormTypeEval(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary font-semibold"
                >
                  <option value="Examen Final">Examen Final (Session Normale)</option>
                  <option value="Projet">Projet de Fin de Semestre / Tutoré</option>
                  <option value="DST">DST (Devoir sur Table)</option>
                  <option value="Rattrapage">Session de Rattrapage</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">
                  Semestre Universitaire
                </label>
                <select
                  value={formSemestre}
                  onChange={(e) => setFormSemestre(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary font-medium"
                >
                  {(formClasseId && classes.find(c => c.id === formClasseId)
                    ? getSemestresForClasse(classes.find(c => c.id === formClasseId))
                    : TOUS_LES_SEMESTRES
                  ).map(s => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">
                  Date Limite de Dépôt Impérative *
                </label>
                <input
                  type="date"
                  required
                  value={formDateLimite}
                  onChange={(e) => setFormDateLimite(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary font-semibold"
                />
              </div>
            </div>

            {/* Titre optionnel */}
            <div>
              <label className="block text-xs font-bold text-on-surface mb-1.5">
                Titre de l'épreuve ou de la campagne d'examens (Optionnel)
              </label>
              <input
                type="text"
                placeholder={`Ex: ${formTypeEval} - Semestre ${formSemestre} Session Principale`}
                value={formTitre}
                onChange={(e) => setFormTitre(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary"
              />
            </div>

            {/* Consignes particulières */}
            <div>
              <label className="block text-xs font-bold text-on-surface mb-1.5">
                Consignes, barème & directives particulières pour les enseignants
              </label>
              <textarea
                rows={3}
                placeholder="Précisez la durée de l'épreuve (ex: 2h), les documents autorisés ou non, le barème sur 20 points, directives d'anonymat..."
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary resize-none"
              />
            </div>

            {/* ============================================================== */}
            {/* SECTION 3 : JOINDRE LA TRAME / MODÈLE DE SUJET */}
            {/* ============================================================== */}
            <div className="p-5 bg-surface-container-low/70 rounded-2xl border border-dashed border-outline-variant space-y-3">
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">
                  📄 Joindre la Trame / Modèle de Sujet Officiel (Word .docx, .doc ou PDF)
                </label>
                <p className="text-[11px] text-on-surface-variant">
                  Les professeurs recevront ce canevas dans leur application pour rédiger leur sujet et vous le renvoyer.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-surface-container-lowest border border-outline-variant rounded-xl cursor-pointer hover:bg-surface-container-high transition-colors font-semibold text-xs text-primary shadow-xs">
                  <UploadCloud className="w-4 h-4" />
                  <span>{modeleFile ? 'Changer le fichier modèle' : 'Choisir le modèle Word / PDF'}</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.doc,.xlsx"
                    onChange={handleUploadModele}
                    className="hidden"
                  />
                </label>

                {modeleFile ? (
                  <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-xl text-emerald-800 dark:text-emerald-300 font-semibold text-xs">
                    <Check className="w-4 h-4" />
                    <span className="truncate max-w-xs">{modeleFile.nom}</span>
                    <span className="text-[10px] opacity-75">({formatFileSize(modeleFile.taille)})</span>
                    <button
                      type="button"
                      onClick={() => setModeleFile(null)}
                      className="p-1 hover:text-error transition-colors"
                      title="Retirer ce fichier"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-on-surface-variant italic">
                    (Si aucun fichier n'est téléversé, le canevas standard officiel ISGI sera automatiquement proposé)
                  </span>
                )}
              </div>
            </div>

            {/* Boutons d'action */}
            <div className="flex items-center justify-between pt-4 border-t border-outline-variant">
              <button
                type="button"
                onClick={() => setActiveTab('liste')}
                className="px-4 py-2.5 rounded-xl border border-outline-variant font-semibold text-xs text-on-surface hover:bg-surface-container"
              >
                Annuler
              </button>

              <button
                type="submit"
                disabled={isSubmitting || (modeEnvoi === 'groupe' && selectedProfIds.length === 0)}
                className="px-6 py-2.5 bg-primary text-on-primary font-bold text-xs rounded-xl hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50 flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>
                  {isSubmitting 
                    ? 'Transmission en cours...' 
                    : modeEnvoi === 'groupe'
                      ? `Envoyer le Modèle à ${selectedProfIds.length} Professeur(s)`
                      : 'Envoyer la Demande au Professeur'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 1 : EXAMEN & VALIDATION DU SUJET */}
      {/* ==================================================================== */}
      {selectedSujetToReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-surface-container-lowest w-full max-w-xl rounded-3xl border border-outline-variant shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-outline-variant flex items-center justify-between bg-surface-container-low">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-primary/10 text-primary rounded-xl">
                  <FileCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-on-surface">Fiche de Réception & Validation du Sujet</h3>
                  <p className="text-[11px] text-on-surface-variant">{selectedSujetToReview.matiere_nom} • {selectedSujetToReview.classe_nom}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedSujetToReview(null)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs overflow-y-auto custom-scrollbar">
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/40">
                <div>
                  <span className="text-[10px] text-on-surface-variant block">Type & Titre</span>
                  <span className="font-bold text-on-surface">{selectedSujetToReview.type_evaluation} - {selectedSujetToReview.titre}</span>
                </div>
                <div>
                  <span className="text-[10px] text-on-surface-variant block">Professeur</span>
                  <span className="font-bold text-on-surface">{selectedSujetToReview.enseignant_nom}</span>
                </div>
                <div>
                  <span className="text-[10px] text-on-surface-variant block">Date Limite</span>
                  <span className="font-semibold text-on-surface">{new Date(selectedSujetToReview.date_limite).toLocaleDateString('fr-FR')}</span>
                </div>
                <div>
                  <span className="text-[10px] text-on-surface-variant block">Statut Actuel</span>
                  <span className="font-bold text-primary">{selectedSujetToReview.statut.toUpperCase()}</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container-high/60 border border-outline-variant/60 space-y-2">
                <label className="block text-xs font-bold text-on-surface">
                  📄 Fichier du Sujet Déposé par l'Enseignant
                </label>
                {selectedSujetToReview.sujet_nom ? (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-lowest border border-outline-variant">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-lg bg-red-500/10 text-red-600 font-bold">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-on-surface truncate">{selectedSujetToReview.sujet_nom}</p>
                        <p className="text-[10px] text-on-surface-variant">
                          Déposé le {selectedSujetToReview.date_depot ? new Date(selectedSujetToReview.date_depot).toLocaleString('fr-FR') : 'Date récente'}
                          {selectedSujetToReview.sujet_taille ? ` • ${formatFileSize(selectedSujetToReview.sujet_taille)}` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => downloadAttachment(selectedSujetToReview.sujet_url || '#', selectedSujetToReview.sujet_nom || 'Sujet.pdf')}
                      className="px-3 py-1.5 bg-primary text-on-primary rounded-lg text-xs font-semibold hover:bg-primary/90 transition-colors flex items-center gap-1.5 shadow-xs shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Télécharger</span>
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-4 text-on-surface-variant italic">
                    L'enseignant n'a pas encore déposé son sujet.
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">
                  Observations / Remarques de validation
                </label>
                <textarea
                  rows={3}
                  placeholder="Ex: Sujet conforme aux objectifs pédagogiques, validé pour impression. OU : Veuillez réviser le barème de l'exercice 2..."
                  value={reviewComments}
                  onChange={(e) => setReviewComments(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary resize-none"
                />
              </div>
            </div>

            <div className="p-4 border-t border-outline-variant flex items-center justify-between gap-3 bg-surface-container-low">
              <button
                type="button"
                onClick={() => setSelectedSujetToReview(null)}
                className="px-4 py-2 rounded-xl border border-outline-variant font-semibold text-xs hover:bg-surface-container"
              >
                Fermer
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleValiderSujet('a_corriger')}
                  className="px-4 py-2 bg-surface-container-highest text-error font-semibold rounded-xl text-xs hover:bg-error-container hover:text-on-error-container transition-colors flex items-center gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Demander Correction</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleValiderSujet('valide')}
                  className="px-5 py-2 bg-emerald-600 text-white font-bold rounded-xl text-xs hover:bg-emerald-700 transition-colors shadow-sm flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Valider le Sujet</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 2 : SIMULATION DE DÉPÔT ENSEIGNANT (TEST INTERACTIF) */}
      {/* ==================================================================== */}
      {selectedSujetToSimulate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-surface-container-lowest w-full max-w-lg rounded-3xl border border-outline-variant shadow-2xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-outline-variant flex items-center justify-between bg-surface-container-low">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-primary/10 text-primary rounded-xl">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-on-surface">Simulateur : Dépôt du Sujet côté Professeur</h3>
                  <p className="text-[11px] text-on-surface-variant">
                    Vous testez l'action que réalise {selectedSujetToSimulate.enseignant_nom} pour vous transmettre son sujet
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedSujetToSimulate(null)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/40 space-y-1">
                <p><span className="font-bold">Matière :</span> {selectedSujetToSimulate.matiere_nom}</p>
                <p><span className="font-bold">Classe :</span> {selectedSujetToSimulate.classe_nom}</p>
                <p><span className="font-bold">Date limite :</span> {new Date(selectedSujetToSimulate.date_limite).toLocaleDateString('fr-FR')}</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">
                  Joindre le sujet rédigé par le professeur (Word .docx ou PDF) *
                </label>
                <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-outline-variant rounded-2xl cursor-pointer hover:bg-surface-container-high transition-colors text-center">
                  <UploadCloud className="w-8 h-8 text-primary mb-2" />
                  <span className="font-bold text-xs text-on-surface">
                    {simulatedFile ? simulatedFile.nom : 'Cliquez pour sélectionner le sujet du professeur'}
                  </span>
                  <span className="text-[10px] text-on-surface-variant mt-0.5">
                    {simulatedFile ? `${formatFileSize(simulatedFile.taille)} - Prêt à déposer` : 'PDF, DOCX, DOC jusqu\'à 20 Mo'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.doc"
                    onChange={handleUploadSujetSimulate}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-1.5">
                  Message ou commentaire d'accompagnement de l'enseignant
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Bonjour, veuillez trouver ci-joint l'épreuve finale avec le barème détaillé."
                  value={simulatedComment}
                  onChange={(e) => setSimulatedComment(e.target.value)}
                  className="w-full px-3 py-2 bg-surface-container rounded-xl border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary resize-none"
                />
              </div>
            </div>

            <div className="p-4 border-t border-outline-variant flex items-center justify-end gap-2 bg-surface-container-low">
              <button
                type="button"
                onClick={() => setSelectedSujetToSimulate(null)}
                className="px-4 py-2 rounded-xl border border-outline-variant font-semibold text-xs hover:bg-surface-container"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmSimulationDepot}
                disabled={!simulatedFile}
                className="px-5 py-2 bg-primary text-on-primary font-bold rounded-xl text-xs hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50 flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Déposer le Sujet</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
