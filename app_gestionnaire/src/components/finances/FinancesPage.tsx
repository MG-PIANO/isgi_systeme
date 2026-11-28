import { useState, useMemo } from 'react';
import { Download, Wallet, Calendar, PieChart, ReceiptText } from 'lucide-react';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { exportToPDF } from '../../utils/pdfExport';
import { ResponsiveContainer, Tooltip, Legend, PieChart as RechartsPie, Pie, Cell } from 'recharts';

const COLORS = ['#0053db', '#2196f3', '#4caf50', '#ff9800', '#f44336', '#9c27b0'];

export function FinancesPage() {
  const allPaiements = useLiveQuery(() => db.paiements.toArray(), []) || [];
  const etudiants = useLiveQuery(() => db.etudiants.toArray(), []) || [];
  const paiements = allPaiements.filter(p => p.statut === 'Réussi' || !p.statut);

  const etudiantsMap = useMemo(() => {
    const map = new Map<string, string>();
    etudiants.forEach(e => {
      map.set(e.matricule, `${e.nom} ${e.prenom}`);
    });
    return map;
  }, [etudiants]);

  // Date sélectionnée (par défaut aujourd'hui)
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  const isSameDayStr = (dateStr: string, targetStr: string) => {
    const d = new Date(dateStr);
    const target = new Date(targetStr);
    return d.getFullYear() === target.getFullYear() &&
           d.getMonth() === target.getMonth() &&
           d.getDate() === target.getDate();
  };

  // Recettes du jour actuel (aujourd'hui)
  const recettesAujourdhui = paiements
    .filter(p => isSameDayStr(p.created_at || p.last_modified_at || todayStr, todayStr))
    .reduce((sum, p) => sum + Number(p.montant || 0), 0);

  const nbPaiementsAujourdhui = paiements
    .filter(p => isSameDayStr(p.created_at || p.last_modified_at || todayStr, todayStr)).length;

  // Paiements pour la date sélectionnée
  const paiementsJour = paiements.filter(p => 
    isSameDayStr(p.created_at || p.last_modified_at || todayStr, selectedDate)
  );

  const totalJour = paiementsJour.reduce((sum, p) => sum + Number(p.montant || 0), 0);

  // Répartition par type de paiement pour la journée
  const typeDistribution = paiementsJour.reduce((acc, p) => {
    const type = p.type_paiement || 'Non spécifié';
    if (!acc[type]) acc[type] = 0;
    acc[type] += Number(p.montant || 0);
    return acc;
  }, {} as Record<string, number>);

  const pieData = Object.entries(typeDistribution)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const handleExportPDF = () => {
    const formattedDate = new Date(selectedDate).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    const title = `Rapport Journalier de Caisse - ${formattedDate}`;

    const tableData = paiementsJour.map(p => {
      const heure = new Date(p.created_at || p.last_modified_at || Date.now()).toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit'
      });
      return {
        heure,
        etudiant: etudiantsMap.get(p.etudiant_id) || p.etudiant_id,
        matricule: p.etudiant_id,
        type: p.type_paiement || 'Scolarité',
        montant: `${Number(p.montant || 0).toLocaleString('fr-FR')} FCFA`
      };
    });

    tableData.push({
      heure: 'TOTAL',
      etudiant: '',
      matricule: `${paiementsJour.length} encaissement(s)`,
      type: 'TOTAL DU JOUR',
      montant: `${totalJour.toLocaleString('fr-FR')} FCFA`
    });

    exportToPDF(
      title,
      [
        { header: 'Heure', dataKey: 'heure' },
        { header: 'Étudiant', dataKey: 'etudiant' },
        { header: 'Matricule', dataKey: 'matricule' },
        { header: 'Type de Paiement', dataKey: 'type' },
        { header: 'Montant', dataKey: 'montant' }
      ],
      tableData,
      `recette_jour_${selectedDate}`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-on-surface">Recettes Journalières</h2>
          <p className="text-on-surface-variant text-sm mt-1">
            Consultez les encaissements journaliers de la caisse
          </p>
        </div>
      </div>

      {/* KPI Card - Recettes du Jour Uniquement */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-surface-container p-6 rounded-2xl border border-outline-variant shadow-sm flex flex-col gap-4 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10 text-primary">
            <Wallet className="w-16 h-16" />
          </div>
          <div className="flex justify-between items-start z-10">
            <div className="w-12 h-12 bg-primary-container text-on-primary-container rounded-xl flex items-center justify-center">
              <Calendar className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold bg-primary-container text-on-primary-container px-2.5 py-1 rounded-md">
              Aujourd'hui ({new Date().toLocaleDateString('fr-FR')})
            </span>
          </div>
          <div className="z-10">
            <p className="text-on-surface-variant text-sm font-medium">Recettes du Jour (Aujourd'hui)</p>
            <p className="text-3xl font-bold text-on-surface mt-1">
              {recettesAujourdhui.toLocaleString('fr-FR')} FCFA
            </p>
          </div>
        </div>

        <div className="bg-surface-container p-6 rounded-2xl border border-outline-variant shadow-sm flex flex-col gap-4 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10 text-secondary">
            <ReceiptText className="w-16 h-16" />
          </div>
          <div className="flex justify-between items-start z-10">
            <div className="w-12 h-12 bg-secondary-container text-on-secondary-container rounded-xl flex items-center justify-center">
              <ReceiptText className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold bg-secondary-container text-on-secondary-container px-2.5 py-1 rounded-md">
              Transactions
            </span>
          </div>
          <div className="z-10">
            <p className="text-on-surface-variant text-sm font-medium">Nombre d'encaissements aujourd'hui</p>
            <p className="text-3xl font-bold text-on-surface mt-1">
              {nbPaiementsAujourdhui} transaction(s)
            </p>
          </div>
        </div>
      </div>

      {/* Main Analysis Section - Vue Journalière */}
      <div className="bg-surface-container rounded-2xl border border-outline-variant shadow-sm overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-outline-variant flex flex-col md:flex-row gap-4 justify-between items-center bg-surface-container-low">
          <div className="flex items-center gap-3 w-full md:w-auto">
            <label className="text-sm font-medium text-on-surface whitespace-nowrap">
              Choisir une date :
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-4 py-2 bg-surface-container-highest border border-outline-variant rounded-xl text-on-surface font-medium focus:ring-2 focus:ring-primary w-full md:w-auto outline-none text-sm"
            />
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto font-bold text-lg px-4 py-1.5 bg-primary-container text-on-primary-container rounded-lg">
            Total du Jour : {totalJour.toLocaleString('fr-FR')} FCFA
          </div>

          <button
            onClick={handleExportPDF}
            disabled={paiementsJour.length === 0}
            className="flex items-center gap-2 bg-secondary text-on-secondary px-4 py-2 rounded-full font-medium hover:bg-secondary/90 transition-colors w-full md:w-auto justify-center disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Exporter le Rapport Journalier (PDF)
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6">
          {/* Pie Chart par type de paiement */}
          <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant shadow-sm lg:col-span-1">
            <h3 className="text-base font-bold text-on-surface mb-4 flex items-center gap-2">
              <PieChart className="w-5 h-5 text-primary" />
              Répartition du Jour
            </h3>
            {pieData.length > 0 ? (
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPie>
                    <Pie
                      isAnimationActive={false}
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {pieData.map((_entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: any) => `${Number(value).toLocaleString('fr-FR')} FCFA`} />
                    <Legend />
                  </RechartsPie>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-on-surface-variant italic text-sm">
                Aucun paiement pour cette date.
              </div>
            )}
          </div>

          {/* Table détaillée des encaissements de la journée */}
          <div className="lg:col-span-2 overflow-x-auto">
            <h3 className="text-base font-bold text-on-surface mb-4 flex items-center gap-2">
              <ReceiptText className="w-5 h-5 text-secondary" />
              Détail des Encaissements du {new Date(selectedDate).toLocaleDateString('fr-FR')} ({paiementsJour.length})
            </h3>
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant">
                  <th className="p-3 font-semibold text-on-surface-variant">Heure</th>
                  <th className="p-3 font-semibold text-on-surface-variant">Étudiant</th>
                  <th className="p-3 font-semibold text-on-surface-variant">Matricule</th>
                  <th className="p-3 font-semibold text-on-surface-variant">Type</th>
                  <th className="p-3 font-semibold text-on-surface-variant text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {paiementsJour.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-on-surface-variant italic">
                      Aucun encaissement enregistré pour ce jour.
                    </td>
                  </tr>
                ) : (
                  paiementsJour.map((p, idx) => {
                    const heure = new Date(p.created_at || p.last_modified_at || Date.now()).toLocaleTimeString('fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit'
                    });
                    const nomComplet = etudiantsMap.get(p.etudiant_id) || '—';
                    return (
                      <tr key={p.id || idx} className="border-b border-outline-variant hover:bg-surface-container-highest transition-colors">
                        <td className="p-3 text-on-surface font-mono text-xs">{heure}</td>
                        <td className="p-3 text-on-surface font-medium">{nomComplet}</td>
                        <td className="p-3 text-on-surface font-mono text-xs">{p.etudiant_id}</td>
                        <td className="p-3 text-on-surface-variant text-xs">
                          <span className="px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface">
                            {p.type_paiement || 'Scolarité'}
                          </span>
                        </td>
                        <td className="p-3 text-on-surface font-bold text-right text-primary">
                          {Number(p.montant || 0).toLocaleString('fr-FR')} FCFA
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
    </div>
  );
}
