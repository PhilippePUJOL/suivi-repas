# Chantiers pour terminer le MVP — consignes communes et découpage

Document de coordination (pas une source de vérité fonctionnelle : les specs `docs/00` à `04` font référence). Un chantier = un fil de travail. **Lire d'abord `CLAUDE.md`, ce document, puis les passages de specs cités par votre chantier.** Répondre en français, rapports courts.

## 1. Règles communes (tous les chantiers)

**Specs et décisions**
- Respecter `docs/00` à `04` et le vocabulaire du `00` (prise alimentaire, aliment…). Ne jamais modifier une règle (`RG-*`, `CA-*`, `F-*`) : si une règle est inadaptée ou contradictoire, le signaler dans le rapport final (ne pas la changer). Lorsqu'une spec est muette, choisir l'option la plus simple et conforme à l'esprit des specs, et la **lister dans le rapport**.
- Compléter `docs/03` (écrans, états) et `docs/04` (tables, fonctions) **uniquement pour décrire ce que vous implémentez**, par de petites modifications ciblées (outil Edit, chaîne exacte). Ne jamais réécrire un document en entier : d'autres chantiers l'éditent en même temps.

**Contraintes du poste (Philippe)**
- **Rien sur le disque C.** Avant tout `node`/`npm`/tests : `export TEMP="D:/Utilisateurs/Ophélie/Documents/VS Code/_outils-dev/tmp" TMP="D:/Utilisateurs/Ophélie/Documents/VS Code/_outils-dev/tmp"`. Aucune installation de dépendance (pas de `npm install`).
- Dossier de travail : `D:\Utilisateurs\Ophélie\Documents\VS Code\suivi-repas` (dossier **partagé** avec les autres chantiers, même copie de travail, pas de branche séparée).

**Propriété des fichiers (éviter les conflits)**
- Chaque chantier ne modifie **que ses fichiers** (listés au §3). Créer de nouveaux fichiers est libre dans son périmètre.
- **Interdit de modifier** : `apps/mobile/app.js`, `ui.js`, `dom.js`, `navigation.js`, `app.css`, `index.html`, `sw.js`, `package.json`, `design-system/`, `.github/`, `supabase/config.toml`, les migrations existantes, `shared/utils/grandeurs.js`, `calcul-nutritionnel.js`, `statut-aliment.js`, `format-aliments.js`, `fenetre-temporelle.js`. Si un changement y est nécessaire, créez vos propres fichiers (ex. `apps/mobile/ui-<chantier>.js`) ou signalez-le dans le rapport.
- Styles : uniquement dans votre feuille `apps/mobile/css/<écran>.css` (déjà liée dans `index.html`). Réutiliser les classes de `design-system/components/composants.css` (`bouton`, `saisie`, `champ`, `puces`, `segmente`, `carte`, `pile`, `ligne`, `badge`, `bandeau-erreur`, `feuille`…).
- Routage : les sous-écrans passent par les paramètres de l'écran (`#/referentiel/recettes`, `#/configuration/cibles`…), gérés dans le fichier d'écran de votre chantier. Pas de nouvelle route dans `app.js`.

**Code**
- JavaScript vanilla, modules ES, aucune dépendance. DOM construit avec `el()` de `dom.js` (jamais `innerHTML` avec des données). Fonctions pures dans `shared/utils/` (testées), accès Supabase dans `shared/services/` (utiliser `appeler()` de `erreurs.js`, filtrer par `mandant_id`, messages en français, jamais de fausse réussite). Voir les écrans existants (`saisie-prise-alimentaire`, `referentiel`, `fiche-aliment.js`) pour le style.
- Mobile-first, cibles tactiles ≥ 44 px, libellés accessibles (`aria-label`), texte français, séparateur décimal virgule.

**Base de données**
- Toute évolution de schéma = **nouvelle migration** dans `supabase/migrations/`, avec **votre plage de numéros réservée** (§3). Jamais de modification d'une migration existante. Droits explicites : `grant … to authenticated` (voir `20261126001100_privileges.sql`) ; RLS activée avec politiques `user_id = auth.uid()` + `est_habilite_mandant(mandant_id)` pour toute nouvelle table ; fonctions RPC `security invoker` sur le modèle de `enregistrer_prise_alimentaire` et `importer_aliments`.
- **Ne jamais exécuter `supabase db push`** ni aucune commande sur le projet Supabase réel : la coordination applique les migrations. Vérifier vos migrations avec PGlite (`tests/sql/base-locale.js`, voir `tests/sql/schema.test.js` pour le style).

