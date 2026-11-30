import { useState } from 'react';
import { Building2, ChevronDown } from 'lucide-react';
import { 
  getActiveSite, 
  setActiveSiteId, 
  getAllSites, 
  type SiteConfig 
} from '../../services/siteManager';

export function CampusLoginSelector() {
  const [activeSite, setActiveSiteState] = useState<SiteConfig>(() => getActiveSite());
  const [sites] = useState<SiteConfig[]>(() => getAllSites());

  const handleSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const found = sites.find(s => s.id === val);
    if (found) {
      setActiveSiteId(found.id);
      setActiveSiteState(found);
    }
  };

  return (
    <div className="p-3 bg-surface-container rounded-2xl border border-outline-variant text-left">
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-bold text-on-surface flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-primary" />
          <span>Campus ISGI :</span>
        </label>
        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          {activeSite.code}
        </span>
      </div>

      <div className="relative">
        <select
          value={activeSite.id}
          onChange={handleSelect}
          className="w-full text-xs font-semibold px-3 py-2 bg-surface-container-low rounded-xl border border-outline-variant text-on-surface focus:outline-none focus:ring-1 focus:ring-primary appearance-none cursor-pointer pr-8"
        >
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              📍 {s.nom} ({s.code})
            </option>
          ))}
        </select>
        <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant absolute right-2.5 top-2.5 pointer-events-none" />
      </div>
    </div>
  );
}
