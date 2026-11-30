import os
import shutil
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether, HRFlowable
from reportlab.pdfgen import canvas

# ----------------------------------------------------------------------
# 1. GÉNÉRATION DU DOCUMENT WORD (.DOCX)
# ----------------------------------------------------------------------
def create_word_contract(output_path):
    doc = Document()
    
    # Marges 2 cm
    for section in doc.sections:
        section.top_margin = Inches(0.8)
        section.bottom_margin = Inches(0.8)
        section.left_margin = Inches(0.8)
        section.right_margin = Inches(0.8)
        
        # En-tête Word
        header = section.header
        hp = header.paragraphs[0]
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hrun = hp.add_run("ISGI SYSTEM • CONTRAT DE CESSION DE LICENCE SAAS DÉFINITIVE")
        hrun.font.size = Pt(8.5)
        hrun.font.color.rgb = RGBColor(120, 120, 120)

    # Styles
    COLOR_PRIMARY = RGBColor(26, 54, 93)     # Navy #1a365d
    COLOR_SECONDARY = RGBColor(37, 99, 235)  # Blue #2563eb
    COLOR_DARK = RGBColor(30, 41, 59)        # Slate #1e293b
    
    # Titre Principal
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_title = p_title.add_run("CONTRAT DE CESSION DE LICENCE D'EXPLOITATION DÉFINITIVE ET DE FOURNITURE DE SOLUTION LOGICIELLE (SaaS)")
    r_title.bold = True
    r_title.font.size = Pt(15)
    r_title.font.color.rgb = COLOR_PRIMARY
    p_title.paragraph_format.space_after = Pt(4)

    # Références
    p_ref = doc.add_paragraph()
    p_ref.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_ref = p_ref.add_run("RÉFÉRENCE : CT-ISGI-2026-MRM01  |  DATE D'EFFET : 17 NOVEMBRE 2026  |  LIEU : BRAZZAVILLE")
    r_ref.font.size = Pt(9.5)
    r_ref.bold = True
    r_ref.font.color.rgb = COLOR_SECONDARY
    p_ref.paragraph_format.space_after = Pt(14)

    # Ligne de séparation
    p_line = doc.add_paragraph()
    p_line.paragraph_format.space_after = Pt(12)
    p_line_border = parse_xml(r'<w:pBdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:bottom w:val="single" w:sz="12" w:space="1" w:color="1A365D"/></w:pBdr>')
    p_line._p.get_or_add_pPr().append(p_line_border)

    def add_h1(text):
        h = doc.add_paragraph()
        h.paragraph_format.space_before = Pt(14)
        h.paragraph_format.space_after = Pt(6)
        r = h.add_run(text)
        r.bold = True
        r.font.size = Pt(12)
        r.font.color.rgb = COLOR_PRIMARY
        return h

    def add_h2(text):
        h = doc.add_paragraph()
        h.paragraph_format.space_before = Pt(8)
        h.paragraph_format.space_after = Pt(3)
        r = h.add_run(text)
        r.bold = True
        r.font.size = Pt(10.5)
        r.font.color.rgb = COLOR_SECONDARY
        return h

    def add_p(text, bold_prefix="", italic=False):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.15
        if bold_prefix:
            rb = p.add_run(bold_prefix)
            rb.bold = True
            rb.font.size = Pt(10)
            rb.font.color.rgb = COLOR_DARK
        r = p.add_run(text)
        r.italic = italic
        r.font.size = Pt(10)
        r.font.color.rgb = COLOR_DARK
        return p

    def add_bullet(bold_prefix, text):
        p = doc.add_paragraph(style='List Bullet')
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.15
        if bold_prefix:
            rb = p.add_run(bold_prefix)
            rb.bold = True
            rb.font.size = Pt(9.5)
            rb.font.color.rgb = COLOR_DARK
        r = p.add_run(text)
        r.font.size = Pt(9.5)
        r.font.color.rgb = COLOR_DARK
        return p

    # Identification des parties
    add_h1("ENTRE LES SOUSSIGNÉS :")
    add_p("Ingénieur Concepteur de Systèmes Informatiques et Développeur Logiciel, demeurant et exerçant à Brazzaville, République du Congo. Ci-après désigné « Le Vendeur » ou « L'Auteur-Concepteur », d'une part.", "1. LE CONCEPTEUR / ÉDITEUR (LE VENDEUR) : Monsieur MOUNDOU Roger Mathieu, ")
    add_p("Établissement d'Enseignement Supérieur Technique et Professionnel, dont le siège social est situé à Brazzaville (Poto-Poto), République du Congo, représenté par sa Direction Générale. Ci-après désigné « L'ISGI » ou « Le Client », d'autre part.", "2. L'ÉTABLISSEMENT CLIENT (L'ACQUÉREUR) : L'Institut Supérieur de Gestion et d'Ingénierie (ISGI), ")
    add_p("Les soussignés étant ci-après individuellement désignés une « Partie » et conjointement les « Parties ».", italic=True)

    # Préambule
    add_h1("PRÉAMBULE")
    add_p("Considérant que Monsieur MOUNDOU Roger Mathieu a conçu, développé, architecturé et compilé une suite logicielle intégrée complète dénommée « ISGI System », comprenant un écosystème d'applications de gestion de bureau, de portails web mobiles, d'outils de pointage biométrique/QR code, de gestion financière, académique et de communication interne multi-sites ;")
    add_p("Considérant que l'ISGI souhaite acquérir une licence d'exploitation définitive et exclusive pour l'usage interne de cette solution logicielle sur ses campus actuels et futurs ;")
    add_p("IL A ÉTÉ CONVENU ET ARRÊTÉ CE QUI SUIT :", bold_prefix="")

    # Articles
    add_h1("ARTICLE 1 — OBJET DU CONTRAT")
    add_p("Le présent contrat a pour objet :")
    add_bullet("1. Cession de licence SaaS définitive : ", "La cession d'une licence d'exploitation définitive d'utilisation du progiciel SaaS « ISGI System » et de son écosystème logiciel au profit exclusif de l'ISGI.")
    add_bullet("2. Délimitation du périmètre : ", "La délimitation expresse du périmètre applicatif livré, des droits d'utilisation concédés, de la période d'essai et de garantie d'ajustement.")
    add_bullet("3. Propriété intellectuelle : ", "La fixation irrévocable des conditions de maintenance, de transfert de responsabilité technique, et la protection absolue de la propriété intellectuelle et du code source appartenant au Vendeur.")

    add_h1("ARTICLE 2 — INVENTAIRE DÉTAILLÉ DU PACKAGE LOGICIEL LIVRÉ")
    add_p("Le package logiciel cédé par Monsieur MOUNDOU Roger Mathieu à l'ISGI comprend sept (7) applications de bureau Windows packagées, cinq (5) plateformes et interfaces web/mobiles, ainsi que l'infrastructure de base de données relationnelle cloud.")
    
    add_h2("2.1. Applications de Bureau Dédiées (7 Applications Windows / Electron)")
    add_bullet("1. ISGI Direction Générale (DG) : ", "Tableau de bord exécutif, supervision stratégique multi-campus (Brazzaville Poto-Poto, Pointe-Noire, etc.), contrôle financier consolidé (recouvrements, dépenses, ROI), supervision académique (présences profs/élèves, validation notes, délibérations), module de verrous administratifs, circulaires officielles et messagerie interne.")
    add_bullet("2. ISGI Direction des Affaires Académiques (DAC) : ", "Gestion du calendrier académique, emplois du temps hebdomadaires par classe et par filière, saisie et publication officielle des notes, suivi des présences et cahiers de texte enseignants, diffusion multi-profs des épreuves et sujets.")
    add_bullet("3. ISGI Secrétariat DAC : ", "Pointage manuel et suivi des présences cours par séance, gestion des dispenses et justificatifs d'absence, transmission en lot des modèles d'examens aux enseignants.")
    add_bullet("4. ISGI Comptabilité & Finances : ", "Encaissements des frais de scolarité avec reçus infalsifiables, livre de caisse, imputation des dépenses de fonctionnement, calculs réactifs de l'évolution réelle des inscriptions.")
    add_bullet("5. ISGI Gestionnaire Principal & Scolarité : ", "Inscriptions des étudiants, gestion des dossiers physiques, génération des attestations et certificats de scolarité, statistiques démographiques par filière et cycle.")
    add_bullet("6. ISGI Surveillant Général : ", "Pointage physique d'accès aux portes d'entrée via scan QR code, contrôle entrées/sorties du personnel et des professeurs, registre des retards et rapports journaliers de travail.")
    add_bullet("7. ISGI Informaticien (Service Informatique) : ", "Badge Studio (génération et impression des badges PVC étudiants et personnels), gestion des gabarits personnalisés, prise de photo par webcam et synchronisation mobile, vidéothèque pédagogique.")

    add_h2("2.2. Plateformes et Interfaces Web / Mobiles")
    add_bullet("1. Portail Web Étudiants & Tuteurs : ", "Espace en ligne accessible sur smartphone et PC : notes, bulletins, emplois du temps, assiduité, vidéos pédagogiques et messagerie avec l'administration.")
    add_bullet("2. Site Web Studio Photo Smartphone (mobile-photo) : ", "Interface web dédiée permettant la prise de photos d'identité des étudiants et personnels directement depuis un téléphone portable pour badge immédiat.")
    add_bullet("3. Site Web & Interface Mobile Surveillant : ", "Application mobile pour portiques de sécurité permettant de scanner les badges QR codes des élèves et professeurs à l'aide d'un smartphone.")
    add_bullet("4. Interface Web Direction Générale : ", "Portail de consultation mobile sécurisé pour le DG hors du campus.")
    add_bullet("5. Plateforme de Gestion des Utilisateurs & Authentification : ", "Annuaire centralisé des comptes, rôles, permissions et statuts de connexion pour l'ensemble du personnel, surveillants et étudiants.")
    add_bullet("6. Infrastructure Cloud Base de Données Multi-Sites (Supabase PostgreSQL) : ", "Architecture relationnelle cloud avec sécurité RLS, réplication Realtime, synchronisation hors-ligne Dexie et scripts d'initialisation en 1 clic pour nouveaux campus (init_nouveau_site.sql).")

    add_h1("ARTICLE 3 — MODALITÉS DE LA VENTE : PROGICIEL SaaS DÉFINITIF")
    add_p("3.1. L'ISGI acquiert le droit d'exploitation définitif de la solution progicielle sous forme de service applicatif (SaaS packagé).")
    add_p("3.2. Cette cession confère à l'ISGI le droit d'installer, déployer et faire fonctionner les applications fournies sur l'ensemble des postes informatiques, téléphones et serveurs de l'établissement sans limitation du nombre d'utilisateurs ni de postes.")

    add_h1("ARTICLE 4 — PROPRIÉTÉ INTELLECTUELLE ET PROTECTION ABSOLUE DU CODE SOURCE")
    add_p("4.1. Exclusion stricte du code source : Il est formellement et irrévocablement convenu que LE CODE SOURCE NE FAIT PAS PARTIE DE LA VENTE. L'ISGI achète le progiciel opérationnel compilé (fichiers exécutables, binaires packagés et interfaces web) et non le projet de programmation source.")
    add_p("4.2. L'ISGI s'interdit formellement et sous peine de poursuites :")
    add_bullet("• ", "D'exiger, réclamer ou contraindre la remise du code source original (fichiers .ts, .tsx, scripts sources, architecture de développement).")
    add_bullet("• ", "De tenter toute rétro-ingénierie, décompilation, désassemblage ou altération des exécutables fournis.")
    add_bullet("• ", "De revendre, sous-licencier, louer, céder ou transférer la solution logicielle à un tiers sans autorisation écrite de l'Auteur.")
    add_p("4.3. La propriété intellectuelle, morale, et les droits d'auteur sur la conception, l'architecture et les algorithmes de la solution ISGI System demeurent la propriété exclusive, inaliénable et perpétuelle de Monsieur MOUNDOU Roger Mathieu.")

    add_h1("ARTICLE 5 — PÉRIODE DE GARANTIE, D'ESSAI ET D'AJUSTEMENTS GRATUITS")
    add_p("5.1. Durée contractuelle : Une période de garantie, d'accompagnement et de rodage est accordée à l'ISGI du 17 Novembre 2026 au 17 Décembre 2026 inclus.")
    add_p("5.2. Prestations incluses gratuitement : Durant ce mois calendaire, le Vendeur assure gratuitement l'assistance technique au déploiement, la résolution des bugs mineurs constatés et les ajustements ergonomiques raisonnables demandés par l'ISGI.")

    add_h1("ARTICLE 6 — FIN DE GARANTIE ET DÉCHARGE TOTALE DE RESPONSABILITÉ")
    add_p("6.1. Date d'exonération : À compter du 18 Décembre 2026 à 00h00, la période de garantie prend fin de plein droit.")
    add_p("6.2. Décharge totale : Passée cette date, Monsieur MOUNDOU Roger Mathieu est totalement et irrévocablement libéré de toute obligation d'assistance gratuite, de surveillance et de responsabilité sur le fonctionnement des sites et des applications.")
    add_p("6.3. Prise en charge exclusive par l'ISGI : L'ISGI assume seule et sans recours :")
    add_bullet("• ", "L'hébergement des serveurs, des sites web et les abonnements aux bases de données cloud (Supabase, domaines, bande passante).")
    add_bullet("• ", "L'administration courante, les sauvegardes régulières des bases de données et la préservation de l'intégrité des informations.")
    add_bullet("• ", "Le maintien du matériel physique (PC, lecteurs code-barres, caméras, imprimantes à badges, infrastructure réseau local).")
    add_bullet("• ", "La sécurité interne et la confidentialité des accès des utilisateurs.")

    add_h1("ARTICLE 7 — CONDITIONS D'INTERVENTIONS ET DE MAINTENANCE POSTÉRIEURES")
    add_p("7.1. Interventions payantes sur devis : Après le 17 Décembre 2026, toute sollicitation du Vendeur par l'ISGI (dépannage, maintenance corrective, évolution logicielle, ajout de modules, assistance technique) fera obligatoirement l'objet d'un devis préalable et d'une rémunération spécifique (tarification horaire ou forfaitaire convenue).")
    add_p("7.2. Le Vendeur décline toute responsabilité pour toute interruption de service résultant du non-paiement par l'ISGI de ses fournisseurs d'hébergement ou de coupures du réseau Internet.")

    add_h1("ARTICLE 8 — LOI APPLICABLE ET JURIDICTION COMPÉTENTE")
    add_p("8.1. Le présent contrat est régi par le droit commercial en vigueur en République du Congo et par les Actes Uniformes de l'OHADA.")
    add_p("8.2. En cas de différend relatif à l'interprétation ou à l'exécution du présent contrat, les Parties s'engagent à privilégier une conciliation amiable.")
    add_p("8.3. À défaut de conciliation amiable dans un délai de trente (30) jours ouvrés, le litige sera tranché par les Tribunaux compétents de Brazzaville.")

    # Bloc signatures
    p_sign_intro = doc.add_paragraph()
    p_sign_intro.paragraph_format.space_before = Pt(16)
    p_sign_intro.paragraph_format.space_after = Pt(10)
    r_si = p_sign_intro.add_run("Fait à Brazzaville, le 17 Novembre 2026, en deux (2) exemplaires originaux de même valeur juridique.")
    r_si.bold = True
    r_si.font.size = Pt(10)

    # Table signatures
    table = doc.add_table(rows=1, cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False

    cell_left = table.cell(0, 0)
    cell_right = table.cell(0, 1)
    cell_left.width = Inches(3.3)
    cell_right.width = Inches(3.3)

    # Vendeur
    p_v = cell_left.paragraphs[0]
    p_v.paragraph_format.space_after = Pt(2)
    rv1 = p_v.add_run("POUR LE VENDEUR / CONCEPTEUR\n")
    rv1.bold = True
    rv1.font.size = Pt(10.5)
    rv1.font.color.rgb = COLOR_PRIMARY
    rv2 = p_v.add_run("Monsieur MOUNDOU Roger Mathieu\n")
    rv2.bold = True
    rv2.font.size = Pt(10)
    rv3 = p_v.add_run("Auteur & Concepteur Logiciel\n\n(Mention manuscrite « Lu et approuvé » et signature)\n\n\n\n__________________________________")
    rv3.font.size = Pt(9)
    rv3.italic = True

    # Acheteur
    p_c = cell_right.paragraphs[0]
    p_c.paragraph_format.space_after = Pt(2)
    rc1 = p_c.add_run("POUR L'ACQUÉREUR (ISGI)\n")
    rc1.bold = True
    rc1.font.size = Pt(10.5)
    rc1.font.color.rgb = COLOR_PRIMARY
    rc2 = p_c.add_run("La Direction Générale de l'ISGI\n")
    rc2.bold = True
    rc2.font.size = Pt(10)
    rc3 = p_c.add_run("Institut Supérieur de Gestion et d'Ingénierie\n\n(Mention manuscrite « Lu et approuvé », cachet et signature)\n\n\n\n__________________________________")
    rc3.font.size = Pt(9)
    rc3.italic = True

    # Bordures cellules invisibles
    for cell in (cell_left, cell_right):
        tcPr = cell._tc.get_or_add_tcPr()
        borders = parse_xml(r'''
            <w:tcBorders xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
                <w:top w:val="none"/>
                <w:left w:val="none"/>
                <w:bottom w:val="none"/>
                <w:right w:val="none"/>
            </w:tcBorders>
        ''')
        tcPr.append(borders)

    doc.save(output_path)
    print(f"Document Word généré avec succès : {output_path}")


# ----------------------------------------------------------------------
# 2. GÉNÉRATION DU DOCUMENT PDF AVEC REPORTLAB
# ----------------------------------------------------------------------
class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super(NumberedCanvas, self).__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super(NumberedCanvas, self).showPage()
        super(NumberedCanvas, self).save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica-Bold", 8)
        self.setFillColor(colors.HexColor("#718096"))
        
        # En-tête (sauf page 1 si on veut, mais ici on le met partout sobrement)
        self.drawString(45, 805, "ISGI SYSTEM • CONTRAT DE CESSION DE LICENCE LOGICIELLE SAAS DÉFINITIVE")
        self.drawRightString(550, 805, "RÉF : CT-ISGI-2026-MRM01")
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.75)
        self.line(45, 798, 550, 798)
        
        # Pied de page
        self.setStrokeColor(colors.HexColor("#E2E8F0"))
        self.setLineWidth(0.75)
        self.line(45, 42, 550, 42)
        
        self.setFont("Helvetica", 8)
        self.drawString(45, 30, "Vendeur : MOUNDOU Roger Mathieu  |  Acquéreur : ISGI (Brazzaville Poto-Poto)")
        self.drawRightString(550, 30, f"Page {self._pageNumber} sur {page_count}")
        self.restoreState()


