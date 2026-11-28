-- ==============================================================================
-- SCHEMA SUPABASE : GRH & POINTAGES ACCES PERSONNEL (ENSEIGNANTS & ADMINISTRATIFS)
-- ==============================================================================

-- 1. Table des pointages d'accès physique pour le personnel
CREATE TABLE IF NOT EXISTS public.pointages_acces_personnel (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    personnel_id UUID REFERENCES public.personnel(id) ON DELETE CASCADE,
    matricule TEXT NOT NULL,
    nom TEXT NOT NULL,
    prenom TEXT NOT NULL,
    type_personnel TEXT NOT NULL CHECK (type_personnel IN ('enseignant', 'administratif')),
    role_fonction TEXT,
    date_jour DATE NOT NULL DEFAULT CURRENT_DATE,
    heure_arrivee TIME NOT NULL,
    statut_arrivee TEXT NOT NULL DEFAULT 'a_l_heure' CHECK (statut_arrivee IN ('a_l_heure', 'en_retard')),
    heure_depart TIME,
    statut_actuel TEXT NOT NULL DEFAULT 'sur_site' CHECK (statut_actuel IN ('sur_site', 'sorti')),
    surveillant_id UUID,
    surveillant_nom TEXT,
    appareil_dernier_scan TEXT DEFAULT 'pc' CHECK (appareil_dernier_scan IN ('mobile', 'pc')),
    historique_scans JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT unique_pointage_personnel_jour UNIQUE (matricule, date_jour)
);

CREATE INDEX IF NOT EXISTS idx_pointages_pers_date_jour ON public.pointages_acces_personnel(date_jour);
CREATE INDEX IF NOT EXISTS idx_pointages_pers_matricule ON public.pointages_acces_personnel(matricule);
CREATE INDEX IF NOT EXISTS idx_pointages_pers_statut_actuel ON public.pointages_acces_personnel(statut_actuel);

-- RLS pointages personnel
ALTER TABLE public.pointages_acces_personnel ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Lecture pointages_acces_personnel" ON public.pointages_acces_personnel;
CREATE POLICY "Lecture pointages_acces_personnel" ON public.pointages_acces_personnel FOR SELECT USING (true);
DROP POLICY IF EXISTS "Insert pointages_acces_personnel" ON public.pointages_acces_personnel;
CREATE POLICY "Insert pointages_acces_personnel" ON public.pointages_acces_personnel FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Update pointages_acces_personnel" ON public.pointages_acces_personnel;
CREATE POLICY "Update pointages_acces_personnel" ON public.pointages_acces_personnel FOR UPDATE USING (true) WITH CHECK (true);

-- 2. Table des rapports journaliers de travail du personnel
CREATE TABLE IF NOT EXISTS public.rapports_journaliers_personnel (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    personnel_id UUID REFERENCES public.personnel(id) ON DELETE CASCADE,
    matricule TEXT NOT NULL,
    nom_complet TEXT NOT NULL,
    type_personnel TEXT NOT NULL CHECK (type_personnel IN ('enseignant', 'administratif')),
    role_fonction TEXT,
    date_jour DATE NOT NULL DEFAULT CURRENT_DATE,
    heure_debut TIME,
    heure_fin TIME,
    heures_travaillees NUMERIC(5,2) DEFAULT 0,
    cours_ou_taches TEXT NOT NULL,
    objectifs_atteints TEXT,
    difficultes_ou_remarques TEXT,
    statut_validation TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut_validation IN ('en_attente', 'valide', 'rejete')),
    valide_par TEXT,
    date_validation TIMESTAMP WITH TIME ZONE,
    commentaire_superviseur TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rapports_pers_date_jour ON public.rapports_journaliers_personnel(date_jour);
CREATE INDEX IF NOT EXISTS idx_rapports_pers_matricule ON public.rapports_journaliers_personnel(matricule);
CREATE INDEX IF NOT EXISTS idx_rapports_pers_statut ON public.rapports_journaliers_personnel(statut_validation);

-- RLS rapports journaliers
ALTER TABLE public.rapports_journaliers_personnel ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Lecture rapports_journaliers_personnel" ON public.rapports_journaliers_personnel;
CREATE POLICY "Lecture rapports_journaliers_personnel" ON public.rapports_journaliers_personnel FOR SELECT USING (true);
DROP POLICY IF EXISTS "Insert rapports_journaliers_personnel" ON public.rapports_journaliers_personnel;
CREATE POLICY "Insert rapports_journaliers_personnel" ON public.rapports_journaliers_personnel FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Update rapports_journaliers_personnel" ON public.rapports_journaliers_personnel;
CREATE POLICY "Update rapports_journaliers_personnel" ON public.rapports_journaliers_personnel FOR UPDATE USING (true) WITH CHECK (true);

-- 3. Synchronisation Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.pointages_acces_personnel;
ALTER PUBLICATION supabase_realtime ADD TABLE public.rapports_journaliers_personnel;
