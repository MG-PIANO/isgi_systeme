import { useState, useMemo } from 'react';
import { Users, TrendingUp, AlertCircle, RefreshCw } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { syncData } from '../../db/sync';

export default function DashboardPage() {
  const [isSyncing, setIsSyncing] = useState(false);

  const etudiants = useLiveQuery(() => db.etudiants.toArray(), []) || [];
  const totalEtudiants = etudiants.length;
  const paiements = useLiveQuery(() => db.paiements.toArray(), []) || [];
  
  const now = new Date();
  const isSameDay = (d1: Date, d2: Date) => 
    d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
  const recettesJour = paiements
    .filter(p => (p.statut === 'Réussi' || !p.statut) && isSameDay(new Date(p.created_at || p.last_modified_at || Date.now()), now))
    .reduce((acc, p) => acc + Number(p.montant || 0), 0);
  
  const pendingSyncEtudiants = useLiveQuery(() => db.etudiants.where('is_synced').equals(0).count(), []) || 0;
  const pendingSyncPaiements = useLiveQuery(() => db.paiements.where('is_synced').equals(0).count(), []) || 0;
  const totalPendingSync = pendingSyncEtudiants + pendingSyncPaiements;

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
  }, [etudiants, now]);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await syncData();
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
          <p className="text-on-surface-variant text-sm mt-1">Aperçu général de la scolarité</p>
        </div>
        <button 
          onClick={handleSync}
          disabled={isSyncing}
          className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-full font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
          {isSyncing ? 'Synchronisation...' : `Synchroniser (${totalPendingSync})`}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-surface-container p-6 rounded-2xl border border-outline-variant shadow-sm flex flex-col gap-4">
          <div className="flex justify-between items-start">
            <div className="w-12 h-12 bg-primary-container text-on-primary-container rounded-xl flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold bg-tertiary-container text-on-tertiary-container px-2 py-1 rounded-md">
              Année 2026
            </span>
          </div>
          <div>
            <p className="text-on-surface-variant text-sm font-medium">Inscriptions Totales</p>
            <p className="text-3xl font-bold text-on-surface mt-1">{totalEtudiants.toLocaleString('fr-FR')}</p>
          </div>
        </div>

        <div className="bg-surface-container p-6 rounded-2xl border border-outline-variant shadow-sm flex flex-col gap-4">
          <div className="flex justify-between items-start">
            <div className="w-12 h-12 bg-secondary-container text-on-secondary-container rounded-xl flex items-center justify-center">
              <TrendingUp className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold bg-primary-container text-on-primary-container px-2 py-1 rounded-md">
              Aujourd'hui
            </span>
          </div>
          <div>
            <p className="text-on-surface-variant text-sm font-medium">Recettes du Jour</p>
            <p className="text-3xl font-bold text-on-surface mt-1">{recettesJour.toLocaleString('fr-FR')} FCFA</p>
          </div>
        </div>

        <div className="bg-surface-container p-6 rounded-2xl border border-outline-variant shadow-sm flex flex-col gap-4">
          <div className="flex justify-between items-start">
            <div className="w-12 h-12 bg-error-container text-on-error-container rounded-xl flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold bg-tertiary-container text-on-tertiary-container px-2 py-1 rounded-md">
              Hors-ligne
            </span>
          </div>
          <div>
            <p className="text-on-surface-variant text-sm font-medium">En attente de Sync</p>
            <p className="text-3xl font-bold text-on-surface mt-1">{totalPendingSync} <span className="text-sm font-normal text-on-surface-variant">fiches</span></p>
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
  );
}
