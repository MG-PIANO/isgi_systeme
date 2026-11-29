import { useState, useEffect, useCallback } from 'react';
import { 
  getAllSites, 
  getActiveSite, 
  setActiveSiteId, 
  subscribeToSiteChanges,
  type SiteConfig 
} from '../services/siteManager';
import { syncData } from '../db/sync';

export function useSiteManager() {
  const [sites, setSites] = useState<SiteConfig[]>(() => getAllSites());
  const [activeSite, setActiveSiteState] = useState<SiteConfig>(() => getActiveSite());
  const [isSwitching, setIsSwitching] = useState(false);

  const refresh = useCallback(() => {
    setSites(getAllSites());
    setActiveSiteState(getActiveSite());
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToSiteChanges(() => {
      refresh();
    });

    const handleCustomEvent = () => {
      refresh();
    };

    window.addEventListener('isgi-site-changed', handleCustomEvent);
    return () => {
      unsubscribe();
      window.removeEventListener('isgi-site-changed', handleCustomEvent);
    };
  }, [refresh]);

  const switchSite = useCallback(async (siteId: string) => {
    setIsSwitching(true);
    try {
      setActiveSiteId(siteId);
      refresh();
      // Forcer un rafraîchissement des données depuis la base Supabase du nouveau site
      await syncData(true);
    } catch (e) {
      console.error("Erreur lors du changement de campus:", e);
    } finally {
      setIsSwitching(false);
    }
  }, [refresh]);

  return {
    sites,
    activeSite,
    isSwitching,
    switchSite,
    refreshSites: refresh
  };
}
