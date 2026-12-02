import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Globe,
  Building2,
  Plus,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Trash2,
  Eye,
  Lock,
  Search,
  Download,
  Wallet,
  CreditCard,
  Users,
  Briefcase,
  GraduationCap,
  PieChart,
  X,
  Database,
  AlertCircle,
  Clock,
  FileText
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useAuth } from '../../context/AuthContext';
import { getActiveCampus } from '../../db/campusConfig';
import {
  syncSitesFromSupabase,
  addRemoteSite,
  removeRemoteSite,
  testRemoteSiteConnection,
  fetchAllSitesSummaries,
  fetchRemoteSiteFullData,
  isSameSite,
  type SiteEntry,
  type SiteFinancialSummary,
  type RemoteSiteFullData
} from '../../services/multiSiteService';
import { getAnnualCost } from '../../utils/pricing';

type ExplorerTab = 'synthese' | 'paiements' | 'depenses' | 'etudiants' | 'grh' | 'paie';
type GrhSubTab = 'personnel' | 'pointages' | 'rapports';
type PaieSubTab = 'paies' | 'emprunts';

export function MultiSitesComptablePage() {
  const { isPrincipal } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCampus = getActiveCampus();

  const [sites, setSites] = useState<SiteEntry[]>([]);
  const [summaries, setSummaries] = useState<SiteFinancialSummary[]>([]);
  const [loadingSummaries, setLoadingSummaries] = useState(true);

  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(searchParams.get('site'));
  const [remoteData, setRemoteData] = useState<RemoteSiteFullData | null>(null);
  const [loadingRemoteData, setLoadingRemoteData] = useState(false);

  const [activeTab, setActiveTab] = useState<ExplorerTab>('synthese');
  const [grhSubTab, setGrhSubTab] = useState<GrhSubTab>('personnel');
  const [paieSubTab, setPaieSubTab] = useState<PaieSubTab>('paies');

  // Filtres des onglets
  const [paySearch, setPaySearch] = useState('');
  const [payTypeFilter, setPayTypeFilter] = useState('tous');
  const [payModeFilter, setPayModeFilter] = useState('tous');
  const [payStatutFilter, setPayStatutFilter] = useState('tous');

  const [depSearch, setDepSearch] = useState('');
  const [depCatFilter, setDepCatFilter] = useState('toutes');

  const [etuSearch, setEtuSearch] = useState('');
  const [etuFiliereFilter, setEtuFiliereFilter] = useState('toutes');
  const [etuNiveauFilter, setEtuNiveauFilter] = useState('tous');
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);

  const [grhSearch, setGrhSearch] = useState('');
  const [grhTypeFilter, setGrhTypeFilter] = useState('tous');

  // Modal d'ajout de site
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    nom: '',
    code: '',
    ville: '',
    supabaseUrl: '',
    supabaseAnonKey: '',
    description: ''
  });
  const [modalTestStatus, setModalTestStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [isTestingModal, setIsTestingModal] = useState(false);
  const [testingSiteId, setTestingSiteId] = useState<string | null>(null);
  const [siteTestResults, setSiteTestResults] = useState<Record<string, { ok: boolean; message: string }>>({});

  const loadAll = useCallback(async () => {
    setLoadingSummaries(true);
    try {
      const synced = await syncSitesFromSupabase();
      setSites(synced);
      const sums = await fetchAllSitesSummaries(synced, activeCampus);
      setSummaries(sums);

      const paramSite = searchParams.get('site');
      if (paramSite && synced.some(s => s.id === paramSite)) {
        setSelectedSiteId(paramSite);
      } else if (!selectedSiteId) {
        const firstOther = synced.find(s => !isSameSite(s, activeCampus));
        if (firstOther) setSelectedSiteId(firstOther.id);
      }
    } finally {
      setLoadingSummaries(false);
    }
  }, [activeCampus.id, activeCampus.supabaseUrl]);

  useEffect(() => {
    if (isPrincipal) {
      loadAll();
    }
  }, [isPrincipal, loadAll]);

  const selectedSite = useMemo(
    () => sites.find(s => s.id === selectedSiteId) || null,
    [sites, selectedSiteId]
  );

  const selectedSummary = useMemo(
    () => summaries.find(s => s.site.id === selectedSiteId) || null,
    [summaries, selectedSiteId]
  );

  const loadSelectedSiteData = useCallback(async (site: SiteEntry) => {
    setLoadingRemoteData(true);
    try {
      const data = await fetchRemoteSiteFullData(site);
      setRemoteData(data);
    } finally {
      setLoadingRemoteData(false);
    }
  }, []);

  useEffect(() => {
    if (isPrincipal && selectedSite) {
      loadSelectedSiteData(selectedSite);
    } else {
      setRemoteData(null);
    }
  }, [isPrincipal, selectedSite, loadSelectedSiteData]);

  if (!isPrincipal) {
    return (
      <div className="max-w-xl mx-auto mt-16 bg-surface-container p-8 rounded-3xl border border-outline-variant text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-on-surface">Accès réservé au Comptable Principal</h2>
        <p className="text-sm text-on-surface-variant">
          Votre compte dispose du rôle <strong>Comptable Secondaire</strong>, limité à la gestion comptable de votre site actuel.
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary/90"
        >
          Retour au Tableau de bord
        </Link>
      </div>
    );
  }

  const handleSelectSite = (site: SiteEntry) => {
    setSelectedSiteId(site.id);
    setSearchParams({ site: site.id });
  };

  const handleTestCard = async (site: SiteEntry) => {
    setTestingSiteId(site.id);
    const res = await testRemoteSiteConnection(site.supabaseUrl, site.supabaseAnonKey);
    setSiteTestResults(prev => ({ ...prev, [site.id]: res }));
    setTestingSiteId(null);
  };

  const handleRemoveSite = async (site: SiteEntry) => {
    if (!confirm(`Retirer "${site.nom}" de votre liste de supervision ? (Aucune donnée du site ne sera supprimée.)`)) {
      return;
    }
    const res = await removeRemoteSite(site.id);
    if (!res.ok && res.error) {
      alert(res.error);
      return;
    }
    if (selectedSiteId === site.id) {
      setSelectedSiteId(null);
      setSearchParams({});
    }
    await loadAll();
  };

  const handleTestModal = async () => {
    if (!formData.supabaseUrl.trim() || !formData.supabaseAnonKey.trim()) {
      setModalTestStatus({ ok: false, message: "Veuillez saisir l'URL Supabase et la clé Anon." });
      return;
    }
    setIsTestingModal(true);
    setModalTestStatus(null);
    const res = await testRemoteSiteConnection(formData.supabaseUrl, formData.supabaseAnonKey);
    setModalTestStatus(res);
    setIsTestingModal(false);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nom.trim() || !formData.supabaseUrl.trim() || !formData.supabaseAnonKey.trim()) {
      alert('Veuillez renseigner le nom du site, son URL Supabase et sa clé Anon.');
      return;
    }
    const res = await addRemoteSite({
      nom: formData.nom.trim(),
      code: formData.code.trim() || `ISGI-${formData.ville.trim().toUpperCase().slice(0, 3) || 'SITE'}`,
      ville: formData.ville.trim(),
      supabaseUrl: formData.supabaseUrl.trim(),
      supabaseAnonKey: formData.supabaseAnonKey.trim(),
      description: formData.description.trim()
    });
    if (!res.ok && res.error) {
      alert(res.error);
      return;
    }
    setIsAddModalOpen(false);
    setFormData({ nom: '', code: '', ville: '', supabaseUrl: '', supabaseAnonKey: '', description: '' });
    setModalTestStatus(null);
    await loadAll();
  };

  // Maps & données filtrées du site sélectionné
  const studentMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const e of remoteData?.etudiants || []) {
      if (e.id) map.set(e.id, e);
    }
    return map;
  }, [remoteData?.etudiants]);

  const paidByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of remoteData?.paiements || []) {
      if (p.statut === 'Échoué') continue;
      if (p.etudiant_id) {
        map.set(p.etudiant_id, (map.get(p.etudiant_id) || 0) + (Number(p.montant) || 0));
      }
    }
    return map;
  }, [remoteData?.paiements]);

  const paiementTypes = useMemo(
    () => Array.from(new Set((remoteData?.paiements || []).map(p => p.type_paiement).filter(Boolean))),
    [remoteData?.paiements]
  );

  const filteredPaiements = useMemo(() => {
    const q = paySearch.toLowerCase().trim();
    return (remoteData?.paiements || []).filter(p => {
      const etu = studentMap.get(p.etudiant_id);
      const nomEtu = etu ? `${etu.nom || ''} ${etu.prenom || ''} ${etu.matricule || ''}`.toLowerCase() : '';
      const matchText =
        !q ||
        nomEtu.includes(q) ||
        (p.type_paiement || '').toLowerCase().includes(q) ||
        (p.reference_transaction || '').toLowerCase().includes(q) ||
        (p.gestionnaire_nom || '').toLowerCase().includes(q);
      const matchType = payTypeFilter === 'tous' || p.type_paiement === payTypeFilter;
      const matchMode = payModeFilter === 'tous' || p.mode_paiement === payModeFilter;
      const matchStatut = payStatutFilter === 'tous' || p.statut === payStatutFilter;
      return matchText && matchType && matchMode && matchStatut;
    });
  }, [remoteData?.paiements, studentMap, paySearch, payTypeFilter, payModeFilter, payStatutFilter]);

  const depenseCategories = useMemo(
    () => Array.from(new Set((remoteData?.depenses || []).map(d => d.categorie).filter(Boolean))),
    [remoteData?.depenses]
  );

  const filteredDepenses = useMemo(() => {
    const q = depSearch.toLowerCase().trim();
    return (remoteData?.depenses || []).filter(d => {
      const text = `${d.description || ''} ${d.libelle || ''} ${d.motif || ''} ${d.enregistre_par || ''} ${d.categorie || ''}`.toLowerCase();
      const matchText = !q || text.includes(q);
      const matchCat = depCatFilter === 'toutes' || d.categorie === depCatFilter;
      return matchText && matchCat;
    });
  }, [remoteData?.depenses, depSearch, depCatFilter]);

  const etudiantFilieres = useMemo(
    () => Array.from(new Set((remoteData?.etudiants || []).map(e => e.filiere).filter(Boolean))),
    [remoteData?.etudiants]
  );

  const etudiantNiveaux = useMemo(
    () => Array.from(new Set((remoteData?.etudiants || []).map(e => e.niveau).filter(Boolean))),
    [remoteData?.etudiants]
  );

  const filteredEtudiants = useMemo(() => {
    const q = etuSearch.toLowerCase().trim();
    return (remoteData?.etudiants || []).filter(e => {
      const text = `${e.matricule || ''} ${e.nom || ''} ${e.prenom || ''} ${e.filiere || ''} ${e.telephone || ''}`.toLowerCase();
      const matchText = !q || text.includes(q);
      const matchFil = etuFiliereFilter === 'toutes' || e.filiere === etuFiliereFilter;
      const matchNiv = etuNiveauFilter === 'tous' || e.niveau === etuNiveauFilter;
      return matchText && matchFil && matchNiv;
    });
  }, [remoteData?.etudiants, etuSearch, etuFiliereFilter, etuNiveauFilter]);

  const filteredPersonnel = useMemo(() => {
    const q = grhSearch.toLowerCase().trim();
    return (remoteData?.personnel || []).filter(p => {
      const text = `${p.matricule || ''} ${p.nom || ''} ${p.prenom || ''} ${p.role_administratif || ''} ${p.fonction || ''}`.toLowerCase();
      const matchText = !q || text.includes(q);
      const matchType =
        grhTypeFilter === 'tous' ||
        String(p.type_personnel || '').toLowerCase() === grhTypeFilter.toLowerCase();
      return matchText && matchType;
    });
  }, [remoteData?.personnel, grhSearch, grhTypeFilter]);

  const siteKpis = useMemo(() => {
    const validPays = (remoteData?.paiements || []).filter(p => p.statut !== 'Échoué');
    const revenus = validPays.reduce((s, p) => s + (Number(p.montant) || 0), 0);
    const depenses = (remoteData?.depenses || []).reduce((s, d) => s + (Number(d.montant) || 0), 0);
    const paies = (remoteData?.paies || []).reduce((s, p) => s + (Number(p.montant_net) || 0), 0);
    const emprunts = (remoteData?.emprunts || [])
      .filter(e => e.statut === 'en_cours')
      .reduce((s, e) => s + (Number(e.montant) || 0), 0);
    return {
      revenus,
      depenses,
      paies,
      emprunts,
      solde: revenus - depenses - paies,
      nbEtudiants: (remoteData?.etudiants || []).length,
      nbPersonnel: (remoteData?.personnel || []).length
    };
  }, [remoteData]);

  const syntheseData = useMemo(() => {
    const byPayType: Record<string, number> = {};
    const byPayMode: Record<string, number> = {};
    for (const p of remoteData?.paiements || []) {
      if (p.statut === 'Échoué') continue;
      const t = p.type_paiement || 'Autre';
      const m = p.mode_paiement || 'Espèces';
      byPayType[t] = (byPayType[t] || 0) + (Number(p.montant) || 0);
      byPayMode[m] = (byPayMode[m] || 0) + (Number(p.montant) || 0);
    }

    const byDepCat: Record<string, number> = {};
    for (const d of remoteData?.depenses || []) {
      const c = d.categorie || 'Autre';
      byDepCat[c] = (byDepCat[c] || 0) + (Number(d.montant) || 0);
    }

    const byFiliere: Record<string, number> = {};
    for (const e of remoteData?.etudiants || []) {
      const f = e.filiere || 'Non renseignée';
      byFiliere[f] = (byFiliere[f] || 0) + 1;
    }

    const enseignants = (remoteData?.personnel || []).filter(
      p => String(p.type_personnel || '').toLowerCase() === 'enseignant'
    ).length;
    const administratifs = (remoteData?.personnel || []).length - enseignants;

    return { byPayType, byPayMode, byDepCat, byFiliere, enseignants, administratifs };
  }, [remoteData]);

  const handleExportActiveTab = () => {
    if (!selectedSite || !remoteData) return;
    let rows: any[] = [];
    let sheetName = 'Export';

    if (activeTab === 'paiements') {
      sheetName = 'Paiements';
      rows = filteredPaiements.map(p => {
        const etu = studentMap.get(p.etudiant_id);
        return {
          Date: p.created_at || p.date_paiement || '',
          Matricule: etu?.matricule || '',
          Etudiant: etu ? `${etu.nom} ${etu.prenom}` : p.etudiant_id,
          Type: p.type_paiement,
          Mode: p.mode_paiement,
          Montant: Number(p.montant) || 0,
          Statut: p.statut,
          Reference: p.reference_transaction || '',
          Agent: p.gestionnaire_nom || ''
        };
      });
    } else if (activeTab === 'depenses') {
      sheetName = 'Depenses';
      rows = filteredDepenses.map(d => ({
        Date: d.date_depense || '',
        Categorie: d.categorie || '',
        Description: d.description || d.libelle || d.motif || '',
        Montant: Number(d.montant) || 0,
        Enregistre_par: d.enregistre_par || ''
      }));
    } else if (activeTab === 'etudiants') {
      sheetName = 'Etudiants';
      rows = filteredEtudiants.map(e => {
        const totalPaye = paidByStudent.get(e.id) || 0;
        const coutAnnuel = getAnnualCost(e);
        return {
          Matricule: e.matricule,
          Nom: e.nom,
          Prenom: e.prenom,
          Filiere: e.filiere,
          Niveau: e.niveau,
          Vague: e.vague || '',
          Telephone: e.telephone || '',
          Total_Paye: totalPaye,
          Cout_Annuel_Estime: coutAnnuel,
          Reste_a_Payer: Math.max(0, coutAnnuel - totalPaye)
        };
      });
    } else if (activeTab === 'grh') {
      sheetName = `GRH_${grhSubTab}`;
      if (grhSubTab === 'personnel') {
        rows = filteredPersonnel;
      } else if (grhSubTab === 'pointages') {
        rows = remoteData.pointages;
      } else {
        rows = remoteData.rapports;
      }
    } else if (activeTab === 'paie') {
      sheetName = paieSubTab === 'paies' ? 'Bulletins_Paie' : 'Avances_Emprunts';
      rows = paieSubTab === 'paies' ? remoteData.paies : remoteData.emprunts;
    } else {
      sheetName = 'Synthese';
      rows = [{
        Site: selectedSite.nom,
        Code: selectedSite.code,
        Revenus: siteKpis.revenus,
        Depenses: siteKpis.depenses,
        Masse_Salariale: siteKpis.paies,
        Avances_En_Cours: siteKpis.emprunts,
        Solde_Caisse: siteKpis.solde,
        Etudiants: siteKpis.nbEtudiants,
        Personnel: siteKpis.nbPersonnel
      }];
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
    XLSX.writeFile(wb, `${selectedSite.code}_${sheetName}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-6 pb-10">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container-low p-6 rounded-3xl border border-outline-variant">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <Globe className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-on-surface">Supervision Multi-Sites (Comptable Principal)</h2>
            <p className="text-xs text-on-surface-variant">
              Consultez les données comptables, GRH et étudiants des autres sites en lecture seule. Votre propre site reste modifiable dans les onglets habituels.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={loadAll}
            disabled={loadingSummaries}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-highest text-xs font-bold text-on-surface cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-primary ${loadingSummaries ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
          <button
            onClick={() => {
              setModalTestStatus(null);
              setIsAddModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter / Connecter un site</span>
          </button>
        </div>
      </div>

      {/* Liste des sites connectés */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {summaries.map((item) => {
          const { site, isOwnSite } = item;
          const isSelected = selectedSiteId === site.id;
          const testRes = siteTestResults[site.id];
          return (
            <div
              key={site.id}
              className={`rounded-2xl p-5 border transition-all flex flex-col justify-between ${
                isSelected
                  ? 'bg-surface-container-low border-primary ring-2 ring-primary/20 shadow-md'
                  : 'bg-surface-container-lowest border-outline-variant hover:border-outline'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-primary text-white' : 'bg-surface-container text-primary'
                    }`}>
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-on-surface truncate">{site.nom}</h3>
                      <p className="text-xs text-on-surface-variant truncate">
                        {site.code} {site.ville ? `• ${site.ville}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {isOwnSite ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/15 text-primary">
                        Mon Site
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400">
                        Lecture seule
                      </span>
                    )}
                    {item.online ? (
                      <span className="text-[10px] font-semibold text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> En ligne
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-rose-600 flex items-center gap-1">
                        <XCircle className="w-3 h-3" /> Hors ligne
                      </span>
                    )}
                  </div>
                </div>

                {/* Montants globaux du site */}
                <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-surface-container text-xs mb-3">
                  <div>
                    <span className="text-on-surface-variant block text-[10px]">Revenus</span>
                    <span className="font-bold text-emerald-600">{item.totalRevenus.toLocaleString('fr-FR')} F</span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant block text-[10px]">Solde Caisse</span>
                    <span className={`font-bold ${item.soldeCaisse >= 0 ? 'text-primary' : 'text-rose-600'}`}>
                      {item.soldeCaisse.toLocaleString('fr-FR')} F
                    </span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant block text-[10px]">Dépenses + Paies</span>
                    <span className="font-semibold text-rose-600">
                      {(item.totalDepenses + item.totalPaies).toLocaleString('fr-FR')} F
                    </span>
                  </div>
                  <div>
                    <span className="text-on-surface-variant block text-[10px]">Effectifs</span>
                    <span className="font-semibold text-on-surface">
                      {item.nbEtudiants} étud. • {item.nbPersonnel} pers.
                    </span>
                  </div>
                </div>

                {testRes && (
                  <div className={`p-2 rounded-lg text-[11px] mb-3 flex items-center gap-1.5 ${
                    testRes.ok ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'
                  }`}>
                    {testRes.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <XCircle className="w-3.5 h-3.5 shrink-0" />}
                    <span className="truncate">{testRes.message}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-outline-variant/60">
                <button
                  onClick={() => handleSelectSite(site)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-primary text-white'
                      : 'bg-surface-container hover:bg-surface-container-highest text-on-surface'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{isSelected ? 'En cours de consultation' : 'Consulter les données'}</span>
                </button>
                <button
                  onClick={() => handleTestCard(site)}
                  disabled={testingSiteId === site.id}
                  title="Tester la connexion"
                  className="p-2 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-highest cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-primary ${testingSiteId === site.id ? 'animate-spin' : ''}`} />
                </button>
                {!isOwnSite && (
                  <button
                    onClick={() => handleRemoveSite(site)}
                    title="Retirer de la liste de supervision"
                    className="p-2 rounded-xl border border-outline-variant bg-surface-container hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Explorateur détaillé du site sélectionné (100% LECTURE SEULE) */}
      {selectedSite && (
        <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden">
          {/* Bandeau Lecture Seule */}
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 text-xs font-bold">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                MODE LECTURE SEULE — Consultation de {selectedSite.nom} ({selectedSite.code}). Aucune modification ou suppression n&apos;est autorisée ici.
              </span>
            </div>
            <div className="flex items-center gap-2">
              {selectedSummary?.isOwnSite && (
                <Link
                  to="/paiements"
                  className="px-3 py-1 rounded-lg bg-primary text-white text-xs font-bold hover:bg-primary/90"
                >
                  Ouvrir mon site en mode gestion
                </Link>
              )}
              <button
                onClick={handleExportActiveTab}
                disabled={!remoteData}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exporter Excel</span>
              </button>
              <button
                onClick={() => loadSelectedSiteData(selectedSite)}
                disabled={loadingRemoteData}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-surface-container border border-outline-variant text-xs font-bold text-on-surface cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingRemoteData ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* 6 KPIs du site */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-surface-container p-3.5 rounded-2xl border border-outline-variant">
                <p className="text-[11px] text-on-surface-variant font-medium">Revenus</p>
                <p className="text-base font-bold text-emerald-600 mt-1">{siteKpis.revenus.toLocaleString('fr-FR')} F</p>
              </div>
              <div className="bg-surface-container p-3.5 rounded-2xl border border-outline-variant">
                <p className="text-[11px] text-on-surface-variant font-medium">Dépenses</p>
                <p className="text-base font-bold text-rose-600 mt-1">{siteKpis.depenses.toLocaleString('fr-FR')} F</p>
              </div>
              <div className="bg-surface-container p-3.5 rounded-2xl border border-outline-variant">
                <p className="text-[11px] text-on-surface-variant font-medium">Masse Salariale</p>
                <p className="text-base font-bold text-orange-600 mt-1">{siteKpis.paies.toLocaleString('fr-FR')} F</p>
              </div>
              <div className="bg-surface-container p-3.5 rounded-2xl border border-outline-variant">
                <p className="text-[11px] text-on-surface-variant font-medium">Avances en cours</p>
                <p className="text-base font-bold text-amber-600 mt-1">{siteKpis.emprunts.toLocaleString('fr-FR')} F</p>
              </div>
              <div className="bg-surface-container p-3.5 rounded-2xl border border-outline-variant">
                <p className="text-[11px] text-on-surface-variant font-medium">Solde Caisse</p>
                <p className={`text-base font-bold mt-1 ${siteKpis.solde >= 0 ? 'text-primary' : 'text-rose-600'}`}>
                  {siteKpis.solde.toLocaleString('fr-FR')} F
                </p>
              </div>
              <div className="bg-surface-container p-3.5 rounded-2xl border border-outline-variant">
                <p className="text-[11px] text-on-surface-variant font-medium">Effectifs</p>
                <p className="text-base font-bold text-on-surface mt-1">
                  {siteKpis.nbEtudiants} étud. / {siteKpis.nbPersonnel} pers.
                </p>
              </div>
            </div>

            {/* Onglets de consultation */}
            <div className="flex flex-wrap gap-2 border-b border-outline-variant pb-3">
              {[
                { id: 'synthese', label: 'Synthèse', icon: PieChart },
                { id: 'paiements', label: `Paiements (${remoteData?.paiements.length || 0})`, icon: CreditCard },
                { id: 'depenses', label: `Dépenses (${remoteData?.depenses.length || 0})`, icon: Wallet },
                { id: 'etudiants', label: `Étudiants (${remoteData?.etudiants.length || 0})`, icon: GraduationCap },
                { id: 'grh', label: `GRH (${remoteData?.personnel.length || 0})`, icon: Users },
                { id: 'paie', label: `Paie & Avances (${(remoteData?.paies.length || 0) + (remoteData?.emprunts.length || 0)})`, icon: Briefcase }
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id as ExplorerTab)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-primary text-white shadow-xs'
                        : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-highest'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {loadingRemoteData ? (
              <div className="py-12 text-center text-sm text-on-surface-variant flex items-center justify-center gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-primary" />
                <span>Chargement des données du site en lecture seule...</span>
              </div>
            ) : !remoteData ? (
              <div className="py-10 text-center text-sm text-on-surface-variant">
                Sélectionnez un site pour consulter ses données.
              </div>
            ) : (
              <>
                {/* ONGLET SYNTHÈSE */}
                {activeTab === 'synthese' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-surface-container p-5 rounded-2xl border border-outline-variant space-y-3">
                      <h4 className="font-bold text-sm text-on-surface">Recettes par type de paiement</h4>
                      {Object.keys(syntheseData.byPayType).length === 0 ? (
                        <p className="text-xs text-on-surface-variant">Aucun paiement enregistré.</p>
                      ) : (
                        <div className="space-y-2">
                          {Object.entries(syntheseData.byPayType).map(([k, v]) => (
                            <div key={k} className="flex justify-between text-xs border-b border-outline-variant/40 pb-1.5">
                              <span className="text-on-surface">{k}</span>
                              <span className="font-bold text-emerald-600">{v.toLocaleString('fr-FR')} FCFA</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-surface-container p-5 rounded-2xl border border-outline-variant space-y-3">
                      <h4 className="font-bold text-sm text-on-surface">Recettes par mode de paiement</h4>
                      {Object.keys(syntheseData.byPayMode).length === 0 ? (
                        <p className="text-xs text-on-surface-variant">Aucun mode enregistré.</p>
                      ) : (
                        <div className="space-y-2">
                          {Object.entries(syntheseData.byPayMode).map(([k, v]) => (
                            <div key={k} className="flex justify-between text-xs border-b border-outline-variant/40 pb-1.5">
                              <span className="text-on-surface">{k}</span>
                              <span className="font-bold text-primary">{v.toLocaleString('fr-FR')} FCFA</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-surface-container p-5 rounded-2xl border border-outline-variant space-y-3">
                      <h4 className="font-bold text-sm text-on-surface">Dépenses par catégorie</h4>
                      {Object.keys(syntheseData.byDepCat).length === 0 ? (
                        <p className="text-xs text-on-surface-variant">Aucune dépense enregistrée.</p>
                      ) : (
                        <div className="space-y-2">
                          {Object.entries(syntheseData.byDepCat).map(([k, v]) => (
                            <div key={k} className="flex justify-between text-xs border-b border-outline-variant/40 pb-1.5">
                              <span className="text-on-surface">{k}</span>
                              <span className="font-bold text-rose-600">{v.toLocaleString('fr-FR')} FCFA</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-surface-container p-5 rounded-2xl border border-outline-variant space-y-3">
                      <h4 className="font-bold text-sm text-on-surface">Effectifs Étudiants &amp; GRH</h4>
                      <div className="flex gap-4 text-xs pb-2 border-b border-outline-variant/40">
                        <span>Enseignants : <strong>{syntheseData.enseignants}</strong></span>
                        <span>Administratifs : <strong>{syntheseData.administratifs}</strong></span>
                        <span>Total Personnel : <strong>{remoteData.personnel.length}</strong></span>
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {Object.entries(syntheseData.byFiliere).map(([fil, count]) => (
                          <div key={fil} className="flex justify-between text-xs">
                            <span className="text-on-surface-variant truncate pr-2">{fil}</span>
                            <span className="font-bold text-on-surface">{count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* ONGLET PAIEMENTS */}
                {activeTab === 'paiements' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-3">
                      <div className="relative flex-1 min-w-[220px]">
                        <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={paySearch}
                          onChange={(e) => setPaySearch(e.target.value)}
                          placeholder="Rechercher étudiant, matricule, référence..."
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs"
                        />
                      </div>
                      <select
                        value={payTypeFilter}
                        onChange={(e) => setPayTypeFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs"
                      >
                        <option value="tous">Tous types</option>
                        {paiementTypes.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <select
                        value={payModeFilter}
                        onChange={(e) => setPayModeFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs"
                      >
                        <option value="tous">Tous modes</option>
                        <option value="Espèces">Espèces</option>
                        <option value="Airtel Money">Airtel Money</option>
                        <option value="MTN Mobile Money">MTN Mobile Money</option>
                        <option value="Virement">Virement</option>
                      </select>
                      <select
                        value={payStatutFilter}
                        onChange={(e) => setPayStatutFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs"
                      >
                        <option value="tous">Tous statuts</option>
                        <option value="Réussi">Réussi</option>
                        <option value="En attente">En attente</option>
                        <option value="Échoué">Échoué</option>
                      </select>
                    </div>

                    <div className="overflow-x-auto border border-outline-variant rounded-2xl">
                      <table className="min-w-full divide-y divide-outline-variant text-xs">
                        <thead className="bg-surface-container">
                          <tr>
                            <th className="py-3 px-4 text-left font-bold">Date</th>
                            <th className="py-3 px-3 text-left font-bold">Étudiant</th>
                            <th className="py-3 px-3 text-left font-bold">Type</th>
                            <th className="py-3 px-3 text-left font-bold">Mode</th>
                            <th className="py-3 px-3 text-right font-bold">Montant</th>
                            <th className="py-3 px-3 text-left font-bold">Statut</th>
                            <th className="py-3 px-4 text-left font-bold">Agent</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant/50">
                          {filteredPaiements.length === 0 ? (
                            <tr><td colSpan={7} className="py-8 text-center text-on-surface-variant">Aucun paiement trouvé.</td></tr>
                          ) : (
                            filteredPaiements.map((p, idx) => {
                              const etu = studentMap.get(p.etudiant_id);
                              return (
                                <tr key={p.id || idx} className="hover:bg-surface-container/50">
                                  <td className="py-2.5 px-4 whitespace-nowrap">
                                    {p.created_at || p.date_paiement ? new Date(p.created_at || p.date_paiement).toLocaleDateString('fr-FR') : '—'}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-on-surface">
                                      {etu ? `${etu.nom} ${etu.prenom}` : p.etudiant_id}
                                    </div>
                                    {etu?.matricule && <div className="text-[11px] text-on-surface-variant">{etu.matricule}</div>}
                                  </td>
                                  <td className="py-2.5 px-3">{p.type_paiement}</td>
                                  <td className="py-2.5 px-3">{p.mode_paiement}</td>
                                  <td className="py-2.5 px-3 text-right font-bold text-emerald-600">
                                    {Number(p.montant || 0).toLocaleString('fr-FR')} F
                                  </td>
                                  <td className="py-2.5 px-3">{p.statut || 'Réussi'}</td>
                                  <td className="py-2.5 px-4 text-on-surface-variant">{p.gestionnaire_nom || '—'}</td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* ONGLET DÉPENSES */}
                {activeTab === 'depenses' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-3">
                      <div className="relative flex-1 min-w-[220px]">
                        <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={depSearch}
                          onChange={(e) => setDepSearch(e.target.value)}
                          placeholder="Rechercher description, catégorie, agent..."
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs"
                        />
                      </div>
                      <select
                        value={depCatFilter}
                        onChange={(e) => setDepCatFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs"
                      >
                        <option value="toutes">Toutes catégories</option>
                        {depenseCategories.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>

                    <div className="overflow-x-auto border border-outline-variant rounded-2xl">
                      <table className="min-w-full divide-y divide-outline-variant text-xs">
                        <thead className="bg-surface-container">
                          <tr>
                            <th className="py-3 px-4 text-left font-bold">Date</th>
                            <th className="py-3 px-3 text-left font-bold">Catégorie</th>
                            <th className="py-3 px-3 text-left font-bold">Description / Libellé</th>
                            <th className="py-3 px-3 text-left font-bold">Enregistré par</th>
                            <th className="py-3 px-4 text-right font-bold">Montant</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant/50">
                          {filteredDepenses.length === 0 ? (
                            <tr><td colSpan={5} className="py-8 text-center text-on-surface-variant">Aucune dépense trouvée.</td></tr>
                          ) : (
                            filteredDepenses.map((d, idx) => (
                              <tr key={d.id || idx} className="hover:bg-surface-container/50">
                                <td className="py-2.5 px-4 whitespace-nowrap">
                                  {d.date_depense ? new Date(d.date_depense).toLocaleDateString('fr-FR') : '—'}
                                </td>
                                <td className="py-2.5 px-3 font-medium">{d.categorie || '—'}</td>
                                <td className="py-2.5 px-3">{d.description || d.libelle || d.motif || '—'}</td>
                                <td className="py-2.5 px-3 text-on-surface-variant">{d.enregistre_par || '—'}</td>
                                <td className="py-2.5 px-4 text-right font-bold text-rose-600">
                                  {Number(d.montant || 0).toLocaleString('fr-FR')} F
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* ONGLET ÉTUDIANTS */}
                {activeTab === 'etudiants' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-3">
                      <div className="relative flex-1 min-w-[220px]">
                        <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={etuSearch}
                          onChange={(e) => setEtuSearch(e.target.value)}
                          placeholder="Rechercher nom, prénom, matricule, téléphone..."
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs"
                        />
                      </div>
                      <select
                        value={etuFiliereFilter}
                        onChange={(e) => setEtuFiliereFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs max-w-[240px]"
                      >
                        <option value="toutes">Toutes filières</option>
                        {etudiantFilieres.map(f => <option key={f} value={f}>{f}</option>)}
                      </select>
                      <select
                        value={etuNiveauFilter}
                        onChange={(e) => setEtuNiveauFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs"
                      >
                        <option value="tous">Tous niveaux</option>
                        {etudiantNiveaux.map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>

                    <div className="overflow-x-auto border border-outline-variant rounded-2xl">
                      <table className="min-w-full divide-y divide-outline-variant text-xs">
                        <thead className="bg-surface-container">
                          <tr>
                            <th className="py-3 px-4 text-left font-bold">Matricule</th>
                            <th className="py-3 px-3 text-left font-bold">Nom &amp; Prénom</th>
                            <th className="py-3 px-3 text-left font-bold">Filière / Niveau</th>
                            <th className="py-3 px-3 text-left font-bold">Téléphone</th>
                            <th className="py-3 px-3 text-right font-bold">Payé</th>
                            <th className="py-3 px-3 text-right font-bold">Coût Annuel</th>
                            <th className="py-3 px-3 text-right font-bold">Reste</th>
                            <th className="py-3 px-4 text-right font-bold">Détail</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant/50">
                          {filteredEtudiants.length === 0 ? (
                            <tr><td colSpan={8} className="py-8 text-center text-on-surface-variant">Aucun étudiant trouvé.</td></tr>
                          ) : (
                            filteredEtudiants.map((e, idx) => {
                              const paye = paidByStudent.get(e.id) || 0;
                              const annuel = getAnnualCost(e);
                              const reste = Math.max(0, annuel - paye);
                              return (
                                <tr key={e.id || idx} className="hover:bg-surface-container/50">
                                  <td className="py-2.5 px-4 font-mono font-semibold">{e.matricule}</td>
                                  <td className="py-2.5 px-3 font-semibold text-on-surface">{e.nom} {e.prenom}</td>
                                  <td className="py-2.5 px-3">
                                    <div>{e.filiere}</div>
                                    <div className="text-[11px] text-on-surface-variant">{e.niveau} • {e.vague || 'Jour'}</div>
                                  </td>
                                  <td className="py-2.5 px-3">{e.telephone || '—'}</td>
                                  <td className="py-2.5 px-3 text-right font-bold text-emerald-600">{paye.toLocaleString('fr-FR')} F</td>
                                  <td className="py-2.5 px-3 text-right">{annuel.toLocaleString('fr-FR')} F</td>
                                  <td className={`py-2.5 px-3 text-right font-bold ${reste > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                    {reste.toLocaleString('fr-FR')} F
                                  </td>
                                  <td className="py-2.5 px-4 text-right">
                                    <button
                                      onClick={() => setSelectedStudent(e)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-bold hover:bg-primary/20 cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5" /> Fiche
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* ONGLET GRH */}
                {activeTab === 'grh' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex gap-2">
                        {[
                          { id: 'personnel', label: `Personnel (${remoteData.personnel.length})`, icon: Users },
                          { id: 'pointages', label: `Pointages (${remoteData.pointages.length})`, icon: Clock },
                          { id: 'rapports', label: `Rapports journaliers (${remoteData.rapports.length})`, icon: FileText }
                        ].map(sub => {
                          const Icon = sub.icon;
                          return (
                            <button
                              key={sub.id}
                              onClick={() => setGrhSubTab(sub.id as GrhSubTab)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                                grhSubTab === sub.id
                                  ? 'bg-secondary-container text-on-secondary-container'
                                  : 'bg-surface-container text-on-surface-variant'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              <span>{sub.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {grhSubTab === 'personnel' && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={grhSearch}
                            onChange={(e) => setGrhSearch(e.target.value)}
                            placeholder="Rechercher un agent..."
                            className="px-3 py-1.5 rounded-xl border border-outline-variant bg-surface-container text-xs"
                          />
                          <select
                            value={grhTypeFilter}
                            onChange={(e) => setGrhTypeFilter(e.target.value)}
                            className="px-3 py-1.5 rounded-xl border border-outline-variant bg-surface-container text-xs"
                          >
                            <option value="tous">Tous types</option>
                            <option value="enseignant">Enseignants</option>
                            <option value="administratif">Administratifs</option>
                          </select>
                        </div>
                      )}
                    </div>

                    {grhSubTab === 'personnel' && (
                      <div className="overflow-x-auto border border-outline-variant rounded-2xl">
                        <table className="min-w-full divide-y divide-outline-variant text-xs">
                          <thead className="bg-surface-container">
                            <tr>
                              <th className="py-3 px-4 text-left font-bold">Matricule</th>
                              <th className="py-3 px-3 text-left font-bold">Nom &amp; Prénom</th>
                              <th className="py-3 px-3 text-left font-bold">Type</th>
                              <th className="py-3 px-3 text-left font-bold">Fonction / Rôle</th>
                              <th className="py-3 px-3 text-left font-bold">Contact</th>
                              <th className="py-3 px-3 text-left font-bold">N° CNSS</th>
                              <th className="py-3 px-4 text-right font-bold">Salaire / Taux H.</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant/50">
                            {filteredPersonnel.length === 0 ? (
                              <tr><td colSpan={7} className="py-8 text-center text-on-surface-variant">Aucun personnel trouvé.</td></tr>
                            ) : (
                              filteredPersonnel.map((p, idx) => (
                                <tr key={p.id || idx} className="hover:bg-surface-container/50">
                                  <td className="py-2.5 px-4 font-mono">{p.matricule || '—'}</td>
                                  <td className="py-2.5 px-3 font-semibold">{p.nom} {p.prenom}</td>
                                  <td className="py-2.5 px-3 capitalize">{p.type_personnel || '—'}</td>
                                  <td className="py-2.5 px-3">{p.role_administratif || p.fonction || p.departement || '—'}</td>
                                  <td className="py-2.5 px-3">
                                    <div>{p.telephone || '—'}</div>
                                    <div className="text-[11px] text-on-surface-variant">{p.email || ''}</div>
                                  </td>
                                  <td className="py-2.5 px-3">{p.numero_cnss || '—'}</td>
                                  <td className="py-2.5 px-4 text-right font-semibold">
                                    {p.salaire_base
                                      ? `${Number(p.salaire_base).toLocaleString('fr-FR')} F/mois`
                                      : p.taux_horaire
                                      ? `${Number(p.taux_horaire).toLocaleString('fr-FR')} F/h`
                                      : '—'}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {grhSubTab === 'pointages' && (
                      <div className="overflow-x-auto border border-outline-variant rounded-2xl">
                        <table className="min-w-full divide-y divide-outline-variant text-xs">
                          <thead className="bg-surface-container">
                            <tr>
                              <th className="py-3 px-4 text-left font-bold">Date</th>
                              <th className="py-3 px-3 text-left font-bold">Agent</th>
                              <th className="py-3 px-3 text-left font-bold">Arrivée</th>
                              <th className="py-3 px-3 text-left font-bold">Départ</th>
                              <th className="py-3 px-4 text-left font-bold">Statut</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant/50">
                            {remoteData.pointages.length === 0 ? (
                              <tr><td colSpan={5} className="py-8 text-center text-on-surface-variant">Aucun pointage enregistré.</td></tr>
                            ) : (
                              remoteData.pointages.map((pt, idx) => (
                                <tr key={pt.id || idx}>
                                  <td className="py-2.5 px-4">{pt.date_jour || '—'}</td>
                                  <td className="py-2.5 px-3 font-semibold">{pt.nom} {pt.prenom} ({pt.matricule})</td>
                                  <td className="py-2.5 px-3">{pt.heure_arrivee || '—'}</td>
                                  <td className="py-2.5 px-3">{pt.heure_depart || '—'}</td>
                                  <td className="py-2.5 px-4">{pt.statut_arrivee || pt.statut || '—'}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {grhSubTab === 'rapports' && (
                      <div className="overflow-x-auto border border-outline-variant rounded-2xl">
                        <table className="min-w-full divide-y divide-outline-variant text-xs">
                          <thead className="bg-surface-container">
                            <tr>
                              <th className="py-3 px-4 text-left font-bold">Date</th>
                              <th className="py-3 px-3 text-left font-bold">Agent</th>
                              <th className="py-3 px-3 text-left font-bold">Heures</th>
                              <th className="py-3 px-3 text-left font-bold">Tâches / Cours</th>
                              <th className="py-3 px-4 text-left font-bold">Validation</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant/50">
                            {remoteData.rapports.length === 0 ? (
                              <tr><td colSpan={5} className="py-8 text-center text-on-surface-variant">Aucun rapport journalier enregistré.</td></tr>
                            ) : (
                              remoteData.rapports.map((r, idx) => (
                                <tr key={r.id || idx}>
                                  <td className="py-2.5 px-4">{r.date_jour || '—'}</td>
                                  <td className="py-2.5 px-3 font-semibold">{r.nom_complet || r.matricule}</td>
                                  <td className="py-2.5 px-3">{r.heures_travaillees ?? '—'} h</td>
                                  <td className="py-2.5 px-3 max-w-md">{r.cours_ou_taches || '—'}</td>
                                  <td className="py-2.5 px-4">{r.statut_validation || 'en_attente'}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* ONGLET PAIE & AVANCES */}
                {activeTab === 'paie' && (
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      <button
                        onClick={() => setPaieSubTab('paies')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                          paieSubTab === 'paies'
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-surface-container text-on-surface-variant'
                        }`}
                      >
                        Bulletins de Paie ({remoteData.paies.length})
                      </button>
                      <button
                        onClick={() => setPaieSubTab('emprunts')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                          paieSubTab === 'emprunts'
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-surface-container text-on-surface-variant'
                        }`}
                      >
                        Avances / Emprunts ({remoteData.emprunts.length})
                      </button>
                    </div>

                    {paieSubTab === 'paies' && (
                      <div className="overflow-x-auto border border-outline-variant rounded-2xl">
                        <table className="min-w-full divide-y divide-outline-variant text-xs">
                          <thead className="bg-surface-container">
                            <tr>
                              <th className="py-3 px-4 text-left font-bold">Période</th>
                              <th className="py-3 px-3 text-left font-bold">Personnel</th>
                              <th className="py-3 px-3 text-right font-bold">Brut Base</th>
                              <th className="py-3 px-3 text-right font-bold">Primes</th>
                              <th className="py-3 px-3 text-right font-bold">Retenues</th>
                              <th className="py-3 px-3 text-right font-bold">Net à Payer</th>
                              <th className="py-3 px-4 text-left font-bold">Payé par</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant/50">
                            {remoteData.paies.length === 0 ? (
                              <tr><td colSpan={7} className="py-8 text-center text-on-surface-variant">Aucun bulletin de paie trouvé.</td></tr>
                            ) : (
                              remoteData.paies.map((p, idx) => {
                                const primes = (Number(p.prime_anciennete) || 0) + (Number(p.prime_transport) || 0) + (Number(p.autres_primes) || 0);
                                const retenues = (Number(p.impots_salaires) || 0) + (Number(p.cnss) || 0) + (Number(p.cimr) || 0) + (Number(p.emprunts_deduits) || 0);
                                return (
                                  <tr key={p.id || idx}>
                                    <td className="py-2.5 px-4">{p.mois} {p.annee}</td>
                                    <td className="py-2.5 px-3 font-semibold">
                                      {p.personnel ? `${p.personnel.nom} ${p.personnel.prenom}` : p.personnel_id}
                                    </td>
                                    <td className="py-2.5 px-3 text-right">{Number(p.brut_base || p.salaire_brut || 0).toLocaleString('fr-FR')} F</td>
                                    <td className="py-2.5 px-3 text-right">{primes.toLocaleString('fr-FR')} F</td>
                                    <td className="py-2.5 px-3 text-right text-rose-600">{retenues.toLocaleString('fr-FR')} F</td>
                                    <td className="py-2.5 px-3 text-right font-bold text-primary">{Number(p.montant_net || 0).toLocaleString('fr-FR')} F</td>
                                    <td className="py-2.5 px-4 text-on-surface-variant">{p.paye_par || '—'}</td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {paieSubTab === 'emprunts' && (
                      <div className="overflow-x-auto border border-outline-variant rounded-2xl">
                        <table className="min-w-full divide-y divide-outline-variant text-xs">
                          <thead className="bg-surface-container">
                            <tr>
                              <th className="py-3 px-4 text-left font-bold">Date</th>
                              <th className="py-3 px-3 text-left font-bold">Personnel</th>
                              <th className="py-3 px-3 text-left font-bold">Motif</th>
                              <th className="py-3 px-3 text-right font-bold">Montant</th>
                              <th className="py-3 px-3 text-left font-bold">Déduction prévue</th>
                              <th className="py-3 px-4 text-left font-bold">Statut</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant/50">
                            {remoteData.emprunts.length === 0 ? (
                              <tr><td colSpan={6} className="py-8 text-center text-on-surface-variant">Aucune avance enregistrée.</td></tr>
                            ) : (
                              remoteData.emprunts.map((e, idx) => (
                                <tr key={e.id || idx}>
                                  <td className="py-2.5 px-4">
                                    {e.date_emprunt ? new Date(e.date_emprunt).toLocaleDateString('fr-FR') : '—'}
                                  </td>
                                  <td className="py-2.5 px-3 font-semibold">
                                    {e.personnel ? `${e.personnel.nom} ${e.personnel.prenom}` : e.personnel_id}
                                  </td>
                                  <td className="py-2.5 px-3">{e.motif || '—'}</td>
                                  <td className="py-2.5 px-3 text-right font-bold">{Number(e.montant || 0).toLocaleString('fr-FR')} F</td>
                                  <td className="py-2.5 px-3">{e.mois_deduction} {e.annee_deduction}</td>
                                  <td className="py-2.5 px-4">{e.statut}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Fiche Étudiant (Lecture seule) */}
      {selectedStudent && remoteData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-3xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-700">
                  Fiche Étudiant • Lecture seule
                </span>
                <h3 className="text-lg font-bold text-on-surface mt-1">
                  {selectedStudent.nom} {selectedStudent.prenom} ({selectedStudent.matricule})
                </h3>
              </div>
              <button
                onClick={() => setSelectedStudent(null)}
                className="p-2 rounded-full hover:bg-surface-container cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-surface-container p-4 rounded-2xl">
              <div><span className="text-on-surface-variant">Filière :</span> <strong>{selectedStudent.filiere}</strong></div>
              <div><span className="text-on-surface-variant">Niveau :</span> <strong>{selectedStudent.niveau}</strong></div>
              <div><span className="text-on-surface-variant">Option :</span> <strong>{selectedStudent.option || '—'}</strong></div>
              <div><span className="text-on-surface-variant">Vague / Rentrée :</span> <strong>{selectedStudent.vague || 'Jour'} • {selectedStudent.rentree || '—'}</strong></div>
              <div><span className="text-on-surface-variant">Téléphone :</span> <strong>{selectedStudent.telephone || '—'}</strong></div>
              <div><span className="text-on-surface-variant">Email :</span> <strong>{selectedStudent.email || '—'}</strong></div>
            </div>

            <div>
              <h4 className="font-bold text-sm text-on-surface mb-2">Historique des paiements</h4>
              <div className="border border-outline-variant rounded-xl overflow-hidden">
                <table className="min-w-full divide-y divide-outline-variant text-xs">
                  <thead className="bg-surface-container">
                    <tr>
                      <th className="py-2 px-3 text-left font-bold">Date</th>
                      <th className="py-2 px-3 text-left font-bold">Type</th>
                      <th className="py-2 px-3 text-left font-bold">Mode</th>
                      <th className="py-2 px-3 text-right font-bold">Montant</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/50">
                    {remoteData.paiements
                      .filter(p => p.etudiant_id === selectedStudent.id)
                      .map((p, idx) => (
                        <tr key={p.id || idx}>
                          <td className="py-2 px-3">
                            {p.created_at || p.date_paiement ? new Date(p.created_at || p.date_paiement).toLocaleDateString('fr-FR') : '—'}
                          </td>
                          <td className="py-2 px-3">{p.type_paiement}</td>
                          <td className="py-2 px-3">{p.mode_paiement}</td>
                          <td className="py-2 px-3 text-right font-bold text-emerald-600">
                            {Number(p.montant || 0).toLocaleString('fr-FR')} F
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajouter / Connecter un site */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5 text-primary" />
                <div>
                  <h3 className="text-lg font-bold text-on-surface">Connecter un autre site ISGI</h3>
                  <p className="text-xs text-on-surface-variant">Accès strictement en lecture seule pour le Comptable Principal</p>
                </div>
              </div>
              <button onClick={() => setIsAddModalOpen(false)} className="p-2 rounded-full hover:bg-surface-container cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Nom du site *</label>
                  <input
                    type="text"
                    required
                    placeholder="ex: ISGI Pointe-Noire"
                    value={formData.nom}
                    onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Code</label>
                  <input
                    type="text"
                    placeholder="ex: ISGI-PNR"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Ville</label>
                <input
                  type="text"
                  placeholder="ex: Pointe-Noire"
                  value={formData.ville}
                  onChange={(e) => setFormData({ ...formData, ville: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">URL Supabase *</label>
                <input
                  type="url"
                  required
                  placeholder="https://xxxx.supabase.co"
                  value={formData.supabaseUrl}
                  onChange={(e) => setFormData({ ...formData, supabaseUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Clé Supabase Anon *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="sb_publishable_... ou eyJ..."
                  value={formData.supabaseAnonKey}
                  onChange={(e) => setFormData({ ...formData, supabaseAnonKey: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-outline-variant bg-surface-container text-xs font-mono resize-none"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleTestModal}
                  disabled={isTestingModal}
                  className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-highest text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-primary ${isTestingModal ? 'animate-spin' : ''}`} />
                  <span>{isTestingModal ? 'Test en cours...' : 'Tester la connexion'}</span>
                </button>
                {modalTestStatus && (
                  <div className={`mt-2 p-2.5 rounded-xl text-xs flex items-center gap-2 ${
                    modalTestStatus.ok ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'
                  }`}>
                    {modalTestStatus.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                    <span>{modalTestStatus.message}</span>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-outline-variant">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-outline-variant text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 cursor-pointer"
                >
                  Enregistrer le site
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
