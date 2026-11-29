import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../../db/supabaseClient';
import { useAuth } from '../../context/AuthContext';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import {
  UserPlus,
  Trash2,
  X,
  Edit2,
  Search,
  Users,
  QrCode,
  Clock,
  FileText,
  DollarSign,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Download,
  Eye,
  Filter
} from 'lucide-react';
import QRCode from 'qrcode';

export function PersonnelPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'registre' | 'pointages' | 'rapports' | 'salaires'>('registre');

  // Données du personnel
  const [personnel, setPersonnel] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Badge Modal
  const [selectedBadgePersonnel, setSelectedBadgePersonnel] = useState<any | null>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');

  // Pointages & Rapports synchronisés depuis Dexie / Supabase
  const pointages = useLiveQuery(() => db.pointages_acces_personnel.toArray()) || [];
  const rapports = useLiveQuery(() => db.rapports_journaliers_personnel.toArray()) || [];

  // Filtres
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('tous'); // tous | enseignant | administratif
  const [selectedDate, setSelectedDate] = useState<string>('');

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
  }, []);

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

  const handleOpenBadge = async (person: any) => {
    setSelectedBadgePersonnel(person);
    try {
      const qrData = JSON.stringify({
        type: 'ISGI_PERSONNEL_BADGE',
        matricule: person.matricule,
        nom: person.nom,
        prenom: person.prenom,
        type_personnel: person.type_personnel,
        role: person.role_administratif || 'Enseignant'
      });
      const url = await QRCode.toDataURL(qrData, { width: 300, margin: 2 });
      setQrCodeUrl(url);
    } catch (e) {
      console.error('Erreur génération QR Code:', e);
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
      console.error('Error saving personnel:', error);
      alert('Erreur lors de l\'enregistrement');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (p: any) => {
    setEditingId(p.id);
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
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce membre du personnel ?')) return;
    try {
      const { error } = await supabase.from('personnel').delete().eq('id', id);
      if (error) throw error;
      fetchPersonnel();
    } catch (error) {
      console.error('Error deleting personnel:', error);
      alert('Erreur lors de la suppression');
    }
  };

  // Filtrage pointages
  const pointagesFiltres = pointages.filter(p => {
    if (selectedDate && p.date_jour !== selectedDate) return false;
    if (searchQuery) {
      const str = `${p.nom_complet || ''} ${p.matricule || ''}`.toLowerCase();
      if (!str.includes(searchQuery.toLowerCase())) return false;
    }
    return true;
  });

  // Filtrage rapports
  const rapportsFiltres = rapports.filter(r => {
    if (selectedDate && r.date_jour !== selectedDate) return false;
    if (searchQuery) {
      const str = `${r.nom_complet || ''} ${r.matricule || ''} ${r.cours_ou_taches || ''}`.toLowerCase();
      if (!str.includes(searchQuery.toLowerCase())) return false;
    }
    return true;
  });

  // Calculs salaires & heures
  const totalSalairesBase = personnel
    .filter(p => p.type_personnel === 'administratif')
    .reduce((sum, p) => sum + (Number(p.salaire_base) || 0), 0);

  const totalProfs = personnel.filter(p => p.type_personnel === 'enseignant').length;
  const totalAdmin = personnel.filter(p => p.type_personnel === 'administratif').length;

  return (
    <div className="space-y-6">
      {/* En-tête de la page GRH */}
      <div className="bg-surface-container rounded-2xl p-6 border border-outline/10 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-primary font-semibold text-sm mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
              Direction Générale • GRH 360°
            </span>
            <span className="text-on-surface-variant">• Enseignants & Administratifs</span>
          </div>
          <h1 className="text-2xl font-bold text-on-surface tracking-tight">
            Gestion des Ressources Humaines (GRH)
          </h1>
          <p className="text-on-surface-variant text-sm mt-1">
            Supervision du registre du personnel, badges officiels QR, pointages d'accès surveillant et bilans journaliers de travail.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setEditingId(null);
              setFormData({
                matricule: `P-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
                nom: '',
                prenom: '',
                type_personnel: 'administratif',
                role_administratif: '',
                numero_cnss: '',
                date_entree: new Date().toISOString().slice(0, 10),
                telephone: '',
                email: '',
                taux_horaire: '',
                salaire_base: ''
              });
              setShowModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-medium rounded-xl hover:bg-primary/90 transition-colors shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            Ajouter un Personnel
          </button>
        </div>
      </div>

      {/* Onglets de navigation GRH */}
      <div className="flex flex-wrap gap-2 border-b border-outline/10 pb-2">
        <button
          onClick={() => setActiveTab('registre')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
            activeTab === 'registre'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant'
          }`}
        >
          <Users className="w-4 h-4" />
          Registre du Personnel ({personnel.length})
        </button>

        <button
          onClick={() => setActiveTab('pointages')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
            activeTab === 'pointages'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant'
          }`}
        >
          <Clock className="w-4 h-4" />
          Pointages Portail Surveillant ({pointages.length})
        </button>

        <button
          onClick={() => setActiveTab('rapports')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
            activeTab === 'rapports'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant'
          }`}
        >
          <FileText className="w-4 h-4" />
          Rapports Journaliers Fin de Journée ({rapports.length})
        </button>

        <button
          onClick={() => setActiveTab('salaires')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
            activeTab === 'salaires'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          Masse Salariale & Heures
        </button>
      </div>

      {/* Barre de filtres */}
      <div className="bg-surface-container rounded-2xl p-4 border border-outline/10 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-3 text-on-surface-variant" />
          <input
            type="text"
            placeholder="Rechercher par nom, matricule ou fonction..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-surface rounded-xl border border-outline/20 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {activeTab === 'registre' && (
          <div className="w-full sm:w-48">
            <select
              value={filterType}
              onChange={e => setFilterType(e.target.value)}
              className="w-full px-3 py-2 bg-surface rounded-xl border border-outline/20 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="tous">Tous les types</option>
              <option value="enseignant">Enseignants</option>
              <option value="administratif">Administratifs</option>
            </select>
          </div>
        )}

        {(activeTab === 'pointages' || activeTab === 'rapports') && (
          <div className="w-full sm:w-48">
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 bg-surface rounded-xl border border-outline/20 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 1. REGISTRE DU PERSONNEL                                                  */}
      {/* ========================================================================= */}
      {activeTab === 'registre' && (
        <div className="bg-surface-container rounded-2xl border border-outline/10 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline/10 text-xs text-on-surface-variant uppercase tracking-wider bg-surface-container-high/40">
                  <th className="py-3 px-4 font-semibold">Membre du Personnel</th>
                  <th className="py-3 px-4 font-semibold">Type & Rôle</th>
                  <th className="py-3 px-4 font-semibold">Contacts</th>
                  <th className="py-3 px-4 font-semibold">Rémunération</th>
                  <th className="py-3 px-4 font-semibold">Date Entrée & CNSS</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline/10 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-on-surface-variant">
                      Chargement des dossiers du personnel...
                    </td>
                  </tr>
                ) : personnelFiltres.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-on-surface-variant">
                      Aucun membre du personnel trouvé.
                    </td>
                  </tr>
                ) : (
                  personnelFiltres.map(p => (
                    <tr key={p.id} className="hover:bg-surface-container-high/30 transition-colors">
                      <td className="py-3 px-4 font-medium text-on-surface">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-xs">
                            {p.nom.charAt(0)}{p.prenom ? p.prenom.charAt(0) : ''}
                          </div>
                          <div>
                            <div className="font-semibold text-on-surface">{p.nom} {p.prenom}</div>
                            <div className="text-xs text-primary font-mono">{p.matricule}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          p.type_personnel === 'enseignant'
                            ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                            : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                        }`}>
                          {p.type_personnel === 'enseignant' ? 'Enseignant' : (p.role_administratif || 'Administratif')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-on-surface-variant">
                        <div>{p.telephone || 'Non renseigné'}</div>
                        <div className="text-primary truncate max-w-xs">{p.email || '-'}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-on-surface">
                        {p.type_personnel === 'enseignant' ? (
                          <div className="text-xs">
                            <span className="text-primary font-bold">{p.taux_horaire ? `${Number(p.taux_horaire).toLocaleString()} FCFA` : '-'}</span> / heure
                          </div>
                        ) : (
                          <div className="text-xs">
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">{p.salaire_base ? `${Number(p.salaire_base).toLocaleString()} FCFA` : '-'}</span> / mois
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-on-surface-variant">
                        <div>Entrée: {p.date_entree || '-'}</div>
                        <div className="font-mono">CNSS: {p.numero_cnss || '-'}</div>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => handleOpenBadge(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                          title="Voir le badge officiel avec QR Code"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          Badge QR
                        </button>
                        <button
                          onClick={() => handleEdit(p)}
                          className="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-primary transition-colors"
                          title="Modifier"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(p.id)}
                          className="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-rose-500 transition-colors"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. POINTAGES PORTAIL DU SURVEILLANT                                       */}
      {/* ========================================================================= */}
      {activeTab === 'pointages' && (
        <div className="space-y-4">
          <div className="bg-surface-container rounded-2xl border border-outline/10 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-outline/10 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-on-surface text-base">Historique des Scans d'Entrée & Sortie (Portail)</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Pointages certifiés effectués par le surveillant au portail général
                </p>
              </div>
              <span className="text-xs text-on-surface-variant bg-surface px-3 py-1 rounded-full border border-outline/10">
                {pointagesFiltres.length} pointages
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline/10 text-xs text-on-surface-variant uppercase tracking-wider bg-surface-container-high/40">
                    <th className="py-3 px-4 font-semibold">Date & Heure Scan</th>
                    <th className="py-3 px-4 font-semibold">Membre du Personnel</th>
                    <th className="py-3 px-4 font-semibold">Type de Scan</th>
                    <th className="py-3 px-4 font-semibold">Statut & Ponctualité</th>
                    <th className="py-3 px-4 font-semibold">Poste / Porte</th>
                    <th className="py-3 px-4 font-semibold">Surveillant Opérateur</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline/10 text-sm">
                  {pointagesFiltres.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-on-surface-variant">
                        Aucun pointage d'accès enregistré pour cette sélection.
                      </td>
                    </tr>
                  ) : (
                    pointagesFiltres.map(p => (
                      <tr key={p.id} className="hover:bg-surface-container-high/30 transition-colors">
                        <td className="py-3 px-4 font-medium text-on-surface">
                          <div>{p.date_jour}</div>
                          <div className="text-xs text-on-surface-variant font-mono">{p.heure_scan}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-on-surface">{p.nom_complet}</div>
                          <div className="text-xs text-primary font-mono">{p.matricule} • {p.role_fonction || p.type_personnel}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            p.type_scan === 'entree'
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                              : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                          }`}>
                            {p.type_scan === 'entree' ? '🟢 ENTRÉE' : '🔵 SORTIE'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {p.statut === 'en_retard' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400">
                              <AlertCircle className="w-3.5 h-3.5" /> Retard ({p.retard_minutes || 0} min)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" /> À l'heure
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-on-surface-variant font-medium">
                          {p.porte_acces || 'Portail Principal'}
                        </td>
                        <td className="py-3 px-4 text-xs text-on-surface-variant font-mono">
                          {p.agent_surveillant || 'Surveillant en poste'}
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
      {/* 3. RAPPORTS JOURNALIERS DE FIN DE JOURNÉE                                */}
      {/* ========================================================================= */}
      {activeTab === 'rapports' && (
        <div className="space-y-4">
          <div className="bg-surface-container rounded-2xl border border-outline/10 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-outline/10 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-on-surface text-base">Bilans Journaliers d'Activités & Travail Accompli</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Rapports envoyés à la fin de la journée par le personnel et les enseignants depuis leur poste
                </p>
              </div>
              <span className="text-xs text-on-surface-variant bg-surface px-3 py-1 rounded-full border border-outline/10">
                {rapportsFiltres.length} rapports reçus
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline/10 text-xs text-on-surface-variant uppercase tracking-wider bg-surface-container-high/40">
                    <th className="py-3 px-4 font-semibold">Date & Heures</th>
                    <th className="py-3 px-4 font-semibold">Auteur du Rapport</th>
                    <th className="py-3 px-4 font-semibold">Tâches Accomplies / Cours</th>
                    <th className="py-3 px-4 font-semibold">Difficultés / Remarques</th>
                    <th className="py-3 px-4 font-semibold">Statut Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline/10 text-sm">
                  {rapportsFiltres.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-on-surface-variant">
                        Aucun rapport journalier soumis pour cette sélection.
                      </td>
                    </tr>
                  ) : (
                    rapportsFiltres.map(r => (
                      <tr key={r.id} className="hover:bg-surface-container-high/30 transition-colors">
                        <td className="py-3 px-4 font-medium text-on-surface">
                          <div>{r.date_jour}</div>
                          <div className="text-xs text-primary font-bold">
                            {r.heures_travaillees ? `${r.heures_travaillees}h déclarées` : '-'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-on-surface">{r.nom_complet}</div>
                          <div className="text-xs text-on-surface-variant font-mono">
                            {r.matricule} • {r.type_personnel}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-on-surface max-w-sm">
                          <p className="font-medium line-clamp-2">{r.cours_ou_taches}</p>
                          {r.objectifs_atteints && (
                            <p className="text-emerald-600 dark:text-emerald-400 mt-1 line-clamp-1">
                              ✓ {r.objectifs_atteints}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-on-surface-variant max-w-xs">
                          {r.difficultes_ou_remarques || <span className="italic text-outline">Aucune difficulté signalée</span>}
                        </td>
                        <td className="py-3 px-4">
                          {r.statut_validation === 'valide' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              <CheckCircle2 className="w-3 h-3" /> Validé
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                              <Clock className="w-3 h-3" /> En attente visa
                            </span>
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
      {/* 4. MASSE SALARIALE & HEURES ENSEIGNÉES                                    */}
      {/* ========================================================================= */}
      {activeTab === 'salaires' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-surface-container rounded-2xl p-5 border border-outline/10 shadow-sm">
              <p className="text-xs text-on-surface-variant font-medium">Masse Salariale Mensuelle (Fixe Admin)</p>
              <h3 className="text-2xl font-bold text-on-surface mt-1">
                {totalSalairesBase.toLocaleString()} <span className="text-sm font-normal">FCFA</span>
              </h3>
              <p className="text-xs text-on-surface-variant mt-2">{totalAdmin} agents administratifs permanents</p>
            </div>

            <div className="bg-surface-container rounded-2xl p-5 border border-outline/10 shadow-sm">
              <p className="text-xs text-on-surface-variant font-medium">Corps Enseignant Enregistré</p>
              <h3 className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">{totalProfs}</h3>
              <p className="text-xs text-on-surface-variant mt-2">Rémunération horaire selon émargements</p>
            </div>

            <div className="bg-surface-container rounded-2xl p-5 border border-outline/10 shadow-sm">
              <p className="text-xs text-on-surface-variant font-medium">Effectif Global Actif</p>
              <h3 className="text-2xl font-bold text-primary mt-1">{personnel.length}</h3>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-2 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Tous déclarés et dotés de badges
              </p>
            </div>
          </div>
        </div>
      )}

      {/* MODAL BADGE OFFICIEL PERSONNEL */}
      {selectedBadgePersonnel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-surface rounded-3xl max-w-sm w-full p-6 border border-outline/10 shadow-2xl space-y-4 text-center">
            <div className="flex justify-between items-center border-b border-outline/10 pb-2">
              <span className="text-xs font-bold text-primary tracking-widest uppercase">Badge Officiel Personnel</span>
              <button
                onClick={() => setSelectedBadgePersonnel(null)}
                className="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant"
              >
                ✕
              </button>
            </div>

            <div className="p-4 bg-gradient-to-b from-primary/10 via-surface to-surface rounded-2xl border border-primary/20 space-y-3">
              <div className="text-xs font-extrabold text-primary">INSTITUT SOUS-RÉGIONAL DE GESTION APPLIQUÉE</div>
              <div className="h-20 w-20 mx-auto rounded-full bg-primary/20 text-primary font-bold text-2xl flex items-center justify-center border-2 border-primary">
                {selectedBadgePersonnel.nom.charAt(0)}{selectedBadgePersonnel.prenom ? selectedBadgePersonnel.prenom.charAt(0) : ''}
              </div>
              <div>
                <h4 className="text-lg font-bold text-on-surface">{selectedBadgePersonnel.nom} {selectedBadgePersonnel.prenom}</h4>
                <p className="text-xs font-semibold text-primary uppercase mt-0.5">
                  {selectedBadgePersonnel.type_personnel === 'enseignant' ? 'CORPS PROFESSORAL' : (selectedBadgePersonnel.role_administratif || 'ADMINISTRATION')}
                </p>
                <p className="text-xs font-mono text-on-surface-variant mt-1">Matricule : {selectedBadgePersonnel.matricule}</p>
              </div>

              {qrCodeUrl && (
                <div className="pt-2">
                  <img src={qrCodeUrl} alt="Badge QR Code" className="w-36 h-36 mx-auto rounded-xl border border-outline/20 p-1 bg-white shadow-sm" />
                  <p className="text-[10px] text-on-surface-variant mt-1 font-mono">Scan Présence & Accès Surveillant</p>
                </div>
              )}
            </div>

            <button
              onClick={() => setSelectedBadgePersonnel(null)}
              className="w-full py-2.5 rounded-xl text-sm font-semibold bg-primary text-white hover:bg-primary/90 transition-colors"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* MODAL CRÉATION / MODIFICATION PERSONNEL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-surface rounded-2xl max-w-lg w-full p-6 border border-outline/10 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-outline/10 pb-3 mb-4">
              <h3 className="text-lg font-bold text-on-surface">
                {editingId ? 'Modifier la Fiche du Personnel' : 'Ajouter un Nouveau Membre du Personnel'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg hover:bg-surface-container text-on-surface-variant"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">Matricule</label>
                  <input
                    type="text"
                    required
                    value={formData.matricule}
                    onChange={e => setFormData({ ...formData, matricule: e.target.value })}
                    className="w-full px-3 py-2 bg-surface-container rounded-xl border border-outline/20 font-mono text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">Nom</label>
                  <input
                    type="text"
                    required
                    value={formData.nom}
                    onChange={e => setFormData({ ...formData, nom: e.target.value })}
                    className="w-full px-3 py-2 bg-surface-container rounded-xl border border-outline/20 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">Prénom</label>
                  <input
                    type="text"
                    required
                    value={formData.prenom}
                    onChange={e => setFormData({ ...formData, prenom: e.target.value })}
                    className="w-full px-3 py-2 bg-surface-container rounded-xl border border-outline/20 text-sm"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">Type de Personnel</label>
                  <select
                    value={formData.type_personnel}
                    onChange={e => setFormData({ ...formData, type_personnel: e.target.value })}
                    className="w-full px-3 py-2 bg-surface-container rounded-xl border border-outline/20 text-sm"
                  >
                    <option value="administratif">Personnel Administratif</option>
                    <option value="enseignant">Personnel Enseignant</option>
                  </select>
                </div>

                {formData.type_personnel === 'enseignant' ? (
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">Taux Horaire (FCFA/heure)</label>
                    <input
                      type="number"
                      required
                      value={formData.taux_horaire}
                      onChange={e => setFormData({ ...formData, taux_horaire: e.target.value })}
                      className="w-full px-3 py-2 bg-surface-container rounded-xl border border-outline/20 text-sm"
                    />
                  </div>
                ) : (
                  <>
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-on-surface-variant mb-1">Rôle / Fonction</label>
                      <input
                        type="text"
                        required
                        value={formData.role_administratif}
                        onChange={e => setFormData({ ...formData, role_administratif: e.target.value })}
                        className="w-full px-3 py-2 bg-surface-container rounded-xl border border-outline/20 text-sm"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-on-surface-variant mb-1">Salaire de Base Mensuel (FCFA)</label>
                      <input
                        type="number"
                        required
                        value={formData.salaire_base}
                        onChange={e => setFormData({ ...formData, salaire_base: e.target.value })}
                        className="w-full px-3 py-2 bg-surface-container rounded-xl border border-outline/20 text-sm"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">Téléphone</label>
                  <input
                    type="tel"
                    value={formData.telephone}
                    onChange={e => setFormData({ ...formData, telephone: e.target.value })}
                    className="w-full px-3 py-2 bg-surface-container rounded-xl border border-outline/20 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 bg-surface-container rounded-xl border border-outline/20 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-outline/10">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium bg-surface-container hover:bg-surface-container-high text-on-surface"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-primary text-white hover:bg-primary/90 disabled:opacity-50"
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
