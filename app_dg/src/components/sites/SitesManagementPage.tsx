import React, { useState } from 'react';
import { 
  Building2, 
  Plus, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  Trash2, 
  ExternalLink, 
  Globe, 
  FileCode2, 
  Copy, 
  Check, 
  AlertCircle,
  Database,
  ArrowRight
} from 'lucide-react';
import { useSiteManager } from '../../hooks/useSiteManager';
import { 
  addSite, 
  updateSite, 
  deleteSite, 
  testSiteConnection, 
  type SiteConfig 
} from '../../services/siteManager';

export function SitesManagementPage() {
  const { sites, activeSite, switchSite, refreshSites } = useSiteManager();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [testingSiteId, setTestingSiteId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<{ [siteId: string]: { ok: boolean; message: string } }>({});
  const [copiedScript, setCopiedScript] = useState(false);

  // Formulaire d'ajout
  const [formData, setFormData] = useState({
    nom: '',
    code: '',
    ville: '',
    supabaseUrl: '',
    supabaseAnonKey: '',
    description: '',
    isDefault: false
  });
  const [modalTestStatus, setModalTestStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [isTestingModal, setIsTestingModal] = useState(false);

  // Tester la connexion d'un site
  const handleTestConnection = async (site: SiteConfig) => {
    setTestingSiteId(site.id);
    const result = await testSiteConnection(site.supabaseUrl, site.supabaseAnonKey);
    setTestResults(prev => ({ ...prev, [site.id]: result }));
    setTestingSiteId(null);
  };

  // Tester la connexion dans la modal
  const handleTestModal = async () => {
    if (!formData.supabaseUrl || !formData.supabaseAnonKey) {
      setModalTestStatus({ ok: false, message: "Veuillez d'abord renseigner l'URL Supabase et la Clé Anon." });
      return;
    }
    setIsTestingModal(true);
    setModalTestStatus(null);
    const result = await testSiteConnection(formData.supabaseUrl.trim(), formData.supabaseAnonKey.trim());
    setModalTestStatus(result);
    setIsTestingModal(false);
  };

  // Enregistrer le nouveau site
  const handleSaveSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nom || !formData.supabaseUrl || !formData.supabaseAnonKey) {
      alert("Veuillez remplir tous les champs obligatoires (Nom, URL Supabase, Clé Anon).");
      return;
    }

    addSite({
      nom: formData.nom.trim(),
      code: formData.code.trim() || `ISGI-${formData.ville.toUpperCase().slice(0, 3) || 'SITE'}`,
      ville: formData.ville.trim(),
      supabaseUrl: formData.supabaseUrl.trim(),
      supabaseAnonKey: formData.supabaseAnonKey.trim(),
      description: formData.description.trim(),
      isDefault: formData.isDefault,
      actif: true
    });

    setIsModalOpen(false);
    setFormData({
      nom: '',
      code: '',
      ville: '',
      supabaseUrl: '',
      supabaseAnonKey: '',
      description: '',
      isDefault: false
    });
    setModalTestStatus(null);
    refreshSites();
  };

  // Supprimer un site
  const handleDelete = (site: SiteConfig) => {
    if (confirm(`Êtes-vous sûr de vouloir supprimer le site "${site.nom}" de la gestion DG ?`)) {
      deleteSite(site.id);
      refreshSites();
    }
  };

  // Définir par défaut
  const handleSetDefault = (siteId: string) => {
    updateSite(siteId, { isDefault: true });
    refreshSites();
  };

  const handleCopyScriptPath = () => {
    navigator.clipboard.writeText('init_nouveau_site.sql');
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2500);
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container-low p-6 rounded-3xl border border-outline-variant shadow-xs">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold">
              <Globe className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-on-surface">Campus & Multi-Bases de Données</h1>
              <p className="text-xs text-on-surface-variant">Gestion et interconnexion multi-sites indépendants pour la Direction Générale</p>
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            setModalTestStatus(null);
            setIsModalOpen(true);
          }}
          className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-primary text-white font-bold hover:bg-primary/90 transition-all shadow-md cursor-pointer shrink-0"
        >
          <Plus className="w-5 h-5" />
          <span>Ajouter un Nouveau Campus</span>
        </button>
      </div>

      {/* Guide & Automatisation nouveau site */}
      <div className="bg-linear-to-r from-blue-900/10 via-indigo-900/5 to-transparent border border-blue-500/20 rounded-3xl p-6 relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-primary font-bold text-sm">
              <FileCode2 className="w-5 h-5" />
              <span>Automatisation : Déployer la base d'un nouveau site en 1 clic</span>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Pour connecter un nouveau site, créez simplement un projet gratuit sur <strong>supabase.com</strong>, 
              puis exécutez le script prêt à l'emploi <code>init_nouveau_site.sql</code> dans l'onglet SQL Editor de Supabase. 
              Toutes les 25 tables, index et sécurités sont créés automatiquement en 3 secondes.
            </p>
          </div>

          <button
            onClick={handleCopyScriptPath}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-highest transition-colors text-xs font-bold text-on-surface cursor-pointer shrink-0"
          >
            {copiedScript ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-primary" />}
            <span>{copiedScript ? 'Fichier : init_nouveau_site.sql copié !' : 'Script : init_nouveau_site.sql'}</span>
          </button>
        </div>
      </div>

      {/* Liste des Campus Configurés */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-on-surface flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            <span>Campus Actifs Enregistrés ({sites.length})</span>
          </h2>
          <span className="text-xs text-on-surface-variant">Cliquez sur un campus pour basculer vos vues en direct</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sites.map((site) => {
            const isActive = site.id === activeSite.id;
            const testResult = testResults[site.id];
            const isTesting = testingSiteId === site.id;

            return (
              <div 
                key={site.id} 
                className={`relative rounded-3xl p-6 border transition-all flex flex-col justify-between ${
                  isActive 
                    ? 'bg-surface-container-low border-primary ring-2 ring-primary/20 shadow-lg' 
                    : 'bg-surface-container-lowest border-outline-variant hover:border-outline hover:shadow-md'
                }`}
              >
                {/* Header carte */}
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg ${
                        isActive ? 'bg-primary text-white shadow-md' : 'bg-surface-container text-primary'
                      }`}>
                        <Building2 className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="font-bold text-base text-on-surface leading-tight">{site.nom}</h3>
                        <div className="text-xs text-on-surface-variant flex items-center gap-2 mt-0.5">
                          <span className="font-mono bg-surface-container px-2 py-0.5 rounded-md text-[11px] font-bold">
                            {site.code}
                          </span>
                          {site.ville && <span>• {site.ville}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      {isActive && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                          Actif (En Vue)
                        </span>
                      )}
                      {site.isDefault && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-primary/10 text-primary">
                          Par défaut
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Coordonnées techniques Supabase */}
                  <div className="p-3 bg-surface-container rounded-2xl border border-outline-variant/60 space-y-1.5 mb-4 text-xs font-mono">
                    <div className="flex items-center justify-between text-on-surface-variant text-[11px]">
                      <span className="flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5 text-primary" />
                        URL API Supabase
                      </span>
                    </div>
                    <div className="text-on-surface truncate font-semibold" title={site.supabaseUrl}>
                      {site.supabaseUrl}
                    </div>
                  </div>

                  {/* Résultat du test de connexion si effectué */}
                  {testResult && (
                    <div className={`p-3 rounded-xl mb-4 text-xs flex items-center gap-2 ${
                      testResult.ok 
                        ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' 
                        : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                    }`}>
                      {testResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
                      <span className="truncate">{testResult.message}</span>
                    </div>
                  )}
                </div>

                {/* Actions au bas de la carte */}
                <div className="pt-4 border-t border-outline-variant space-y-2">
                  <div className="flex items-center gap-2">
                    {/* Bouton bascule */}
                    {!isActive ? (
                      <button
                        onClick={() => switchSite(site.id)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 transition-colors cursor-pointer shadow-xs"
                      >
                        <span>Basculer sur ce Campus</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <div className="flex-1 py-2 px-3 rounded-xl bg-emerald-500/10 text-emerald-700 text-xs font-bold text-center border border-emerald-500/20">
                        Données en cours d'affichage
                      </div>
                    )}

                    {/* Bouton tester */}
                    <button
                      onClick={() => handleTestConnection(site)}
                      disabled={isTesting}
                      className="p-2.5 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-highest transition-colors cursor-pointer text-on-surface"
                      title="Tester la connectivité de la base"
                    >
                      <RefreshCw className={`w-4 h-4 text-primary ${isTesting ? 'animate-spin' : ''}`} />
                    </button>

                    {/* Bouton supprimer */}
                    {!site.isDefault && (
                      <button
                        onClick={() => handleDelete(site)}
                        className="p-2.5 rounded-xl border border-outline-variant bg-surface-container hover:bg-rose-500/10 hover:text-rose-600 transition-colors cursor-pointer text-on-surface-variant"
                        title="Retirer ce site"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {!site.isDefault && (
                    <button
                      onClick={() => handleSetDefault(site.id)}
                      className="w-full text-center text-[11px] font-semibold text-primary hover:underline cursor-pointer py-1"
                    >
                      Définir comme site de démarrage par défaut
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal d'ajout de site */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-3xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-outline-variant pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-on-surface">Ajouter un Nouveau Campus</h3>
                  <p className="text-xs text-on-surface-variant">Liez une nouvelle base Supabase indépendante à l'application DG</p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-container-highest flex items-center justify-center text-on-surface cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveSite} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Nom du Campus <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: ISGI Pointe-Noire Centre"
                    value={formData.nom}
                    onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface-container text-xs text-on-surface focus:outline-hidden focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Code Campus
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: ISGI-DLA-01"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface-container text-xs text-on-surface focus:outline-hidden focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">
                  Ville / Localisation
                </label>
                <input
                  type="text"
                  placeholder="Ex: Pointe-Noire, Congo"
                  value={formData.ville}
                  onChange={(e) => setFormData({ ...formData, ville: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface-container text-xs text-on-surface focus:outline-hidden focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">
                  URL Supabase du Projet <span className="text-rose-500">*</span>
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://xxxxxxxx.supabase.co"
                  value={formData.supabaseUrl}
                  onChange={(e) => setFormData({ ...formData, supabaseUrl: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface-container text-xs text-on-surface font-mono focus:outline-hidden focus:border-primary"
                />
                <p className="text-[10px] text-on-surface-variant mt-1">Disponible dans Supabase &gt; Project Settings &gt; API &gt; Project URL</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">
                  Clé Supabase Publique (Anon Key) <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="sb_publishable_... ou eyJhbGciOi..."
                  value={formData.supabaseAnonKey}
                  onChange={(e) => setFormData({ ...formData, supabaseAnonKey: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface-container text-xs text-on-surface font-mono focus:outline-hidden focus:border-primary resize-none"
                />
                <p className="text-[10px] text-on-surface-variant mt-1">Disponible dans Supabase &gt; Project Settings &gt; API &gt; Project API keys (anon / public)</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">
                  Description / Remarques (Optionnel)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Annexe ouverte pour les cycles BTS et Ingénierie"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface-container text-xs text-on-surface focus:outline-hidden focus:border-primary"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="isDefaultCheckbox"
                  checked={formData.isDefault}
                  onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                  className="w-4 h-4 text-primary rounded-sm cursor-pointer"
                />
                <label htmlFor="isDefaultCheckbox" className="text-xs font-semibold text-on-surface cursor-pointer">
                  Définir comme campus principal par défaut au démarrage
                </label>
              </div>

              {/* Bouton de test dans la modal */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleTestModal}
                  disabled={isTestingModal}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-highest transition-colors text-xs font-bold text-on-surface cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-primary ${isTestingModal ? 'animate-spin' : ''}`} />
                  <span>{isTestingModal ? 'Vérification en cours...' : 'Tester la connexion maintenant'}</span>
                </button>

                {modalTestStatus && (
                  <div className={`mt-2 p-3 rounded-xl text-xs flex items-center gap-2 ${
                    modalTestStatus.ok 
                      ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' 
                      : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                  }`}>
                    {modalTestStatus.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                    <span>{modalTestStatus.message}</span>
                  </div>
                )}
              </div>

              {/* Footer actions modal */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-outline-variant text-xs font-bold text-on-surface hover:bg-surface-container cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 transition-colors shadow-md cursor-pointer"
                >
                  Enregistrer et Activer le Campus
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
