-- ==============================================================================
-- 🏫 ISGI SYSTEM — SCRIPT D'INITIALISATION COMPLET D'UN NOUVEAU SITE / CAMPUS
-- ==============================================================================
-- Ce script SQL crée en 1 clic l'intégralité de la base de données Supabase
-- requise pour un nouveau campus ou site ISGI.
--
-- INSTRUCTIONS DE DÉPLOIEMENT :
-- 1. Rendez-vous sur https://supabase.com et créez un nouveau projet (ex: isgi-campus-douala)
-- 2. Allez dans "SQL Editor" dans le menu latéral gauche
-- 3. Cliquez sur "New query" (+), collez l'intégralité de ce fichier et cliquez sur "RUN" (▶)
-- 4. Une fois exécuté avec succès :
--    - Allez dans "Project Settings" > "API"
--    - Récupérez l'URL du projet (Project URL)
--    - Récupérez la clé publique 'anon' (Project API key anon/public)
-- 5. Ajoutez ces identifiants dans l'application DG (Gestion des Sites) et dans les apps du site !
-- ==============================================================================

-- Extensions requises
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. ÉTUDIANTS & INSCRIPTIONS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.etudiants (
    id TEXT PRIMARY KEY,
    matricule TEXT UNIQUE NOT NULL,
    nom TEXT NOT NULL,
    prenom TEXT NOT NULL,
    sexe TEXT,
    date_naissance DATE,
    lieu_naissance TEXT,
    nationalite TEXT DEFAULT 'Congolaise',
    adresse TEXT,
    ville TEXT,
    pays TEXT DEFAULT 'Congo',
    telephone TEXT,
    email TEXT,
    numero_cni TEXT,
    profession TEXT,
    situation_matrimoniale TEXT,
    nom_pere TEXT,
    profession_pere TEXT,
    nom_mere TEXT,
    profession_mere TEXT,
    nom_tuteur TEXT,
    profession_tuteur TEXT,
    telephone_tuteur TEXT,
    lieu_service_tuteur TEXT,
    type_etudiant TEXT DEFAULT 'Nouveau',
    annee_obtention_bac INTEGER,
    serie_bac TEXT,
    option TEXT,
    filiere TEXT NOT NULL,
    niveau TEXT NOT NULL,
    cycle_formation TEXT,
    rentree TEXT,
    annee_academique TEXT DEFAULT '2025-2026',
    site_formation TEXT,
    vague TEXT DEFAULT 'Jour',
    photo_url TEXT,
    photo_format TEXT,
    documents_physiques TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_etudiants_matricule ON public.etudiants(matricule);
CREATE INDEX IF NOT EXISTS idx_etudiants_filiere_niveau ON public.etudiants(filiere, niveau);
CREATE INDEX IF NOT EXISTS idx_etudiants_site ON public.etudiants(site_formation);

-- ==============================================================================
-- 2. COMPTABILITÉ & PAIEMENTS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.paiements (
    id TEXT PRIMARY KEY,
    etudiant_id TEXT NOT NULL,
    type_paiement TEXT NOT NULL,
    montant NUMERIC(12,2) NOT NULL DEFAULT 0,
    mode_paiement TEXT NOT NULL DEFAULT 'Espèces',
    reference_transaction TEXT,
    statut TEXT NOT NULL DEFAULT 'Réussi',
    gestionnaire_nom TEXT,
    date_paiement TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_paiements_etudiant ON public.paiements(etudiant_id);
CREATE INDEX IF NOT EXISTS idx_paiements_date ON public.paiements(date_paiement);

CREATE TABLE IF NOT EXISTS public.depenses (
    id TEXT PRIMARY KEY,
    beneficiaire TEXT,
    libelle TEXT NOT NULL,
    motif TEXT,
    categorie TEXT DEFAULT 'Fonctionnement',
    montant NUMERIC(12,2) NOT NULL DEFAULT 0,
    date_depense DATE DEFAULT CURRENT_DATE,
    statut TEXT DEFAULT 'Validé',
    enregistre_par TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==============================================================================
-- 3. GESTION DU PERSONNEL & RESSOURCES HUMAINES (GRH)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.personnel (
    id TEXT PRIMARY KEY,
    matricule TEXT UNIQUE NOT NULL,
    nom TEXT NOT NULL,
    prenom TEXT NOT NULL,
    sexe TEXT,
    telephone TEXT,
    email TEXT,
    type_personnel TEXT NOT NULL DEFAULT 'Enseignant',
    statut_contrat TEXT DEFAULT 'Permanent',
    fonction TEXT,
    departement TEXT,
    specialite TEXT,
    photo_url TEXT,
    actif BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_personnel_matricule ON public.personnel(matricule);
CREATE INDEX IF NOT EXISTS idx_personnel_type ON public.personnel(type_personnel);

-- Pointages d'accès physique (Surveillant / Informaticien)
CREATE TABLE IF NOT EXISTS public.pointages_acces_personnel (
    id TEXT PRIMARY KEY,
    personnel_id TEXT,
    matricule TEXT NOT NULL,
    nom TEXT NOT NULL,
    prenom TEXT NOT NULL,
    type_personnel TEXT NOT NULL DEFAULT 'enseignant',
    role_fonction TEXT,
    date_jour DATE NOT NULL DEFAULT CURRENT_DATE,
    heure_arrivee TIME NOT NULL,
    statut_arrivee TEXT NOT NULL DEFAULT 'a_l_heure',
    heure_depart TIME,
    statut_actuel TEXT NOT NULL DEFAULT 'sur_site',
    surveillant_id TEXT,
    surveillant_nom TEXT,
    appareil_dernier_scan TEXT DEFAULT 'pc',
    historique_scans JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pointages_date ON public.pointages_acces_personnel(date_jour);
CREATE INDEX IF NOT EXISTS idx_pointages_mat ON public.pointages_acces_personnel(matricule);

-- Rapports journaliers de travail
CREATE TABLE IF NOT EXISTS public.rapports_journaliers_personnel (
    id TEXT PRIMARY KEY,
    personnel_id TEXT,
    matricule TEXT NOT NULL,
    nom_complet TEXT NOT NULL,
    type_personnel TEXT NOT NULL DEFAULT 'enseignant',
    role_fonction TEXT,
    date_jour DATE NOT NULL DEFAULT CURRENT_DATE,
    heure_debut TIME,
    heure_fin TIME,
    heures_travaillees NUMERIC(5,2) DEFAULT 0,
    cours_ou_taches TEXT NOT NULL,
    objectifs_atteints TEXT,
    difficultes_ou_remarques TEXT,
    statut_validation TEXT NOT NULL DEFAULT 'en_attente',
    valide_par TEXT,
    date_validation TIMESTAMP WITH TIME ZONE,
    commentaire_superviseur TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==============================================================================
-- 4. PÉDAGOGIE & AFFAIRES ACADÉMIQUES (DAC)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.classes (
    id TEXT PRIMARY KEY,
    nom TEXT NOT NULL,
    code TEXT NOT NULL,
    niveau TEXT NOT NULL,
    filiere TEXT NOT NULL,
    annee_academique TEXT DEFAULT '2025-2026',
    capacite_max INTEGER DEFAULT 40,
    salle_principale TEXT,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.matieres (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    nom TEXT NOT NULL,
    credits NUMERIC(4,1) DEFAULT 3.0,
    coefficient NUMERIC(4,2) DEFAULT 2.0,
    filiere_cible TEXT,
    niveau_cible TEXT,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.classe_etudiants (
    id TEXT PRIMARY KEY,
    classe_id TEXT REFERENCES public.classes(id) ON DELETE CASCADE,
    etudiant_id TEXT NOT NULL,
    annee_academique TEXT DEFAULT '2025-2026',
    date_affectation TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    statut TEXT DEFAULT 'actif',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.classe_matieres (
    id TEXT PRIMARY KEY,
    classe_id TEXT REFERENCES public.classes(id) ON DELETE CASCADE,
    matiere_id TEXT REFERENCES public.matieres(id) ON DELETE CASCADE,
    enseignant_id TEXT,
    semestre TEXT DEFAULT 'S1',
    credits NUMERIC(4,1) DEFAULT 3.0,
    coefficient NUMERIC(4,2) DEFAULT 2.0,
    volume_horaire INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.salles (
    id TEXT PRIMARY KEY,
    nom TEXT NOT NULL,
    code TEXT NOT NULL,
    capacite INTEGER NOT NULL DEFAULT 40,
    type_salle TEXT NOT NULL DEFAULT 'classe',
    batiment TEXT,
    etage TEXT,
    equipements JSONB DEFAULT '[]'::jsonb,
    statut TEXT NOT NULL DEFAULT 'disponible',
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.calendriers_academiques (
    id TEXT PRIMARY KEY,
    annee_academique TEXT NOT NULL DEFAULT '2025-2026',
    semestre TEXT NOT NULL DEFAULT 'S1',
    type_rentree TEXT DEFAULT 'Octobre (Principale)',
    date_debut_cours DATE,
    date_fin_cours DATE,
    date_debut_dst DATE,
    date_fin_dst DATE,
    date_debut_recherche DATE,
    date_fin_recherche DATE,
    date_debut_conge_etude DATE,
    date_fin_conge_etude DATE,
    date_debut_examens DATE,
    date_fin_examens DATE,
    date_reprise_cours DATE,
    date_debut_stage DATE,
    date_fin_stage DATE,
    date_debut_rattrapage DATE,
    date_fin_rattrapage DATE,
    statut TEXT NOT NULL DEFAULT 'planifie',
    publie BOOLEAN NOT NULL DEFAULT true,
    observations TEXT,
    evenements_speciaux JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.emplois_du_temps (
    id TEXT PRIMARY KEY,
    classe_id TEXT REFERENCES public.classes(id) ON DELETE CASCADE,
    matiere_id TEXT REFERENCES public.matieres(id) ON DELETE CASCADE,
    enseignant_id TEXT,
    jour_semaine TEXT NOT NULL,
    heure_debut TEXT NOT NULL,
    heure_fin TEXT NOT NULL,
    salle TEXT NOT NULL,
    type_cours TEXT NOT NULL DEFAULT 'CM',
    semestre TEXT NOT NULL DEFAULT 'S1',
    annee_academique TEXT NOT NULL DEFAULT '2025-2026',
    statut TEXT NOT NULL DEFAULT 'actif',
    publie BOOLEAN NOT NULL DEFAULT false,
    couleur TEXT DEFAULT '#0284c7',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.publications_academiques (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    classe_id TEXT,
    semestre TEXT,
    annee_academique TEXT DEFAULT '2025-2026',
    titre TEXT,
    publie BOOLEAN NOT NULL DEFAULT false,
    publie_par TEXT DEFAULT 'DAC',
    date_publication TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==============================================================================
-- 5. NOTES, SOUMISSIONS & ÉVALUATIONS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.notes (
    id TEXT PRIMARY KEY,
    classe_id TEXT REFERENCES public.classes(id) ON DELETE CASCADE,
    matiere_id TEXT REFERENCES public.matieres(id) ON DELETE CASCADE,
    etudiant_id TEXT NOT NULL,
    note_cc NUMERIC(4,2),
    note_examen NUMERIC(4,2),
    note_rattrapage NUMERIC(4,2),
    note_finale NUMERIC(4,2) NOT NULL,
    semestre TEXT DEFAULT 'S1',
    annee_academique TEXT DEFAULT '2025-2026',
    saisi_par TEXT DEFAULT 'DAC',
    publie BOOLEAN NOT NULL DEFAULT false,
    observations TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.soumissions_notes (
    id TEXT PRIMARY KEY,
    classe_id TEXT NOT NULL,
    classe_nom TEXT NOT NULL,
    matiere_id TEXT NOT NULL,
    matiere_nom TEXT NOT NULL,
    matiere_code TEXT,
    enseignant_id TEXT NOT NULL,
    enseignant_nom TEXT NOT NULL,
    semestre TEXT DEFAULT 'S1',
    annee_academique TEXT DEFAULT '2025-2026',
    type_epreuve TEXT DEFAULT 'CC',
    statut TEXT DEFAULT 'EN_ATTENTE',
    nombre_etudiants INTEGER DEFAULT 0,
    moyenne_classe NUMERIC(4,2),
    commentaires_enseignant TEXT,
    remarques_dac TEXT,
    notes JSONB DEFAULT '[]'::jsonb,
    date_soumission TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    date_validation TIMESTAMP WITH TIME ZONE,
    valide_par TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sujets_evaluations (
    id TEXT PRIMARY KEY,
    classe_id TEXT NOT NULL,
    classe_nom TEXT NOT NULL,
    matiere_id TEXT NOT NULL,
    matiere_nom TEXT NOT NULL,
    enseignant_id TEXT NOT NULL,
    enseignant_nom TEXT NOT NULL,
    type_evaluation TEXT NOT NULL DEFAULT 'Examen',
    semestre TEXT DEFAULT 'S1',
    titre TEXT NOT NULL,
    description TEXT,
    date_limite DATE,
    modele_url TEXT,
    modele_nom TEXT,
    modele_taille INTEGER,
    sujet_url TEXT,
    sujet_nom TEXT,
    sujet_taille INTEGER,
    statut TEXT DEFAULT 'EN_ATTENTE',
    commentaires_dac TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==============================================================================
-- 6. PRÉSENCES ÉTUDIANTS & ENSEIGNANTS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.presences_etudiants (
    id TEXT PRIMARY KEY,
    classe_id TEXT REFERENCES public.classes(id) ON DELETE CASCADE,
    matiere_id TEXT REFERENCES public.matieres(id) ON DELETE SET NULL,
    etudiant_id TEXT NOT NULL,
    date_seance DATE NOT NULL,
    heure_debut TIME,
    statut TEXT NOT NULL DEFAULT 'present',
    motif TEXT,
    enregistre_par TEXT DEFAULT 'DAC',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pres_etud_date ON public.presences_etudiants(date_seance);
CREATE INDEX IF NOT EXISTS idx_pres_etud_classe ON public.presences_etudiants(classe_id);

CREATE TABLE IF NOT EXISTS public.presences_enseignants (
    id TEXT PRIMARY KEY,
    enseignant_id TEXT NOT NULL,
    enseignant_nom TEXT NOT NULL,
    classe_id TEXT NOT NULL,
    classe_nom TEXT NOT NULL,
    matiere_id TEXT,
    matiere_nom TEXT,
    salle TEXT,
    date_cours DATE NOT NULL DEFAULT CURRENT_DATE,
    heure_debut TIME,
    heure_fin TIME,
    statut TEXT NOT NULL DEFAULT 'present',
    motif_absence TEXT,
    cahier_texte TEXT,
    fichier_emargement JSONB,
    enregistre_par TEXT DEFAULT 'DAC',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pres_ens_date ON public.presences_enseignants(date_cours);

-- ==============================================================================
-- 7. MESSENGER & COLLABORATION TEMPS RÉEL
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.conversations (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL DEFAULT 'direct',
    titre TEXT,
    description TEXT,
    avatar_url TEXT,
    couleur TEXT DEFAULT '#2563eb',
    created_by TEXT NOT NULL,
    dernier_message_texte TEXT,
    dernier_message_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    dernier_message_sender TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.conversation_participants (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    user_nom TEXT NOT NULL,
    user_role TEXT,
    user_avatar TEXT,
    statut_role TEXT NOT NULL DEFAULT 'membre',
    statut_invitation TEXT DEFAULT 'direct',
    invite_par TEXT,
    invite_par_nom TEXT,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_read_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    notifications_actives BOOLEAN DEFAULT true,
    UNIQUE(conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    sender_id TEXT NOT NULL,
    sender_nom TEXT NOT NULL,
    sender_role TEXT,
    sender_avatar TEXT,
    type_message TEXT NOT NULL DEFAULT 'text',
    contenu TEXT,
    fichier_url TEXT,
    fichier_nom TEXT,
    fichier_taille INTEGER,
    fichier_type TEXT,
    lu_par JSONB DEFAULT '[]'::jsonb,
    statut TEXT DEFAULT 'envoye',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conv ON public.messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_date ON public.messages(created_at);

CREATE TABLE IF NOT EXISTS public.user_presences (
    user_id TEXT PRIMARY KEY,
    nom_complet TEXT NOT NULL,
    role TEXT,
    en_ligne BOOLEAN DEFAULT false,
    derniere_connexion TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    statut_perso TEXT
);

CREATE TABLE IF NOT EXISTS public.notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'system',
    titre TEXT NOT NULL,
    description TEXT,
    conversation_id TEXT,
    auteur_nom TEXT,
    auteur_role TEXT,
    lien_tab TEXT,
    lu BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==============================================================================
-- 8. GOUVERNANCE, CIRCULAIRES & VERROUILLAGES (DG & DIRECTION)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.circulaires (
    id TEXT PRIMARY KEY,
    titre TEXT NOT NULL,
    contenu TEXT NOT NULL,
    priorite TEXT NOT NULL DEFAULT 'Normale',
    cible TEXT NOT NULL DEFAULT 'Tous',
    date_publication TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    publie_par TEXT DEFAULT 'Direction Générale',
    actif BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.system_locks (
    id TEXT PRIMARY KEY,
    cle TEXT UNIQUE NOT NULL,
    nom TEXT NOT NULL,
    description TEXT,
    est_verrouille BOOLEAN DEFAULT false,
    verrouille_par TEXT,
    date_modification TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id TEXT PRIMARY KEY,
    date_action TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    acteur_nom TEXT NOT NULL,
    acteur_role TEXT NOT NULL,
    action TEXT NOT NULL,
    module TEXT NOT NULL,
    details TEXT,
    niveau TEXT DEFAULT 'INFO'
);

-- Initialisation des verrous système par défaut
INSERT INTO public.system_locks (id, cle, nom, description, est_verrouille)
VALUES
('lock_inscriptions', 'inscriptions', 'Inscriptions & Admissions', 'Autorise ou suspend les nouvelles inscriptions d''étudiants', false),
('lock_saisie_notes', 'saisie_notes', 'Saisie des Notes Pédagogiques', 'Autorise ou verrouille la saisie des notes par le corps professoral et le DAC', false),
('lock_deliberations', 'deliberations', 'Publication des Délibérations', 'Bloque la consultation publique des résultats académiques', false),
('lock_paiements', 'paiements', 'Encaissements Comptabilité', 'Verrouillage temporaire de sécurité de la caisse', false)
ON CONFLICT (cle) DO NOTHING;

-- ==============================================================================
-- 9. ACTIVATION DES RLS (POLITIQUES D'ACCÈS OUVERTES AUX APPS)
-- ==============================================================================
DO $$ 
DECLARE
    tbl text;
BEGIN
    FOR tbl IN 
        SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('DROP POLICY IF EXISTS "Allow All For App" ON public.%I;', tbl);
        EXECUTE format('CREATE POLICY "Allow All For App" ON public.%I FOR ALL USING (true) WITH CHECK (true);', tbl);
    END LOOP;
END $$;

-- ==============================================================================
-- 10. REALTIME SUPABASE (SYNCHRONISATION EN TEMPS RÉEL)
-- ==============================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.etudiants;
ALTER PUBLICATION supabase_realtime ADD TABLE public.paiements;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.presences_etudiants;
ALTER PUBLICATION supabase_realtime ADD TABLE public.presences_enseignants;
ALTER PUBLICATION supabase_realtime ADD TABLE public.pointages_acces_personnel;
ALTER PUBLICATION supabase_realtime ADD TABLE public.rapports_journaliers_personnel;
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_presences;
ALTER PUBLICATION supabase_realtime ADD TABLE public.circulaires;
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_locks;

-- ==============================================================================
-- 11. DONNÉES INITIALES DU CAMPUS : SALLES PAR DÉFAUT
-- ==============================================================================
INSERT INTO public.salles (id, nom, code, capacite, type_salle, batiment, etage, equipements, statut, description)
VALUES 
('sal_amphi_a', 'Amphi A', 'AMP-A', 150, 'amphi', 'Bâtiment Principal', 'RDC', '["Sonorisation complète", "Vidéoprojecteur HD", "Climatisation"]'::jsonb, 'disponible', 'Grand amphithéâtre pour cours magistraux et conférences'),
('sal_amphi_b', 'Amphi B', 'AMP-B', 100, 'amphi', 'Bâtiment Principal', '1er Étage', '["Vidéoprojecteur", "Climatisation"]'::jsonb, 'disponible', 'Amphithéâtre pour promotions intermédiaires'),
('sal_labo_info1', 'Labo Info 1', 'LAB-01', 40, 'labo_info', 'Bâtiment Informatique', '1er Étage', '["40 Postes PC", "Fibre Optique", "Vidéoprojecteur"]'::jsonb, 'disponible', 'Laboratoire dédié aux TP développement web et logiciel'),
('sal_labo_info2', 'Labo Info 2', 'LAB-02', 35, 'labo_info', 'Bâtiment Informatique', '1er Étage', '["35 Postes PC", "SGBD", "Vidéoprojecteur"]'::jsonb, 'disponible', 'Laboratoire base de données et réseaux'),
('sal_101', 'Salle 101', 'S-101', 50, 'classe', 'Bâtiment A', '1er Étage', '["Tableau blanc", "Climatisation"]'::jsonb, 'disponible', 'Grande salle de cours magistraux'),
('sal_102', 'Salle 102', 'S-102', 45, 'classe', 'Bâtiment A', '1er Étage', '["Tableau blanc", "Climatisation"]'::jsonb, 'disponible', 'Salle de travaux dirigés'),
('sal_103', 'Salle 103', 'S-103', 45, 'classe', 'Bâtiment A', '1er Étage', '["Tableau blanc", "Climatisation"]'::jsonb, 'disponible', 'Salle de cours de gestion et finance')
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- FIN DU SCRIPT : VOTRE NOUVELLE BASE DE DONNÉES DE SITE EST 100% OPÉRATIONNELLE !
-- ==============================================================================
