# Recette du MVP — couverture des critères, scénarios de test et exploitation

Document de recette (pas une source de vérité fonctionnelle : les specs `docs/00` à `04` font référence). Établi par le chantier E le 29/11/2026 d'après le code livré par les phases 1 et 2.

## 1. Couverture des critères d'acceptation (CA-01 à CA-18)

**Auto** = test automatique (`node --test "tests/unit/*.test.js" "tests/sql/*.test.js"`, pgTAP dans la CI). **Manuel** = scénario du §2, à dérouler sur le Mandant `TEST`.

| CA | Sujet | Auto | Manuel | Statut |
| :--- | :--- | :--- | :--- | :--- |
| CA-01 | Isolation par Mandant, choix explicite, déconnexion | pgTAP (isolation `TEST` / `REAL`) | S1, S10 | Couvert (code `connexion`, `mandant.service`) ; à dérouler |
| CA-02 | Présélection par priorité | `fenetre-temporelle.test.js` | S3 | Couvert |
| CA-03 | Passage de minuit | `fenetre-temporelle.test.js` | S3 | Couvert |
| CA-04 | Aliment cuisinable, rendement, état | `calcul-nutritionnel.test.js`, `recette-referentiel.test.js` | S4 | Couvert |
| CA-05 | Statut Aliment non évalué | `calcul-nutritionnel.test.js`, `schema.test.js` | S5 | Couvert |
| CA-06 | Héritage et recalcul dynamique | `calcul-nutritionnel.test.js` | S5 | Couvert |
| CA-07 | Doublons et suggestions dynamiques | `suggestions.test.js` | S6 | Couvert |
| CA-08 | Suggestions distinctes (prises, éléments, portions) | `suggestions.test.js` | S6 | Couvert |
| CA-09 | Suppression logique et physique | `schema.test.js` | S8 | Couvert |
| CA-10 | Résilience réseau à l'enregistrement | service `erreurs.js` (types d'erreur) | S9 | **À dérouler** (aucun test automatique de la saisie conservée) |
| CA-11 | Portions sans poids | `portion.test.js`, `calcul-nutritionnel.test.js` | S7 | Couvert |
| CA-12 | Type obligatoire et par défaut | `config-types.test.js`, `fenetre-temporelle.test.js`, `schema.test.js` | S3 | Couvert |
| CA-13 | Utilisateurs autorisés | pgTAP (`utilisateurs_autorises`, RLS) | S1 | Couvert côté base ; à dérouler avec un second compte Google si disponible |
| CA-14 | Aliment utilisé : cuisinable figé, rendement modifiable | `schema.test.js` | S8 | Couvert |
| CA-15 | Restauration, création à la volée, session expirée | `recette-referentiel.test.js` (création), `schema.test.js` | S8, S9 | Couvert en partie ; **session expirée à dérouler** |
| CA-16 | Cibles nutritionnelles | `cible-nutritionnelle.test.js`, `config-cibles.test.js`, `schema.test.js` | S11 | Couvert |
| CA-17 | Bases courantes, import / export | `format-aliments.test.js`, `suggestions.test.js`, `import-preparateur.test.js`, `importer-aliments.test.js` | S12 | Couvert |
| CA-18 | Précision des calculs | `calcul-nutritionnel.test.js`, `cible-nutritionnelle.test.js` | S4 | Couvert |

Lacunes assumées : l'exécution des tests pgTAP se fait dans la CI (GitHub Actions), pas sur le poste ; les parcours d'interface (CA-10, CA-15 session expirée) n'ont pas de test automatique et reposent sur la simulation navigateur (`tests/navigateur/`) et sur les scénarios ci-dessous.

## 2. Scénarios de test manuel (à dérouler par Philippe)

