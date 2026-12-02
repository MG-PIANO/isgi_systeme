import { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Etudiant, type Paiement } from '../../db/db';
import { useSettings } from '../../hooks/useSettings';
import {
  getAnnualCost,
  getExpectedMonths,
  isPaymentTypeInscription,
  isPaymentTypeCarte,
  isPaymentTypePolo,
  isPaymentTypeAssurance,
  isPaymentTypeScolarite
} from '../../utils/pricing';
import { Search, CalendarDays, Download, Eye, X, CheckCircle2, AlertCircle, Clock, Wallet } from 'lucide-react';
import * as XLSX from 'xlsx';

const OPTION_FILIERES: Record<string, string[]> = {
  "Gestion et Administration": [
    "Comptabilité et gestion d'entreprise", "Audit et contrôle de gestion", "Commerce international",
    "Gestion en affaires mondiales", "Marketing et communication d'entreprise", "Gestion des finances",
    "GRH et administration des entreprises", "Entrepreneuriat et leadership international",
    "Droit international des affaires", "Logistique et transport", "Administration publique-privée", "Banque et Assurance"
  ],
  "Droit privé et international": [
    "Droit public", "Droit civil", "Droit commercial et immobilier", "Droit des affaires", "Droit international (commerce international)"
  ],
  "Technologie": [
    "Réseaux Informatiques", "Télécommunications et fibre optique", "Maintenance informatique",
    "Animation 2D, 3D et motion design", "Génie informatique", "Génie logiciel",
    "Robotique et Intelligence Artificielle", "Développement web et mobile", "Programmation",
    "Infographie design graphique", "Audio visuel", "Sécurité Informatique", "Administration des Bases de Données"
  ],
  "Industrie": [
    "Génie électrique et électronique", "Génie mécanique", "Génie civil & Architecture",
    "Maintenance du pétrole et du gaz", "Entretien et réparation des véhicules légers",
    "Entretien et réparation des véhicules Lourds", "Traitement du pétrole et du gaz",
    "Instrumentation pétrolière et gazière", "Opérateur topographe", "QHSE", "Froid et climatisation",
    "Energie nouvelle et renouvelable", "Maintenance et soudure industrielle", "Plomberie industrielle et Sanitaire"
  ]
};

const NIVEAUX = [
  "Licence 1", "Licence 2", "Licence 3",
  "Master 1", "Master 2",
  "Cycle 1 (Année 1)", "Cycle 1 (Année 2)", "Cycle 1 (Année 3)",
  "Cycle 2 (Année 1)", "Cycle 2 (Année 2)"
];

const MOIS_OCTOBRE = ['Oct', 'Nov', 'Déc', 'Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil'];
const MOIS_JANVIER = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct'];

