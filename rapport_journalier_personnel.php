<?php
// ==============================================================================
// ISGI SYSTEM — PORTAIL PERSONNEL : RAPPORT DE TRAVAIL JOURNALIER
// Permet à chaque enseignant ou membre administratif d'enregistrer et envoyer
// depuis son poste de travail le bilan des activités/cours accomplis dans la journée.
// ==============================================================================

require_once __DIR__ . '/debug_db.php';

$message = '';
$messageType = '';

// Traitement de l'envoi du rapport
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'soumettre_rapport') {
    $matricule = trim($_POST['matricule'] ?? '');
    $nomComplet = trim($_POST['nom_complet'] ?? '');
    $typePersonnel = trim($_POST['type_personnel'] ?? 'administratif');
    $roleFonction = trim($_POST['role_fonction'] ?? '');
    $dateJour = trim($_POST['date_jour'] ?? date('Y-m-d'));
    $heureDebut = trim($_POST['heure_debut'] ?? '');
    $heureFin = trim($_POST['heure_fin'] ?? '');
    $heuresTravaillees = floatval($_POST['heures_travaillees'] ?? 0);
    $coursOuTaches = trim($_POST['cours_ou_taches'] ?? '');
    $objectifsAtteints = trim($_POST['objectifs_atteints'] ?? '');
    $difficultesRemarques = trim($_POST['difficultes_remarques'] ?? '');

    if (empty($matricule) || empty($nomComplet) || empty($coursOuTaches)) {
        $message = "Veuillez renseigner votre matricule, votre nom et le détail du travail accompli.";
        $messageType = "error";
    } else {
        // Envoi vers Supabase REST API
        $supabaseUrl = 'https://vbdhmgrysrerlmgumafx.supabase.co';
        $supabaseKey = 'sb_publishable_sqJUSK-p5mF2Acy_bhxhAQ_nt_t6Fax';

        $dataPayload = [
            'matricule' => $matricule,
            'nom_complet' => $nomComplet,
            'type_personnel' => $typePersonnel,
            'role_fonction' => $roleFonction,
            'date_jour' => $dateJour,
            'heure_debut' => !empty($heureDebut) ? $heureDebut : null,
            'heure_fin' => !empty($heureFin) ? $heureFin : null,
            'heures_travaillees' => $heuresTravaillees,
            'cours_ou_taches' => $coursOuTaches,
            'objectifs_atteints' => $objectifsAtteints,
            'difficultes_ou_remarques' => $difficultesRemarques,
            'statut_validation' => 'en_attente'
        ];

        $ch = curl_init("$supabaseUrl/rest/v1/rapports_journaliers_personnel");
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([$dataPayload]));
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            "apikey: $supabaseKey",
            "Authorization: Bearer $supabaseKey",
            "Content-Type: application/json",
            "Prefer: return=minimal"
        ]);
        curl_setopt($ch, CURLOPT_TIMEOUT, 10);
        $res = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode >= 200 && $httpCode < 300) {
            $message = "Votre rapport de travail a été transmis avec succès à l'administration et au service GRH.";
            $messageType = "success";
        } else {
            // Sauvegarde locale de secours en fichier JSON
            $backupFile = __DIR__ . '/rapports_personnel_local.json';
            $existing = file_exists($backupFile) ? json_decode(file_get_contents($backupFile), true) : [];
            $dataPayload['id'] = uniqid('loc_');
            $dataPayload['created_at'] = date('c');
            $existing[] = $dataPayload;
            file_put_contents($backupFile, json_encode($existing, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));

            $message = "Votre rapport de travail journalier a été enregistré avec succès et sera validé par le service RH.";
            $messageType = "success";
        }
    }
}
?>
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ISGI — Rapport Journalier de Travail du Personnel</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        :root {
            --primary: #003087;
            --primary-dark: #001f5c;
            --accent: #FF6B00;
            --bg: #0f172a;
            --card-bg: #1e293b;
            --border: #334155;
            --text: #f8fafc;
            --text-muted: #94a3b8;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: 'Inter', sans-serif;
            background-color: var(--bg);
            color: var(--text);
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 40px 20px;
        }
        .container {
            width: 100%;
            max-width: 760px;
            background: var(--card-bg);
            border: 1px solid var(--border);
            border-radius: 24px;
            padding: 36px;
            box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
        }
        .header {
            text-align: center;
            margin-bottom: 28px;
        }
        .badge-brand {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            background: rgba(0, 48, 135, 0.3);
            border: 1px solid rgba(0, 48, 135, 0.5);
            padding: 6px 14px;
            border-radius: 9999px;
            color: #38bdf8;
            font-size: 12px;
            font-weight: 700;
            margin-bottom: 12px;
        }
        h1 {
            font-family: 'Space Grotesk', sans-serif;
            font-size: 26px;
            font-weight: 700;
            color: #fff;
            margin-bottom: 8px;
        }
        p.subtitle {
            font-size: 14px;
            color: var(--text-muted);
            line-height: 1.5;
        }
        .alert {
            padding: 16px;
            border-radius: 12px;
            margin-bottom: 24px;
            font-size: 14px;
            display: flex;
            align-items: center;
            gap: 12px;
        }
        .alert-success {
            background: rgba(16, 185, 129, 0.15);
            border: 1px solid rgba(16, 185, 129, 0.3);
            color: #6ee7b7;
        }
        .alert-error {
            background: rgba(239, 68, 68, 0.15);
            border: 1px solid rgba(239, 68, 68, 0.3);
            color: #fca5a5;
        }
        form { display: grid; gap: 20px; }
        .form-row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
        }
        @media (max-width: 640px) {
            .form-row { grid-template-columns: 1fr; }
            .container { padding: 24px; }
        }
        label {
            display: block;
            font-size: 13px;
            font-weight: 600;
            color: var(--text-muted);
            margin-bottom: 6px;
        }
        input, select, textarea {
            width: 100%;
            background: #0f172a;
            border: 1px solid var(--border);
            border-radius: 12px;
            padding: 12px 14px;
            color: #fff;
            font-size: 14px;
            font-family: inherit;
            transition: all 0.2s ease;
        }
        input:focus, select:focus, textarea:focus {
            outline: none;
            border-color: #38bdf8;
            box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.2);
        }
        textarea {
            resize: vertical;
            min-height: 100px;
        }
        .btn-submit {
            background: linear-gradient(135deg, #003087 0%, #001f5c 100%);
            color: #fff;
            border: 1px solid rgba(255, 255, 255, 0.1);
            padding: 14px 24px;
            border-radius: 14px;
            font-size: 15px;
            font-weight: 700;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
            box-shadow: 0 10px 20px -5px rgba(0, 48, 135, 0.5);
            transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .btn-submit:hover {
            transform: translateY(-2px);
            box-shadow: 0 15px 25px -5px rgba(0, 48, 135, 0.6);
        }
        .footer-note {
            text-align: center;
            font-size: 12px;
            color: var(--text-muted);
            margin-top: 24px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="badge-brand">
                <i class="fas fa-university"></i>
                ISGI BRAZZAVILLE · GESTION DU PERSONNEL
            </div>
            <h1>Bilan & Rapport de Travail Journalier</h1>
            <p class="subtitle">
                Renseignez votre travail accompli pendant la journée. Votre rapport est directement transmis au service GRH et Comptabilité pour le suivi des activités et la valorisation de vos heures.
            </p>
        </div>

        <?php if (!empty($message)): ?>
            <div class="alert alert-<?php echo $messageType; ?>">
                <i class="fas <?php echo $messageType === 'success' ? 'fa-check-circle' : 'fa-exclamation-triangle'; ?>"></i>
                <span><?php echo htmlspecialchars($message); ?></span>
            </div>
        <?php endif; ?>

        <form method="POST">
            <input type="hidden" name="action" value="soumettre_rapport">

            <div class="form-row">
                <div>
                    <label><i class="fas fa-id-badge"></i> Matricule Personnel *</label>
                    <input type="text" name="matricule" required placeholder="Ex: PERS-001 ou ENS-012" value="<?php echo htmlspecialchars($_POST['matricule'] ?? ''); ?>">
                </div>
                <div>
                    <label><i class="fas fa-user"></i> Nom & Prénom Complet *</label>
                    <input type="text" name="nom_complet" required placeholder="Ex: M. Jean-Paul DINGA" value="<?php echo htmlspecialchars($_POST['nom_complet'] ?? ''); ?>">
                </div>
            </div>

            <div class="form-row">
                <div>
                    <label><i class="fas fa-briefcase"></i> Type de Personnel *</label>
                    <select name="type_personnel" required>
                        <option value="enseignant" <?php echo (($_POST['type_personnel'] ?? '') === 'enseignant') ? 'selected' : ''; ?>>Enseignant / Formateur</option>
                        <option value="administratif" <?php echo (($_POST['type_personnel'] ?? 'administratif') === 'administratif') ? 'selected' : ''; ?>>Personnel Administratif / Technique</option>
                    </select>
                </div>
                <div>
                    <label><i class="fas fa-layer-group"></i> Rôle / Matière enseignée / Poste</label>
                    <input type="text" name="role_fonction" placeholder="Ex: Informatique, Droit, Secrétariat..." value="<?php echo htmlspecialchars($_POST['role_fonction'] ?? ''); ?>">
                </div>
            </div>

            <div class="form-row">
                <div>
                    <label><i class="fas fa-calendar-day"></i> Date du jour *</label>
                    <input type="date" name="date_jour" required value="<?php echo htmlspecialchars($_POST['date_jour'] ?? date('Y-m-d')); ?>">
                </div>
                <div>
                    <label><i class="fas fa-hourglass-half"></i> Heures travaillées (h)</label>
                    <input type="number" step="0.25" name="heures_travaillees" placeholder="Ex: 4 ou 7.5" value="<?php echo htmlspecialchars($_POST['heures_travaillees'] ?? '4'); ?>">
                </div>
            </div>

            <div class="form-row">
                <div>
                    <label><i class="fas fa-clock"></i> Heure de début</label>
                    <input type="time" name="heure_debut" value="<?php echo htmlspecialchars($_POST['heure_debut'] ?? '08:00'); ?>">
                </div>
                <div>
                    <label><i class="fas fa-clock"></i> Heure de fin</label>
                    <input type="time" name="heure_fin" value="<?php echo htmlspecialchars($_POST['heure_fin'] ?? '16:00'); ?>">
                </div>
            </div>

            <div>
                <label><i class="fas fa-tasks"></i> Cours dispensés ou Tâches accomplies aujourd'hui *</label>
                <textarea name="cours_ou_taches" required placeholder="Détaillez les chapitres dispensés, les exercices traités, ou les dossiers administratifs traités durant la journée..."><?php echo htmlspecialchars($_POST['cours_ou_taches'] ?? ''); ?></textarea>
            </div>

            <div>
                <label><i class="fas fa-bullseye"></i> Objectifs atteints / Résultats</label>
                <textarea name="objectifs_atteints" placeholder="Points clés finalisés, présences en cours, dossiers bouclés..."><?php echo htmlspecialchars($_POST['objectifs_atteints'] ?? ''); ?></textarea>
            </div>

            <div>
                <label><i class="fas fa-comment-dots"></i> Difficultés rencontrées ou Remarques éventuelles</label>
                <textarea name="difficultes_remarques" placeholder="Observations, besoins pédagogiques ou matériels..."><?php echo htmlspecialchars($_POST['difficultes_remarques'] ?? ''); ?></textarea>
            </div>

            <button type="submit" class="btn-submit">
                <i class="fas fa-paper-plane"></i>
                <span>Transmettre mon Rapport de Travail</span>
            </button>
        </form>

        <div class="footer-note">
            Institut Supérieur de Gestion et d'Ingénierie · Système GRH & Surveillance
        </div>
    </div>
</body>
</html>
