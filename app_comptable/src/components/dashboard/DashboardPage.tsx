import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Users,
  TrendingUp,
  AlertCircle,
  RefreshCw,
  Globe,
  Building2,
  Eye,
  ArrowRight,
  Plus,
  CheckCircle2,
  XCircle,
  Wallet
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Link } from 'react-router-dom';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { syncData } from '../../db/sync';
import { supabase } from '../../db/supabaseClient';
import { useAuth } from '../../context/AuthContext';
import { getActiveCampus } from '../../db/campusConfig';
import {
  syncSitesFromSupabase,
  fetchAllSitesSummaries,
  type SiteFinancialSummary
} from '../../services/multiSiteService';

export default function DashboardPage() {
  const { isPrincipal } = useAuth();
  const activeCampus = getActiveCampus();

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [totalDepenses, setTotalDepenses] = useState(0);
  const [totalPaies, setTotalPaies] = useState(0);

  // Multi-sites (Comptable Principal uniquement)
  const [siteSummaries, setSiteSummaries] = useState<SiteFinancialSummary[]>([]);
  const [loadingSites, setLoadingSites] = useState(false);

  const etudiants = useLiveQuery(() => db.etudiants.toArray(), []) || [];
  const paiements = useLiveQuery(() => db.paiements.toArray(), []) || [];
  const totalRevenus = paiements.reduce((acc, p) => acc + Number(p.montant || 0), 0);

  const pendingSyncEtudiants = useLiveQuery(() => db.etudiants.where('is_synced').equals(0).count(), []) || 0;
  const pendingSyncPaiements = useLiveQuery(() => db.paiements.where('is_synced').equals(0).count(), []) || 0;
  const totalPendingSync = pendingSyncEtudiants + pendingSyncPaiements;

  const loadMultiSitesData = useCallback(async () => {
    if (!isPrincipal) return;
    setLoadingSites(true);
    try {
      const sites = await syncSitesFromSupabase();
      const summaries = await fetchAllSitesSummaries(sites, activeCampus);
      setSiteSummaries(summaries);
    } catch (e) {
      console.error('Erreur chargement multi-sites:', e);
    } finally {
      setLoadingSites(false);
    }
  }, [isPrincipal, activeCampus.id, activeCampus.supabaseUrl]);

  useEffect(() => {
    fetchFinancials();
  }, []);

  useEffect(() => {
    if (isPrincipal) {
      loadMultiSitesData();
    }
  }, [isPrincipal, loadMultiSitesData]);

  useEffect(() => {
    if (!isPrincipal) return;
    const onSitesUpdated = () => {
      loadMultiSitesData();
    };
    window.addEventListener('isgi_multi_sites_updated', onSitesUpdated);
    return () => window.removeEventListener('isgi_multi_sites_updated', onSitesUpdated);
  }, [isPrincipal, loadMultiSitesData]);

  // Calcul dynamique et 100% réel des inscriptions par mois depuis la base de données
  const chartData = useMemo(() => {
    const moisOrdre = [
      'Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin',
      'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'
    ];
    const moisCounts: { [key: number]: number } = {};

    etudiants.forEach(e => {
      const dateVal = e.created_at || e.last_modified_at;
      if (dateVal) {
        const d = new Date(dateVal);
        if (!isNaN(d.getTime())) {
          const m = d.getMonth();
          moisCounts[m] = (moisCounts[m] || 0) + 1;
        }
      }
    });

    const now = new Date();
    const currentMonth = now.getMonth();
    const result = [];
    let cumul = 0;
    for (let i = 5; i >= 0; i--) {
      const targetMonthIndex = (currentMonth - i + 12) % 12;
      const countThisMonth = moisCounts[targetMonthIndex] || 0;
      cumul += countThisMonth;
      result.push({
        name: moisOrdre[targetMonthIndex],
        inscriptions: cumul > 0 ? cumul : countThisMonth,
        nouveaux: countThisMonth
      });
    }

    if (result.every(r => r.inscriptions === 0) && etudiants.length > 0) {
      result[result.length - 1].inscriptions = etudiants.length;
      result[result.length - 1].nouveaux = etudiants.length;
    }

    return result;
  }, [etudiants]);

  const fetchFinancials = async () => {
    try {
      const [depensesRes, paiesRes] = await Promise.all([
        supabase.from('depenses').select('montant'),
        supabase.from('paies').select('montant_net')
      ]);

      const sumDepenses = (depensesRes.data || []).reduce((acc, curr) => acc + (Number(curr.montant) || 0), 0);
      const sumPaies = (paiesRes.data || []).reduce((acc, curr) => acc + (Number(curr.montant_net) || 0), 0);

      setTotalDepenses(sumDepenses);
      setTotalPaies(sumPaies);
    } catch (error) {
      console.error('Error fetching financials:', error);
    }
  };

  const soldeCaisse = totalRevenus - totalDepenses - totalPaies;

  const consolidated = useMemo(() => {
    return siteSummaries.reduce(
      (acc, s) => ({
        revenus: acc.revenus + s.totalRevenus,
        depenses: acc.depenses + s.totalDepenses,
        paies: acc.paies + s.totalPaies,
        solde: acc.solde + s.soldeCaisse,
        etudiants: acc.etudiants + s.nbEtudiants,
        personnel: acc.personnel + s.nbPersonnel
      }),
      { revenus: 0, depenses: 0, paies: 0, solde: 0, etudiants: 0, personnel: 0 }
    );
  }, [siteSummaries]);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const res = await syncData();
      await fetchFinancials();
      if (isPrincipal) {
        await loadMultiSitesData();
      }
      if (res.ok) {
        setSyncFeedback({ ok: true, text: `Synchronisé ✓ (${res.etudiantsCount ?? 0} étudiants)` });
      } else {
        setSyncFeedback({ ok: false, text: `Erreur : ${res.error || 'serveur inaccessible'}` });
      }
    } catch {
      setSyncFeedback({ ok: false, text: 'Erreur : impossible de joindre le serveur' });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-on-surface">Tableau de Bord</h2>
          <p className="text-on-surface-variant text-sm mt-1">
            {isPrincipal
              ? `Vue consolidée multi-sites • Site géré : ${activeCampus.nom} (${activeCampus.code})`
              : `Aperçu financier — ${activeCampus.nom} (${activeCampus.code})`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <button
            onClick={handleSync}
            disabled={isSyncing}
            className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-full font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Synchronisation...' : `Synchroniser (${totalPendingSync})`}
          </button>
          {syncFeedback && (
            <span className={`text-xs font-medium ${syncFeedback.ok ? 'text-emerald-600' : 'text-rose-600'}`}>
              {syncFeedback.text}
            </span>
          )}
        </div>
      </div>

      {/* SECTION CONSOLIDÉE MULTI-SITES (COMPTABLE PRINCIPAL UNIQUEMENT) */}
      {isPrincipal && (
        <div className="bg-surface-container-low p-5 sm:p-6 rounded-3xl border border-primary/25 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-on-surface">
                  Consolidation Globale — Tous les Sites ISGI ({siteSummaries.length})
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Montants globaux de chaque site • Consultation en lecture seule des autres sites
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={loadMultiSitesData}
                disabled={loadingSites}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-highest text-xs font-semibold text-on-surface cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-primary ${loadingSites ? 'animate-spin' : ''}`} />
                <span>Actualiser tous les sites</span>
              </button>
              <Link
                to="/multi-sites"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary/90 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter / Superviser un site</span>
              </Link>
            </div>
          </div>

          {/* 4 KPIs Consolidés */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface-container p-4 rounded-2xl border border-outline-variant">
              <p className="text-xs font-semibold text-on-surface-variant">Revenus Globaux (Tous sites)</p>
              <p className="text-xl font-black text-emerald-600 mt-1">
                {consolidated.revenus.toLocaleString('fr-FR')} FCFA
              </p>
              <p className="text-[11px] text-on-surface-variant mt-1">
                {consolidated.etudiants} étudiants inscrits
              </p>
            </div>

            <div className="bg-surface-container p-4 rounded-2xl border border-outline-variant">
              <p className="text-xs font-semibold text-on-surface-variant">Dépenses Globales</p>
              <p className="text-xl font-black text-rose-600 mt-1">
                {consolidated.depenses.toLocaleString('fr-FR')} FCFA
              </p>
              <p className="text-[11px] text-on-surface-variant mt-1">
                Charges cumulées tous campus
              </p>
            </div>

            <div className="bg-surface-container p-4 rounded-2xl border border-outline-variant">
              <p className="text-xs font-semibold text-on-surface-variant">Masse Salariale Globale</p>
              <p className="text-xl font-black text-orange-600 mt-1">
                {consolidated.paies.toLocaleString('fr-FR')} FCFA
              </p>
              <p className="text-[11px] text-on-surface-variant mt-1">
                {consolidated.personnel} agents (GRH)
              </p>
            </div>

            <div className="bg-surface-container p-4 rounded-2xl border border-outline-variant">
              <p className="text-xs font-semibold text-on-surface-variant">Solde Net Global</p>
              <p className={`text-xl font-black mt-1 ${consolidated.solde >= 0 ? 'text-primary' : 'text-rose-600'}`}>
                {consolidated.solde.toLocaleString('fr-FR')} FCFA
              </p>
              <p className="text-[11px] text-on-surface-variant mt-1">
                Trésorerie nette consolidée
              </p>
            </div>
          </div>

          {/* Tableau récapitulatif par site */}
          <div className="bg-surface-container rounded-2xl border border-outline-variant overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-outline-variant text-sm">
                <thead className="bg-surface-container-high text-xs uppercase text-on-surface-variant">
                  <tr>
                    <th className="py-3 px-4 text-left font-bold">Site / Campus</th>
                    <th className="py-3 px-3 text-left font-bold">Statut</th>
                    <th className="py-3 px-3 text-right font-bold">Revenus</th>
                    <th className="py-3 px-3 text-right font-bold">Dépenses</th>
                    <th className="py-3 px-3 text-right font-bold">Paies</th>
                    <th className="py-3 px-3 text-right font-bold">Solde en Caisse</th>
                    <th className="py-3 px-3 text-center font-bold">Effectifs</th>
                    <th className="py-3 px-4 text-right font-bold">Accès</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {loadingSites && siteSummaries.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-on-surface-variant text-xs">
                        Chargement des montants globaux de chaque site...
                      </td>
                    </tr>
                  ) : (
                    siteSummaries.map((item) => (
                      <tr key={item.site.id} className="hover:bg-surface-container-highest/50 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <Building2 className="w-4 h-4 text-primary shrink-0" />
                            <div>
                              <div className="font-bold text-on-surface flex items-center gap-2">
                                <span>{item.site.nom}</span>
                                {item.isOwnSite ? (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                    Mon Site (Gestion)
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400">
                                    Autre Site (Lecture seule)
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-on-surface-variant">
                                {item.site.code} {item.site.ville ? `• ${item.site.ville}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {item.online ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                              <CheckCircle2 className="w-3.5 h-3.5" /> En ligne
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600" title={item.error}>
                              <XCircle className="w-3.5 h-3.5" /> Hors ligne
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-emerald-600">
                          {item.totalRevenus.toLocaleString('fr-FR')} F
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-rose-600">
                          {item.totalDepenses.toLocaleString('fr-FR')} F
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-orange-600">
                          {item.totalPaies.toLocaleString('fr-FR')} F
                        </td>
                        <td className={`py-3 px-3 text-right font-bold ${item.soldeCaisse >= 0 ? 'text-primary' : 'text-rose-600'}`}>
                          {item.soldeCaisse.toLocaleString('fr-FR')} F
                        </td>
                        <td className="py-3 px-3 text-center text-xs text-on-surface-variant">
                          <div>{item.nbEtudiants} étud.</div>
                          <div>{item.nbPersonnel} pers.</div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {item.isOwnSite ? (
                            <Link
                              to="/paiements"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 transition-colors"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              Gérer mon site
                            </Link>
                          ) : (
                            <Link
                              to={`/multi-sites?site=${encodeURIComponent(item.site.id)}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-container-highest text-on-surface text-xs font-bold hover:bg-primary hover:text-white transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Consulter
                              <ArrowRight className="w-3 h-3" />
                            </Link>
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

      {/* SECTION MON SITE LOCAL */}
      <div className="space-y-4">
        {isPrincipal && (
          <div className="flex items-center gap-2 pt-2">
            <Building2 className="w-5 h-5 text-primary" />
            <h3 className="text-lg font-bold text-on-surface">
              Mon site : {activeCampus.nom} ({activeCampus.code})
            </h3>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-surface-container p-4 rounded-2xl border border-outline-variant shadow-sm flex flex-col gap-2">
            <div className="flex justify-between items-start">
              <div className="w-10 h-10 bg-primary-container text-on-primary-container rounded-xl flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <div>
              <p className="text-on-surface-variant text-xs font-medium">Revenus (Scolarité)</p>
              <p className="text-xl font-bold text-green-600 mt-1">{totalRevenus.toLocaleString('fr-FR')} FCFA</p>
            </div>
          </div>

          <div className="bg-surface-container p-4 rounded-2xl border border-outline-variant shadow-sm flex flex-col gap-2">
            <div className="flex justify-between items-start">
              <div className="w-10 h-10 bg-error-container text-on-error-container rounded-xl flex items-center justify-center">
                <AlertCircle className="w-5 h-5" />
              </div>
            </div>
            <div>
              <p className="text-on-surface-variant text-xs font-medium">Dépenses</p>
              <p className="text-xl font-bold text-red-600 mt-1">{totalDepenses.toLocaleString('fr-FR')} FCFA</p>
            </div>
          </div>

          <div className="bg-surface-container p-4 rounded-2xl border border-outline-variant shadow-sm flex flex-col gap-2">
            <div className="flex justify-between items-start">
              <div className="w-10 h-10 bg-tertiary-container text-on-tertiary-container rounded-xl flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <div>
              <p className="text-on-surface-variant text-xs font-medium">Masse Salariale</p>
              <p className="text-xl font-bold text-red-500 mt-1">{totalPaies.toLocaleString('fr-FR')} FCFA</p>
            </div>
          </div>

          <div className="bg-surface-container p-4 rounded-2xl border border-outline-variant shadow-sm flex flex-col gap-2">
            <div className="flex justify-between items-start">
              <div className="w-10 h-10 bg-secondary-container text-on-secondary-container rounded-xl flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <div>
              <p className="text-on-surface-variant text-xs font-medium">Solde en Caisse</p>
              <p className={`text-xl font-bold mt-1 ${soldeCaisse >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                {soldeCaisse.toLocaleString('fr-FR')} FCFA
              </p>
            </div>
          </div>
        </div>

        {/* Charts section */}
        <div className="bg-surface-container p-6 rounded-2xl border border-outline-variant shadow-sm">
          <h3 className="text-lg font-bold text-on-surface mb-6">Évolution des Inscriptions</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorInscriptions" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0053db" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#0053db" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#c3c6d7" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#505f76', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#505f76', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ color: '#0053db', fontWeight: 'bold' }}
                />
                <Area isAnimationActive={false} type="monotone" dataKey="inscriptions" stroke="#0053db" strokeWidth={3} fillOpacity={1} fill="url(#colorInscriptions)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
