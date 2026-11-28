import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../../db/supabaseClient';
import { useAuth } from '../../context/AuthContext';
import { UserPlus, Trash2, X, Edit2, Search, IdCard, Clock, FileText, PlusCircle } from 'lucide-react';
import clsx from 'clsx';
import PersonnelBadgeModal from './PersonnelBadgeModal';
import RapportJournalierModal from './RapportJournalierModal';

export function PersonnelPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'liste' | 'presences' | 'rapports'>('liste');
  const [personnel, setPersonnel] = useState<any[]>([]);
  const [pointages, setPointages] = useState<any[]>([]);
  const [rapports, setRapports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showRapportModal, setShowRapportModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [badgePersonnel, setBadgePersonnel] = useState<any | null>(null);

  // Filtres
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('tous'); // tous | enseignant | administratif

  // Filtrage côté client
  const personnelFiltres = useMemo(() => {
    return personnel.filter(p => {
      const query = searchQuery.toLowerCase();
      const matchText = !query ||
        (p.matricule || '').toLowerCase().includes(query) ||
        (p.nom || '').toLowerCase().includes(query) ||
        (p.prenom || '').toLowerCase().includes(query) ||
        (p.role_administratif || '').toLowerCase().includes(query);
      const matchType = filterType === 'tous' || p.type_personnel === filterType;
      return matchText && matchType;
    });
  }, [personnel, searchQuery, filterType]);

  const hasFilters = !!searchQuery || filterType !== 'tous';

  const [formData, setFormData] = useState({
    matricule: '',
    nom: '',
    prenom: '',
    type_personnel: 'administratif',
    role_administratif: '',
    numero_cnss: '',
    date_entree: '',
    telephone: '',
    email: '',
    taux_horaire: '',
    salaire_base: ''
  });

  useEffect(() => {
    fetchPersonnel();
    fetchPointages();
    fetchRapports();
  }, []);

  const fetchPointages = async () => {
    try {
      const { data, error } = await supabase
        .from('pointages_acces_personnel')
        .select('*')
        .order('date_jour', { ascending: false })
        .limit(100);
      if (!error && data) setPointages(data);
    } catch (e) {
      console.warn('Erreur chargement pointages personnel:', e);
    }
  };

  const fetchRapports = async () => {
    try {
      const { data, error } = await supabase
        .from('rapports_journaliers_personnel')
        .select('*')
        .order('date_jour', { ascending: false })
        .limit(100);
      if (!error && data) setRapports(data);
    } catch (e) {
      console.warn('Erreur chargement rapports journaliers:', e);
    }
  };

  const validerRapport = async (id: string, statut: 'valide' | 'rejete') => {
    try {
      await supabase
        .from('rapports_journaliers_personnel')
        .update({
          statut_validation: statut,
          valide_par: user?.name || 'Comptable GRH',
          date_validation: new Date().toISOString()
        })
        .eq('id', id);
      fetchRapports();
    } catch (e) {
      console.error('Erreur validation rapport:', e);
    }
  };

  const fetchPersonnel = async () => {
    try {
      const { data, error } = await supabase
        .from('personnel')
        .select('*')
        .order('nom', { ascending: true });
        
      if (error) throw error;
      setPersonnel(data || []);
    } catch (error) {
      console.error('Error fetching personnel:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        matricule: formData.matricule,
        nom: formData.nom,
        prenom: formData.prenom,
        type_personnel: formData.type_personnel,
        role_administratif: formData.type_personnel === 'administratif' ? formData.role_administratif : null,
        numero_cnss: formData.numero_cnss || null,
        date_entree: formData.date_entree || null,
        telephone: formData.telephone,
        email: formData.email,
        taux_horaire: formData.type_personnel === 'enseignant' ? Number(formData.taux_horaire) : null,
        salaire_base: formData.type_personnel === 'administratif' ? Number(formData.salaire_base) : null,
      };

      let error;
      if (editingId) {
        const { error: updateError } = await supabase
          .from('personnel')
          .update(payload)
          .eq('id', editingId);
        error = updateError;
      } else {
        const { error: insertError } = await supabase
          .from('personnel')
          .insert([payload]);
        error = insertError;
      }

      if (error) throw error;
      
      await supabase.from('journal_activites').insert([{
        utilisateur_id: user?.id,
        utilisateur_nom: user?.name,
        type_action: editingId ? 'MODIFICATION_PERSONNEL' : 'AJOUT_PERSONNEL',
        description: `${editingId ? 'Modification' : 'Ajout'} du personnel ${formData.nom} ${formData.prenom}`
      }]);

      setShowModal(false);
      setEditingId(null);
      setFormData({
        matricule: '',
        nom: '',
        prenom: '',
        type_personnel: 'administratif',
        role_administratif: '',
        numero_cnss: '',
        date_entree: '',
        telephone: '',
        email: '',
        taux_horaire: '',
        salaire_base: ''
      });
      fetchPersonnel();
    } catch (error) {
      console.error('Error adding personnel:', error);
      alert('Erreur lors de l\'enregistrement. Le matricule doit être unique.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, nom: string, prenom: string) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer cette personne ?")) return;
    try {
      const { error } = await supabase.from('personnel').delete().eq('id', id);
      if (error) throw error;

      await supabase.from('journal_activites').insert([{
        utilisateur_id: user?.id,
        utilisateur_nom: user?.name,
        type_action: 'SUPPRESSION_PERSONNEL',
        description: `Suppression du personnel ${nom} ${prenom}`
      }]);

      fetchPersonnel();
    } catch (error) {
      console.error('Error deleting personnel:', error);
      alert('Erreur lors de la suppression.');
    }
  };

  const handleEditClick = (p: any) => {
    setFormData({
      matricule: p.matricule || '',
      nom: p.nom || '',
      prenom: p.prenom || '',
      type_personnel: p.type_personnel || 'administratif',
      role_administratif: p.role_administratif || '',
      numero_cnss: p.numero_cnss || '',
      date_entree: p.date_entree || '',
      telephone: p.telephone || '',
      email: p.email || '',
      taux_horaire: p.taux_horaire?.toString() || '',
      salaire_base: p.salaire_base?.toString() || ''
    });
    setEditingId(p.id);
    setShowModal(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Module GRH & Gestion du Personnel</h1>
          <p className="mt-1 text-sm text-gray-500">
            Suivi des enseignants et administratifs, badges QR, présence au portail et rapports de travail
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowRapportModal(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-600 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 shadow-sm hover:bg-blue-100 transition-colors"
            title="Saisir ou enregistrer un rapport de travail"
          >
            <PlusCircle className="h-4 w-4 text-blue-600" />
            Nouveau Rapport Journalier
          </button>
          <button 
              onClick={() => {
                setEditingId(null);
                setFormData({
                  matricule: '', nom: '', prenom: '', type_personnel: 'administratif',
                  role_administratif: '', numero_cnss: '', date_entree: '', telephone: '',
                  email: '', taux_horaire: '', salaire_base: ''
                });
                setShowModal(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500"
          >
            <UserPlus className="h-4 w-4" />
            Ajouter un personnel
          </button>
        </div>
      </div>

      {/* Onglets GRH */}
      <div className="flex border-b border-gray-200 gap-4">
        <button
          onClick={() => setActiveTab('liste')}
          className={clsx(
            "pb-3 text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors",
            activeTab === 'liste'
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
          )}
        >
          <UserPlus className="w-4 h-4" />
          <span>Effectif & Badges ({personnel.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('presences')}
          className={clsx(
            "pb-3 text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors",
            activeTab === 'presences'
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
          )}
        >
          <Clock className="w-4 h-4" />
          <span>Pointages & Présences Portail ({pointages.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('rapports')}
          className={clsx(
            "pb-3 text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors",
            activeTab === 'rapports'
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
          )}
        >
          <FileText className="w-4 h-4" />
          <span>Rapports Journaliers de Travail ({rapports.length})</span>
        </button>
      </div>

      {/* Onglet 1 : Liste du Personnel */}
      {activeTab === 'liste' && (
        <>
          {/* Barre de Recherche & Filtres */}
          <div className="bg-white rounded-xl shadow-sm ring-1 ring-gray-900/5 p-4">
            <div className="flex flex-col sm:flex-row gap-3 items-center">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Rechercher par matricule, nom, prénom, fonction..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-300 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <select
                value={filterType}
                onChange={e => setFilterType(e.target.value)}
                className="rounded-lg border border-gray-300 text-sm py-2 px-3 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              >
                <option value="tous">Tous les types</option>
                <option value="enseignant">Enseignants</option>
                <option value="administratif">Administratifs</option>
              </select>
              {hasFilters && (
                <button
                  onClick={() => { setSearchQuery(''); setFilterType('tous'); }}
                  className="text-sm text-blue-600 hover:text-blue-800 font-medium whitespace-nowrap"
                >
                  Effacer les filtres
                </button>
              )}
            </div>
          </div>

          {/* Table du Personnel */}
          <div className="bg-white rounded-xl shadow-sm ring-1 ring-gray-900/5">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-300">
                <thead>
                  <tr className="bg-gray-50">
                    <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900">Matricule</th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Nom & Prénom</th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Type & Fonction</th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Infos Salaire</th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">Contact</th>
                    <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6 text-right"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {loading ? (
                    <tr><td colSpan={6} className="py-10 text-center text-sm text-gray-500">Chargement...</td></tr>
                  ) : personnelFiltres.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-gray-500">
                        {hasFilters ? 'Aucun personnel ne correspond à vos critères.' : 'Aucun personnel enregistré'}
                      </td>
                    </tr>
                  ) : (
                    personnelFiltres.map((p) => (
                      <tr key={p.id} className="hover:bg-gray-50">
                        <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-mono font-medium text-gray-900">{p.matricule}</td>
                        <td className="whitespace-nowrap px-3 py-4 text-sm font-medium text-gray-900">{p.nom} {p.prenom}</td>
                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                          <span className={clsx("inline-flex items-center rounded-md px-2 py-1 text-xs font-medium",
                            p.type_personnel === 'enseignant' ? "bg-purple-50 text-purple-700" : "bg-blue-50 text-blue-700"
                          )}>
                            {p.type_personnel} {p.role_administratif ? `(${p.role_administratif})` : ''}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                          {p.type_personnel === 'enseignant' ? (
                            <span>Taux: <b>{p.taux_horaire?.toLocaleString('fr-FR')} FCFA/h</b></span>
                          ) : (
                            <span>Base: <b>{p.salaire_base?.toLocaleString('fr-FR')} FCFA/mois</b></span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                          {p.telephone}<br/><span className="text-xs text-gray-400">{p.email}</span>
                        </td>
                        <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6 flex justify-end gap-2">
                          <button 
                            onClick={() => setBadgePersonnel(p)}
                            className="text-indigo-600 hover:text-indigo-900 transition-colors p-1.5 rounded-lg hover:bg-indigo-50 border border-indigo-200"
                            title="Générer & Imprimer le Badge QR"
                          >
                            <IdCard className="h-4 w-4" />
                          </button>
                          <button 
                            onClick={() => handleEditClick(p)}
                            className="text-blue-600 hover:text-blue-900 transition-colors p-1.5 rounded-lg hover:bg-blue-50 border border-blue-200"
                            title="Modifier"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button 
                            onClick={() => handleDelete(p.id, p.nom, p.prenom)}
                            className="text-red-600 hover:text-red-900 transition-colors p-1.5 rounded-lg hover:bg-red-50 border border-red-200"
                            title="Supprimer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Onglet 2 : Pointages & Présences au Portail (Surveillant) */}
      {activeTab === 'presences' && (
        <div className="bg-white rounded-xl shadow-sm ring-1 ring-gray-900/5 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-gray-900">Historique des Pointages Portail du Personnel</h3>
              <p className="text-xs text-gray-500 mt-0.5">Enregistrés en direct par le scan QR code du Surveillant Général</p>
            </div>
            <button
              onClick={fetchPointages}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              🔄 Actualiser
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="py-3 pl-4 pr-3 text-left font-semibold text-gray-900">Date</th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-900">Personnel</th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-900">Type / Fonction</th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-900">Heure Arrivée</th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-900">Heure Départ</th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-900">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {pointages.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-500 text-xs">
                      Aucun pointage de personnel enregistré pour le moment.
                    </td>
                  </tr>
                ) : (
                  pointages.map((pt) => (
                    <tr key={pt.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap py-3 pl-4 pr-3 font-mono font-medium text-gray-900">{pt.date_jour}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-medium text-gray-900">
                        {pt.nom} {pt.prenom} <span className="text-xs text-gray-400 font-mono">({pt.matricule})</span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-500 capitalize">
                        {pt.type_personnel} {pt.role_fonction ? `(${pt.role_fonction})` : ''}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono">
                        {pt.heure_arrivee}
                        <span className={clsx("ml-2 text-[10px] px-1.5 py-0.5 rounded font-bold",
                          pt.statut_arrivee === 'a_l_heure' ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                        )}>
                          {pt.statut_arrivee === 'a_l_heure' ? "À l'heure" : "En retard"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-gray-500">
                        {pt.heure_depart || 'En cours...'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className={clsx("text-xs px-2 py-0.5 rounded-full font-bold",
                          pt.statut_actuel === 'sur_site' ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"
                        )}>
                          {pt.statut_actuel === 'sur_site' ? 'Sur Site' : 'Sorti'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Onglet 3 : Rapports Journaliers de Travail & Validation */}
      {activeTab === 'rapports' && (
        <div className="bg-white rounded-xl shadow-sm ring-1 ring-gray-900/5 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-gray-900">Rapports Journaliers de Travail Transmis</h3>
              <p className="text-xs text-gray-500 mt-0.5">Travaux, cours et objectifs saisis par les employés depuis leur poste</p>
            </div>
            <button
              onClick={fetchRapports}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              🔄 Actualiser
            </button>
          </div>

          <div className="space-y-4">
            {rapports.length === 0 ? (
              <div className="py-12 text-center text-gray-500 text-xs border border-dashed rounded-xl">
                Aucun rapport journalier envoyé par le personnel pour le moment.
              </div>
            ) : (
              rapports.map((rap) => (
                <div key={rap.id} className="border border-gray-200 rounded-xl p-5 hover:border-blue-400 transition-all space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 text-base">{rap.nom_complet}</span>
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                          {rap.matricule}
                        </span>
                        <span className={clsx("text-xs font-semibold px-2 py-0.5 rounded-full",
                          rap.type_personnel === 'enseignant' ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"
                        )}>
                          {rap.type_personnel}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        Poste / Matière : <b>{rap.role_fonction || 'Non spécifié'}</b> · Date : <b>{rap.date_jour}</b>
                        {rap.heures_travaillees ? ` · Durée déclarée : ${rap.heures_travaillees}h` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={clsx("text-xs px-2.5 py-1 rounded-full font-bold",
                        rap.statut_validation === 'valide'
                          ? "bg-emerald-100 text-emerald-800"
                          : rap.statut_validation === 'rejete'
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-800"
                      )}>
                        {rap.statut_validation === 'valide' ? 'Validé' : rap.statut_validation === 'rejete' ? 'Rejeté' : 'En attente RH'}
                      </span>

                      {rap.statut_validation === 'en_attente' && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => validerRapport(rap.id, 'valide')}
                            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                            title="Valider les heures et tâches"
                          >
                            Valider
                          </button>
                          <button
                            onClick={() => validerRapport(rap.id, 'rejete')}
                            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-rose-600 text-white hover:bg-rose-700"
                            title="Rejeter le rapport"
                          >
                            Rejeter
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <div className="font-bold text-gray-700 mb-1">Travaux & Cours réalisés :</div>
                      <div className="text-gray-800 whitespace-pre-wrap">{rap.cours_ou_taches}</div>
                    </div>
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <div className="font-bold text-gray-700 mb-1">Objectifs & Remarques :</div>
                      <div className="text-gray-800">
                        {rap.objectifs_atteints && <div><b>Objectifs :</b> {rap.objectifs_atteints}</div>}
                        {rap.difficultes_ou_remarques && <div className="mt-1"><b>Remarques :</b> {rap.difficultes_ou_remarques}</div>}
                        {!rap.objectifs_atteints && !rap.difficultes_ou_remarques && <span className="text-gray-400">Aucun commentaire particulier</span>}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Modal Badge Personnel */}
      {badgePersonnel && (
        <PersonnelBadgeModal
          personnel={badgePersonnel}
          onClose={() => setBadgePersonnel(null)}
        />
      )}

      {/* Modal Nouveau Rapport Journalier */}
      {showRapportModal && (
        <RapportJournalierModal
          onClose={() => setShowRapportModal(false)}
          onSuccess={() => fetchRapports()}
        />
      )}

      {/* Add Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-900">{editingId ? 'Modifier un personnel' : 'Ajouter un personnel'}</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Matricule</label>
                  <input
                    type="text"
                    required
                    value={formData.matricule}
                    onChange={e => setFormData({ ...formData, matricule: e.target.value })}
                    className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Type de personnel</label>
                  <select
                    value={formData.type_personnel}
                    onChange={e => setFormData({ ...formData, type_personnel: e.target.value })}
                    className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                  >
                    <option value="administratif">Administratif</option>
                    <option value="enseignant">Enseignant</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nom</label>
                  <input
                    type="text"
                    required
                    value={formData.nom}
                    onChange={e => setFormData({ ...formData, nom: e.target.value })}
                    className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Prénom</label>
                  <input
                    type="text"
                    required
                    value={formData.prenom}
                    onChange={e => setFormData({ ...formData, prenom: e.target.value })}
                    className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Téléphone</label>
                  <input
                    type="text"
                    value={formData.telephone}
                    onChange={e => setFormData({ ...formData, telephone: e.target.value })}
                    className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                  />
                </div>

                {formData.type_personnel === 'enseignant' ? (
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Taux Horaire (FCFA/heure)</label>
                    <input
                      type="number"
                      required
                      value={formData.taux_horaire}
                      onChange={e => setFormData({ ...formData, taux_horaire: e.target.value })}
                      className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                    />
                  </div>
                ) : (
                  <div className="col-span-2 grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Rôle / Fonction (ex: Secrétaire, Gardien, etc.)</label>
                      <input
                        type="text"
                        required
                        value={formData.role_administratif}
                        onChange={e => setFormData({ ...formData, role_administratif: e.target.value })}
                        className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Salaire de Base Mensuel (FCFA)</label>
                      <input
                        type="number"
                        required
                        value={formData.salaire_base}
                        onChange={e => setFormData({ ...formData, salaire_base: e.target.value })}
                        className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                      />
                    </div>
                  </div>
                )}

                <div className="col-span-2 grid grid-cols-2 gap-4 mt-2 border-t pt-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">N° Immatriculation C.N.S.S.</label>
                    <input
                      type="text"
                      value={formData.numero_cnss}
                      onChange={e => setFormData({ ...formData, numero_cnss: e.target.value })}
                      className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Date d'entrée en service</label>
                    <input
                      type="date"
                      value={formData.date_entree}
                      onChange={e => setFormData({ ...formData, date_entree: e.target.value })}
                      className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border"
                    />
                  </div>
                </div>
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  {submitting ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
