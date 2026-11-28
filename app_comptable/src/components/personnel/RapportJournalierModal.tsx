import { useState } from 'react';
import { supabase } from '../../db/supabaseClient';
import { Send, CheckCircle2, AlertCircle, FileText } from 'lucide-react';

export default function RapportJournalierModal({
  onClose,
  onSuccess
}: {
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const [formData, setFormData] = useState({
    matricule: '',
    nom_complet: '',
    type_personnel: 'enseignant',
    role_fonction: '',
    date_jour: new Date().toISOString().split('T')[0],
    heure_debut: '08:00',
    heure_fin: '16:00',
    heures_travaillees: '4',
    cours_ou_taches: '',
    objectifs_atteints: '',
    difficultes_ou_remarques: ''
  });

  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage('');

    try {
      const payload = {
        matricule: formData.matricule.trim().toUpperCase(),
        nom_complet: formData.nom_complet.trim(),
        type_personnel: formData.type_personnel,
        role_fonction: formData.role_fonction.trim() || null,
        date_jour: formData.date_jour,
        heure_debut: formData.heure_debut || null,
        heure_fin: formData.heure_fin || null,
        heures_travaillees: Number(formData.heures_travaillees) || 0,
        cours_ou_taches: formData.cours_ou_taches.trim(),
        objectifs_atteints: formData.objectifs_atteints.trim() || null,
        difficultes_ou_remarques: formData.difficultes_ou_remarques.trim() || null,
        statut_validation: 'en_attente'
      };

      const { error } = await supabase
        .from('rapports_journaliers_personnel')
        .insert([payload]);

      if (error) throw error;

      setSuccessMessage(true);
      if (onSuccess) onSuccess();
      setTimeout(() => {
        onClose();
      }, 1800);
    } catch (err: any) {
      console.error('Erreur transmission rapport journalier:', err);
      setErrorMessage(err.message || 'Impossible de transmettre le rapport journalier.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-100 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-slate-50">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-base">
            <FileText className="w-5 h-5 text-blue-600" />
            <span>Saisie du Rapport de Travail Journalier</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-bold text-lg">✕</button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-4">
          {successMessage ? (
            <div className="p-6 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Rapport Transmis avec Succès !</h3>
              <p className="text-sm text-gray-500">
                Votre rapport d'activité a été envoyé en temps réel au service GRH et Comptabilité.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Matricule Personnel *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: PERS-001 ou ENS-010"
                    value={formData.matricule}
                    onChange={e => setFormData({ ...formData, matricule: e.target.value })}
                    className="w-full rounded-lg border-gray-300 border p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Nom & Prénom Complet *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: M. Jean-Paul DINGA"
                    value={formData.nom_complet}
                    onChange={e => setFormData({ ...formData, nom_complet: e.target.value })}
                    className="w-full rounded-lg border-gray-300 border p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Type de Personnel *</label>
                  <select
                    value={formData.type_personnel}
                    onChange={e => setFormData({ ...formData, type_personnel: e.target.value })}
                    className="w-full rounded-lg border-gray-300 border p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="enseignant">Enseignant / Formateur</option>
                    <option value="administratif">Personnel Administratif / Technique</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Rôle / Matière / Poste</label>
                  <input
                    type="text"
                    placeholder="Ex: Informatique, Droit, Accueil..."
                    value={formData.role_fonction}
                    onChange={e => setFormData({ ...formData, role_fonction: e.target.value })}
                    className="w-full rounded-lg border-gray-300 border p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Date du jour</label>
                  <input
                    type="date"
                    required
                    value={formData.date_jour}
                    onChange={e => setFormData({ ...formData, date_jour: e.target.value })}
                    className="w-full rounded-lg border-gray-300 border p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Heure début</label>
                  <input
                    type="time"
                    value={formData.heure_debut}
                    onChange={e => setFormData({ ...formData, heure_debut: e.target.value })}
                    className="w-full rounded-lg border-gray-300 border p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Heure fin</label>
                  <input
                    type="time"
                    value={formData.heure_fin}
                    onChange={e => setFormData({ ...formData, heure_fin: e.target.value })}
                    className="w-full rounded-lg border-gray-300 border p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Durée (h)</label>
                  <input
                    type="number"
                    step="0.25"
                    required
                    value={formData.heures_travaillees}
                    onChange={e => setFormData({ ...formData, heures_travaillees: e.target.value })}
                    className="w-full rounded-lg border-gray-300 border p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Cours dispensés ou Tâches accomplies aujourd'hui *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Détaillez les chapitres dispensés, les exercices traités, ou les tâches administratives finalisées durant la journée..."
                  value={formData.cours_ou_taches}
                  onChange={e => setFormData({ ...formData, cours_ou_taches: e.target.value })}
                  className="w-full rounded-lg border-gray-300 border p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Objectifs atteints / Résultats</label>
                  <textarea
                    rows={2}
                    placeholder="Points clés finalisés, présences en cours..."
                    value={formData.objectifs_atteints}
                    onChange={e => setFormData({ ...formData, objectifs_atteints: e.target.value })}
                    className="w-full rounded-lg border-gray-300 border p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Difficultés ou Remarques</label>
                  <textarea
                    rows={2}
                    placeholder="Besoins matériels, retards d'élèves, etc."
                    value={formData.difficultes_ou_remarques}
                    onChange={e => setFormData({ ...formData, difficultes_ou_remarques: e.target.value })}
                    className="w-full rounded-lg border-gray-300 border p-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow flex items-center gap-2 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Envoi...' : 'Transmettre mon Rapport'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