def create_pdf_contract(output_path):
    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=45,
        rightMargin=45,
        topMargin=55,
        bottomMargin=55
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=13,
        leading=16,
        textColor=colors.HexColor('#1A365D'),
        alignment=1, # Centré
        spaceAfter=4
    )

    ref_style = ParagraphStyle(
        'DocRef',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor('#2563EB'),
        alignment=1,
        spaceAfter=10
    )

    h1_style = ParagraphStyle(
        'DocH1',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10.5,
        leading=13,
        textColor=colors.HexColor('#1A365D'),
        spaceBefore=10,
        spaceAfter=4,
        keepWithNext=True
    )

    h2_style = ParagraphStyle(
        'DocH2',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9.5,
        leading=12,
        textColor=colors.HexColor('#2563EB'),
        spaceBefore=6,
        spaceAfter=2,
        keepWithNext=True
    )

    body_style = ParagraphStyle(
        'DocBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=11.5,
        textColor=colors.HexColor('#1E293B'),
        spaceAfter=4
    )

    bullet_style = ParagraphStyle(
        'DocBullet',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor('#1E293B'),
        leftIndent=12,
        firstLineIndent=-8,
        spaceAfter=2.5
    )

    story = []

    story.append(Paragraph("CONTRAT DE CESSION DE LICENCE D'EXPLOITATION DÉFINITIVE ET DE FOURNITURE DE SOLUTION LOGICIELLE (SaaS)", title_style))
    story.append(Paragraph("RÉFÉRENCE : CT-ISGI-2026-MRM01  •  DATE D'EFFET : 17 NOVEMBRE 2026  •  LIEU : BRAZZAVILLE", ref_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#1A365D'), spaceBefore=2, spaceAfter=8))

    # Parties
    story.append(Paragraph("ENTRE LES SOUSSIGNÉS :", h1_style))
    story.append(Paragraph("<b>1. LE CONCEPTEUR / ÉDITEUR (LE VENDEUR) :</b> <b>Monsieur MOUNDOU Roger Mathieu</b>, Ingénieur Concepteur de Systèmes Informatiques et Développeur Logiciel, demeurant et exerçant à Brazzaville, République du Congo. Ci-après désigné <i>« Le Vendeur »</i> ou <i>« L’Auteur-Concepteur »</i>, d’une part.", body_style))
    story.append(Paragraph("<b>2. L'ÉTABLISSEMENT CLIENT (L'ACQUÉREUR) :</b> <b>L'Institut Supérieur de Gestion et d'Ingénierie (ISGI)</b>, Établissement d'Enseignement Supérieur Technique et Professionnel, dont le siège social est situé à Brazzaville (Poto-Poto), République du Congo, représenté par sa Direction Générale. Ci-après désigné <i>« L'ISGI »</i> ou <i>« Le Client »</i>, d’autre part.", body_style))
    story.append(Paragraph("<i>Les soussignés étant ci-après individuellement désignés une « Partie » et conjointement les « Parties ».</i>", body_style))

    # Préambule
    story.append(Paragraph("PRÉAMBULE", h1_style))
    story.append(Paragraph("Considérant que Monsieur MOUNDOU Roger Mathieu a conçu, développé, architecturé et compilé une suite logicielle intégrée complète dénommée <b>« ISGI System »</b>, comprenant un écosystème d'applications de gestion de bureau, de portails web mobiles, d'outils de pointage biométrique/QR code, de gestion financière, académique et de communication interne multi-sites ;", body_style))
    story.append(Paragraph("Considérant que l'ISGI souhaite acquérir une licence d'exploitation définitive et exclusive pour l'usage interne de cette solution logicielle sur ses campus actuels et futurs ;", body_style))
    story.append(Paragraph("<b>IL A ÉTÉ CONVENU ET ARRÊTÉ CE QUI SUIT :</b>", body_style))

    # Articles
    story.append(Paragraph("ARTICLE 1 — OBJET DU CONTRAT", h1_style))
    story.append(Paragraph("Le présent contrat a pour objet :", body_style))
    story.append(Paragraph("• <b>1. Cession de licence SaaS définitive :</b> La cession d'une licence d'exploitation définitive d'utilisation du progiciel SaaS « ISGI System » et de son écosystème logiciel au profit exclusif de l'ISGI.", bullet_style))
    story.append(Paragraph("• <b>2. Délimitation du périmètre :</b> La délimitation expresse du périmètre applicatif livré, des droits d'utilisation concédés, de la période d'essai et de garantie d'ajustement.", bullet_style))
    story.append(Paragraph("• <b>3. Propriété intellectuelle :</b> La fixation irrévocable des conditions de maintenance, de transfert de responsabilité technique, et la protection absolue de la propriété intellectuelle et du code source appartenant au Vendeur.", bullet_style))

    story.append(Paragraph("ARTICLE 2 — INVENTAIRE DÉTAILLÉ DU PACKAGE LOGICIEL LIVRÉ", h1_style))
    story.append(Paragraph("Le package logiciel cédé par Monsieur MOUNDOU Roger Mathieu à l'ISGI comprend <b>sept (7) applications de bureau Windows packagées</b>, <b>cinq (5) plateformes et interfaces web/mobiles</b>, ainsi que l'infrastructure de base de données relationnelle cloud.", body_style))

    story.append(Paragraph("2.1. Applications de Bureau Dédiées (7 Applications Windows / Electron)", h2_style))
    story.append(Paragraph("• <b>1. ISGI Direction Générale (DG) :</b> Tableau de bord exécutif, supervision stratégique multi-campus (Brazzaville Poto-Poto, Pointe-Noire, etc.), contrôle financier consolidé (recouvrements, dépenses, ROI), supervision académique (présences profs/élèves, validation notes, délibérations), module de verrous administratifs, circulaires officielles et messagerie interne.", bullet_style))
    story.append(Paragraph("• <b>2. ISGI Direction des Affaires Académiques (DAC) :</b> Gestion du calendrier académique, emplois du temps hebdomadaires par classe et par filière, saisie et publication officielle des notes, suivi des présences et cahiers de texte enseignants, diffusion multi-profs des épreuves et sujets.", bullet_style))
    story.append(Paragraph("• <b>3. ISGI Secrétariat DAC :</b> Pointage manuel et suivi des présences cours par séance, gestion des dispenses et justificatifs d'absence, transmission en lot des modèles d'examens aux enseignants.", bullet_style))
    story.append(Paragraph("• <b>4. ISGI Comptabilité & Finances :</b> Encaissements des frais de scolarité avec reçus infalsifiables, livre de caisse, imputation des dépenses de fonctionnement, calculs réactifs de l'évolution réelle des inscriptions.", bullet_style))
    story.append(Paragraph("• <b>5. ISGI Gestionnaire Principal & Scolarité :</b> Inscriptions des étudiants, gestion des dossiers physiques, génération des attestations et certificats de scolarité, statistiques démographiques par filière et cycle.", bullet_style))
    story.append(Paragraph("• <b>6. ISGI Surveillant Général :</b> Pointage physique d'accès aux portes d'entrée via scan QR code, contrôle entrées/sorties du personnel et des professeurs, registre des retards et rapports journaliers de travail.", bullet_style))
    story.append(Paragraph("• <b>7. ISGI Informaticien (Service Informatique) :</b> Badge Studio (génération et impression des badges PVC étudiants et personnels), gestion des gabarits personnalisés, prise de photo par webcam et synchronisation mobile, vidéothèque pédagogique.", bullet_style))

    story.append(Paragraph("2.2. Plateformes et Interfaces Web / Mobiles", h2_style))
    story.append(Paragraph("• <b>1. Portail Web Étudiants & Tuteurs :</b> Espace en ligne accessible sur smartphone et PC : notes, bulletins, emplois du temps, assiduité, vidéos pédagogiques et messagerie avec l'administration.", bullet_style))
    story.append(Paragraph("• <b>2. Site Web Studio Photo Smartphone (mobile-photo) :</b> Interface web dédiée permettant la prise de photos d'identité des étudiants et personnels directement depuis un téléphone portable pour badge immédiat.", bullet_style))
    story.append(Paragraph("• <b>3. Site Web & Interface Mobile Surveillant :</b> Application mobile pour portiques de sécurité permettant de scanner les badges QR codes des élèves et professeurs à l'aide d'un smartphone.", bullet_style))
    story.append(Paragraph("• <b>4. Interface Web Direction Générale :</b> Portail de consultation mobile sécurisé pour le DG hors du campus.", bullet_style))
    story.append(Paragraph("• <b>5. Plateforme de Gestion des Utilisateurs & Authentification :</b> Annuaire centralisé des comptes, rôles, permissions et statuts de connexion pour l'ensemble du personnel, surveillants et étudiants.", bullet_style))
    story.append(Paragraph("• <b>6. Infrastructure Cloud Base de Données Multi-Sites (Supabase PostgreSQL) :</b> Architecture relationnelle cloud avec sécurité RLS, réplication Realtime, synchronisation hors-ligne Dexie et scripts d'initialisation en 1 clic pour nouveaux campus (init_nouveau_site.sql).", bullet_style))

    story.append(Paragraph("ARTICLE 3 — MODALITÉS DE LA VENTE : PROGICIEL SaaS DÉFINITIF", h1_style))
    story.append(Paragraph("3.1. L'ISGI acquiert le droit d'exploitation définitif de la solution progicielle sous forme de service applicatif (SaaS packagé).", body_style))
    story.append(Paragraph("3.2. Cette cession confère à l'ISGI le droit d'installer, déployer et faire fonctionner les applications fournies sur l'ensemble des postes informatiques, téléphones et serveurs de l'établissement sans limitation du nombre d'utilisateurs ni de postes.", body_style))

    story.append(Paragraph("ARTICLE 4 — PROPRIÉTÉ INTELLECTUELLE ET PROTECTION DU CODE SOURCE", h1_style))
    story.append(Paragraph("<b>4.1. Exclusion stricte du code source :</b> Il est formellement et irrévocablement convenu que <b>LE CODE SOURCE NE FAIT PAS PARTIE DE LA VENTE</b>. L'ISGI achète le progiciel opérationnel compilé (fichiers exécutables, binaires packagés et interfaces web) et non le projet de programmation source.", body_style))
    story.append(Paragraph("<b>4.2. Interdictions formelles :</b> L'ISGI s'interdit formellement et sous peine de poursuites :", body_style))
    story.append(Paragraph("• D'exiger, réclamer ou contraindre la remise du code source original (fichiers .ts, .tsx, scripts sources, architecture de développement).", bullet_style))
    story.append(Paragraph("• De tenter toute rétro-ingénierie, décompilation, désassemblage ou altération des exécutables fournis.", bullet_style))
    story.append(Paragraph("• De revendre, sous-licencier, louer, céder ou transférer la solution logicielle à un tiers sans autorisation écrite de l'Auteur.", bullet_style))
    story.append(Paragraph("<b>4.3. Propriété inaliénable :</b> La propriété intellectuelle, morale, et les droits d'auteur sur la conception, l'architecture et les algorithmes de la solution ISGI System demeurent la propriété exclusive, inaliénable et perpétuelle de <b>Monsieur MOUNDOU Roger Mathieu</b>.", body_style))

    story.append(Paragraph("ARTICLE 5 — PÉRIODE DE GARANTIE, D'ESSAI ET D'AJUSTEMENTS GRATUITS", h1_style))
    story.append(Paragraph("<b>5.1. Durée contractuelle :</b> Une période de garantie, d'accompagnement et de rodage est accordée à l'ISGI <b>du 17 Novembre 2026 au 17 Décembre 2026 inclus</b>.", body_style))
    story.append(Paragraph("<b>5.2. Prestations incluses gratuitement :</b> Durant ce mois calendaire, le Vendeur assure gratuitement l'assistance technique au déploiement, la résolution des bugs mineurs constatés et les ajustements ergonomiques raisonnables demandés par l'ISGI.", body_style))

    story.append(Paragraph("ARTICLE 6 — FIN DE GARANTIE ET DÉCHARGE TOTALE DE RESPONSABILITÉ", h1_style))
    story.append(Paragraph("<b>6.1. Date d'exonération :</b> À compter du <b>18 Décembre 2026 à 00h00</b>, la période de garantie prend fin de plein droit.", body_style))
    story.append(Paragraph("<b>6.2. Décharge totale :</b> Passée cette date, Monsieur MOUNDOU Roger Mathieu est totalement et irrévocablement libéré de toute obligation d'assistance gratuite, de surveillance et de responsabilité sur le fonctionnement des sites et des applications.", body_style))
    story.append(Paragraph("<b>6.3. Prise en charge exclusive par l'ISGI :</b> L'ISGI assume seule et sans recours :", body_style))
    story.append(Paragraph("• L'hébergement des serveurs, des sites web et les abonnements aux bases de données cloud (Supabase, domaines, bande passante).", bullet_style))
    story.append(Paragraph("• L'administration courante, les sauvegardes régulières des bases de données et la préservation de l'intégrité des informations.", bullet_style))
    story.append(Paragraph("• Le maintien du matériel physique (PC, lecteurs code-barres, caméras, imprimantes à badges, infrastructure réseau local).", bullet_style))
    story.append(Paragraph("• La sécurité interne et la confidentialité des accès des utilisateurs.", bullet_style))

    story.append(Paragraph("ARTICLE 7 — CONDITIONS D'INTERVENTIONS ET DE MAINTENANCE POSTÉRIEURES", h1_style))
    story.append(Paragraph("<b>7.1. Interventions payantes sur devis :</b> Après le 17 Décembre 2026, toute sollicitation du Vendeur par l'ISGI (dépannage, maintenance corrective, évolution logicielle, ajout de modules, assistance technique) fera obligatoirement l'objet d'un <b>devis préalable et d'une rémunération spécifique</b> (tarification horaire ou forfaitaire convenue).", body_style))
    story.append(Paragraph("<b>7.2. Indépendance technique :</b> Le Vendeur décline toute responsabilité pour toute interruption de service résultant du non-paiement par l'ISGI de ses fournisseurs d'hébergement ou de coupures du réseau Internet.", body_style))

    story.append(Paragraph("ARTICLE 8 — LOI APPLICABLE ET JURIDICTION COMPÉTENTE", h1_style))
    story.append(Paragraph("8.1. Le présent contrat est régi par le droit commercial en vigueur en République du Congo et par les Actes Uniformes de l'OHADA.", body_style))
    story.append(Paragraph("8.2. En cas de différend relatif à l'exécution du contrat, les Parties s'engagent à privilégier une conciliation amiable sous 30 jours, à défaut de quoi compétence expresse est attribuée aux Tribunaux de Commerce de Brazzaville.", body_style))

    # Signatures
    story.append(Spacer(1, 10))
    story.append(Paragraph("<b>Fait à Brazzaville, le 17 Novembre 2026, en deux (2) exemplaires originaux de même valeur juridique.</b>", body_style))
    story.append(Spacer(1, 8))

    table_data = [
        [
            Paragraph("<b>POUR LE VENDEUR / CONCEPTEUR</b><br/><b>Monsieur MOUNDOU Roger Mathieu</b><br/><i>Auteur & Concepteur Logiciel</i><br/><br/><i>(Mention manuscrite « Lu et approuvé » et signature)</i><br/><br/><br/>______________________________________", body_style),
            Paragraph("<b>POUR L'ACQUÉREUR (ISGI)</b><br/><b>La Direction Générale de l'ISGI</b><br/><i>Institut Supérieur de Gestion et d'Ingénierie</i><br/><br/><i>(Mention manuscrite « Lu et approuvé », cachet et signature)</i><br/><br/><br/>______________________________________", body_style)
        ]
    ]

    sig_table = Table(table_data, colWidths=[250, 250])
    sig_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('LEFTPADDING', (0,0), (-1,-1), 4),
        ('RIGHTPADDING', (0,0), (-1,-1), 4),
    ]))

    story.append(KeepTogether([sig_table]))

    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"Document PDF généré avec succès : {output_path}")


if __name__ == "__main__":
    # 1. Chemins dans le projet
    docx_project = r"c:\wamp64\www\isgi_system\CONTRAT_CESSION_ISGI_SYSTEM.docx"
    pdf_project = r"c:\wamp64\www\isgi_system\CONTRAT_CESSION_ISGI_SYSTEM.pdf"
    
    # 2. Chemins dans Downloads pour un accès immédiat par l'utilisateur
    downloads_dir = r"C:\Users\pc\Downloads"
    docx_downloads = os.path.join(downloads_dir, "CONTRAT_CESSION_ISGI_SYSTEM.docx")
    pdf_downloads = os.path.join(downloads_dir, "CONTRAT_CESSION_ISGI_SYSTEM.pdf")

    create_word_contract(docx_project)
    create_pdf_contract(pdf_project)

    # Copie vers Downloads
    shutil.copy2(docx_project, docx_downloads)
    shutil.copy2(pdf_project, pdf_downloads)
    print("Copies créées dans C:\\Users\\pc\\Downloads avec succès !")
