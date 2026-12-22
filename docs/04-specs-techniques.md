# Spécifications Techniques — Suivi Nutritionnel Personnel (`docs/04-specs-techniques.md`)

## 1. Objet, Sources de Vérité et Cadrage

Ce document définit l'architecture technique, l'organisation du dépôt, le modèle de données PostgreSQL / Supabase, les politiques de sécurité (RLS), la configuration Supabase (données, mandants et contrôle d'accès aux comptes), le cycle d'authentification Google OAuth avec sélection de `Mandant`, la stratégie de tests et les critères techniques (`NFR-SUP-*`) du socle **MVP (Mobile-first)**. Il sert de référence d'implémentation pour **Claude Code**.

### 1.1. Sources de vérité et terminologie

- **Hiérarchie** : le rôle de chaque document et leur ordre de priorité sont fixés dans `docs/01-vision-produit.md` §5 ; le présent document ne modifie aucune règle des documents de rang supérieur.
- **Terminologie** : tous les termes de `docs/00-dictionnaire-metier.md` s'appliquent, y compris dans le code.
- **Nommage dans le code** : conformément au langage ubiquitaire strict (`01-vision-produit.md` §4), les identifiants porteurs d'un concept métier (tables, colonnes, valeurs codées, fonctions, fichiers, écrans) sont en français, sans accents, en `snake_case` (ex. `prises_alimentaires`) ou en `kebab-case` pour les fichiers et dossiers (ex. `saisie-prise-alimentaire/`). Seuls restent en anglais les colonnes techniques (`id`, `user_id`, `mandant_id`, `code`, `position`, `created_at`, `updated_at`) et les noms imposés par la plateforme ou par l'organisation du dépôt (`auth.users`, `index.html`, `app.js`, `sw.js`, `manifest.json`, `shared/`, `apps/`, `services/`, `utils/`…).
- **Périmètre** : celui du MVP défini dans `docs/01-vision-produit.md` §3. Écartés en outre sur le plan technique : Google Drive, CouchDB, Flutter.

### 1.2. Décisions d'architecture et d'hébergement actées

- **Stack navigateur** : JavaScript vanilla (ES modules natifs), HTML5 sémantique, CSS3 natif. Aucun framework, aucun bundler, aucune conversion TypeScript, aucune dépendance externe non validée.
- **Réseau & cache** : connexion réseau obligatoire en lecture et en écriture. Le Service Worker (`sw.js`) ne met en cache **que les ressources statiques publiques** de l'application ; il ne met **jamais** en cache les réponses authentifiées ni les données utilisateur.
- **Déploiement & portabilité** : l'application fonctionne en développement local et peut être servie via un hébergeur statique gratuit en HTTPS (ex. GitHub Pages), sans dépendance propriétaire côté données / auth, celles-ci étant portées par **Supabase**. Les chemins de modules ES doivent rester relatifs et portables.
- **Coût et gouvernance** : cible à **0 €** dans les limites de l'offre gratuite Supabase pour un usage personnel et familial restreint, avec une gouvernance adaptée aux données personnelles de santé. Aucun secret (`service_role`, secret OAuth) n'est exposé dans le navigateur ni versionné.
- **Hébergement et sauvegarde des données** : projet Supabase créé en région européenne. Sauvegarde par export manuel régulier, l'offre gratuite ne garantissant pas de sauvegardes exploitables. La règle de mise en pause des projets gratuits inactifs doit être vérifiée et anticipée. Réalisation MVP : l'application n'exporte que les aliments (`F-CAT-04`) ; la sauvegarde complète se fait à la main (export CSV des tables depuis le tableau de bord Supabase ou `supabase db dump`, fichiers conservés hors du dépôt et hors du disque C), et la procédure de sauvegarde et de réactivation après pause est décrite dans `recette-mvp.md` §3.

---

## 2. Architecture Applicative et Arborescence du Dépôt

### 2.1. Séparation stricte des responsabilités

- **`design-system/`** : tokens CSS, styles de base et briques d'interface réutilisables (thème clair uniquement, accessibilité clavier / tactile, respect de `prefers-reduced-motion`). Jeton `--couleur-archiver` (`#6d5d4b`) pour les actions *Archiver* (classes `bouton--archiver`, `glisser__action--archiver` ; `docs/03` 4.12).
- **`shared/`** :
  - `shared/lib/` : initialisation du client Supabase (`supabase-client.js`) avec URL publique et clé publique (`anon` / publishable).
  - `shared/services/` : appels asynchrones Auth et CRUD métier, filtrage systématique par `mandant_id`, vérification des erreurs Supabase (`error`), validation aux frontières ; **aucun accès au DOM**.
  - `shared/utils/` : fonctions pures et déterministes (calculs nutritionnels en flottant sans arrondi intermédiaire, arrondi uniquement à l'affichage, fenêtres horaires et passage de minuit, moteurs de suggestions `RG-SUG-01` à `03` (`RG-SUG-02` : fenêtre de 30 jours, date de référence de la prise, bases courantes exclues, mise en évidence de la dernière prise antérieure du type), règles de statut `Évalué` / `Aliment non évalué` / `NULL` vs `0`) ; **aucune dépendance au DOM ni au client Supabase**.
- **`apps/mobile/`** (lignes glissantes : composant `glisser.js`, poignées décrites en 03 §4.12 ; l'indice animé a été retiré) : assemblage des écrans de la PWA mobile (MVP), routage, gestion sécurisée du DOM (`textContent` / `createElement`, sans `innerHTML` non fiable ni `eval`), affichage permanent du `Mandant` actif, composant commun `glisser.js` (glisser pour agir, docs/03 §4.12 : événements pointeur, `touch-action: pan-y`, accessible au clavier ; **toutes les listes** l'utilisent avec l'option `declencher` : action exécutée en fin de geste au seuil de 64 px (150 px pour la seconde action), retour automatique de la ligne ; l'ancien mode à crans reste dans le composant jusqu'à validation sur S23, puis sera retiré), composant `glisser-vues.js` (changement de vue de l'accueil par glissement horizontal avec bouclage, docs/03 §4.13, mêmes principes de détection) et ordre d'affichage unique des grandeurs `GRANDEURS_AFFICHAGE` (`shared/utils/grandeurs.js`).
- **`apps/desktop/`** : structure réservée pour une évolution ultérieure (V2+), hors périmètre MVP.
- **`supabase/`** : configuration locale (`config.toml`), migrations SQL versionnées (`migrations/*.sql`), jeu de données (`seed.sql`) et tests SQL (`tests/`).

### 2.2. Arborescence cible

```text
mon-projet/
├── CLAUDE.md
├── .env.example
├── package.json
├── docs/
│   ├── 00-dictionnaire-metier.md
│   ├── 01-vision-produit.md
│   ├── 02-specs-fonctionnelles.md
│   ├── 03-ux-et-parcours.md
│   ├── 04-specs-techniques.md
│   └── XX-idees-et-backlog.md
├── design-system/
│   ├── tokens.css
│   ├── base.css
│   ├── components/
│   └── styleguide.html
├── shared/
│   ├── lib/
│   │   └── supabase-client.js
│   ├── services/
│   │   ├── auth.service.js
│   │   ├── mandant.service.js
│   │   ├── aliment.service.js
│   │   ├── recette.service.js
│   │   ├── plat-prepare.service.js
│   │   ├── prise-alimentaire.service.js
│   │   ├── calories-actives.service.js
│   │   └── configuration.service.js
│   └── utils/
│       ├── calcul-nutritionnel.js
│       ├── formats-aliment.js
│       ├── fenetre-temporelle.js
│       ├── suggestions.js
│       ├── statut-aliment.js
│       ├── cible-nutritionnelle.js
│       ├── banque-icones.js
│       └── calories-actives.js
├── apps/
│   ├── mobile/
│   │   ├── index.html
│   │   ├── manifest.json
│   │   ├── sw.js
│   │   ├── app.js
│   │   └── screens/
│   │       ├── connexion/
│   │       ├── accueil/
│   │       ├── journal/
│   │       ├── saisie-prise-alimentaire/
│   │       ├── referentiel/
│   │       └── configuration/
│   └── desktop/
│       └── ...
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   ├── seed.sql
│   └── tests/
└── tests/
    └── unit/
```

---

## 3. Modèle de Données PostgreSQL / Supabase

Toutes les tables exposées utilisent :

- des identifiants `uuid` ;
- des horodatages `timestamptz` (UTC en base) ;
- des triggers `updated_at` automatiques lors des `UPDATE` ;
- un rattachement de chaque donnée fonctionnelle / référentielle à `user_id` (`auth.uid()`) et à un `mandant_id` unique (`REAL` ou `TEST`) ;
- une **intégrité par utilisateur et par mandant** (`RG-MND-04`, `RG-USR-03`) : chaque table référencée expose une contrainte `unique (id, user_id, mandant_id)`, et chaque clé étrangère métier est composite (`(<élément>_id, user_id, mandant_id)`), afin qu'aucune ligne ne puisse référencer un élément d'un autre utilisateur ou d'un autre mandant. Pour les références en `ON DELETE SET NULL`, seule la colonne d'identifiant est remise à `NULL` (syntaxe `ON DELETE SET NULL (aliment_id)`, PostgreSQL 15+).

### 3.1. Gouvernance des Mandants et habilitations

- **`mandants`** : table référentielle des mandants.
  - `id uuid primary key default gen_random_uuid()`
  - `code text unique not null check (code in ('REAL', 'TEST'))`
  - `libelle text not null`
  - `est_actif boolean not null default true`
  - `created_at timestamptz not null default now()`
  - `updated_at timestamptz not null default now()`
  - L'administration dynamique (création / suppression / renommage) des mandants est exclue du MVP.
- **`habilitations`** : table des `Habilitations` rattachant un compte authentifié aux mandants autorisés (créées automatiquement à la première connexion, jamais depuis l'application).
  - `id uuid primary key default gen_random_uuid()`
  - `user_id uuid not null references auth.users(id) on delete cascade`
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `est_active boolean not null default true`
  - `created_at timestamptz not null default now()`
  - `updated_at timestamptz not null default now()`
  - `unique (user_id, mandant_id)`
- **`utilisateurs_autorises`** (liste des `Utilisateurs autorisés`, `RG-USR-01`) :
  - `id uuid primary key default gen_random_uuid()`
  - `email text not null` (adresse du compte Google, comparée en minuscules)
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
  - `unique (email, mandant_id)`
  - Gérée uniquement par l'administrateur depuis le Dashboard Supabase (éditeur de tables ou SQL) : RLS activée **sans aucune politique**, donc inaccessible aux rôles `anon` et `authenticated`.
- **Initialisation à la première connexion (`RG-USR-02`)** : un déclencheur `AFTER INSERT` sur `auth.users` (fonction `SECURITY DEFINER`, `SET search_path = public`) crée les lignes `habilitations` correspondant à l'e-mail du nouveau compte dans `utilisateurs_autorises`, puis les `types_prise_alimentaire` initiaux (liste dans `docs/02-specs-fonctionnelles.md` `RG-USR-02`, dont un `Type par défaut`) et les `cibles_nutritionnelles` de départ (`RG-CIB-07`) dans chaque mandant permis. Un compte absent de la liste n'obtient aucune habilitation, donc aucun accès (RLS). Pour un compte déjà créé, l'administrateur rejoue la même fonction après avoir complété la liste. Option à vérifier : le *hook* Supabase Auth « before user created » permettrait de rejeter la création du compte lui-même ; à activer s'il est disponible dans l'offre gratuite.

### 3.2. Types de prise alimentaire et Fenêtres temporelles

- **`types_prise_alimentaire`** :
  - `id uuid primary key default gen_random_uuid()`
  - `user_id uuid not null references auth.users(id) on delete cascade`
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `libelle text not null`
  - `icone text not null` (un emoji, 8 caractères au plus, sans espace ; `RG-ICO-03`)
  - `fenetre_debut time not null`
  - `fenetre_fin time not null`
  - `priorite integer not null check (priorite >= 1)` (`1` = priorité la plus élevée ; heure de début incluse, heure de fin exclue ; passage de minuit lorsque `fenetre_debut > fenetre_fin`, selon `RG-TMP-03` et `RG-TMP-04`)
  - `est_type_par_defaut boolean not null default false` (`RG-TMP-02`, `RG-TMP-04`)
  - `jours_semaine smallint[] not null default {1,2,3,4,5,6,7}` (`RG-TMP-08` ; numérotation ISO 1 = lundi … 7 = dimanche ; contrainte `types_prise_alimentaire_jours_valides` : 1 à 7 valeurs distinctes comprises entre 1 et 7, via la fonction immuable `jours_semaine_valides`) — migration `20261221010000_jours_semaine_types_prise_alimentaire.sql`. La colonne s'écrit par `UPDATE` (RLS) ou par la RPC de création ; la RLS existante couvre la colonne. Pas de mode hors-ligne : l'application exige le réseau pour toute saisie, la présélection lit les types déjà chargés.
  - Contrainte : `check (fenetre_debut <> fenetre_fin)`.
  - Index uniques partiels : `(user_id, mandant_id, priorite) where not est_archive` et `(user_id, mandant_id) where est_type_par_defaut`.
  - Le `Type par défaut` ne peut être ni archivé (contrainte `check (not (est_type_par_defaut and est_archive))`) ni supprimé (déclencheur `BEFORE DELETE`, sauf suppression en cascade du compte) (`RG-TMP-07`).
  - `est_archive boolean not null default false`
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
  - Index composite recommandé : `(mandant_id, user_id, est_archive, priorite)`.
  - **RPC (`SECURITY INVOKER`, soumises à la RLS)** — migration `20261129010000_gestion_types_prise_alimentaire.sql` : `creer_type_prise_alimentaire` (priorité = rang suivant le dernier rang des types non archivés ; paramètre facultatif `p_jours_semaine smallint[]`, tous les jours par défaut, jours triés, refus d'un jeu invalide, depuis la migration `20261221010000`), `reordonner_types_prise_alimentaire(p_mandant_id, p_ids_ordonnes uuid[])` (renumérote 1..n en deux temps dans une seule transaction, à cause de l'index unique partiel ; refuse une liste qui ne correspond pas exactement aux types actifs), `restaurer_type_prise_alimentaire` (priorité la plus basse, `RG-TMP-07`) et `designer_type_par_defaut` (un seul type par défaut, jamais un type archivé).

### 3.3. Aliments, Aliment cuisinable et Rendement de cuisson (structure en 1 table)

Un aliment porte **un seul jeu de valeurs nutritionnelles** (`RG-REF-01`, `RG-ETAT-01`) : à l'état cru (ou sec, tel qu'acheté) pour un aliment cuisinable, tel que consommé pour un aliment à état unique. Les valeurs de l'état cuit ne sont jamais stockées : elles sont calculées à partir du `rendement_cuisson` (`RG-ETAT-02`, `RG-CAL-02`).

- **`aliments`** (identité, caractère cuisinable, rendement, valeurs nutritionnelles aux 100 g, statut d'évaluation, archivage et configuration Base courante) :
  - `id uuid primary key default gen_random_uuid()`
  - `user_id uuid not null references auth.users(id) on delete cascade`
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `nom text not null`
  - `icone text` (optionnel ; un emoji, 8 caractères au plus, sans espace ; `RG-ICO-03`). Les recettes et les plats préparés n'ont **pas** de colonne d'icône : 🥣 et 🍱 sont des constantes d'affichage (`RG-ICO-02`).
  - `est_cuisinable boolean not null default false` — `true` : aliment cuisinable, pesé `CRU` ou `CUIT` ; `false` : aliment à état unique (`RG-ETAT-01`)
  - `rendement_cuisson numeric check (rendement_cuisson is null or rendement_cuisson > 0)` — poids cuit ÷ poids cru (poids cuit = poids cru × rendement)
  - Contrainte : `check (est_cuisinable or rendement_cuisson is null)` (pas de rendement sur un aliment à état unique).
  - Valeurs aux 100 g (à l'état cru si `est_cuisinable`), en distinguant strictement `NULL` de `0` (`RG-REF-03`) :
    - `energie_kcal numeric check (energie_kcal is null or energie_kcal >= 0)`
    - `glucides_g numeric check (glucides_g is null or glucides_g >= 0)`
    - `sucres_g numeric check (sucres_g is null or sucres_g >= 0)`
    - `lipides_g numeric check (lipides_g is null or lipides_g >= 0)`
    - `acides_gras_satures_g numeric check (acides_gras_satures_g is null or acides_gras_satures_g >= 0)`
    - `proteines_g numeric check (proteines_g is null or proteines_g >= 0)`
    - `fibres_g numeric check (fibres_g is null or fibres_g >= 0)`
    - `sel_g numeric check (sel_g is null or sel_g >= 0)`
    - `index_glycemique integer check (index_glycemique is null or (index_glycemique >= 0 and index_glycemique <= 150))` — unique par aliment, non converti pour l'état cuit
  - `statut_evaluation text not null default 'NON_EVALUE' check (statut_evaluation in ('EVALUE', 'NON_EVALUE'))` — maintenu à jour selon `RG-REF-04` : `EVALUE` si les 8 grandeurs agrégeables sont renseignées (l'index glycémique n'entre pas dans l'évaluation ; migration `20261129050000_statut_sans_index_glycemique.sql`), si `rendement_cuisson` est renseigné lorsque `est_cuisinable = true`, et si `est_non_evalue_manuel = false` ; `NON_EVALUE` sinon
  - `est_non_evalue_manuel boolean not null default false`
  - `source text` (optionnel) — provenance libre des valeurs (ex. `Ciqual 2025 — 9100`) ; informatif (`RG-REF-07`)
  - `reference_externe text` (optionnel) — identifiant de l'aliment dans la source externe : code-barres, code Ciqual ou autre ; informatif, texte libre (les zéros de tête sont conservés) (`RG-REF-07`)
  - `est_base_courante boolean not null default false` (`RG-REF-06`)
  - `grammage_base_defaut numeric check (grammage_base_defaut is null or grammage_base_defaut > 0)`
  - **Formats (`RG-REF-08`)**, cinq colonnes facultatives, poids de référence en grammes, `NULL` = non défini :
    - `poids_format_xs_g numeric check (poids_format_xs_g is null or poids_format_xs_g > 0)`
    - `poids_format_s_g numeric check (poids_format_s_g is null or poids_format_s_g > 0)`
    - `poids_format_m_g numeric check (poids_format_m_g is null or poids_format_m_g > 0)`
    - `poids_format_l_g numeric check (poids_format_l_g is null or poids_format_l_g > 0)`
    - `poids_format_xl_g numeric check (poids_format_xl_g is null or poids_format_xl_g > 0)`
    - **Aucune contrainte d'ordre** (XS < S < M < L < XL) en base : la cohérence est un **avertissement non bloquant** (fiche, prévisualisation d'import), jamais un `check`. Ces colonnes n'interviennent ni dans `statut_evaluation` ni dans aucun déclencheur ; elles héritent des politiques RLS de la table. Migration : nouvelle migration `…_formats_et_nombre_de_parts.sql` (ajout de colonnes nullables, sans valeur par défaut ; aucune ligne existante modifiée).
  - **Module pur** `shared/utils/formats-aliment.js` : liste ordonnée des formats définis (`XS` à `XL`, poids, libellé « M · 120 g »), validation d'un poids (> 0), détection de l'ordre non croissant (avertissement). Aucune dépendance au DOM ni à Supabase.
  - `est_archive boolean not null default false`
  - `archive_le timestamptz`
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
  - Index recommandé : `(mandant_id, user_id, est_archive, nom)`.
  - **Aliment utilisé (`RG-ETAT-05`)** : un déclencheur `BEFORE UPDATE OF est_cuisinable` sur `aliments` refuse toute modification de `est_cuisinable` lorsque l'aliment est référencé dans `elements_prise_alimentaire` ou `compositions_recette`. La modification de `rendement_cuisson` et des valeurs reste toujours permise (recalcul dynamique, `RG-CAL-06`).
- **Cohérence de l'état à la pesée** : dans `compositions_recette` et `elements_prise_alimentaire`, `etat_aliment` vaut `CRU` ou `CUIT` si et seulement si l'aliment référencé est cuisinable, et `NULL` pour un aliment à état unique. Règle inter-tables contrôlée par un déclencheur SQL `BEFORE INSERT OR UPDATE` sur ces deux tables et par le service (sauf pour une ligne `Élément supprimé`, dont `aliment_id` est `NULL`).
- **Calcul** (`shared/utils/calcul-nutritionnel.js`, fonction pure, `RG-CAL-02`) : `poids_equivalent = poids_pese` si l'aliment est à état unique ou pesé `CRU` ; `poids_pese / rendement_cuisson` s'il est pesé `CUIT` ; contribution `0` (et élément non évalué) si `rendement_cuisson` est `NULL` pour une pesée `CUIT`. Puis `valeur = valeur_100g × poids_equivalent / 100`, sans arrondi intermédiaire (`RG-CAL-01`).

### 3.4. Recettes, composition de Recette et Plats préparés

- **`recettes`** :
  - `id uuid primary key default gen_random_uuid()`
  - `user_id uuid not null references auth.users(id) on delete cascade`
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `nom text not null`
  - `poids_total_net_g numeric check (poids_total_net_g is null or poids_total_net_g > 0)` — requis pour autoriser une `Portion` en grammes (`g`) sur la `Recette` selon `RG-REC-03`
  - `nombre_parts integer check (nombre_parts is null or nombre_parts > 0)` — `Nombre de parts` facultatif (`RG-REC-05`), entier strictement positif ; sans effet sur les valeurs ni sur le poids total
  - `est_archive boolean not null default false`
  - `archive_le timestamptz`
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
- **`compositions_recette`** (composition d'une `Recette` à partir d'`Aliments` ; survit à la suppression physique d'un `Aliment` référencé selon `RG-SUP-02`) :
  - `id uuid primary key default gen_random_uuid()`
  - `recette_id uuid not null references recettes(id) on delete cascade`
  - `user_id uuid not null references auth.users(id) on delete cascade`
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `aliment_id uuid references aliments(id) on delete set null`
  - `etat_aliment text check (etat_aliment is null or etat_aliment in ('CRU', 'CUIT'))` — état à la pesée, renseigné uniquement pour un aliment cuisinable (§3.3)
  - `poids_g numeric not null check (poids_g > 0)`
  - `est_element_supprime boolean not null default false`
  - `libelle_element_supprime text` (renseigné à `'Élément supprimé'` lors de la suppression physique d'un `Aliment` référencé)
  - `position integer not null default 0`
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
- **`plats_prepares`** (`Plat préparé` : valeurs renseignées directement, aux 100 g ou pour le plat entier, sans index glycémique, sans composition détaillée ni `État d'un aliment`) :
  - `id uuid primary key default gen_random_uuid()`
  - `user_id uuid not null references auth.users(id) on delete cascade`
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `nom text not null`
  - `poids_total_g numeric check (poids_total_g is null or poids_total_g > 0)` (`Poids total`)
  - `nombre_parts integer check (nombre_parts is null or nombre_parts > 0)` — `Nombre de parts` facultatif (`RG-REC-05`)
  - `base_valeurs text not null check (base_valeurs in ('PAR_100G', 'PLAT_ENTIER'))` (`RG-REC-02`) ; les colonnes nutritionnelles ci-dessous sont exprimées selon cette base
  - Contrainte : `check (base_valeurs <> 'PAR_100G' or poids_total_g is not null)`.
  - `energie_kcal numeric check (energie_kcal is null or energie_kcal >= 0)`
  - `glucides_g numeric check (glucides_g is null or glucides_g >= 0)`
  - `sucres_g numeric check (sucres_g is null or sucres_g >= 0)`
  - `lipides_g numeric check (lipides_g is null or lipides_g >= 0)`
  - `acides_gras_satures_g numeric check (acides_gras_satures_g is null or acides_gras_satures_g >= 0)`
  - `proteines_g numeric check (proteines_g is null or proteines_g >= 0)`
  - `fibres_g numeric check (fibres_g is null or fibres_g >= 0)`
  - `sel_g numeric check (sel_g is null or sel_g >= 0)`
  - `est_archive boolean not null default false`
  - `archive_le timestamptz`
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`

- **RPC `enregistrer_recette(p_recette jsonb, p_compositions jsonb)`** (`security invoker`, migration `20261129040000`) : enregistre en une seule transaction la recette (`{ id` absent en création`, mandant_id, nom, poids_total_net_g, nombre_parts }` ; `nombre_parts` est ajouté par une **nouvelle** migration qui remplace la fonction — la migration appliquée n'est jamais réécrite — et reste facultatif, un appel sans cette clé continuant de fonctionner) et sa composition (`[{ aliment_id, etat_aliment, poids_g, est_element_supprime }]`) ; en modification, la composition existante est entièrement remplacée (les lignes « Élément supprimé » conservées par l'écran sont renvoyées avec `est_element_supprime = true`). Refus : mandant non habilité, nom vide, composition vide, aliment d'un autre utilisateur ou mandant, état `Cru` / `Cuit` manquant pour un aliment cuisinable (`RG-ETAT-02`) ; l'état est effacé pour un aliment à état unique. Renvoie l'id de la recette. Le plat préparé s'enregistre par `INSERT` / `UPDATE` direct (une seule table).
- **Valeurs par part (`RG-REC-06`)** : calcul d'affichage uniquement, sans colonne : fonction pure de `shared/utils/calcul-nutritionnel.js` qui divise les valeurs de l'élément entier (recette : somme des aliments ; plat préparé : valeur du plat entier de `RG-CAL-02`, y compris saisi aux 100 g × poids total ÷ 100) par `nombre_parts`, sans arrondi intermédiaire (`RG-CAL-01`) ; résultat absent si `nombre_parts` est `NULL`.

### 3.5. Prises alimentaires et Éléments de prise alimentaire

- **`prises_alimentaires`** (`Prise alimentaire`) :
  - `id uuid primary key default gen_random_uuid()`
  - `user_id uuid not null references auth.users(id) on delete cascade`
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `type_prise_alimentaire_id uuid not null references types_prise_alimentaire(id) on delete no action` (`RG-TMP-06` ; un type référencé ne peut qu'être archivé selon `RG-TMP-07` ; `no action` refuse la suppression comme `restrict`, mais en fin d'instruction, ce qui permet la suppression en cascade d'un compte)
  - `horodatage_prise timestamptz not null`
  - `date_locale date not null` (`RG-TMP-01` : date calendaire civile locale, de 00:00 à 23:59, dans le fuseau de saisie)
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
  - Index recommandé : `(mandant_id, user_id, date_locale, horodatage_prise desc)`.
- **`elements_prise_alimentaire`** (`Élément de prise alimentaire` : `ALIMENT`, `RECETTE` ou `PLAT_PREPARE`, avec `Portion` et `Note libre`) :
  - `id uuid primary key default gen_random_uuid()`
  - `prise_alimentaire_id uuid not null references prises_alimentaires(id) on delete cascade`
  - `user_id uuid not null references auth.users(id) on delete cascade`
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `type_element text not null check (type_element in ('ALIMENT', 'RECETTE', 'PLAT_PREPARE'))`
  - `aliment_id uuid references aliments(id) on delete set null`
  - `recette_id uuid references recettes(id) on delete set null`
  - `plat_prepare_id uuid references plats_prepares(id) on delete set null`
  - `etat_aliment text check (etat_aliment is null or etat_aliment in ('CRU', 'CUIT'))` — état à la pesée, renseigné uniquement pour un aliment cuisinable (§3.3)
  - `mode_portion text not null check (mode_portion in ('GRAMMES', 'POURCENTAGE', 'FRACTION'))` — la valeur technique `'PART'` est renommée `'FRACTION'` (voir « Évolution Format / Nombre de parts » ci-dessous)
  - `portion_grammes numeric check (portion_grammes is null or portion_grammes > 0)`
  - `portion_pourcentage numeric check (portion_pourcentage is null or portion_pourcentage > 0)` (peut dépasser 100, `RG-REC-03`)
  - `portion_numerateur integer check (portion_numerateur is null or portion_numerateur > 0)`
  - `portion_denominateur integer check (portion_denominateur is null or portion_denominateur > 0)`
  - `note_libre text` (`RG-ETAT-04`)
  - `est_element_supprime boolean not null default false`
  - `libelle_element_supprime text` (`'Élément supprimé'` en cas de suppression physique d'un élément référencé)
  - `position integer not null default 0`
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
  - **Contrainte de cohérence du type d'élément** :
    - `type_element = 'ALIMENT'` → `(aliment_id is not null or est_element_supprime = true)` et `recette_id is null` et `plat_prepare_id is null`
    - `type_element = 'RECETTE'` → `(recette_id is not null or est_element_supprime = true)` et `aliment_id is null` et `plat_prepare_id is null` et `etat_aliment is null`
    - `type_element = 'PLAT_PREPARE'` → `(plat_prepare_id is not null or est_element_supprime = true)` et `aliment_id is null` et `recette_id is null` et `etat_aliment is null`
  - **Contrainte de cohérence de `Portion`** :
    - `mode_portion = 'GRAMMES'` → `portion_grammes is not null`
    - `mode_portion = 'POURCENTAGE'` → `portion_pourcentage is not null`
    - `mode_portion = 'FRACTION'` → `portion_numerateur is not null and portion_denominateur is not null`
    - les fractions supérieures à 1 (`portion_numerateur > portion_denominateur`) sont autorisées
    - `type_element = 'ALIMENT'` → `mode_portion = 'GRAMMES'`
    - `mode_portion = 'GRAMMES'` sur une `RECETTE` ou un `PLAT_PREPARE` exige un `Poids total` renseigné sur l'élément référencé (`poids_total_net_g` ou `poids_total_g`) : règle inter-tables contrôlée par déclencheur SQL et par le service

- **Évolution Format / Nombre de parts (20/12/2026, `RG-REF-08`, `RG-REC-05`, `RG-SUG-04`)** : **aucune colonne n'est ajoutée** à `elements_prise_alimentaire`. La conversion se fait **avant l'enregistrement**, dans `shared/utils/portion.js` : un format choisi remplit le grammage (`GRAMMES`, `portion_grammes`) ; `k` parts d'un élément à `N` parts deviennent la fraction `k/N` (`FRACTION`, `portion_numerateur = k`, `portion_denominateur = N`). Ni le format ni le nombre de parts ne sont mémorisés sur la ligne ; modifier un format ou `nombre_parts` n'altère donc aucune prise existante. Côté lecture, les portions de l'historique de dénominateur égal au `nombre_parts` courant sont **présentées** en « k parts » dans le mode Parts (`RG-SUG-04`), sans écriture. Les modes `GRAMMES` d'un aliment et `FRACTION` restent soumis aux contraintes ci-dessus.
  - **Renommage `'PART'` → `'FRACTION'`** (le mot *part* désigne désormais 1/`N`, `docs/00`) : une nouvelle migration supprime et recrée les deux contraintes `check` de `elements_prise_alimentaire` (valeurs de `mode_portion` et cohérence de la `Portion`, issues de `20261126000500_prises_alimentaires.sql`, qui n'est pas réécrite) et exécute `update elements_prise_alimentaire set mode_portion = 'FRACTION' where mode_portion = 'PART'`. C'est un simple renommage de valeur, sans changement de sens ni de calcul, et le seul effet sur des données existantes ; aucune autre migration d'historique. Le code qui cite la valeur (`shared/utils/calcul-nutritionnel.js`, `portion.js`, `suggestions.js`, `selecteur-portion.js`) et les tests concernés sont adaptés dans le même lot.

- **Enregistrement atomique (`F-EDIT-05`, `NFR-SUP-REL-01`)** : la prise et ses éléments sont enregistrés par la fonction RPC `public.enregistrer_prise_alimentaire(p_prise jsonb, p_elements jsonb)` (`SECURITY INVOKER`, soumise à la RLS), en une seule transaction : en modification, les lignes existantes (hors `Élément supprimé`) sont remplacées. Aucune prise n'est jamais enregistrée partiellement. **Aucune nouvelle RPC ni migration pour les listes (`RG-LST-*`)** : la suppression d'une prise depuis l'écran d'édition réutilise `supprimerPrise` et son annulation (`enregistrer_prise_alimentaire`) ; l'écran d'item est `apps/mobile/screens/saisie-prise-alimentaire/ecran-item.js`.
- **Lectures d'historique pour les suggestions (`RG-SUG-01` à `03`)** : `listerDernieresPrisesDuType` (2 dernières prises d'un type, complètes, prise en cours exclue), `listerHistoriqueType` (historique léger d'un type, au plus les 500 prises les plus récentes) et `listerHistoriquePortions` (portions déjà utilisées pour un élément, 200 prises au plus) dans `prise-alimentaire.service.js`, toutes filtrées par `mandant_id`. Les moteurs sont des fonctions pures de `shared/utils/suggestions.js` ; la constante `TYPES_ELEMENT_SUPPORTES` y liste les types d'élément suggérés (`ALIMENT`, `RECETTE`, `PLAT_PREPARE`). Aucune migration : lectures seules. **Saisie des recettes et plats préparés** : `shared/utils/portion.js` (modes de portion disponibles selon la nature et le poids total, `RG-REC-03` / `CA-11` ; validation d'une portion : g ou % strictement positifs, fraction à numérateur et dénominateur entiers) et `shared/utils/recherche-elements.js` (recherche unifiée des éléments actifs, insensible à la casse et aux accents, badges *Non évalué* / *Partiellement évalué*) sont des fonctions pures testées ; l'écran charge les recettes (`listerRecettes`) et plats préparés (`listerPlatsPrepares`) actifs, les cibles et le poids de référence (`cible.service.js`) pour le pied de saisie, sans qu'une panne de ces lectures bloque la saisie d'aliments.
- **Suppression annulable d'une prise (`docs/03` §5.3)** : « Annuler » recrée la prise par `enregistrer_prise_alimentaire` (nouvel identifiant), seulement si aucune ligne n'est un `Élément supprimé` ; en cas d'échec, un message d'erreur est affiché (jamais de fausse réussite).

### 3.6. Suppression logique vs physique et restauration (`RG-SUP-01` à `04`)

- **Avant suppression** : le service interroge les références actives (`elements_prise_alimentaire`, `compositions_recette`) dans le `mandant_id` actif pour compter les occurrences.
- **Élément non référencé (`RG-SUP-03`)** : suppression physique directe (`DELETE`) après confirmation.
- **Élément référencé (`RG-SUP-02`)** :
  - **Archivage logique** : mise à jour de `est_archive = true` et `archive_le = now()` sur l'entité. Les historiques et agrégats restent inchangés ; l'élément est exclu des recherches et suggestions futures.
  - **Suppression physique** : un déclencheur SQL `BEFORE DELETE` sur `aliments`, `recettes` et `plats_prepares` marque les lignes référencées dans `elements_prise_alimentaire` et `compositions_recette` (`est_element_supprime = true`, `libelle_element_supprime = 'Élément supprimé'`) avant que la clé étrangère `ON DELETE SET NULL` ne mette à `NULL` l'identifiant référencé (`aliment_id`, `recette_id`, `plat_prepare_id`). À la lecture et au calcul, ces lignes :
    - affichent `Élément supprimé` ;
    - contribuent pour `0` aux grandeurs nutritionnelles ;
    - déclenchent l'indicateur d'avertissement d'incomplétude sur la prise et sur les périodes concernées (`RG-CAL-05`).
- **Restauration (`RG-SUP-04`)** : mise à jour de `est_archive = false` et `archive_le = null`.
- **Types de prise alimentaire (`RG-TMP-07`)** : un type référencé par au moins une prise ne peut qu'être archivé (`est_archive = true`) ; un type non référencé peut être supprimé physiquement ; le `Type par défaut` ne peut être ni archivé ni supprimé. À la restauration, le service attribue la priorité suivant la plus basse des types non archivés, ce qui respecte l'index unique partiel sur `priorite`.

### 3.7. Cibles nutritionnelles et poids de référence (`RG-CIB-01` à `06`)

- **`cibles_nutritionnelles`** (`Cible nutritionnelle` : au plus une par grandeur, par utilisateur et par `Mandant` ; définition non historisée, `RG-CIB-05`) :
  - `id uuid primary key default gen_random_uuid()`
  - `user_id uuid not null references auth.users(id) on delete cascade`
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `grandeur text not null check (grandeur in ('ENERGIE_KCAL', 'GLUCIDES_G', 'SUCRES_G', 'LIPIDES_G', 'ACIDES_GRAS_SATURES_G', 'PROTEINES_G', 'FIBRES_G', 'SEL_G'))` (jamais l'index glycémique)
  - `forme_cible text not null check (forme_cible in ('VALEUR', 'PLAGE'))`
  - `base_cible text not null default 'ABSOLUE' check (base_cible in ('ABSOLUE', 'PAR_KG', 'POURCENTAGE_ENERGIE'))` (`PAR_KG` : coefficients par kg de `Poids de référence` ; `POURCENTAGE_ENERGIE` : pourcentages de la `Référence énergétique`)
  - `valeur_cible numeric check (valeur_cible is null or valeur_cible > 0)`
  - `valeur_basse numeric check (valeur_basse is null or valeur_basse >= 0)`
  - `valeur_haute numeric check (valeur_haute is null or valeur_haute >= 0)`
  - Contraintes de cohérence :
    - `forme_cible = 'VALEUR'` → `valeur_cible is not null and valeur_basse is null and valeur_haute is null`
    - `forme_cible = 'PLAGE'` → `valeur_cible is null and (valeur_basse is not null or valeur_haute is not null)`
    - `valeur_basse is null or valeur_haute is null or valeur_basse < valeur_haute`
    - `grandeur = 'ENERGIE_KCAL'` → `forme_cible = 'VALEUR' and base_cible = 'ABSOLUE'`
    - `base_cible = 'POURCENTAGE_ENERGIE'` → `grandeur in ('GLUCIDES_G', 'SUCRES_G', 'LIPIDES_G', 'ACIDES_GRAS_SATURES_G', 'PROTEINES_G')`
  - Contrainte d'unicité : `unique (user_id, mandant_id, grandeur)`.
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
- **`poids_reference`** (`Poids de référence` historisé par date d'effet, `RG-CIB-06`) :
  - `id uuid primary key default gen_random_uuid()`
  - `user_id uuid not null references auth.users(id) on delete cascade`
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `date_effet date not null` (date locale, par défaut le jour de saisie)
  - `poids_kg numeric not null check (poids_kg > 0)`
  - Contrainte d'unicité : `unique (user_id, mandant_id, date_effet)`.
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
  - Index recommandé : `(mandant_id, user_id, date_effet desc)`.
- **Calcul** : la fonction pure `shared/utils/cible-nutritionnelle.js` calcule, pour une journée donnée, la cible effective de chaque grandeur (poids applicable selon `date_effet`, référence énergétique = valeur cible d'énergie + calories actives de la journée, qui est aussi la cible effective d'énergie, facteurs `9` kcal/g pour lipides et acides gras saturés et `4` kcal/g pour glucides, sucres et protéines), puis le positionnement (`RG-CIB-03`) ; l'écart n'est plus utilisé que par le graphique de la vue 7 jours, dont `nuanceEcart(ecart)` donne la nuance (`sens` `cible` (vert, |écart| ≤ 100 kcal) / `positif` / `negatif`, `niveau` 2 à 4 selon `SEUILS_NUANCE_ECART` = 100 / 300 / 500 kcal, bornes incluses) et `ecartMoyenEnergie(jours)` l'`Écart moyen` `{ ecart, nbJours }` ((Σ consommée − Σ dépense) ÷ n, non arrondi) des jours où les deux sont connues, dont la pastille reprend `nuanceEcart` (classes `pastille-ecart--<sens>-<niveau>`). Les six nuances sont des jetons `--ecart-positif-2` à `4` et `--ecart-negatif-2` à `4` de `design-system/tokens.css` ; les barres de grandeur utilisent `--couleur-dans-cible` / `--couleur-dans-cible-foncee` (vert), `--couleur-surplus` / `--couleur-surplus-fonce` (alias de `--ecart-positif-3` / `4`) et `--couleur-deficit` / `--couleur-deficit-fonce` (alias de `--couleur-principale` / bleu foncé). `positionner` applique la zone « dans la cible » de ± `TOLERANCE_VALEUR_CIBLE_KCAL` (100 kcal) à la valeur cible d'énergie ; `sensPosition` renvoie `dans` / `surplus` / `deficit`. `ciblesEffectivesDuJour(cibles, poids, date, caloriesActives = 0)` reçoit les calories actives du jour ; `indicateurPosition` renvoie `✓` / `↑` / `↓` sans écart ; `libelleEnergieSurCible` produit « consommé / cible » (carte Énergie de la vue Jour et liste des jours de la vue Semaine), à partir des agrégats non arrondis. Ces résultats ne sont jamais stockés. Les agrégats par jour et par période (semaine du lundi au dimanche, 7 derniers jours, moyenne journalière sur les seuls jours avec prises ; la fonction `repartitionParType` n'est plus utilisée par l'application depuis la suppression de la répartition par type de prise de l'accueil) sont calculés par la fonction pure `shared/utils/agregat-periode.js` ; `shared/services/cible.service.js` et `shared/services/agregat.service.js` n'assurent que la lecture (cibles, poids de référence, prises d'une période).
- **Cibles de départ (`RG-CIB-07`)** : leurs valeurs sont définies une seule fois, dans une fonction SQL `public.cibles_de_depart()` (ou une table de référence en lecture seule) utilisée à la fois par le déclencheur de première connexion et par la fonction RPC `public.retablir_cibles_de_depart(p_mandant_id uuid)` (`SECURITY INVOKER`, soumise à la RLS), qui remplace les cibles des sept grandeurs concernées sans toucher à la cible d'énergie ni à `poids_reference`.
- **V2** : le métabolisme de base proviendra de l'intégration au lieu de la cible d'énergie saisie ; la signature de la fonction (valeur par journée) reste inchangée, sans changement de la table `cibles_nutritionnelles`.

### 3.8. Format d'import / export de la table d'aliments (`RG-REF-07`, `F-CAT-04`)

L'ordre des colonnes du fichier (ci-dessous) est un ordre de données, distinct de l'ordre d'affichage de l'application (énergie, lipides, glucides, protéines, fibres, sel) : il est inchangé pour rester compatible avec le Préparateur. L'import et l'export couvrent uniquement la table d'aliments du `Mandant` actif. Un fichier exporté est réimportable tel quel. Le même format sert aux outils externes de préparation du référentiel (hors application, voir `docs/01-vision-produit.md` §3.3).

**Champs d'un aliment** (identiques en JSON et en CSV) :

| Champ | Type | Obligatoire | Règle |
|---|---|---|---|
| `nom` | texte | oui | Clé de rapprochement des doublons (comparaison sans tenir compte de la casse ni des espaces en début et fin). |
| `cuisinable` | booléen | oui | `true` : valeurs à l'état cru, pesée `Cru` / `Cuit` ; `false` : aliment à état unique. |
| `rendement_cuisson` | décimal > 0 | non | Poids cuit ÷ poids cru. Interdit si `cuisinable = false`. |
| `energie_kcal`, `glucides_g`, `sucres_g`, `lipides_g`, `acides_gras_satures_g`, `proteines_g`, `fibres_g`, `sel_g` | décimal ≥ 0 | non | Aux 100 g (à l'état cru si cuisinable). Vide ou `null` = non renseigné, distinct de `0`. |
| `index_glycemique` | entier 0 à 150 | non | Vide ou `null` = non renseigné. |
| `icone` | texte | non | |
| `non_evalue_manuel` | booléen | non | Dérogation manuelle `RG-REF-04` ; `false` par défaut. |
| `archive` | booléen | non | Export uniquement ; ignoré à l'import. |
| `reference_externe` | texte | non | Identifiant de l'aliment dans la source externe : code-barres, code Ciqual ou autre (ex. `3017620422003`). Texte libre conservé tel quel, zéros de tête compris ; un nombre JSON est converti en texte. |
| `source` | texte | non | Provenance libre des valeurs (ex. `Ciqual 2025 — 9100`, `Open Food Facts — 3017620422003`). |
| `poids_format_xs_g`, `poids_format_s_g`, `poids_format_m_g`, `poids_format_l_g`, `poids_format_xl_g` | décimal > 0 | non | Formats XS à XL de l'aliment, en grammes (`RG-REF-08`). Vide ou `null` = non défini ; `0`, négatif ou non numérique rejette la ligne. Colonnes ajoutées en fin de fichier CSV. |

`reference_externe` et `source` sont **informatifs** : stockés dans `aliments`, affichés dans le référentiel, exportés et réimportés, sans effet sur le calcul ni sur le statut (`RG-REF-04`). En mise à jour, ils suivent la règle générale (champ vide ou absent : valeur existante inchangée). Les champs inconnus du fichier sont ignorés. **Rétrocompatibilité (`NFR-SUP-COMPAT-01`)** : les champs de format sont facultatifs et la `version` du format reste `1` ; un fichier produit avant leur introduction (dont celui du Préparateur) s'importe sans erreur, et un fichier qui en contient, lu par une version antérieure, voit ces champs ignorés. Le `Nombre de parts` des recettes et plats préparés n'est pas concerné (l'import / export ne couvre que la table d'aliments).

Le statut `Évalué` / `Aliment non évalué` n'est jamais lu dans le fichier : il est recalculé à l'import selon `RG-REF-04`. Les identifiants techniques, les bases courantes et les rattachements à des prises ou recettes ne sont ni exportés ni importés.

**JSON** : un objet racine avec un en-tête et la liste des aliments.

```json
{
  "format": "suivi-repas/aliments",
  "version": 1,
  "mandant": "REAL",
  "exporte_le": "2026-11-25T20:45:00Z",
  "aliments": [
    {
      "nom": "Riz basmati",
      "cuisinable": true,
      "rendement_cuisson": 2.5,
      "energie_kcal": 351, "glucides_g": 77.8, "sucres_g": 0.3, "lipides_g": 0.9,
      "acides_gras_satures_g": 0.2, "proteines_g": 8.1, "fibres_g": 1.6, "sel_g": 0.01,
      "index_glycemique": 58,
      "source": "Ciqual 2025"
    },
    {
      "nom": "Moutarde",
      "cuisinable": false,
      "energie_kcal": 151, "glucides_g": 3.5, "sucres_g": 2.4, "lipides_g": 11.3,
      "acides_gras_satures_g": 0.6, "proteines_g": 7.1, "fibres_g": null, "sel_g": 6.0,
      "index_glycemique": null
    },
    {
      "nom": "Pomme",
      "cuisinable": false,
      "energie_kcal": 52, "glucides_g": 13.8, "sucres_g": 10.4, "lipides_g": 0.2,
      "acides_gras_satures_g": 0, "proteines_g": 0.3, "fibres_g": 2.4, "sel_g": 0,
      "index_glycemique": 36,
      "poids_format_s_g": 120, "poids_format_m_g": 180, "poids_format_l_g": 220
    }
  ]
}
```

**CSV** : encodage UTF-8 avec BOM, séparateur `;`, séparateur décimal `,` ou `.` accepté à l'import (`,` à l'export), booléens `oui` / `non` (`true` / `false` acceptés à l'import), une ligne d'en-tête reprenant les noms de champs ci-dessus, **une ligne par aliment**. Une cellule vide signifie « non renseigné ».

```
nom;cuisinable;rendement_cuisson;energie_kcal;glucides_g;sucres_g;lipides_g;acides_gras_satures_g;proteines_g;fibres_g;sel_g;index_glycemique;icone;non_evalue_manuel;archive;reference_externe;source;poids_format_xs_g;poids_format_s_g;poids_format_m_g;poids_format_l_g;poids_format_xl_g
Riz basmati;oui;2,5;351;77,8;0,3;0,9;0,2;8,1;1,6;0,01;58;;non;non;9100;Ciqual 2025;;;;;
Moutarde;non;;151;3,5;2,4;11,3;0,6;7,1;;6;;;non;non;3017620422003;;;;;;
Pomme;non;;52;13,8;10,4;0,2;0;0,3;2,4;0;36;🍎;non;non;;;;120;180;220;
```

**Nom du fichier exporté** : `aliments-<MANDANT>-<AAAA-MM-JJ>.json` ou `.csv`.

**Règles d'import** (prévisualisation avant écriture, `docs/03-ux-et-parcours.md` §5.5.5) :

- **Erreurs bloquantes par ligne** (la ligne est rejetée, les autres restent importables) : `nom` vide, `cuisinable` absent ou invalide, valeur non numérique ou négative, `index_glycemique` hors 0 à 150, `rendement_cuisson` nul, négatif ou renseigné avec `cuisinable = false`, format (`poids_format_*_g`) nul, négatif ou non numérique, deux lignes du fichier portant le même nom.
- **Avertissement non bloquant** (affiché dans la prévisualisation, la ligne reste importable) : formats renseignés qui ne croissent pas strictement de XS à XL (`RG-REF-08`).
- **Doublons de nom avec un aliment existant** : choix explicite **Ignorer**, **Mettre à jour** ou **Créer** (avec possibilité d'appliquer le choix à tous les doublons).
- **Mise à jour** : seuls les champs renseignés dans le fichier remplacent les valeurs de l'aliment existant (formats compris) ; un champ vide ou absent laisse la valeur existante inchangée (un import ne peut donc pas effacer une valeur). Le changement de `cuisinable` sur un aliment déjà utilisé est rejeté (`RG-ETAT-05`).
- **Création** : les champs absents sont non renseignés.
- **Compte-rendu** : nombre d'aliments créés, mis à jour, ignorés, rejetés et `Non évalué`.
- **Exécution** : la lecture, les contrôles et la prévisualisation sont faits dans le navigateur (`shared/utils/format-aliments.js`) ; l'écriture passe par la fonction RPC `public.importer_aliments(p_mandant_id uuid, p_creations jsonb, p_mises_a_jour jsonb)` (`SECURITY INVOKER`, soumise à la RLS ; étendue aux champs de format par une **nouvelle** migration qui remplace la fonction, les clés absentes laissant les formats existants inchangés), en une seule transaction : si une seule ligne est refusée par la base, aucun aliment n'est créé ni modifié.

---

### 3.9. Calories actives de la journée (`RG-ACT-01` à `03`)

- **`calories_actives_jour`** (`Calories actives` d'une journée ; **absence de ligne = `0`**, aucune ligne à zéro n'est conservée) :
  - `id uuid primary key default gen_random_uuid()`
  - `user_id uuid not null default auth.uid() references auth.users(id) on delete cascade`
  - `mandant_id uuid not null references mandants(id) on delete restrict`
  - `jour date not null` (date calendaire locale, `RG-TMP-01`)
  - `kcal numeric not null check (kcal > 0 and kcal <= 20000)`
  - Contrainte d'unicité : `unique (user_id, mandant_id, jour)`.
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()` (déclencheur `maj_updated_at`).
  - RLS activée avec les quatre politiques habituelles (`user_id = auth.uid()` et `est_habilite_mandant(mandant_id)`) et droits `select, insert, update, delete` accordés à `authenticated`.
- **RPC `definir_calories_actives(p_mandant_id uuid, p_jour date, p_kcal numeric)`** (`SECURITY INVOKER`, soumise à la RLS) : refuse un mandant non habilité (`42501`) et une valeur nulle, négative ou supérieure à `20000` (`P0001`, message en français) ; `p_kcal = 0` **supprime** la ligne du jour, sinon `INSERT … ON CONFLICT (user_id, mandant_id, jour) DO UPDATE`. Atomique.
- **Migration** : `20261130010000_calories_actives.sql`, appliquée par collage dans le SQL Editor de Supabase (aucun `db push`). Test PGlite : `tests/sql/calories-actives.test.js`.
- **Lecture** : `calories-actives.service.js` (`lireCaloriesActives(mandantId, jour)`, `lireCaloriesActivesPeriode(mandantId, debut, fin)` → `{ jour: kcal }`, `definirCaloriesActives(mandantId, jour, kcal)`) ; validation et libellés purs dans `shared/utils/calories-actives.js`.
- **Effet sur la référence énergétique** (`RG-ACT-03`) : les vues Jour, Semaine, 7 jours et le pied de saisie lisent les calories actives des journées affichées et les passent à `ciblesEffectivesDuJour` ; les agrégats ne les lisent jamais. Une lecture en échec vaut `0`. Après enregistrement, la vue Jour de l'accueil est reconstruite.

### 3.10. Banque d'icônes (`RG-ICO-01` à `03`)

- Aucune donnée en base : la banque est un module pur `shared/utils/banque-icones.js` (emoji Unicode embarqués, mots-clés français, catégories ; `rechercherIcones(texte, categorie)`, `validerIcone(texte, { obligatoire })`, constantes `ICONE_RECETTE` = 🥣 et `ICONE_PLAT_PREPARE` = 🍱). Aucune dépendance externe ni CDN. Le sélecteur d'interface est `apps/mobile/selecteur-icone.js`. Les colonnes `types_prise_alimentaire.icone` et `aliments.icone` sont inchangées (aucune migration de données).

### 3.11. Recherche tolérante (module transverse)

- Module pur `shared/utils/recherche-texte.js` : `normaliserRecherche(texte)` (ligatures `œ`/`æ` développées, décomposition NFD sans diacritiques, minuscules, espaces compactés), `motsRecherche(requete)`, `correspondRecherche(texte, requete)` (tous les mots présents, requête vide = tout). Ré-exporté par `apps/mobile/dom.js` (`normaliserTexte`, `correspondRecherche`) et utilisé par `recherche-elements.js`, `banque-icones.js`, le Référentiel, la recherche d'ajout de la saisie, les bases courantes et la fiche de recette. **Interdit** de recoder une normalisation par écran. Test : `tests/unit/recherche-texte.test.js`.
- Filtre partagé Référentiel / recherche d'ajout de la saisie (E-04) : logique pure `shared/utils/filtre-referentiel.js` (`TYPES_REFERENTIEL`, `filtresParDefaut`, `elementRetenu`, `nbFiltresActifs`, `compteursFiltre`) et feuille `apps/mobile/feuille-filtre.js` ; `rechercherElements(…, { filtres })` remplace l'exclusion systématique des archivés. En saisie, les aliments, recettes et plats préparés sont chargés archivés compris ; seuls les actifs sont ajoutables.
- Référentiel : écran unique `referentiel.screen.js` (liste mêlée, état de filtre en mémoire : `types` (ensemble, tous actifs par défaut), `evalues` et `nonEvalues` (actifs par défaut, aliments seulement), `actifs` (actif par défaut) et `archives` (inactif par défaut), indépendants), lignes dans `lignes-referentiel.js`.

### 3.12. Copie d'un élément (`RG-CPY-01` à `05`, `F-CAT-05`)

- **Aucune migration, aucune nouvelle RPC, aucune contrainte d'unicité de nom** (`RG-CPY-02`) : la copie est une **création préremplie** (`RG-CPY-03`) qui réutilise les enregistrements existants (création d'aliment, RPC `enregistrer_recette`, création de plat préparé). Rien n'est écrit avant l'enregistrement de la fiche de création.
- Module pur `shared/utils/copie-element.js` : `preparerCopie(element, type)` retourne le brouillon de création (champs de `RG-CPY-01`, sans identifiant, archivage, base courante ni dérogation manuelle) ; `nomCopieParDefaut(nom)` retourne « <nom> (copie) » ; `nomDejaPris(nom, type, elements)` (comparaison par `normaliserRecherche`, 3.11) pour l'indication.
- Feuille `apps/mobile/feuille-copier.js` (nom, indication, Continuer / Annuler) ; ouverte par le ⋮ des fiches et par l'option `declencher` de `ligneGlissante` (gauche, 64 px) sur les résultats de la recherche unifiée.
- Saut vers l'aliment (`RG-LST-08`) : réutilise le mécanisme de `RG-LST-07` (fiche ouverte par-dessus, écran d'origine rouvert avec ses saisies en mémoire).
- Tests : unitaires de `preparerCopie` (par type, éléments non copiés), de `nomDejaPris` et de `nomCopieParDefaut` ; scénarios `CA-38` à `CA-40` ; rendu mobile `CA-41` (`NFR-SUP-UI-01`, `NFR-SUP-UI-03`).


## 4. Politiques de Sécurité (RLS) et Configurations Requises Côté Supabase

### 4.1. Principes RLS obligatoires (`NFR-SUP-SEC-01`)

- `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` est activé sur toutes les tables exposées : `mandants`, `habilitations`, `utilisateurs_autorises` (sans aucune politique), `types_prise_alimentaire`, `aliments`, `recettes`, `compositions_recette`, `plats_prepares`, `prises_alimentaires`, `elements_prise_alimentaire`, `calories_actives_jour`, `cibles_nutritionnelles`, `poids_reference`.
- L'accès est refusé par défaut au rôle `anon`.
- **Privilèges explicites** : les projets Supabase récents n'accordent aucun droit par défaut sur les nouvelles tables. Une migration accorde au seul rôle `authenticated` la lecture de `mandants` et `habilitations`, et la lecture / écriture des tables métier ; `anon` ne reçoit aucun droit, et `utilisateurs_autorises` reste inaccessible à tous les rôles de l'API.
- Fonction helper SQL `public.est_habilite_mandant(p_mandant_id uuid) returns boolean` (`SECURITY DEFINER`, `SET search_path = public`, droits d'exécution limités aux rôles requis) vérifiant :

```sql
exists (
  select 1
  from public.habilitations um
  join public.mandants m on m.id = um.mandant_id
  where um.user_id = auth.uid()
    and um.mandant_id = p_mandant_id
    and um.est_active = true
    and m.est_actif = true
)
```

- **Sur `habilitations`** : politique `SELECT` limitée à `user_id = auth.uid()` ; aucune politique `INSERT` / `UPDATE` / `DELETE` ouverte aux utilisateurs standard (les habilitations sont gérées par migration / seed ou par des privilèges d'administration contrôlés).
- **Sur `mandants`** : politique `SELECT` limitée aux mandants actifs pour lesquels l'utilisateur dispose d'une habilitation active (`exists (... habilitations ...)`).
- **Sur chaque table métier** (`types_prise_alimentaire`, `aliments`, `recettes`, `compositions_recette`, `plats_prepares`, `prises_alimentaires`, `elements_prise_alimentaire`, `cibles_nutritionnelles`, `poids_reference`) : les politiques `SELECT`, `INSERT`, `UPDATE`, `DELETE` exigent systématiquement `user_id = auth.uid()` **ET** `public.est_habilite_mandant(mandant_id)`.
- **`Mandant` actif** : la RLS garantit l'habilitation au mandant mais ne connaît pas le `Mandant` actif, mémorisé côté navigateur (`sessionStorage` pour l'onglet, `localStorage` pour le dernier `Mandant` de l'appareil, §5). Le filtrage par `Mandant` actif est appliqué systématiquement par les services (`mandant_id`), et les clés étrangères composites empêchent toute référence croisée entre mandants ou entre utilisateurs.

### 4.2. Configurations requises côté Supabase (hors code versionné)

Pour sécuriser l'ensemble du dispositif — l'accès aux données par utilisateur et par `Mandant`, ainsi que la maîtrise des personnes autorisées à utiliser le compte / projet Supabase — les configurations suivantes doivent être appliquées et vérifiées dans le projet Supabase :

1. **Maîtrise des personnes autorisées à utiliser l'application et le compte Supabase** :
   - **Accès au Dashboard Supabase / organisation** : limiter strictement l'accès au tableau de bord Supabase (ainsi qu'à la clé `service_role` et aux clés d'API d'administration) au seul compte administrateur propriétaire. Ne jamais partager la clé `service_role` ni l'intégrer au code frontend.
   - **Restriction d'accès aux comptes applicatifs (`RG-USR-01`, `RG-USR-02`)** : configurer Google OAuth dans Supabase Auth (Client ID et Client Secret Google configurés dans le Dashboard Supabase, jamais le Client Secret dans le dépôt Git). La liste des `Utilisateurs autorisés` est tenue exclusivement par l'administrateur dans la table `utilisateurs_autorises`, depuis le Dashboard. Tout compte Google absent de cette liste n'obtient aucune habilitation et se voit refuser tout accès par la RLS. Si le *hook* « before user created » est disponible dans l'offre gratuite, l'activer pour rejeter la création même de ces comptes.
   - **URLs de redirection et origines autorisées** : déclarer explicitement dans Supabase Auth (Site URL et Redirect URLs) et dans Google Cloud Console uniquement les origines autorisées (ex. URL locale de développement et URL de production HTTPS), sans wildcard permissif (`*`).
2. **Sécurisation de l'accès aux données par utilisateur et par `Mandant`** :
   - **Activation systématique de RLS** sur toutes les tables du schéma `public`, et vérification qu'aucune table sensible n'est laissée sans politique.
   - **Double verrou `auth.uid()` + `habilitations` (`REAL` / `TEST`)** : chaque table métier impose `user_id = auth.uid()` et l'appartenance active au `mandant_id` ciblé, empêchant toute lecture ou écriture croisée entre utilisateurs ou entre `REAL` et `TEST`.
   - **Surveillance des limites d'usage et de l'exposition publique** : la clé publique (`anon` / publishable) et l'URL Supabase étant visibles côté navigateur, conserver une RLS stricte, surveiller la consommation d'API / base / auth dans Supabase et maintenir le périmètre dans les limites de l'offre gratuite pour un usage personnel et familial restreint.

---

## 5. Authentification Google OAuth et Cycle de Vie du Mandant

1. **Sélection explicite à la première connexion (`RG-MND-02`, `F-AUTH-01`)** : sur l'écran `connexion` (première connexion sur l'appareil, après une déconnexion ou si le `Mandant` mémorisé n'est plus valide), l'utilisateur choisit explicitement `REAL` ou `TEST`. Aucun `Mandant` n'est présélectionné sur cet écran ni résolu par repli silencieux vers `REAL`.
2. **Stockage du `Mandant` et de la session (`RG-MND-02`, `F-AUTH-03`)** :
   - le `Mandant` actif d'un onglet est stocké dans `sessionStorage` (isolé par onglet, conservé durant la redirection Google OAuth) ;
   - le **dernier `Mandant` utilisé** est aussi stocké dans `localStorage` (partagé par les onglets, et par l'application installée sur Android). À l'ouverture d'un onglet sans `Mandant` en `sessionStorage`, si une session existe, ce `Mandant` est repris puis vérifié (point 3). Un changement de `Mandant` dans un onglet ne modifie pas les autres onglets déjà ouverts ;
   - la session Supabase (jeton d'accès et jeton de renouvellement) est conservée dans `localStorage` par la bibliothèque et renouvelée automatiquement ; l'application ne déconnecte jamais d'elle-même à la réouverture. Seuls la déconnexion volontaire, l'échec du renouvellement ou un compte sans habilitation ramènent à l'écran `connexion`.
3. **Retour OAuth et vérification d'habilitation (`RG-MND-03`, `F-AUTH-02`)** :
   - `auth.service.js` initialise et suit la session Supabase (`getSession`, `onAuthStateChange`, renouvellement de jeton, gestion des erreurs `401` / `403`).
   - `mandant.service.js` lit le `Mandant` dans `sessionStorage` (à défaut, le dernier `Mandant` dans `localStorage`) et vérifie via Supabase (`habilitations` + `mandants`) que l'utilisateur connecté est habilité sur ce `Mandant` et que celui-ci est actif.
   - Si la vérification échoue ou si aucun `Mandant` n'est mémorisé, l'accès aux données métier est bloqué et l'utilisateur est renvoyé vers la sélection explicite du `Mandant` ; le `Mandant` mémorisé invalide est effacé, la session Google est conservée si elle est valide.
   - Un compte authentifié sans aucune habilitation (absent de `utilisateurs_autorises`) reçoit un message explicite d'accès non autorisé et est déconnecté.
4. **Visibilité permanente et changement de `Mandant` (`RG-MND-04`, `F-AUTH-03`)** : le `Mandant` actif est affiché en permanence sur tous les écrans authentifiés. Un changement de `Mandant` (écran `configuration`) vérifie l'habilitation au `Mandant` cible, met à jour `sessionStorage` et `localStorage`, puis recharge entièrement l'application (rechargement de page) afin qu'aucun état du `Mandant` précédent ne subsiste ; la session Google est conservée. La **déconnexion** efface la session, `sessionStorage` et le `Mandant` mémorisé dans `localStorage`.
5. **Résilience réseau et erreurs (`F-AUTH-04`, `F-EDIT-05`, `NFR-SUP-REL-01`)** : toute lecture / écriture requiert une connexion réseau active. En cas d'erreur réseau, d'erreur Supabase ou de perte de contexte `Mandant` :
   - aucune réussite n'est affichée ;
   - un message clair est présenté ;
   - les données saisies à l'écran sont conservées.
6. **Session expirée pendant une saisie (`F-EDIT-05`)** : si le renouvellement du jeton échoue alors qu'une saisie de prise alimentaire est en cours, l'écran sérialise la saisie dans `sessionStorage` avec l'identifiant de l'utilisateur et le `Mandant` actif, puis lance la reconnexion Google. Au retour, la saisie n'est restaurée que si l'utilisateur et le `Mandant` sont identiques ; dans tous les cas, l'entrée est supprimée de `sessionStorage` immédiatement après lecture. Aucune autre donnée de saisie n'est stockée dans le navigateur.

---

## 6. Stratégie de Tests et Critères Techniques (`NFR-SUP-*`)

### 6.1. Organisation des tests par couche

- **Règles métier pures (`shared/utils/`) — `node --test`** : tests unitaires exécutés via le runner natif Node.js (`node --test`), couvrant :
  - les calculs nutritionnels en flottant (`RG-CAL-01` à `06`, pas d'arrondi intermédiaire, arrondi uniquement à l'affichage) ;
  - la conversion par le rendement de cuisson d'un aliment pesé cuit, la contribution `0` d'une pesée cuite sans rendement et la distinction `NULL` vs `0` (`RG-REF-03`, `RG-ETAT-01`, `RG-ETAT-02`, `RG-CAL-02`) ;
  - la lecture, la validation et la génération des fichiers d'import / export JSON et CSV (§3.8, `RG-REF-07`) ;
  - les fenêtres temporelles avec chevauchement et passage de minuit (`RG-TMP-03`, `RG-TMP-04`) et les jours de la semaine (`RG-TMP-08`) ;
  - les 3 moteurs de suggestions (`RG-SUG-01` à `03`) ;
  - les formats d'un aliment (`shared/utils/formats-aliment.js`, `RG-REF-08`) : liste ordonnée des formats définis, rejet de `0` et des valeurs négatives, avertissement d'ordre non croissant (avec formats manquants, égalités, un seul format) ; l'aide `RG-SUG-04` (puces de format sans consommer d'emplacement de `RG-SUG-03`, absence de puce sans format) ;
  - la portion en parts (`shared/utils/portion.js`, `RG-REC-05`) : modes disponibles selon `nombre_parts` et le poids total (Parts, Fraction, %, g), refus d'un nombre de parts nul, négatif ou décimal, conversion de `k` parts en fraction `k/N`, mode initial, présentation en « k parts » des portions de l'historique de dénominateur N, réouverture d'une ligne enregistrée ;
  - les valeurs par part (`RG-REC-06`, `RG-CAL-01`) : recette ÷ N, plat préparé saisi pour le plat entier ou aux 100 g (× poids total ÷ 100 puis ÷ N), absence de résultat sans `nombre_parts`, aucun arrondi intermédiaire ;
  - la banque d'icônes (recherche sans accents, catégories, validation de la saisie libre) et les calories actives (lecture d'une saisie, valeurs limites, `0` par défaut) ;
  - l'indicateur de position des barres (`✓` / `↑` / `↓` sans écart chiffré, `RG-CIB-03`) et le libellé « consommé / cible » de l'énergie ;
  - le positionnement par rapport aux cibles nutritionnelles, bornes incluses, plages ouvertes, cibles par kg selon la date d'effet du poids et cibles en pourcentage de la référence énergétique, avec et sans calories actives (`RG-CIB-02`, `RG-CIB-03`, `RG-CIB-06`, `RG-ACT-03`).
- **Base de données, contraintes et RLS — Supabase CLI + pgTAP** : tests SQL exécutés via Supabase CLI sur une instance Supabase locale (poste de développement ou CI), jamais sur le projet de production, dont le `Mandant` `TEST` sert uniquement aux essais manuels, en ciblant exclusivement le `Mandant` `TEST` (échec explicite si `TEST` est absent ou indisponible, sans repli sur `REAL`). Ils vérifient :
  - l'activation de RLS ;
  - le refus à `anon` ;
  - l'isolation entre utilisateurs ;
  - l'isolation stricte `TEST` vs `REAL` ;
  - le refus de tout accès à un compte absent de `utilisateurs_autorises` et l'inaccessibilité de cette table ;
  - le refus des références croisées entre utilisateurs ou entre mandants (clés étrangères composites) ;
  - le type de prise obligatoire, l'unicité des priorités et du type par défaut ;
  - le refus de changer le caractère cuisinable d'un aliment utilisé, et l'acceptation d'un changement de rendement ;
  - la cohérence entre `etat_aliment` et le caractère cuisinable de l'aliment, et l'absence de rendement sur un aliment à état unique ;
  - les formats et le nombre de parts : refus de `0` et des valeurs négatives dans `poids_format_*_g`, acceptation de `NULL` et d'un ordre non croissant (aucune contrainte d'ordre) ; refus d'un `nombre_parts` nul ou négatif ; `enregistrer_recette` avec et sans `nombre_parts` ; `importer_aliments` avec formats, sans formats, et en mise à jour avec clés absentes (formats existants conservés) ; la valeur `'FRACTION'` acceptée, `'PART'` refusée, et les lignes existantes migrées en `'FRACTION'` avec leurs numérateur et dénominateur inchangés ;
  - la suppression physique avec conservation de l'historique (`Élément supprimé`, valeur `0`, avertissement) ;
  - les calories actives (absence de ligne = `0`, `0` supprime la ligne, bornes, isolation entre utilisateurs) ;
  - les contraintes des cibles nutritionnelles (forme, base, bornes, énergie en valeur absolue) et l'unicité de `poids_reference` par date d'effet ;
  - la création des types de prise alimentaire et des cibles de départ à la première connexion, et la fonction de rétablissement des cibles de départ.
- **Services & UI mobile (`shared/services/`, `apps/mobile/`)** : tests ciblés des services sur les réponses en erreur, les refus d'accès et les coupures réseau (`NFR-SUP-REL-01`), complétés par des vérifications manuelles structurées sur mobile :
  - états chargement / vide / erreur / succès ;
  - conservation de la saisie en cas d'erreur ;
  - cibles tactiles ≥ 44×44 px (exception : champs de saisie, 36 px de haut, zone tactile 40 px) ;
  - focus / libellés ;
  - clavier virtuel (`docs/03` §4.9) : balise viewport `interactive-widget=resizes-content` (Chrome Android), repli par `visualViewport` (variable CSS `--clavier`, classe `clavier-ouvert`, iOS) dans `apps/mobile/clavier.js` ; `enterkeyhint` posé dynamiquement à la prise de focus (`next` puis `done` sur le dernier champ, `search` pour une recherche) ; Entrée n'enregistre jamais ;
  - affichage mobile (`NFR-SUP-UI-01`) : chaque écran modifié est contrôlé à 360 px et 393 px de large, avec police agrandie à 130 % ;
  - `prefers-reduced-motion` ;
  - exigences de fluidité / rapidité.

### 6.2. Matrice des critères techniques (`NFR-SUP-*`)

| Identifiant | Exigence technique | Méthode de vérification |
|---|---|---|
| `NFR-SUP-SEC-01` | RLS activée sur toutes les tables exposées ; politiques alignées sur les opérations, `auth.uid()` et l'habilitation au `Mandant` ; aucun contournement par fonctions / vues. | Revue des migrations SQL + tests pgTAP (`anon`, autre utilisateur, `TEST` vs `REAL`). |
| `NFR-SUP-AUTH-01` | Cycle complet d'authentification (initialisation, Google OAuth, sélection préalable du `Mandant`, déconnexion, renouvellement / expiration, erreurs) sans fuite de jeton ni fausse session active. | Tests ciblés de `auth.service.js` et `mandant.service.js` sur sessions absentes, valides, expirées et en erreur. |
| `NFR-SUP-REL-01` | Vérification systématique des erreurs Supabase et des erreurs réseau ; jamais de fausse réussite ; préservation des saisies utilisateur. | Tests ciblés des services en erreur / refus / réseau + scénarios de coupure réseau en saisie. |
| `NFR-SUP-MAINT-01` | Toute évolution de schéma, de contrainte ou de RLS passe par une nouvelle migration versionnée dans `supabase/migrations/`, sans réécrire l'historique appliqué. | Inspection des migrations + réinitialisation / application locale via Supabase CLI. |
| `NFR-SUP-UI-01` | Chaque écran reste lisible et sans chevauchement de 320 à 430 px de large, texte agrandi jusqu'à 130 % : les lignes d'en-tête (titre + valeur) ne passent pas à la ligne, et une étiquette ne se positionne jamais à l'intérieur d'un élément dimensionné en pourcentage mais dans la zone qui le contient. | Avant chaque push : contrôle aux largeurs 360 et 393 px, police 130 % (outils de développement du navigateur), puis sur l'appareil réel (Samsung S23). Captures automatisées comparées (Playwright) : à outiller. |
| `NFR-SUP-UI-02` | Les `Lignes compactes` (référentiel) mesurent 46 px de haut au plus pour une cible tactile de 44 px au moins ; l'`Écran d'item` laisse toujours visibles le champ actif et la barre d'action, clavier ouvert. | Contrôle à 360 et 393 px, police à 130 %, puis validation sur Samsung S23 (`CA-27`, `CA-30`). |
| `NFR-SUP-UI-03` | Avec le clavier virtuel ouvert (environ 50 % de la hauteur de l'écran), l'`Écran d'item` garde visibles et atteignables, sans défiler : l'en-tête, la portion (contrôle de mode jusqu'à quatre modes, champ, rail de puces dont les puces de format ou de parts), la note libre et le pied (valeurs résumées, Annuler, Mettre à jour). Le détail des valeurs est replié par défaut. | Contrôle à 360 et 393 px avec clavier ouvert, police à 130 %, puis validation sur Samsung S23 (`CA-27`, `CA-35`). |
| `NFR-SUP-UI-04` | Avec le clavier virtuel ouvert, la fiche aliment garde visibles l'en-tête, la ligne de quatre onglets sans troncature, le panneau affiché (grille de valeurs complète : 4 lignes de 2 champs ; grille des formats : 2 lignes de 3 champs) et le pied (statut, Annuler, Enregistrer) ; un seul panneau est affiché à la fois (onglets, points, balayage) ; le champ actif n'est jamais masqué par le clavier ; touche « Suivant » dans l'ordre de `RG-REF-01`. | Contrôle à 360 et 393 px avec clavier ouvert, police à 130 %, puis validation sur Samsung S23 (`CA-35`). |
| `NFR-SUP-UI-05` | Avec le clavier virtuel ouvert (environ 50 % de la hauteur de l'écran), la feuille d'un type de prise alimentaire (deux onglets Type et Horaires, jours en sept puces) et la feuille d'une cible (choix Forme et Base, champs de 40 px, unité dans le champ) gardent visibles l'en-tête de 48 px, le contenu utile et le pied fixe (Annuler, Enregistrer) ; le champ actif n'est jamais masqué ; la touche « Suivant » passe d'une valeur basse à la valeur haute. Panneaux à onglets partagés avec la fiche aliment (`apps/mobile/onglets-feuille.js`, classe `fiche-compacte`). | Contrôle à 360 et 393 px avec clavier ouvert, police à 130 %, puis validation sur Samsung S23 (`CA-37`). |
| `NFR-SUP-COMPAT-01` | Les évolutions de format et de schéma restent rétrocompatibles : un fichier d'import sans champs de format reste importable ; un fichier avec formats reste lisible par une version antérieure (champs ignorés) ; les prises, recettes et plats préparés existants gardent leurs portions et leurs valeurs ; seul le renommage de valeur `'PART'` → `'FRACTION'` touche des données existantes. | Tests d'import / export sur fichiers avec et sans formats (dont le fichier du Préparateur) ; tests SQL de migration sur des lignes existantes (`CA-34`). |
