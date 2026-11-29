import { useState, useRef, useEffect } from 'react';
import { Building2, ChevronDown, Check, PlusCircle, Globe, RefreshCw } from 'lucide-react';
import { useSiteManager } from '../../hooks/useSiteManager';
import { useNavigate } from 'react-router-dom';

export function SiteSelector() {
  const { sites, activeSite, isSwitching, switchSite } = useSiteManager();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Fermer le dropdown en cliquant à l'extérieur
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectSite = async (siteId: string) => {
    if (siteId === activeSite.id) {
      setIsOpen(false);
      return;
    }
    setIsOpen(false);
    await switchSite(siteId);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bouton principal du sélecteur */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={isSwitching}
        className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 transition-all text-left cursor-pointer group shadow-xs"
        title="Changer de campus / base de données"
      >
        <div className="w-7 h-7 rounded-lg bg-primary text-white flex items-center justify-center shrink-0 shadow-xs">
          {isSwitching ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Building2 className="w-4 h-4" />
          )}
        </div>

        <div className="hidden sm:block min-w-0">
          <div className="text-[10px] uppercase font-bold tracking-wider text-primary flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Campus Actif
          </div>
          <div className="text-xs font-bold text-on-surface truncate max-w-[150px] lg:max-w-[200px]">
            {isSwitching ? 'Connexion en cours...' : activeSite.nom}
          </div>
        </div>

        <ChevronDown className={`w-4 h-4 text-primary transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Menu déroulant */}
      {isOpen && (
        <div className="absolute right-0 sm:left-0 sm:right-auto mt-2 w-80 bg-surface-container-high border border-outline-variant rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="p-3 bg-surface-container-highest border-b border-outline-variant flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-primary" />
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface">Réseau des Campus ISGI</span>
            </div>
            <span className="text-[10px] bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-full">
              {sites.length} site{sites.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5 space-y-1">
            {sites.map((site) => {
              const isActive = site.id === activeSite.id;
              return (
                <button
                  key={site.id}
                  onClick={() => handleSelectSite(site.id)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all cursor-pointer ${
                    isActive 
                      ? 'bg-primary text-white font-semibold shadow-xs' 
                      : 'hover:bg-surface-container text-on-surface'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isActive ? 'bg-white/20 text-white' : 'bg-surface-container-lowest text-primary'
                    }`}>
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate">{site.nom}</div>
                      <div className={`text-[10px] truncate ${isActive ? 'text-white/80' : 'text-on-surface-variant'}`}>
                        {site.code} {site.ville ? `• ${site.ville}` : ''}
                      </div>
                    </div>
                  </div>

                  {isActive && (
                    <Check className="w-4 h-4 shrink-0 text-white ml-2" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Lien vers la gestion des sites */}
          <div className="p-2 border-t border-outline-variant bg-surface-container-lowest">
            <button
              onClick={() => {
                setIsOpen(false);
                navigate('/sites');
              }}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-bold text-primary hover:bg-primary/10 rounded-xl transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Gérer les campus ou Ajouter un site</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