**Tests et vérification**
- Tests : `node --test "tests/unit/*.test.js" "tests/sql/*.test.js"` (les globs entre guillemets sont obligatoires). Chaque règle métier nouvelle a ses tests unitaires ; chaque migration a son test PGlite. En cas d'échec dans des fichiers qui ne sont pas les vôtres (autre chantier en cours), les ignorer et le signaler.
- Vérification dans le navigateur (facultative mais recommandée) : serveur `python scripts/serveur-dev.py <port>` en arrière-plan (ports : A1 8101, A2 8102, B 8103, C1 8104, C2 8105, E 8106) ; outils `mcp__Claude_Browser__*` dans **votre propre onglet** (`tabs_create`, puis `tabId` explicite à chaque appel) car le panneau est partagé ; émulation mobile puis retour `desktop` à la fin. Client Supabase simulé : copier `tests/navigateur/simulation.html` vers `tests/navigateur/simulation-<chantier>.html` et étendre les données/appels simulés dans **votre propre fichier** `tests/navigateur/simule-<chantier>.js` (ne pas modifier `client-simule.js`, il est partagé).
- Arrêter vos serveurs de test à la fin.

**Git**
- **Valider (commit) vos fichiers à la fin** avec des chemins explicites : `git add <vos chemins> && git commit -m "…" -- <vos chemins>` (message en français ; terminer par la ligne `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`). Ne pas utiliser `git add -A` ni `git commit -a`. En cas de verrou d'index (`index.lock`), réessayer après quelques secondes. **Ne pas pousser** (`git push`) : la coordination pousse et déploie.

**Rapport final (≤ 25 lignes)** : fichiers créés/modifiés, migrations (noms), tests ajoutés et résultat, choix faits là où la spec était muette, écarts ou règles à faire évoluer (non appliqués), ce qui reste à faire.

## 2. Ordre et dépendances

- **Phase 1 (en parallèle, indépendants)** : A1, A2, B, C1.
- **Phase 2 (après B et C1 terminés)** : C2 (saisie des recettes et plats préparés, portions en %, parts et grammes).
- **Phase 3 (après toute la phase 2)** : E (finitions et recette de test).
- La coordination (fil principal) pousse, applique les migrations Supabase dans l'ordre des numéros, incrémente `VERSION` du service worker et déploie après chaque phase.

## 3. Chantiers

