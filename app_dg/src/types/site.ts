export interface SiteConfig {
  id: string;               // Identifiant unique (ex: 'site_principal', 'site_douala')
  nom: string;              // Nom complet (ex: 'Campus Principal - Bastos')
  code: string;             // Code court (ex: 'ISGI-YDE-01')
  ville?: string;           // Ville (ex: 'Yaoundé')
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