const norm = (s?: string | null) =>
  (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

interface MonthSlot {
  index: number;
  label: string;
  paye: number;
  attendu: number;
  statut: 'solde' | 'partiel' | 'retard' | 'a_venir';
}

interface StudentBilan {
  etudiant: Etudiant;
  inscription: number;
  inscriptionCocheeDossier: boolean;
  carte: number;
  polo: number;
  assurance: number;
  examen: number;
  tp: number;
  stage: number;
  autres: number;
  totalScolarite: number;
  coutAnnuel: number;
  mensualite: number;
  resteScolarite: number;
  totalGeneral: number;
  expectedMonths: number;
  mois: MonthSlot[];
  paiementsList: Paiement[];
}

export function BilanPaiementsEtudiantsPage() {
  const etudiants = useLiveQuery(() => db.etudiants.toArray(), []) || [];
  const paiements = useLiveQuery(() => db.paiements.toArray(), []) || [];
  const { settings } = useSettings();

  const [searchTerm, setSearchTerm] = useState('');
  const [optionFilter, setOptionFilter] = useState('');
  const [filiereFilter, setFiliereFilter] = useState('');
  const [niveauFilter, setNiveauFilter] = useState('');
  const [vagueFilter, setVagueFilter] = useState('');
  const [rentreeFilter, setRentreeFilter] = useState('');
  const [inscriptionFilter, setInscriptionFilter] = useState<'all' | 'paye' | 'impaye'>('all');
  const [selectedBilan, setSelectedBilan] = useState<StudentBilan | null>(null);

  const filieresDispo = optionFilter
    ? (OPTION_FILIERES[optionFilter] || [])
    : Object.values(OPTION_FILIERES).flat();

  const bilans = useMemo<StudentBilan[]>(() => {
    const now = new Date();
    const validPaiements = paiements.filter(p => p.statut !== 'Échoué');

    // Indexer les paiements par matricule et par id pour une agrégation O(N)
    const payByKey = new Map<string, Paiement[]>();
    for (const p of validPaiements) {
      if (!p.etudiant_id) continue;
      const list = payByKey.get(p.etudiant_id) || [];
      list.push(p);
      payByKey.set(p.etudiant_id, list);
    }

    return etudiants.map(etudiant => {
      const seenIds = new Set<string>();
      const studentPays: Paiement[] = [];
      for (const key of [etudiant.matricule, etudiant.id]) {
        if (!key) continue;
        for (const p of payByKey.get(key) || []) {
          const pid = p.id || `${p.etudiant_id}-${p.created_at}-${p.montant}`;
          if (!seenIds.has(pid)) {
            seenIds.add(pid);
            studentPays.push(p);
          }
        }
      }

      studentPays.sort((a, b) =>
        new Date(b.created_at || b.last_modified_at || 0).getTime() -
        new Date(a.created_at || a.last_modified_at || 0).getTime()
      );

      let inscription = 0;
      let carte = 0;
      let polo = 0;
      let assurance = 0;
      let examen = 0;
      let tp = 0;
      let stage = 0;
      let autres = 0;
      let totalScolarite = 0;

      for (const p of studentPays) {
        const amt = Number(p.montant || 0);
        const type = p.type_paiement || '';
        const tUpper = type.toUpperCase();

        if (isPaymentTypeInscription(type)) {
          inscription += amt;
        } else if (isPaymentTypeCarte(type)) {
          carte += amt;
        } else if (isPaymentTypePolo(type)) {
          polo += amt;
        } else if (isPaymentTypeAssurance(type)) {
          assurance += amt;
        } else if (tUpper.includes('EXAM')) {
          examen += amt;
        } else if (tUpper.includes('TP')) {
          tp += amt;
        } else if (tUpper.includes('STAGE')) {
          stage += amt;
        } else if (tUpper.includes('RATTRAP') || tUpper.includes('MARQUEUR') || tUpper.includes('RAME')) {
          autres += amt;
        } else if (isPaymentTypeScolarite(type)) {
          totalScolarite += amt;
        } else {
          autres += amt;
        }
      }

      let docs: Record<string, boolean> = {};
      if (etudiant.documents_physiques) {
        try {
          docs = JSON.parse(etudiant.documents_physiques);
        } catch {}
      }
      const inscriptionCocheeDossier = Boolean(docs.frais_inscription || docs.docs_frais_inscription);

      const coutAnnuel = getAnnualCost(etudiant);
      const mensualite =
        coutAnnuel > 0
          ? coutAnnuel / 10
          : (settings.tarifs.mensualites?.[etudiant.niveau] || 25000);
      const expectedMonths = getExpectedMonths(
        etudiant.rentree || 'OCTOBRE',
        now,
        etudiant.annee_academique
      );

      const isJanvier = Boolean(etudiant.rentree && etudiant.rentree.toUpperCase().includes('JANV'));
      const monthNames = isJanvier ? MOIS_JANVIER : MOIS_OCTOBRE;

      let remaining = totalScolarite;
      const mois: MonthSlot[] = monthNames.map((label, idx) => {
        const paye = mensualite > 0 ? Math.max(0, Math.min(mensualite, remaining)) : 0;
        remaining = Math.max(0, remaining - paye);

        let statut: MonthSlot['statut'] = 'a_venir';
        if (mensualite > 0 && paye >= mensualite) {
          statut = 'solde';
        } else if (paye > 0) {
          statut = 'partiel';
        } else if (idx < expectedMonths) {
          statut = 'retard';
        }

        return {
          index: idx + 1,
          label,
          paye: Math.round(paye),
          attendu: Math.round(mensualite),
          statut
        };
      });

      const resteScolarite = Math.max(0, coutAnnuel - totalScolarite);
      const totalGeneral =
        totalScolarite + inscription + carte + polo + assurance + examen + tp + stage + autres;

      return {
        etudiant,
        inscription,
        inscriptionCocheeDossier,
        carte,
        polo,
        assurance,
        examen,
        tp,
        stage,
        autres,
        totalScolarite,
        coutAnnuel,
        mensualite,
        resteScolarite,
        totalGeneral,
        expectedMonths,
        mois,
        paiementsList: studentPays
      };
    });
  }, [etudiants, paiements, settings]);

  const filteredBilans = useMemo(() => {
    const q = norm(searchTerm);
    return bilans
      .filter(b => {
        const e = b.etudiant;
        const matchSearch =
          !q ||
          norm(e.nom).includes(q) ||
          norm(e.prenom).includes(q) ||
          norm(e.matricule).includes(q) ||
          norm(e.filiere).includes(q);
        const matchOption = !optionFilter || norm(e.option) === norm(optionFilter);
        const matchFiliere = !filiereFilter || norm(e.filiere) === norm(filiereFilter);
        const matchNiveau = !niveauFilter || norm(e.niveau) === norm(niveauFilter);
        const matchVague =
          !vagueFilter ||
          (vagueFilter === 'Soir'
            ? e.vague?.toLowerCase().includes('soir')
            : !e.vague || e.vague.toLowerCase().includes('jour'));
        const matchRentree =
          !rentreeFilter ||
          (e.rentree && e.rentree.toUpperCase().includes(rentreeFilter.toUpperCase()));
        const isInscrPayee = b.inscription > 0 || b.inscriptionCocheeDossier;
        const matchInscr =
          inscriptionFilter === 'all' ||
          (inscriptionFilter === 'paye' && isInscrPayee) ||
          (inscriptionFilter === 'impaye' && !isInscrPayee);

        return (
          matchSearch &&
          matchOption &&
          matchFiliere &&
          matchNiveau &&
          matchVague &&
          matchRentree &&
          matchInscr
        );
      })
      .sort((a, b) => (a.etudiant.matricule || '').localeCompare(b.etudiant.matricule || ''));
  }, [
    bilans,
    searchTerm,
    optionFilter,
    filiereFilter,
    niveauFilter,
    vagueFilter,
    rentreeFilter,
    inscriptionFilter
  ]);

  const stats = useMemo(() => {
    let inscrPayees = 0;
    let totalScolEncaisse = 0;
    let totalReste = 0;
    for (const b of filteredBilans) {
      if (b.inscription > 0 || b.inscriptionCocheeDossier) inscrPayees++;
      totalScolEncaisse += b.totalScolarite;
      totalReste += b.resteScolarite;
    }
    return {
      totalEtudiants: filteredBilans.length,
      inscrPayees,
      totalScolEncaisse,
      totalReste
    };
  }, [filteredBilans]);

  const handleExportExcel = () => {
    const rows = filteredBilans.map(b => {
      const e = b.etudiant;
      const row: Record<string, any> = {
        Matricule: e.matricule,
        Nom: e.nom,
        Prénom: e.prenom,
        Option: e.option || '',
        Filière: e.filiere || '',
        Niveau: e.niveau || '',
        Vague: e.vague?.toLowerCase().includes('soir') ? 'Cours du Soir' : 'Cours du Jour',
        Rentrée: e.rentree || 'OCTOBRE',
        Inscription: b.inscription > 0 ? b.inscription : b.inscriptionCocheeDossier ? 'Coché dossier' : 0,
        Carte: b.carte,
        Polo: b.polo,
        Assurance: b.assurance,
        Examens: b.examen,
        TP: b.tp,
        Stage: b.stage,
        Autres: b.autres
      };
      b.mois.forEach((m, idx) => {
        row[`Mois ${idx + 1} (${m.label})`] = m.paye;
      });
      row['Total Scolarité (10 mois)'] = b.totalScolarite;
      row['Coût Annuel'] = b.coutAnnuel;
      row['Reste Scolarité'] = b.resteScolarite;
      row['Total Général Payé'] = b.totalGeneral;
      return row;
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Bilan 10 Mois');
    XLSX.writeFile(wb, `bilan_paiements_10_mois_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const monthHeaders = useMemo(() => {
    return rentreeFilter.toUpperCase() === 'JANVIER' ? MOIS_JANVIER : MOIS_OCTOBRE;
  }, [rentreeFilter]);

  const formatF = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} F`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-on-surface flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-primary" />
            Bilan Paiements Étudiants (10 mois)
          </h2>
          <p className="text-on-surface-variant text-sm mt-1">
            Vue complète des frais d'inscription, annexes et suivi mois par mois sur les 10 mois de scolarité
          </p>
        </div>
        <button
          onClick={handleExportExcel}
          className="flex items-center gap-2 bg-secondary text-on-secondary px-4 py-2.5 rounded-full font-medium hover:bg-secondary/90 transition-colors shadow-xs"
        >
          <Download className="w-4 h-4" />
          Exporter Excel (.xlsx)
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant">
          <p className="text-xs font-medium text-on-surface-variant">Étudiants affichés</p>
          <p className="text-2xl font-bold text-on-surface mt-1">{stats.totalEtudiants}</p>
        </div>
        <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant">
          <p className="text-xs font-medium text-on-surface-variant">Inscriptions réglées</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {stats.inscrPayees} <span className="text-sm font-normal text-on-surface-variant">/ {stats.totalEtudiants}</span>
          </p>
        </div>
        <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant">
          <p className="text-xs font-medium text-on-surface-variant">Scolarité encaissée (10 mois)</p>
          <p className="text-2xl font-bold text-primary mt-1">{formatF(stats.totalScolEncaisse)}</p>
        </div>
        <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant">
          <p className="text-xs font-medium text-on-surface-variant">Reste à recouvrer (Scolarité)</p>
          <p className="text-2xl font-bold text-rose-600 mt-1">{formatF(stats.totalReste)}</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Nom, prénom, matricule..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-outline-variant bg-transparent outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <select
          value={optionFilter}
          onChange={e => {
            setOptionFilter(e.target.value);
            setFiliereFilter('');
          }}
          className="p-2 text-sm rounded-xl border border-outline-variant bg-surface-container-lowest outline-none"
        >
          <option value="">Toutes options</option>
          {Object.keys(OPTION_FILIERES).map(o => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
        <select
          value={filiereFilter}
          onChange={e => setFiliereFilter(e.target.value)}
          className="p-2 text-sm rounded-xl border border-outline-variant bg-surface-container-lowest outline-none"
        >
          <option value="">Toutes filières</option>
          {filieresDispo.map(f => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <select
          value={niveauFilter}
          onChange={e => setNiveauFilter(e.target.value)}
          className="p-2 text-sm rounded-xl border border-outline-variant bg-surface-container-lowest outline-none"
        >
          <option value="">Tous niveaux</option>
          {NIVEAUX.map(n => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        <select
          value={vagueFilter}
          onChange={e => setVagueFilter(e.target.value)}
          className="p-2 text-sm rounded-xl border border-outline-variant bg-surface-container-lowest outline-none"
        >
          <option value="">Jour & Soir</option>
          <option value="Jour">☀️ Jour</option>
          <option value="Soir">🌙 Soir</option>
        </select>
        <div className="flex gap-2">
          <select
            value={rentreeFilter}
            onChange={e => setRentreeFilter(e.target.value)}
            className="w-1/2 p-2 text-sm rounded-xl border border-outline-variant bg-surface-container-lowest outline-none"
          >
            <option value="">Rentrées</option>
            <option value="OCTOBRE">Oct.</option>
            <option value="JANVIER">Janv.</option>
          </select>
          <select
            value={inscriptionFilter}
            onChange={e => setInscriptionFilter(e.target.value as any)}
            className="w-1/2 p-2 text-sm rounded-xl border border-outline-variant bg-surface-container-lowest outline-none"
          >
            <option value="all">Inscr.</option>
            <option value="paye">Payée</option>
            <option value="impaye">Impayée</option>
          </select>
        </div>
      </div>

      {/* Légende */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-on-surface-variant px-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300 inline-block" /> Mois soldé
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-100 border border-amber-300 inline-block" /> Paiement partiel
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-rose-100 border border-rose-300 inline-block" /> Mois échu non payé
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-gray-100 border border-gray-300 inline-block" /> Mois à venir
        </span>
      </div>

      {/* Tableau matriciel 10 mois */}
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant">
                <th className="p-3 font-semibold text-on-surface-variant sticky left-0 z-20 bg-surface-container-low min-w-[210px] border-r border-outline-variant">
                  Étudiant
                </th>
                <th className="p-2.5 font-semibold text-on-surface-variant text-center whitespace-nowrap">Inscr.</th>
                <th className="p-2.5 font-semibold text-on-surface-variant text-center whitespace-nowrap">Carte</th>
                <th className="p-2.5 font-semibold text-on-surface-variant text-center whitespace-nowrap">Polo</th>
                <th className="p-2.5 font-semibold text-on-surface-variant text-center whitespace-nowrap">Assur.</th>
                <th className="p-2.5 font-semibold text-on-surface-variant text-center whitespace-nowrap border-r border-outline-variant">
                  Exam/TP/Stage
                </th>
                {monthHeaders.map((m, idx) => (
                  <th key={m} className="p-2 font-semibold text-on-surface-variant text-center whitespace-nowrap min-w-[74px]">
                    M{idx + 1} ({m})
                  </th>
                ))}
                <th className="p-2.5 font-semibold text-on-surface-variant text-right whitespace-nowrap border-l border-outline-variant">
                  Scol. Payée
                </th>
                <th className="p-2.5 font-semibold text-on-surface-variant text-right whitespace-nowrap">
                  Reste Scol.
                </th>
                <th className="p-2.5 font-semibold text-on-surface-variant text-right whitespace-nowrap">
                  Total Payé
                </th>
                <th className="p-2.5 font-semibold text-on-surface-variant text-center">Détails</th>
              </tr>
            </thead>
            <tbody>
              {filteredBilans.map(b => {
                const e = b.etudiant;
                const annexesSum = b.examen + b.tp + b.stage + b.autres;
                return (
                  <tr key={e.id || e.matricule} className="border-b border-outline-variant hover:bg-surface-container-low/50">
                    <td className="p-3 sticky left-0 z-10 bg-surface-container-lowest border-r border-outline-variant">
                      <div className="font-semibold text-on-surface truncate max-w-[200px]" title={`${e.nom} ${e.prenom}`}>
                        {e.nom} {e.prenom}
                      </div>
                      <div className="text-[11px] text-on-surface-variant flex items-center gap-1.5">
                        <span className="font-mono">{e.matricule}</span>
                        <span>·</span>
                        <span className="truncate max-w-[115px]" title={`${e.niveau} - ${e.filiere}`}>
                          {e.niveau}
                        </span>
                      </div>
                    </td>

                    {/* Inscription */}
                    <td className="p-2 text-center whitespace-nowrap">
                      {b.inscription > 0 ? (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                          {formatF(b.inscription)}
                        </span>
                      ) : b.inscriptionCocheeDossier ? (
                        <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-medium" title="Coché sur le dossier">
                          Dossier ✓
                        </span>
                      ) : (
                        <span className="text-rose-600 font-medium">—</span>
                      )}
                    </td>

                    <td className="p-2 text-center whitespace-nowrap">
                      {b.carte > 0 ? <span className="text-emerald-700 font-medium">{formatF(b.carte)}</span> : <span className="text-on-surface-variant/50">—</span>}
                    </td>
                    <td className="p-2 text-center whitespace-nowrap">
                      {b.polo > 0 ? <span className="text-emerald-700 font-medium">{formatF(b.polo)}</span> : <span className="text-on-surface-variant/50">—</span>}
                    </td>
                    <td className="p-2 text-center whitespace-nowrap">
                      {b.assurance > 0 ? <span className="text-emerald-700 font-medium">{formatF(b.assurance)}</span> : <span className="text-on-surface-variant/50">—</span>}
                    </td>
                    <td className="p-2 text-center whitespace-nowrap border-r border-outline-variant">
                      {annexesSum > 0 ? <span className="text-emerald-700 font-medium">{formatF(annexesSum)}</span> : <span className="text-on-surface-variant/50">—</span>}
                    </td>

                    {/* 10 Mois */}
                    {b.mois.map(m => {
                      const cls =
                        m.statut === 'solde'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          : m.statut === 'partiel'
                            ? 'bg-amber-100 text-amber-800 border-amber-200'
                            : m.statut === 'retard'
                              ? 'bg-rose-100 text-rose-700 border-rose-200'
                              : 'bg-gray-50 text-gray-400 border-gray-200';
                      return (
                        <td key={m.index} className="p-1.5 text-center">
                          <div
                            className={`px-1.5 py-1 rounded border text-[11px] font-semibold whitespace-nowrap ${cls}`}
                            title={`${m.label} : ${m.paye.toLocaleString('fr-FR')} F / ${m.attendu.toLocaleString('fr-FR')} F`}
                          >
                            {m.paye > 0 ? `${m.paye.toLocaleString('fr-FR')} F` : m.statut === 'retard' ? 'Impayé' : '—'}
                          </div>
                        </td>
                      );
                    })}

                    <td className="p-2.5 text-right font-bold text-primary whitespace-nowrap border-l border-outline-variant">
                      {formatF(b.totalScolarite)}
                    </td>
                    <td className="p-2.5 text-right font-semibold text-rose-600 whitespace-nowrap">
                      {formatF(b.resteScolarite)}
                    </td>
                    <td className="p-2.5 text-right font-bold text-on-surface whitespace-nowrap">
                      {formatF(b.totalGeneral)}
                    </td>
                    <td className="p-2 text-center">
                      <button
                        onClick={() => setSelectedBilan(b)}
                        className="p-1.5 rounded-lg text-primary hover:bg-primary-container transition-colors"
                        title="Voir les détails des paiements"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredBilans.length === 0 && (
                <tr>
                  <td colSpan={20} className="p-8 text-center text-on-surface-variant">
                    Aucun étudiant trouvé avec ces filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Détails Étudiant */}
      {selectedBilan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50">
          <div className="bg-surface-container-lowest rounded-2xl w-full max-w-4xl max-h-[90vh] shadow-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between bg-surface-container-low">
              <div>
                <h3 className="text-lg font-bold text-on-surface">
                  {selectedBilan.etudiant.nom} {selectedBilan.etudiant.prenom} — {selectedBilan.etudiant.matricule}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  {selectedBilan.etudiant.option} · {selectedBilan.etudiant.filiere} · {selectedBilan.etudiant.niveau} ({selectedBilan.etudiant.vague?.toLowerCase().includes('soir') ? 'Cours du Soir' : 'Cours du Jour'} · Rentrée {selectedBilan.etudiant.rentree || 'OCTOBRE'})
                </p>
              </div>
              <button
                onClick={() => setSelectedBilan(null)}
                className="p-2 rounded-full hover:bg-surface-container-highest"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {/* Résumé financier */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant">
                  <span className="text-[11px] text-on-surface-variant block">Coût annuel scolarité</span>
                  <span className="text-base font-bold text-on-surface">{formatF(selectedBilan.coutAnnuel)}</span>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant">
                  <span className="text-[11px] text-on-surface-variant block">Mensualité (1/10)</span>
                  <span className="text-base font-bold text-on-surface">{formatF(selectedBilan.mensualite)}</span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[11px] text-emerald-700 block">Total général payé</span>
                  <span className="text-base font-bold text-emerald-800">{formatF(selectedBilan.totalGeneral)}</span>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                  <span className="text-[11px] text-rose-700 block">Reste scolarité</span>
                  <span className="text-base font-bold text-rose-700">{formatF(selectedBilan.resteScolarite)}</span>
                </div>
              </div>

              {/* Frais fixes & annexes */}
              <div>
                <h4 className="text-sm font-bold text-on-surface mb-2 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-primary" /> Frais d'inscription & annexes
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  {[
                    {
                      label: 'Inscription / Réinscription',
                      val: selectedBilan.inscription,
                      note: selectedBilan.inscription === 0 && selectedBilan.inscriptionCocheeDossier ? 'Coché dossier' : undefined
                    },
                    { label: "Carte d'étudiant", val: selectedBilan.carte },
                    { label: 'Polo', val: selectedBilan.polo },
                    { label: 'Assurance', val: selectedBilan.assurance },
                    { label: "Frais d'examen", val: selectedBilan.examen },
                    { label: 'Frais de TP/TD', val: selectedBilan.tp },
                    { label: 'Frais de stage', val: selectedBilan.stage },
                    { label: 'Autres frais', val: selectedBilan.autres }
                  ].map(item => (
                    <div
                      key={item.label}
                      className={`p-2.5 rounded-xl border ${
                        item.val > 0 || item.note
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                          : 'bg-surface-container-low border-outline-variant text-on-surface-variant'
                      }`}
                    >
                      <div className="text-[11px]">{item.label}</div>
                      <div className="font-bold text-sm mt-0.5">
                        {item.val > 0 ? formatF(item.val) : item.note || 'Non payé'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Grille des 10 mois */}
              <div>
                <h4 className="text-sm font-bold text-on-surface mb-2 flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-primary" /> Détail des 10 mois de scolarité
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {selectedBilan.mois.map(m => {
                    const cardCls =
                      m.statut === 'solde'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : m.statut === 'partiel'
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : m.statut === 'retard'
                            ? 'bg-rose-50 border-rose-300 text-rose-900'
                            : 'bg-gray-50 border-gray-200 text-gray-600';
                    return (
                      <div key={m.index} className={`p-3 rounded-xl border ${cardCls}`}>
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>Mois {m.index} · {m.label}</span>
                          {m.statut === 'solde' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                          {m.statut === 'retard' && <AlertCircle className="w-3.5 h-3.5 text-rose-600" />}
                          {m.statut === 'a_venir' && <Clock className="w-3.5 h-3.5 text-gray-400" />}
                        </div>
                        <div className="text-sm font-bold mt-1">{formatF(m.paye)}</div>
                        <div className="text-[10px] opacity-80">sur {formatF(m.attendu)}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Historique des reçus */}
              <div>
                <h4 className="text-sm font-bold text-on-surface mb-2">
                  Historique des versements ({selectedBilan.paiementsList.length})
                </h4>
                {selectedBilan.paiementsList.length === 0 ? (
                  <p className="text-xs text-on-surface-variant italic">Aucun reçu enregistré pour cet étudiant.</p>
                ) : (
                  <div className="border border-outline-variant rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-surface-container-low border-b border-outline-variant">
                          <th className="p-2.5 font-semibold">Date</th>
                          <th className="p-2.5 font-semibold">Type de paiement</th>
                          <th className="p-2.5 font-semibold">Mode</th>
                          <th className="p-2.5 font-semibold">Référence</th>
                          <th className="p-2.5 font-semibold text-right">Montant</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedBilan.paiementsList.map((p, idx) => (
                          <tr key={p.id || idx} className="border-b border-outline-variant last:border-0">
                            <td className="p-2.5 whitespace-nowrap">
                              {new Date(p.created_at || p.last_modified_at || Date.now()).toLocaleDateString('fr-FR')}
                            </td>
                            <td className="p-2.5 font-medium">{p.type_paiement || 'Frais Scolaire'}</td>
                            <td className="p-2.5">{p.mode_paiement || 'Espèces'}</td>
                            <td className="p-2.5 font-mono text-[11px]">{p.reference_transaction || '—'}</td>
                            <td className="p-2.5 text-right font-bold text-emerald-700 whitespace-nowrap">
                              {formatF(Number(p.montant || 0))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