Tous sur le Mandant **TEST** (bandeau orange « Mandant TEST — données d'essai »), sur téléphone, adresse `https://philippepujol.github.io/suivi-repas/apps/mobile/`. Supprimer en fin de test ce qui a été créé. **Ne jamais dérouler sur `REAL`.**

- **S1 — Connexion et Mandant (CA-01, CA-13)** : ouvrir l'application déconnecté → le choix `REAL` / `TEST` est demandé sans valeur par défaut ; choisir `TEST`, se connecter avec Google. Fermer puis rouvrir : retour direct sur `TEST` sans Google. Se déconnecter (Configuration → Compte) : le choix est de nouveau exigé. Avec un compte Google non autorisé (si disponible) : aucune donnée n'est visible.
- **S2 — Hors connexion à l'ouverture (`03` §7)** : couper le réseau (mode avion), ouvrir l'application → écran « Connexion réseau requise » et bouton **Réessayer** ; aucune donnée affichée. Rétablir le réseau : l'application se rouvre seule (ou via Réessayer).
- **S3 — Types et présélection (CA-02, CA-03, CA-12)** : dans Configuration → Types, vérifier les 7 types de départ. Saisir une prise à 17h30 (type chevauchant : celui de plus haute priorité est présélectionné, bascule manuelle possible) ; à 00h30 (type de nuit couvrant 00:30, journée du jour de saisie). Une heure hors de toute fenêtre présélectionne le type par défaut. Enregistrer sans type : refusé.
- **S4 — Cru / Cuit et précision (CA-04, CA-18)** : créer « Riz » cuisinable (350 kcal, rendement 2,5) ; une prise 150 g **Cuit** affiche 210 kcal, comme 60 g **Cru**. Un aliment « Moutarde » à état unique ne propose pas Cru / Cuit. Pesée cuite sans rendement : 0 kcal, avertissement, aliment non évalué.
- **S5 — Non évalué et recalcul (CA-05, CA-06)** : créer un aliment avec son seul nom → badge « Non évalué » ; l'ajouter à une prise → avertissement ⚠ dans la prise, la journée et la semaine. Compléter l'aliment dans le Référentiel → l'avertissement disparaît partout.
- **S6 — Suggestions et doublons (CA-07, CA-08)** : avec quelques prises du même type, une prise vide propose « Reprendre une prise récente » (2 prises) ; dès le premier ajout, un carrousel (éléments absents de la prise) ; la portion propose jusqu'à 5 valeurs. Ajouter deux fois le même aliment au même état : avertissement non bloquant ; à deux états différents : aucun.
- **S7 — Recettes et plats sans poids (CA-11)** : créer une recette sans poids total et un plat préparé « pour le plat entier » sans poids total. En saisie : Part `1/4` et `150 %` acceptés, aucune saisie en grammes proposée ; avec un poids total renseigné, `g` apparaît.
- **S8 — Archiver, supprimer, restaurer (CA-09, CA-14, CA-15)** : supprimer un aliment utilisé → décompte « utilisé dans N prises et M recettes », **Archiver** recommandé ; archiver → absent de la recherche, totaux passés inchangés ; restaurer → il réapparaît dans la recherche et les suggestions. Suppression physique → ligne « Élément supprimé » à 0 avec avertissement. Changer `cuisinable` d'un aliment utilisé : refusé ; modifier son rendement : accepté et l'historique est recalculé. Créer un aliment à la volée depuis une recette et depuis la saisie.
- **S9 — Réseau et session (CA-10, CA-15)** : pendant une saisie, couper le réseau puis **Enregistrer** → message explicite, **rien n'est perdu** à l'écran, **Réessayer** après retour du réseau enregistre une seule fois. Session expirée (laisser la saisie ouverte plusieurs heures, ou se déconnecter dans un autre onglet) → proposition de reconnexion ; au retour sur le même compte et le même Mandant, la saisie est restaurée.
- **S10 — Isolation (CA-01)** : créer un aliment et une prise dans `TEST` ; basculer sur `REAL` (Configuration → Compte) → ils n'y sont pas, et le contexte est entièrement rechargé. Ne rien créer dans `REAL`.
- **S11 — Cibles (CA-16)** : Configuration → Cibles. Fibres 25–38 g, journée à 22,4 g → « Sous la plage de 2,6 g » ; à 38 g → « Dans la plage ». Énergie 2 000 kcal, journée à 1 850 → « −150 kcal ». Protéines 1,6–2 g/kg avec 75 kg → 120–150 g ; lipides 25–35 % de l'énergie → 55,6–77,8 g. Saisir 73 kg à la date du jour : les journées passées gardent 75 kg. Plage 40–30 refusée ; aucune cible d'IG. **Rétablir les cibles de départ** : les 7 cibles reviennent sans toucher l'énergie ni le poids.
- **S12 — Bases courantes, import / export (CA-17)** : marquer « Huile d'olive » base courante à 10 g → en saisie, une puce « Huile d'olive 10 g » ajoute la ligne en un tap. Exporter les aliments en JSON, réimporter avec **Ignorer** → aucun doublon ; un aliment importé sans fibres est « Non évalué ».
- **S13 — Mobile (`04` §6.1)** : parcourir Accueil, Journal, Saisie, Référentiel, Configuration : cibles tactiles confortables (≥ 44 px), navigation clavier avec focus visible (tester sur un ordinateur avec Tab), icônes avec libellé, aucun défilement horizontal de la page. Activer « Réduire les animations » dans le système : plus aucune animation.

## 3. Sauvegarde manuelle et pause du projet gratuit (`04` §1.2)

**Ce que l'application exporte aujourd'hui** : uniquement les **aliments** (Référentiel → Export, JSON ou CSV, `F-CAT-04`). Les prises alimentaires, recettes, plats préparés, cibles et poids ne sont **pas** exportables depuis l'application dans le MVP (évolution proposée dans `docs/XX-idees-et-backlog.md`).

**Sauvegarde complète à faire à la main** (au minimum avant toute opération risquée, puis tous les mois) :
1. Tableau de bord Supabase → projet suivi-repas → *Table Editor* : exporter en CSV les tables `prises_alimentaires`, `elements_prise_alimentaire`, `aliments`, `recettes`, `compositions_recette`, `plats_prepares`, `cibles_nutritionnelles`, `poids_reference`, `types_prise_alimentaire`. Penser aux deux Mandants (`REAL` surtout).
2. Alternative en ligne de commande, depuis un poste ayant la Supabase CLI : `supabase db dump --db-url <chaîne de connexion> -f sauvegarde.sql` (puis `--data-only` pour les données). La chaîne de connexion se trouve dans *Project Settings → Database* (mot de passe de base à ne jamais enregistrer dans le dépôt). Stocker les fichiers **sur le disque D** (pas sur C), hors du dépôt Git, car ils contiennent des données de santé.
3. Contrôler qu'un export n'est pas vide (nombre de lignes cohérent avec le journal) avant de s'y fier. L'offre gratuite ne fournit pas de sauvegardes automatiques exploitables.

**Pause des projets gratuits inactifs** : à la date de rédaction, un projet Supabase de l'offre gratuite sans activité pendant environ une semaine est mis en pause automatiquement ; il se réactive en un clic depuis le tableau de bord, et reste récupérable pendant une durée limitée (de l'ordre de 90 jours) avant que seules les sauvegardes téléchargeables permettent de le restaurer. **Ces règles évoluent : les vérifier sur la page de tarification et la documentation Supabase avant de s'y fier.** Parades : utiliser l'application (ou ouvrir le tableau de bord) au moins une fois par semaine, ou prévoir un appel périodique ; en cas de pause, réactiver le projet puis recharger l'application (les données restent intactes). Programmer un rappel mensuel pour la sauvegarde ci-dessus.

## 4. Écarts, points d'attention et reste à faire

- Historique des migrations de phase 1 (`20261129010000`, `20261129040000`) installées à la main : l'historique Supabase CLI reste à réparer (`supabase migration repair`) avant le prochain `db push`.
- Parcours d'interface sans test automatique : saisie conservée après erreur réseau (CA-10), session expirée (CA-15), écran « Connexion réseau requise » (vérifié par code et par rendu seulement) : à dérouler (S2, S9).
- Export applicatif limité aux aliments ; sauvegarde complète manuelle (§3).