### A1 — Configuration : types de prise alimentaire, bases courantes, cibles nutritionnelles, poids de référence
- **Specs** : `02` RG-TMP-02 à 07, RG-REF-06, RG-CIB-01 à 07, F-CFG-01, F-CFG-02, F-CFG-04, CA-12, CA-16 ; `03` §5.6 (5.6.1 à 5.6.3), §4.2, §4.6 ; `04` §3.2, §3.6, §3.7.
- **Fichiers propres** : `apps/mobile/screens/configuration/*` (le fichier d'écran existant `configuration.screen.js` garde la section Compte et mandant ; ajouter des sections/sous-écrans `#/configuration/types`, `/bases`, `/cibles`), `apps/mobile/css/configuration.css`, `shared/services/configuration.service.js`, nouveaux fichiers `shared/utils/types-prise.js` (si utile), `tests/unit/config-*.test.js`, `tests/sql/config-*.test.js`, `tests/navigateur/*-a1.*`.
- **À livrer** : (1) types de prise : création, modification (libellé, icône, fenêtre, vérification début ≠ fin), archivage, restauration (priorité la plus basse), suppression des non référencés, désignation du type par défaut, **réordonnancement des priorités** (l'index unique partiel sur `priorite` impose une RPC ou une séquence d'écritures sûres : migration + RPC `security invoker`, atomique) ; (2) bases courantes : choix d'aliments actifs + grammage par défaut (`est_base_courante`, `grammage_base_defaut`) ; (3) cibles : formulaire par grandeur (valeur ou plage, base absolue / par kg / % de l'énergie, contraintes de `04` §3.7, refus de l'IG), bouton « Rétablir les cibles de départ » (RPC `retablir_cibles_de_depart` existe), historique du poids de référence avec date d'effet (rétroactif jusqu'à la date d'effet suivante, RG-CIB-06) ; (4) navigation claire entre les sections de l'écran Configuration.
- **Migrations réservées** : `20261129010000` à `20261129019999`.

### A2 — Accueil complet : cibles, barres de grandeur, vues Jour / Semaine / 7 jours
- **Specs** : `02` RG-CIB-02 à 04, RG-CIB-06, F-DASH-01 à 04, CA-06, CA-16, CA-18 ; `03` §4.8, §5.2 (5.2.1 à 5.2.3), §4.1 ; `04` §3.7 (calcul), §6.1.
- **Fichiers propres** : `apps/mobile/screens/accueil/*`, `apps/mobile/css/accueil.css`, `apps/mobile/ui-barres.js` (barre de grandeur réutilisable), `shared/utils/cible-nutritionnelle.js` (fonction pure : cible effective d'une journée selon la base et le poids applicable à la date, positionnement sous / dans / au-dessus, écart à la borne la plus proche, moyenne journalière, jours avec prises), `shared/services/cible.service.js` (lecture seule des cibles et du poids de référence), `shared/services/agregat.service.js` (lecture des prises sur une période ; ne pas modifier `prise-alimentaire.service.js`), `tests/unit/cible-nutritionnelle.test.js`, `tests/navigateur/*-a2.*`.
- **À livrer** : barre de grandeur (valeur, segment « dont », cible en bande ou trait, repères, couleurs ambre, textes), carte Énergie, vue Jour détaillée avec messages « cible non calculable », répartition de l'énergie par type de prise (proposition du doc), vue Semaine (moyenne journalière, 7 jours, jours sans prise `—`), vue 7 jours (graphique d'écarts à la cible d'énergie ou barres d'énergie, moyenne et agrégat sous le graphique), indicateurs d'incomplétude qui mènent au journal à la bonne date, état vide. Les cibles et le poids sont **créés par A1** : tester avec des cibles de départ simulées et des cas `CA-16` (22,4 g de fibres → « sous la plage de 2,6 g » ; 75 kg × 1,6–2 g/kg = 120–150 g ; 2 000 kcal × 25–35 % de lipides = 55,6–77,8 g).
- **Migrations réservées** : `20261129020000` à `20261129029999` (aucune attendue).

### B — Saisie rapide : suggestions, bases courantes, copie à vide, duplication, journal
- **Specs** : `02` RG-SUG-01 à 03, RG-REF-06, RG-TMP-04, F-EDIT-01 à 05, F-JRN-01 à 03, CA-07, CA-08, CA-17 ; `03` §5.3, §5.4 (5.4.1 à 5.4.5), P-02, P-08, §4.4 ; `04` §3.5.
- **Fichiers propres** : `apps/mobile/screens/saisie-prise-alimentaire/*` (hors `formulaire-aliment.js` : fichier conservé tel quel sauf besoin local), `apps/mobile/screens/journal/*`, `apps/mobile/css/saisie.css`, `apps/mobile/css/journal.css`, `shared/utils/suggestions.js`, `shared/services/prise-alimentaire.service.js`, `tests/unit/suggestions.test.js`, `tests/sql/*-b.test.js`, `tests/navigateur/*-b.*`.
- **À livrer** : `suggestions.js` pur et testé (RG-SUG-01 : 2 dernières prises du même type, prise en cours exclue ; RG-SUG-02 : 3 derniers + 2 plus fréquents, 5 uniques, éléments archivés exclus, éléments déjà dans la prise exclus en temps réel ; RG-SUG-03 : 3 dernières + 2 plus fréquentes portions, bases courantes sans historique : grammage par défaut en premier) ; requêtes d'historique par type dans le service ; dans la saisie : bloc « Reprendre une prise récente » (copie en un tap, éléments archivés ou supprimés ignorés avec notification), carrousel de suggestions, rangée « Bases » (ajout direct pour un aliment à état unique, feuille d'élément pour un aliment cuisinable), puces de portions suggérées dans la ligne et la feuille d'élément ; **duplication** depuis le journal (`#/saisie-prise-alimentaire/dupliquer/<id>`, type présélectionné selon l'heure choisie, RG-TMP-04) ; journal : détail d'une ligne (valeurs complètes, IG, « Compléter l'aliment »), notification « Annuler » 4 s après suppression si réalisable sans fausse réussite. **Les éléments de type RECETTE / PLAT_PREPARE** : écrire la logique générique (suggestions, copie, affichage) mais n'activer que `ALIMENT` via une constante `TYPES_ELEMENT_SUPPORTES` (C2 ajoutera les deux autres) ; la copie d'une prise contenant des recettes doit conserver ces lignes telles quelles.
- **Migrations réservées** : `20261129030000` à `20261129039999` (aucune attendue).

