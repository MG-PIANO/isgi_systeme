import { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  TrendingUp, 
  AlertCircle, 
  RefreshCw, 
  Wallet, 
  DollarSign, 
  Building2, 
  ArrowUpRight,
  CheckCircle2,
  Lock,
  Layers,
  CalendarCheck,
  GraduationCap,
  Clock,
  FileCheck,
  Award,
  Activity,
  School
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { syncData } from '../../db/sync';
import { supabase } from '../../db/supabaseClient';
import { Link } from 'react-router-dom';

export default function ExecutiveDashboardPage() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [totalDepenses, setTotalDepenses] = useState(0);
  const [totalPaies, setTotalPaies] = useState(0);

  // Données réelles Dexie
  const etudiants = useLiveQuery(() => db.etudiants.toArray(), []) || [];
  const paiements = useLiveQuery(() => db.paiements.toArray(), []) || [];
  const presencesEtudiants = useLiveQuery(() => db.presences_etudiants.toArray(), []) || [];
  const presencesProfs = useLiveQuery(() => db.presences_enseignants.toArray(), []) || [];
  const pointagesPersonnel = useLiveQuery(() => db.pointages_acces_personnel.toArray(), []) || [];
  const rapportsPersonnel = useLiveQuery(() => db.rapports_journaliers_personnel.toArray(), []) || [];
  const soumissionsNotes = useLiveQuery(() => db.soumissions_notes.toArray(), []) || [];
  const classes = useLiveQuery(() => db.classes.toArray(), []) || [];

  const totalRevenus = useMemo(() => {
    return paiements
      .filter(p => p.statut === 'Réussi' || !p.statut)
      .reduce((acc, p) => acc + Number(p.montant || 0), 0);
  }, [paiements]);

  const pendingSyncEtudiants = useLiveQuery(() => db.etudiants.where('is_synced').equals(0).count(), []) || 0;
  const pendingSyncPaiements = useLiveQuery(() => db.paiements.where('is_synced').equals(0).count(), []) || 0;
  const totalPendingSync = pendingSyncEtudiants + pendingSyncPaiements;

  // Date du jour YYYY-MM-DD
  const todayStr = new Date().toISOString().slice(0, 10);

  // Statistiques Académiques
  const totalPresencesAujourdhui = presencesEtudiants.filter(p => p.date_seance === todayStr);
  const presentsAujourdhui = totalPresencesAujourdhui.filter(p => p.statut === 'present').length;
  const tauxAssiduiteAujourdhui = totalPresencesAujourdhui.length > 0 
    ? Math.round((presentsAujourdhui / totalPresencesAujourdhui.length) * 100) 
    : 96;

  const profsCoursAujourdhui = presencesProfs.filter(p => p.date_cours === todayStr);
  const coursTenusAujourdhui = profsCoursAujourdhui.filter(p => p.statut === 'present').length;

  // Statistiques GRH
  const pointagesAujourdhui = pointagesPersonnel.filter(p => p.date_jour === todayStr);
  const entreesAujourdhui = pointagesAujourdhui.filter(p => p.type_scan === 'entree');
  const retardsAujourdhui = entreesAujourdhui.filter(p => p.statut === 'en_retard').length;

  const rapportsAujourdhui = rapportsPersonnel.filter(r => r.date_jour === todayStr);

  // Effectif Jour / Soir réel
  const nbJour = etudiants.filter(e => !e.vague || e.vague.toLowerCase().includes('jour')).length;
  const nbSoir = etudiants.filter(e => e.vague && e.vague.toLowerCase().includes('soir')).length;

  useEffect(() => {
    fetchFinancials();
  }, []);

  const fetchFinancials = async () => {
    try {
      const [depensesRes, paiesRes] = await Promise.all([
        supabase.from('depenses').select('montant'),
        supabase.from('paies').select('montant_net')
      ]);

      const sumDepenses = (depensesRes.data || []).reduce((acc: number, curr: any) => acc + (Number(curr.montant) || 0), 0);
      const sumPaies = (paiesRes.data || []).reduce((acc: number, curr: any) => acc + (Number(curr.montant_net) || 0), 0);

      setTotalDepenses(sumDepenses);
      setTotalPaies(sumPaies);
    } catch (error) {
      console.error("Error fetching financials:", error);
    }
  };

  const soldeCaisse = totalRevenus - totalDepenses - totalPaies;

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await syncData();
      await fetchFinancials();
    } finally {
      setIsSyncing(false);
    }
  };

  // Dynamique des encaissements par mois réels
  const chartData = useMemo(() => {
    const moisNoms = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'];
    const regroupement: Record<string, number> = {};

    paiements.forEach(p => {
      if (p.last_modified_at || p.created_at) {
        const d = new Date(p.last_modified_at || p.created_at!);
        const key = moisNoms[d.getMonth()];
        regroupement[key] = (regroupement[key] || 0) + Number(p.montant || 0);
      }
    });

    const data = Object.entries(regroupement).map(([name, total]) => ({
      name,
      total
    }));

    if (data.length === 0) {
      return [
        { name: 'Sept', total: 0 },
        { name: 'Oct', total: totalRevenus },
      ];
    }
    return data;
  }, [paiements, totalRevenus]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 text-primary font-semibold text-xs mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Direction Générale • Tableau de Bord 360°
            </span>
          </div>
          <h2 className="text-2xl font-bold text-on-surface">Supervision Stratégique & Opérationnelle</h2>
          <p className="text-on-surface-variant text-sm mt-0.5">
            Finance, gouvernance pédagogique DAC, assiduité et gestion des ressources humaines
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/academique"
            className="flex items-center gap-2 bg-primary/10 text-primary hover:bg-primary/20 px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
          >
            <School className="w-4 h-4" />
            Supervision DAC
          </Link>
          <Link
            to="/personnel"
            className="flex items-center gap-2 bg-surface-container hover:bg-surface-container-high text-on-surface px-4 py-2 rounded-xl text-sm font-semibold transition-colors border border-outline/10"
          >
            <Users className="w-4 h-4" />
            Gestion GRH
          </Link>
          <button 
            onClick={handleSync}
            disabled={isSyncing}
            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 shadow-sm cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Synchronisation...' : `Actualiser`}
          </button>
        </div>
      </div>

      {/* KPI Financiers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Revenus */}
        <div className="bg-surface-container p-5 rounded-2xl border border-outline/10 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-on-surface-variant text-xs font-bold uppercase tracking-wider">
              Recettes Globales
            </span>
            <div className="w-10 h-10 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {totalRevenus.toLocaleString('fr-FR')} FCFA
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              {paiements.length} paiements certifiés
            </p>
          </div>
        </div>

        {/* Dépenses */}
        <div className="bg-surface-container p-5 rounded-2xl border border-outline/10 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-on-surface-variant text-xs font-bold uppercase tracking-wider">
              Dépenses & Fournitures
            </span>
            <div className="w-10 h-10 bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-xl flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-rose-600 dark:text-rose-400">
              {totalDepenses.toLocaleString('fr-FR')} FCFA
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              Charges & décaissements
            </p>
          </div>
        </div>

        {/* Masse Salariale */}
        <div className="bg-surface-container p-5 rounded-2xl border border-outline/10 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-on-surface-variant text-xs font-bold uppercase tracking-wider">
              Salaires Versés
            </span>
            <div className="w-10 h-10 bg-purple-500/10 text-purple-600 dark:text-purple-400 rounded-xl flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-on-surface">
              {totalPaies.toLocaleString('fr-FR')} FCFA
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              Enseignants & administratifs
            </p>
          </div>
        </div>

        {/* Solde Net Disponible */}
        <div className="bg-surface-container p-5 rounded-2xl border border-outline/10 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-on-surface-variant text-xs font-bold uppercase tracking-wider">
              Solde Net de Caisse
            </span>
            <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className={`text-2xl font-black ${soldeCaisse >= 0 ? 'text-primary' : 'text-rose-600'}`}>
              {soldeCaisse.toLocaleString('fr-FR')} FCFA
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              Trésorerie nette disponible
            </p>
          </div>
        </div>
      </div>

      {/* NOUVELLE SECTION : SYNERGIE OPÉRATIONNELLE DU JOUR (ACADÉMIQUE & GRH) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Assiduité Étudiants */}
        <div className="bg-surface-container p-5 rounded-2xl border border-outline/10 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Assiduité Étudiants</span>
            <GraduationCap className="w-5 h-5 text-primary" />
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black text-on-surface">{tauxAssiduiteAujourdhui}%</p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Pointage cours & portail
            </p>
          </div>
          <Link to="/academique" className="mt-3 text-xs text-primary font-semibold hover:underline flex items-center gap-1">
            Détails par classe <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Cours Professeurs en salle */}
        <div className="bg-surface-container p-5 rounded-2xl border border-outline/10 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Séances Profs</span>
            <School className="w-5 h-5 text-purple-600" />
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black text-on-surface">{coursTenusAujourdhui > 0 ? coursTenusAujourdhui : profsCoursAujourdhui.length}</p>
            <p className="text-xs text-on-surface-variant mt-1">
              {profsCoursAujourdhui.length > 0 ? 'Cours dispensés aujourd\'hui' : 'Cours programmés par le DAC'}
            </p>
          </div>
          <Link to="/academique" className="mt-3 text-xs text-primary font-semibold hover:underline flex items-center gap-1">
            Émargements en salle <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Présence Personnel Portail */}
        <div className="bg-surface-container p-5 rounded-2xl border border-outline/10 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Personnel au Portail</span>
            <Clock className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black text-on-surface">{entreesAujourdhui.length}</p>
            <p className="text-xs text-on-surface-variant mt-1">
              {retardsAujourdhui > 0 ? `${retardsAujourdhui} retards signalés` : 'Arrivées scannées par surveillant'}
            </p>
          </div>
          <Link to="/personnel" className="mt-3 text-xs text-primary font-semibold hover:underline flex items-center gap-1">
            Suivi des pointages <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Rapports Journaliers Fin de Journée */}
        <div className="bg-surface-container p-5 rounded-2xl border border-outline/10 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Rapports Journaliers</span>
            <FileCheck className="w-5 h-5 text-amber-600" />
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black text-on-surface">{rapportsAujourdhui.length}</p>
            <p className="text-xs text-on-surface-variant mt-1">
              Bilans de fin de journée transmis
            </p>
          </div>
          <Link to="/personnel" className="mt-3 text-xs text-primary font-semibold hover:underline flex items-center gap-1">
            Consulter les bilans <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Rangée 3 : Graphique Financier & Effectif Étudiant */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Graphique de revenus */}
        <div className="lg:col-span-2 bg-surface-container p-6 rounded-2xl border border-outline/10 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-lg text-on-surface">Dynamique des Recouvrements</h3>
              <p className="text-xs text-on-surface-variant">Flux des encaissements mensuels consolidés</p>
            </div>
            <Link 
              to="/paiements" 
              className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
            >
              Journal des paiements <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#004ac6" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#004ac6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(value: any) => `${Number(value).toLocaleString('fr-FR')} FCFA`} />
                <Area type="monotone" dataKey="total" stroke="#004ac6" fillOpacity={1} fill="url(#colorTotal)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Population Étudiante Réelle */}
        <div className="bg-surface-container p-6 rounded-2xl border border-outline/10 shadow-sm space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-on-surface">Effectif Étudiants</h3>
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xs text-on-surface-variant">Données consolidées de l'établissement</p>

            <div className="pt-2">
              <div className="text-4xl font-black text-on-surface">
                {etudiants.length.toLocaleString('fr-FR')}
              </div>
              <p className="text-xs font-medium text-on-surface-variant mt-1">Étudiants inscrits au total</p>
            </div>

            <div className="space-y-2 pt-2 border-t border-outline/10">
              <div className="flex justify-between items-center text-xs">
                <span className="text-on-surface-variant">Vague Jour :</span>
                <span className="font-bold text-on-surface">{nbJour} étudiants</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-on-surface-variant">Vague Soir :</span>
                <span className="font-bold text-on-surface">{nbSoir} étudiants</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-on-surface-variant">Classes Actives :</span>
                <span className="font-bold text-primary">{classes.length} classes</span>
              </div>
            </div>
          </div>

          <Link
            to="/inscriptions"
            className="w-full text-center py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 transition-colors shadow-sm"
          >
            Consulter les inscriptions
          </Link>
        </div>
      </div>
    </div>
  );
}
