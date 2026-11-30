export interface SiteConfig {
  id: string;               // Identifiant unique (ex: 'site_principal_bzv', 'site_pointe_noire')
  nom: string;              // Nom complet (ex: 'ISGI Brazzaville Poto-Poto')
  code: string;             // Code court (ex: 'ISGI-BZV-01')
  ville?: string;           // Ville (ex: 'Brazzaville')
  supabaseUrl: string;      // URL Supabase du site (https://xxxx.supabase.co)
  supabaseAnonKey: string;  // Clé d'accès Anon
  isDefault?: boolean;     // Site par défaut
  actif: boolean;           // Statut actif / inactif
  dateCreation: string;     // Date d'ajout du site
  description?: string;
  dernierTest?: {
    date: string;
    succes: boolean;
    message?: string;
  };
}

export interface MultiSiteStatItem {
  siteId: string;
  siteNom: string;
  siteCode: string;
  totalEtudiants: number;
  totalRevenus: number;
  tauxAssiduite: number;
  profsPresents: number;
  enLigne: boolean;
}
