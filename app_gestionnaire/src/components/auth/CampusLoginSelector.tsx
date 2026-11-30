import React, { useState } from 'react';
import { Building2, ChevronDown } from 'lucide-react';
import { 
  getActiveCampus, 
  setActiveCampus, 
  getKnownCampuses, 
  type CampusConfig 
} from '../../db/campusConfig';

export function CampusLoginSelector() {
  const [activeCampus, setActiveCampusState] = useState<CampusConfig>(() => getActiveCampus());
  const [knownCampuses, setKnownCampuses] = useState<CampusConfig[]>(() => getKnownCampuses());
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customNom, setCustomNom] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customKey, setCustomKey] = useState('');

  const handleSelectCampus = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'CUSTOM_CAMPUS') {
      setIsCustomMode(true);
      return;
    }
    const found = knownCampuses.find(c => c.id === val);
    if (found) {
      setActiveCampus(found);
      setActiveCampusState(found);
    }
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customNom.trim() || !customUrl.trim() || !customKey.trim()) {
      alert("Veuillez renseigner au minimum le nom du campus, l'URL Supabase et la clé Anon.");
      return;
    }
    const newCampus: CampusConfig = {
      id: `campus_${Date.now()}`,
      nom: customNom.trim(),
      code: customCode.trim() || 'ISGI-ANNEXE',
      ville: 'Congo',
      supabaseUrl: customUrl.trim(),
      supabaseAnonKey: customKey.trim()
    };
    setActiveCampus(newCampus);
    setActiveCampusState(newCampus);
    setKnownCampuses(getKnownCampuses());
    setIsCustomMode(false);
    setCustomNom('');
    setCustomUrl('');
    setCustomKey('');
  };

  return (
    <div className="p-3 bg-surface-container-low border border-outline-variant rounded-xl mb-4 text-left">
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-bold text-on-surface flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-primary" />
          <span>Campus ISGI :</span>
        </label>
        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          {activeCampus.code}
        </span>
      </div>

      {!isCustomMode ? (
        <div className="relative">
          <select
            value={activeCampus.id}
            onChange={handleSelectCampus}
            className="w-full text-xs font-semibold px-3 py-2 bg-surface-container rounded-lg border border-outline-variant text-on-surface focus:outline-none focus:ring-1 focus:ring-primary appearance-none cursor-pointer pr-8"
          >
            {knownCampuses.map((c) => (
              <option key={c.id} value={c.id}>
                📍 {c.nom} ({c.code})
              </option>
            ))}
            <option value="CUSTOM_CAMPUS">➕ Connecter un autre campus ISGI...</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant absolute right-2.5 top-2.5 pointer-events-none" />
        </div>
      ) : (
        <form onSubmit={handleSaveCustom} className="space-y-2 mt-2 pt-2 border-t border-outline-variant">
          <div className="text-[11px] font-bold text-primary">Nouveau Campus ISGI</div>
          <input
            type="text"
            placeholder="Nom (ex: ISGI Pointe-Noire)"
            value={customNom}
            onChange={(e) => setCustomNom(e.target.value)}
            required
            className="w-full text-xs px-2.5 py-1.5 bg-surface-container rounded border border-outline-variant text-on-surface"
          />
          <input
            type="text"
            placeholder="Code (ex: ISGI-PNR)"
            value={customCode}
            onChange={(e) => setCustomCode(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 bg-surface-container rounded border border-outline-variant text-on-surface"
          />
          <input
            type="url"
            placeholder="URL Supabase (https://xxxx.supabase.co)"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            required
            className="w-full text-xs px-2.5 py-1.5 bg-surface-container rounded border border-outline-variant text-on-surface font-mono"
          />
          <input
            type="text"
            placeholder="Clé Supabase Anon"
            value={customKey}
            onChange={(e) => setCustomKey(e.target.value)}
            required
            className="w-full text-xs px-2.5 py-1.5 bg-surface-container rounded border border-outline-variant text-on-surface font-mono"
          />
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsCustomMode(false)}
              className="text-[11px] px-2.5 py-1 rounded text-on-surface hover:bg-surface-container"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="text-[11px] font-bold px-3 py-1 rounded bg-primary text-white hover:bg-primary/90 shadow-xs"
            >
              Valider le Campus
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