### C1 — Référentiel : recettes et plats préparés
- **Specs** : `02` RG-REC-01 à 04, RG-CAL-02, RG-CAL-05, RG-SUP-01 à 04, F-CAT-02, F-CAT-03, CA-09, CA-11, CA-15 ; `03` §5.5 (5.5.1, 5.5.3, 5.5.4), §4.5, §4.6 ; `04` §3.4, §3.6.
- **Fichiers propres** : `apps/mobile/screens/referentiel/*` (dont `referentiel.screen.js` : ajouter les onglets **Aliments / Recettes / Plats préparés** de `03` §5.5.1 en conservant intact le comportement de l'onglet Aliments, de la fiche aliment et de l'import/export), `apps/mobile/css/referentiel.css`, `shared/services/recette.service.js`, `shared/services/plat-prepare.service.js`, `tests/unit/recette-*.test.js`, `tests/sql/recettes-*.test.js`, `tests/navigateur/*-c1.*`.
- **À livrer** : fiche recette (composition d'aliments avec poids et état Cru/Cuit pour un aliment cuisinable, recherche d'aliments avec « Créer l'aliment » via `ouvrirFicheAliment` en lecture, poids total net facultatif, valeurs totales et aux 100 g si poids total, élément supprimé, badge Partiellement évalué, doublons non bloquants), fiche plat préparé (valeurs aux 100 g avec poids total obligatoire, ou pour le plat entier ; sans IG), listes avec recherche et filtres (archivés), archivage / suppression / restauration avec le dialogue `03` §4.6 et le décompte d'usage (prises, recettes), **enregistrement atomique d'une recette et de sa composition** (RPC `security invoker`, migration + test PGlite). Les calculs utilisent les fonctions existantes de `calcul-nutritionnel.js` (`valeursRecetteEntiere`, `valeursPlatEntier`).
- **Migrations réservées** : `20261129040000` à `20261129049999`.

### C2 — Saisie : recettes, plats préparés et sélecteur de portion (phase 2)
- **Specs** : `02` RG-REC-03, RG-CAL-02, RG-SUG-02/03 (éléments recette et plat), CA-11 ; `03` §4.4, §4.5, §5.4.2 ; `04` §3.5.
- **Fichiers propres** (après B et C1) : `apps/mobile/screens/saisie-prise-alimentaire/*`, `apps/mobile/css/saisie.css`, `shared/services/prise-alimentaire.service.js`, `shared/utils/suggestions.js` (activer `RECETTE` / `PLAT_PREPARE`), tests associés.
- **À livrer** : recherche unifiée (aliments, recettes, plats préparés actifs ; création à la volée d'aliments uniquement), sélecteur de portion (g seulement pour un aliment ; % et parts avec raccourcis 1/2, 1/3, 1/4 ; g pour recette ou plat **uniquement si le poids total est renseigné**), lignes recette / plat dans la saisie, le journal et les totaux (partiellement évalué), suggestions et copies des recettes et plats.
- **Migrations réservées** : `20261129050000` à `20261129059999`.

### E — Finitions et recette de test (phase 3)
- Écran « Connexion réseau requise » à l'ouverture (`03` §7), vérifications mobiles de `04` §6.1 (cibles tactiles ≥ 44 px, focus, libellés, `prefers-reduced-motion`), relecture croisée des critères `CA-01` à `CA-18` avec le code (tableau couvert / à compléter), cohérence des docs 00 à 04 (traçabilité `03` §9), scénarios de test manuel à dérouler par Philippe, sauvegarde manuelle et pause du projet gratuit (`04` §1.2) documentées.
- **Migrations réservées** : `20261129060000` à `20261129069999`.
