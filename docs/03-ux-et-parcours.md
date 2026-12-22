# UX et Parcours — Suivi Nutritionnel Personnel (`docs/03-ux-et-parcours.md`)

## 1. Objet, Sources et Périmètre

Ce document décrit l'**expérience utilisateur** du socle **MVP (Mobile-first)** : l'architecture de navigation, les écrans et leurs zones, les briques d'interface transverses, les **parcours principaux** et les **états d'interface** (chargement, vide, erreur, incomplétude). Il traduit en écrans les fonctionnalités (`F-*`), règles de gestion (`RG-*`) et critères d'acceptation (`CA-*`) de `docs/02-specs-fonctionnelles.md`, sans en créer de nouvelles.

* **Sources** : le rôle de chaque document et leur hiérarchie sont fixés dans `01-vision-produit.md` §5 ; le présent document ne modifie aucune règle de gestion.
* **Terminologie** : tous les libellés d'écran, boutons et messages utilisent exclusivement les termes du dictionnaire (`00-dictionnaire-metier.md`), sans synonyme proscrit.
* **Propositions d'ergonomie** : les choix de présentation qui ne découlent pas directement du 02 sont signalés comme **[Proposition]**. Les arbitrages rendus et les questions qui restent ouvertes sont regroupés en section 10.
* **Périmètre** : celui du MVP (`01-vision-produit.md` §3) ; l'expérience Desktop, hors MVP, est esquissée en section 8.

---

## 2. Principes Directeurs de l'Expérience

* **UX-PRI-01 — Saisie en quelques secondes** : le parcours le plus fréquent (enregistrer une prise alimentaire habituelle) doit tenir en 3 à 4 taps depuis l'ouverture de l'application, grâce à la présélection du type (`RG-TMP-04`), à la copie d'une prise récente (`RG-SUG-01`), aux suggestions (`RG-SUG-02`, `RG-SUG-03`) et aux bases courantes (`RG-REF-06`).
* **UX-PRI-02 — Ne jamais bloquer la saisie** : un aliment absent du référentiel ou dont des valeurs manquent ne bloque rien ; il est créé à la volée comme `Aliment non évalué` (`RG-REF-02`, `RG-REF-05`). Les seuls blocages de validation sont ceux de `F-EDIT-05`.
* **UX-PRI-03 — Contexte de `Mandant` toujours visible** : le `Mandant` actif est affiché en permanence sur tous les écrans authentifiés (`RG-MND-03`), avec une distinction visuelle forte pour `TEST` afin d'éviter toute saisie réelle dans le mauvais contexte.
* **UX-PRI-04 — Transparence de l'incomplétude** : tout total qui intègre un `Aliment non évalué`, un `Élément partiellement évalué` ou un `Élément supprimé` porte le même indicateur visuel d'avertissement, à tous les niveaux (ligne, prise, journée, semaine, période glissante) (`RG-CAL-05`, `F-DASH-04`).
* **UX-PRI-05 — Valeurs absolues et repères choisis** : les `Valeurs nutritionnelles` et `Agrégats nutritionnels` sont affichés en valeurs absolues, arrondies à l'affichage seulement (`RG-CAL-01`). Le seul repère affiché est la `Cible nutritionnelle` définie par l'utilisateur (`RG-CIB-01` à `06`) : position par rapport à une valeur cible ou à une plage cible signalée par `✓` (vert), `↑` (surplus, orange) ou `↓` (déficit, bleu ardoise), sans écart chiffré (hors l'`Écart moyen` d'énergie de la vue 7 jours, 5.2.3), sans pourcentage de la cible atteinte ni message de recommandation (`RG-CIB-03`) ; l'énergie est lue « consommé / cible ».
* **UX-PRI-06 — Aucune perte silencieuse** : en cas d'erreur réseau, aucune réussite n'est affichée, un message clair est présenté et la saisie reste à l'écran (`F-AUTH-04`, `F-EDIT-05`).
* **UX-PRI-07 — Mobile-first tactile** : une main, pouce en bas d'écran : actions principales en partie basse, cibles tactiles d'au moins 44 × 44 px (exception : champs de saisie, 36 px de haut avec une zone tactile de 40 px), clavier numérique pour les grandeurs et portions.

---

## 3. Architecture de Navigation

### 3.1. Carte des écrans

Les identifiants d'écran reprennent les dossiers de `apps/mobile/screens/` définis dans `04-specs-techniques.md` §2.2.

| ID | Écran (dossier) | Fonctionnalités couvertes | Rôle |
| :--- | :--- | :--- | :--- |
| **E-01** | Connexion (`connexion`) | `F-AUTH-01` à `04` | Choix explicite du `Mandant`, connexion Google OAuth, messages d'accès refusé. |
| **E-02** | Accueil (`accueil`) | `F-DASH-01` à `04` | Lecture des `Agrégats nutritionnels` : journée, semaine calendaire, 7 derniers jours. |
| **E-03** | Journal (`journal`) | `F-JRN-01` à `03` | Liste chronologique des prises alimentaires d'une date, détail, actions. |
| **E-04** | Saisie d'une prise alimentaire (`saisie-prise-alimentaire`) | `F-EDIT-01` à `06` | Création et modification d'une `Prise alimentaire`. |
| **E-05** | Référentiel (`referentiel`) | `F-CAT-01` à `04` | Aliments, recettes, plats préparés, import / export de la table d'aliments. |
| **E-06** | Configuration (`configuration`) | `F-CFG-01` à `03` | Types de prise alimentaire et fenêtres temporelles, bases courantes, compte et `Mandant`. |

Les sous-écrans et feuilles (panneaux glissant depuis le bas de l'écran) sont décrits avec leur écran parent en section 5.

### 3.2. Navigation basse

Une barre de navigation basse fixe, présente sur tous les écrans authentifiés sauf pendant la saisie d'une prise alimentaire (E-04, écran plein focalisé) :

| Position | Onglet | Destination |
| :--- | :--- | :--- |
| 1 | Accueil | E-02 |
| 2 | Journal | E-03 |
| 3 (centrale, mise en avant) | **Bouton contextuel** (voir ci-dessous) | Selon l'écran |
| 4 | Référentiel | E-05 |
| 5 | Configuration | E-06 |

* Le bouton central est **contextuel** : même forme (rond, surélevé, icône « + »), libellé et action selon l'écran affiché.

| Écran | Libellé | Action |
| :--- | :--- | :--- |
| E-02 Accueil, E-03 Journal | **Prise** | Ouvre E-04 en création avec la date du jour (ou la date affichée sur E-03), l'heure courante et le type présélectionné (`F-EDIT-01`). |
| E-05 Référentiel (liste unique) | **Créer** | Ouvre un menu **Créer un aliment / une recette / un plat préparé** (5.5). Sur l'écran d'import, le bouton redevient **Prise**. |
| E-06 Configuration, menu principal | **Prise** | Ouvre E-04 en création. |
| E-06 > Types de prise alimentaire | **Type** | Ouvre la fiche *Ajouter un type* (seul point d'entrée de l'ajout : l'écran n'a pas de bouton d'ajout dans son contenu). |
| E-06 > Bases courantes | **Base** | Ouvre la feuille *Ajouter une base courante* (seul point d'entrée de l'ajout). |
| E-06 > Cibles nutritionnelles | **Actions** (⋮) | Ouvre un menu : **Rétablir les cibles de départ**, **Modifier le poids de référence**, **Historique du poids de référence** (5.6.3). Les cibles sont en nombre fixe : elles se modifient depuis leur ligne. |
* Référentiel et Configuration sont « hors séquence principale » (`02` §4.5, §4.6) : ils restent accessibles mais en périphérie de la barre.

### 3.3. En-tête permanent et bandeau de `Mandant`

* Chaque écran authentifié affiche un en-tête compact : titre de l'écran à gauche, **badge du `Mandant` actif** à droite (`RG-MND-03`, `F-DASH-01`).
* `REAL` : badge discret (texte `REAL`, couleur neutre).
* `TEST` : **[Proposition]** bandeau coloré pleine largeur sous l'en-tête (ex. orange, texte « Mandant TEST — données d'essai »), visible aussi dans E-04, pour qu'une saisie dans `TEST` ne soit jamais confondue avec l'usage réel.
* Un tap sur le badge ouvre la section Compte de E-06 (changement de `Mandant`, `F-CFG-03`).

### 3.4. Séquence des écrans

```mermaid
flowchart TD
    C[E-01 Connexion<br/>choix du Mandant puis Google OAuth] -->|habilitation vérifiée| A[E-02 Accueil]
    C -->|compte non autorisé ou Mandant non habilité| C
    A <--> J[E-03 Journal]
    A -->|indicateur d'incomplétude| J
    A -->|+ Prise alimentaire| S[E-04 Saisie]
    J -->|+ / Modifier| S
    S -->|Enregistrer ou Annuler| J
    J -->|Compléter un aliment| R[E-05 Référentiel]
    S -->|Compléter un aliment, feuille| S
    A <--> R
    A <--> G[E-06 Configuration]
    G -->|Se déconnecter| C
    G -->|Changer de Mandant| A
```

* Après enregistrement d'une prise alimentaire, l'utilisateur revient sur E-03 positionné sur la date de la prise, la prise enregistrée étant mise en évidence brièvement.
* Après **Annuler** dans E-04, retour à l'écran d'origine (E-02 ou E-03).

### 3.5. Date sélectionnée partagée

**[Proposition]** E-02 (vue Jour) et E-03 partagent une **date sélectionnée** unique (aujourd'hui à l'ouverture de l'application) : naviguer au jour précédent dans l'accueil puis ouvrir le journal affiche le même jour. La date sélectionnée est conservée durant la session (non persistée après rechargement).

### 3.6. Adresses des écrans

**[Proposition]** Routage par fragment d'URL, compatible avec un hébergement statique : `#/connexion`, `#/accueil`, `#/journal/2026-11-24`, `#/saisie-prise-alimentaire` (création), `#/saisie-prise-alimentaire/<id>` (modification), `#/saisie-prise-alimentaire/dupliquer/<id>` (route conservée, sans point d'entrée depuis le 05/12/2026), `#/referentiel/aliments`, `#/referentiel/recettes`, `#/referentiel/plats-prepares`, `#/configuration`. Le bouton « retour » du navigateur et du téléphone suit cette navigation et referme d'abord les feuilles ouvertes (4.9). Toute adresse authentifiée ouverte sans session ou sans `Mandant` valide renvoie vers E-01 (`04` §5).

---

## 4. Briques d'Interface Transverses

Ces briques relèvent du `design-system/` (`04` §2.1) et sont réutilisés à l'identique dans tous les écrans.

### 4.1. Indicateur d'incomplétude

* Pictogramme d'avertissement unique (triangle) accompagné d'un texte accessible, affiché à côté de tout total ou de toute ligne concernée (`RG-CAL-05`).
* Texte associé selon la cause, au tap ou en infobulle :
  * « Contient un aliment non évalué » ;
  * « Contient un élément partiellement évalué » ;
  * « Contient un élément supprimé » ;
  * plusieurs causes : liste des causes.
* Sur un agrégat (journée, semaine, période glissante), le tap sur l'indicateur mène au journal concerné (`F-DASH-04`).
* La valeur affichée reste la somme calculée avec les grandeurs manquantes valorisées à `0` (`RG-CAL-04`), jamais masquée.

### 4.2. Badges de statut

| Badge | Porté par | Règle |
| :--- | :--- | :--- |
| `Non évalué` | Aliment | `RG-REF-04` (automatique ou manuel). |
| `Partiellement évalué` | Recette, plat préparé | `RG-CAL-05`. |
| `Élément supprimé` | Ligne d'une prise alimentaire ou d'une recette | `RG-SUP-02` ; libellé en italique, valeur `0`. |
| `Archivé` | Aliment, recette, plat préparé, type de prise alimentaire | Visible seulement lorsque l'affichage des éléments archivés est activé ou dans l'historique. |
| `Base courante` | Aliment | `RG-REF-06`. |
| `Par défaut` | Type de prise alimentaire | `RG-TMP-02`. |

### 4.3. Bloc de valeurs nutritionnelles

* **Format compact** (cartes, lignes) : énergie en `kcal` seule.
* **Format complet** (détail) : les grandeurs dans l'ordre de `RG-REF-01` — Énergie, Lipides (dont acides gras saturés), Glucides (dont sucres), Protéines, Fibres, Sel — avec les sous-grandeurs en retrait. L'index glycémique n'apparaît que sur une ligne d'`Aliment` (jamais sur une recette, un plat préparé, une prise ou un agrégat, `RG-CAL-03`).
* **Arrondis** (`RG-CAL-01`) : entier pour `kcal` et IG, une décimale pour les grammes. Séparateur décimal : virgule.
* **Valeur non renseignée** : affichée `—` (tiret cadratin) dans une fiche d'aliment ou de plat préparé, distincte de `0` (`RG-REF-03`).
* **Choix d'affichage d'une recette ou d'un plat préparé** (`RG-REC-06`) : contrôle segmenté de 40 px de haut, sur **une seule ligne**, placé au-dessus d'un **bloc de valeurs unique**. Choix : **Entière** (**Entier** pour un plat préparé), **Par part** et **aux 100 g** ; seuls les choix possibles apparaissent (*Par part* si le `Nombre de parts` est défini, *aux 100 g* si le `Poids total` est connu) ; avec moins de deux choix, aucun contrôle (valeurs entières seules). Choix par défaut : *Par part* si défini, sinon *Entière* ; il n'est pas mémorisé (réinitialisé à chaque ouverture de la fiche). Le titre du bloc rappelle le choix (« Valeurs par part (÷ 8) »). Le bloc complet (ci-dessus) s'affiche à l'identique pour chaque choix, indicateur d'incomplétude compris.

### 4.4. Sélecteur de `Portion`

* Brique unique utilisée dans E-04 (ligne de prise) et dans les fiches de recette (poids des aliments).
* **Modes** (`RG-REC-03`, `RG-REC-05`) présentés en contrôle segmenté :
  * `Aliment` : `g` uniquement (le contrôle segmenté n'est pas affiché).
  * `Recette` / `Plat préparé` : `Fraction` et `%` toujours ; `g` présent **uniquement si le `Poids total` est renseigné**, sinon absent (pas grisé) pour éviter toute confusion (`CA-11`) ; **`Parts`** présent **uniquement si le `Nombre de parts` est défini**, sinon absent (pas grisé), et alors placé en premier. Ordre d'affichage : Parts, Fraction, %, g.
* **Saisie** : `g` et `%` via pavé numérique décimal ; `Fraction` via deux champs numérateur / dénominateur (ex. `1` / `4`) avec raccourcis `1/2`, `1/3`, `1/4` ; `Parts` via **un seul champ entier** (pavé numérique entier, sans virgule) suivi du dénominateur fixe en lecture seule (« parts sur 8 », « part sur 8 » pour `1`) et des raccourcis « 1 part » et « 2 parts » (`RG-REC-05`). Les valeurs supérieures à 100 % ou à l'élément entier sont acceptées (ex. `150 %`, `3/2`, `10` parts sur `8`). Une portion en parts est convertie à l'enregistrement en fraction `k/N`, une portion remplie par un format en grammes : la prise ne garde jamais « M » ni « 2 parts ».
* **Formats** (`RG-SUG-04`) : pour un aliment qui en possède, une puce par format défini, de XS à XL, libellée « M · 120 g » (taille en gras) ; un tap remplit le champ des grammes, qui reste modifiable. Aucun multiplicateur (« 1,5 M »). Ces puces forment un groupe à part, distinct des suggestions : elles n'en consomment aucun des 5 emplacements.
* **Suggestions** (`RG-SUG-03`) : jusqu'à 5 puces de portions du mode courant (ex. `120 g`, `1/4`, `50 %`, `3 parts`) ; un tap remplit le mode et la valeur. Pour une `Base courante` sans historique, la première puce est son grammage par défaut.
* **Mode initial** : **[Proposition]** celui de la première portion suggérée ; à défaut, `g` pour un aliment, `Parts` pour une recette ou un plat préparé dont le nombre de parts est défini, `Fraction` pour les autres. À la réouverture d'une ligne enregistrée, `Parts` est rétabli si sa fraction a pour dénominateur le nombre de parts actuel, sinon la portion s'affiche en `Fraction`.
* **Réalisation (MVP)** : dans l'`Écran d'item`, le sélecteur est compact (contrôle segmenté et champs sur une ligne) ; les raccourcis, les puces de format et les puces de portions suggérées sont réunis dans un seul `Rail` sous cette ligne (4.14, 4.15 et 5.4.2). Une portion incomplète fait compter la ligne pour `0` à l'écran et bloque l'enregistrement avec un motif.

### 4.5. Recherche unifiée

* Feuille plein écran avec champ de recherche focalisé et clavier ouvert.
* À côté du champ de recherche, un bouton **Filtre** ouvre la **même feuille que le Référentiel** (5.5.1) : types, aliments évalués / non évalués, éléments actifs / archivés, interrupteurs indépendants, compteur sur le bouton, réinitialisation. Par défaut : actifs seulement. Un élément archivé affiché sur demande est grisé, marqué `Archivé` et **non ajoutable** (`RG-SUP-02`). Le filtre est conservé le temps de la saisie de la prise.
* Résultats mêlant `Aliments`, `Recettes` et `Plats préparés` du `Mandant` selon le filtre, chacun précédé d'une icône de nature (aliment / recette / plat préparé) et suivi de ses badges (`Non évalué`, `Partiellement évalué`).
* Correspondance **tolérante** (module transverse `shared/utils/recherche-texte.js`, `04` §3.11) : insensible à la casse, aux accents (e, é, è, ê ; i, ï…) et aux ligatures (`oe` = `œ`, `ae` = `æ`) ; tous les mots saisis doivent figurer dans le nom, quel que soit leur ordre. La même règle s'applique à **toute recherche textuelle de l'application** (Référentiel, recherche unifiée, bases courantes, recherche d'aliments d'une recette, banque d'icônes).
* **Copier par glissement** (`RG-CPY-04`) : un glissement d'un résultat vers la gauche, déclenché en fin de geste (seuil de 64 px, fond bleu ardoise « Copier »), ouvre la feuille Copier (4.16). Poignée de glissement à droite de chaque résultat copiable. Absent dans la recherche des bases courantes.
* Dernière proposition de la liste, toujours visible dès qu'un texte est saisi : **« Créer l'aliment « <texte saisi> » »** (`RG-REF-02`).
* Utilisée en mode restreint aux `Aliments` dans la fiche de recette (avec l'action « Créer l'aliment », `RG-REF-02`) et dans la configuration des bases courantes (sans création). Un `Plat préparé` ou une `Recette` ne se crée jamais à la volée : uniquement depuis E-05.

### 4.6. Dialogues de confirmation et de suppression

* Toute action destructrice (supprimer une prise, une ligne de recette, un aliment, une recette, un plat préparé, un type) passe par un dialogue qui nomme l'objet et l'impact.
* **Dialogue de suppression d'un élément référencé** (`RG-SUP-01`, `RG-SUP-02`, `CA-09`) :
  * message : « Cet aliment est utilisé dans 12 prises alimentaires et 2 recettes. » ;
  * action recommandée mise en avant : **Archiver** (« Il ne sera plus proposé, l'historique reste intact. ») ;
  * action secondaire en rouge : **Supprimer définitivement** (« Les lignes concernées afficheront « Élément supprimé » et compteront pour 0. »), suivie d'une seconde confirmation ;
  * **Annuler**.
* **Élément non référencé** (`RG-SUP-03`) : simple confirmation « Supprimer définitivement <nom> ? ».

### 4.7. Messages et notifications

* **Notification brève** (bas d'écran, 4 s, sans action bloquante) : confirmation d'enregistrement, éléments ignorés lors d'une copie (`RG-SUG-01`), annulation possible quand elle a un sens.
* **Bandeau d'erreur persistant** (haut du contenu, jusqu'à résolution) : erreur réseau ou Supabase, avec action **Réessayer** (`F-AUTH-04`).
* **Avertissement non bloquant en ligne** : doublon `(Aliment, état)` dans une prise (`RG-REC-04`), état à la pesée manquant, rendement de cuisson non renseigné, etc.
* Les messages sont rédigés en phrases complètes, sans code technique, et n'affichent jamais de réussite tant que l'enregistrement n'est pas confirmé par le serveur.

### 4.8. Barre de grandeur (valeur, « dont » et cible)

Brique utilisée dans E-02 et dans le pied de E-04 pour lire **sur une seule barre** la valeur en cours, sa `Cible nutritionnelle` et, le cas échéant, la sous-grandeur « dont » (`RG-CIB-03`).

```text
Glucides 180 g ↓
dont sucres 35 g ✓                       (couleur du segment « dont »)
|█████▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓      ┃░░░░░░░░░░┃                |
     50                           220        260
```

* **Échelle** : de `0` à 1,2 fois la plus grande des valeurs repères (valeur cible ou bornes, « dont » compris), afin que la cible reste visible avec un espace libre à droite pour signaler qu'on peut la dépasser. Cet espace n'est compressé qu'une fois la valeur arrivée au bord droit : au-delà, l'échelle s'étend à la valeur, qui reste pleinement à droite (le remplissage occupe 100 % de la piste) et seuls les repères se rapprochent du bord gauche. Sans cible, l'échelle reste 1,2 fois la plus grande valeur affichée.
* **Remplissage principal** : la valeur de la grandeur (ex. glucides), depuis `0`.
* **Segment « dont »** : pour les lipides (dont acides gras saturés) et les glucides (dont sucres), la sous-grandeur est dessinée à l'intérieur du remplissage, depuis `0`, dans une teinte plus foncée de la même couleur. Il n'y a pas de barre séparée pour les sucres ni pour les acides gras saturés.
* **Cible de la grandeur** : en arrière-plan, une **bande hachurée** entre la valeur basse et la valeur haute pour une plage cible (une plage ouverte va jusqu'au bord de la barre ou part de `0`). Chaque borne renseignée, ou la valeur cible, est marquée par un **trait vertical de 3 px** (même épaisseur que la cible d'énergie), contenu dans la hauteur de la barre et lisible sur un remplissage foncé (liseré clair).
* **Cible de la sous-grandeur** (ex. sucres ≤ 50 g) : même trait vertical sur la barre, à la même échelle, sans bande hachurée ; sa valeur repère figure sur la ligne des valeurs repères, dans la couleur de la sous-grandeur.
* **Couleurs** : même logique pour toutes les grandeurs. Remplissage **vert** (`--couleur-dans-cible`) dans la plage ou dans la zone de la valeur cible, **orange** (`--couleur-surplus`, alias de `--ecart-positif-3`) au-dessus (surplus), **bleu ardoise** (`--couleur-deficit`, alias de `--couleur-principale`) en dessous (déficit) ; **gris neutre** sans cible. Le segment « dont » prend la **teinte foncée** du même sens (vert foncé, orange foncé = `--ecart-positif-4`, bleu ardoise foncé) selon sa propre cible. Le libellé « dont … », la valeur repère de sa cible et son segment partagent toujours la même couleur. Contrastes ≥ 4,5:1 sur le fond clair (seul thème en vigueur). Les mêmes teintes servent au graphique de la vue 7 jours (5.2.3). Le rouge n'est plus utilisé pour les barres (`--couleur-danger` reste réservé aux actions destructrices).
* **Au-dessus de la barre : des valeurs seulement.** Le titre de la grandeur, sa **valeur en cours** avec l'unité, puis la **position** par un symbole seul : `✓` vert dans la plage ou dans la zone de la valeur cible, `↑` orange au-dessus (surplus), `↓` bleu ardoise en dessous (déficit). **Aucun écart chiffré.** Pour l'énergie, la valeur est lue « consommé / cible » (« 1 214 / 1 841 kcal ») et la zone « dans la cible » est la valeur cible ± 100 kcal (`RG-CIB-03`). La sous-grandeur « dont » est sur **sa propre ligne** sous le titre, dans la couleur de son segment (elle sert de légende), avec sa valeur et son propre `✓` / `↑` / `↓`. Le symbole ne repose pas sur la couleur seule ; son libellé (« Dans la cible », « Hors cible, en dessous (déficit) », « Hors cible, au-dessus (surplus) ») est porté par le libellé accessible (`aria-label`, infobulle).
* **Sous la barre : les valeurs repères**, chacune placée sous son repère (nombres seuls, l'unité étant celle de la valeur en cours) : les deux bornes d'une plage (`220` et `260`), la borne unique d'une plage ouverte, la valeur d'une valeur cible, et sur **la même ligne** la valeur repère de la cible de la sous-grandeur (`50`), dans sa couleur. La barre d'énergie n'a pas de valeur repère : sa cible figure déjà dans « consommé / cible ». Seule mention textuelle conservée : « Cible non calculable… » lorsque la cible ne peut pas être calculée (5.2.1).
* **Sans cible** : la barre n'affiche que la valeur et le « dont », sans position ni valeur repère ; l'échelle est alors commune aux grandeurs exprimées en grammes de la vue.
* Si l'agrégat comparé est incomplet, l'indicateur d'incomplétude (4.1) accompagne la barre (`RG-CIB-04`).

### 4.9. Ergonomie mobile : actions fixes, annulation et bouton Retour

* **Barre d'action fixe** : sur toute feuille ou tout écran d'édition, les boutons de validation (Enregistrer, Créer, Ajouter…) et **Annuler** sont regroupés dans une barre collée en bas, toujours visible sans défiler ; les actions destructrices (Archiver, Supprimer) ne figurent plus dans les fiches : ce sont des actions de ligne, révélées par glissement (4.12).
* **Annuler partout** : chaque feuille et chaque écran d'édition propose **Annuler** (et ✕ en en-tête) sans recharger l'application. Si des champs ont été modifiés, une confirmation « Abandonner les modifications en cours ? » est demandée ; les feuilles de simple recherche n'en demandent pas.
* **Bouton Retour du smartphone** (historique du navigateur) : Retour ferme d'abord la feuille ou la boîte de dialogue ouverte (avec la même confirmation qu'Annuler), puis, pendant une saisie de prise alimentaire modifiée, demande de confirmer l'abandon, puis revient à l'écran précédent. Sur l'écran racine, un premier Retour affiche « Appuyez encore sur Retour pour quitter l'application. » ; un second dans les 3 secondes quitte. Aucune sortie involontaire de l'application.
* **Clavier virtuel** : quand le clavier s'ouvre, l'écran ou la feuille reste défilable jusqu'en bas, le champ actif est amené au centre de la zone visible et la barre d'action reste accessible au-dessus du clavier ; la navigation basse et le bloc de suggestions du pied de saisie sont masqués tant que le clavier est ouvert. Tous les champs numériques utilisent le clavier décimal (`inputmode="decimal"`, `numeric` pour les parts).
* **Touche d'action du clavier** : « Suivant » passe au champ de saisie suivant de la feuille ou de l'écran ; sur le **dernier** champ, la touche affiche « OK » et ferme le clavier **sans enregistrer** (l'enregistrement reste une action explicite de la barre d'action, qui vérifie les champs invalides). Dans un champ de recherche, la touche affiche « Rechercher » et ferme le clavier.
---

### 4.10. Calories actives du jour (`RG-ACT-01` à `03`)

* Bouton discret « 🔥 320 kcal actives » placé **à droite du total d'énergie du jour** (accueil vue Jour, carte Énergie uniquement ; l'écran Journal n'en affiche pas), `0 kcal actives` par défaut ; cible tactile ≥ 44 px, libellé accessible « Calories actives du jour : 320 kcal. Modifier ».
* Un clic ouvre une **feuille** « Calories actives » : rappel de la date, champ numérique décimal (virgule acceptée, vide = 0), mention « Elle s'ajoute à la cible d'énergie du jour et aux cibles qui en dépendent ; elle ne modifie pas les valeurs du jour », barre d'action **Annuler** / **Enregistrer** (4.9). Valeur refusée hors de `0` à `20 000` avec un message en français ; en cas d'échec réseau, la feuille reste ouverte avec l'erreur (jamais de fausse réussite). Après enregistrement, la nouvelle valeur apparaît sur le bouton ; sur l'accueil, la cible d'énergie et les cibles en % de l'énergie de la journée sont recalculées aussitôt (`RG-ACT-03`).
* La valeur suit la **date affichée** (jour précédent / suivant compris). Un échec de lecture n'empêche pas l'écran de s'afficher : le bouton reste à `0` et une notification signale l'erreur.

### 4.11. Sélecteur d'icône et banque d'icônes (`RG-ICO-01` à `03`)

* Un **bouton carré** affiche l'icône courante (ou « ＋ » si aucune) ; il remplace les champs « Icône » de la fiche d'un type de prise alimentaire (obligatoire) et de la fiche aliment (facultative).
* Un tap ouvre une **feuille pleine** : champ de recherche (« pâtes, pomme, soupe… », insensible à la casse et aux accents, tous les mots saisis doivent correspondre), puces de catégories dans un Rail (4.14) sans titre (**Toutes**, Moments, Fruits, Légumes, Féculents, Viandes poissons œufs, Laitages, Plats, Douceurs, Boissons, Divers), grille d'icônes (cibles ≥ 48 px, libellé accessible « Icône 🍝 (pates, spaghetti) »), champ « ou collez un emoji » avec **Utiliser**, et **Aucune icône** lorsque l'icône est facultative. Un tap sur une icône la choisit et ferme la feuille ; aucun message « Abandonner les modifications ? » pour cette feuille de simple choix.
* Message « Aucune icône ne correspond. Essayez un autre mot ou collez un emoji ci-dessous. » si la recherche est vide ; saisie libre de plus de 8 caractères ou avec espace refusée.
* Les suggestions rapides de la fiche type (puces d'emoji) restent affichées sous le bouton.
* **Icônes fixes** : 🥣 pour les recettes, 🍱 pour les plats préparés, partout (listes du référentiel, recherche unifiée de la saisie, lignes de prise) ; 🥄 pour un aliment sans icône dans la recherche.

### 4.12. Glisser pour agir (swipe-to-action) et copie d'une prise

* **Principe** : sur toute liste d'éléments (prises du journal, lignes de la saisie, aliments / recettes / plats préparés du référentiel, types de prise, bases courantes, lignes d'une recette en édition, historique du poids), le **tap** reste l'action par défaut (déplier le détail, ou ouvrir la fiche quand il n'y a pas de détail) ; **toutes les autres actions** (Modifier, Archiver, Restaurer, Supprimer, Copier, Retirer) sont **déclenchées en fin de glissement** de la ligne (`RG-LST-03`). Les cibles nutritionnelles n'ont pas de glissement : leur ligne ouvre la fiche au tap.
* **Glissements déclenchés en fin de geste (`RG-LST-03`, `RG-LST-06`)** : **règle unique pour toutes les listes**. L'action part au relâchement (seuil de 64 px) et la ligne revient seule en place ; un fond coloré, derrière la ligne, annonce l'action visée ; un glissement trop court ne déclenche rien. Vers la gauche : **Modifier** (court), puis, au-delà de 150 px, **Supprimer** (fond rouge ; dialogue 4.6 le cas échéant). Vers la droite : **Copier** (prise du journal) ou **Archiver / Restaurer** (référentiel, types de prise). Une liste sans modification possible n'a que la seule action de retrait : **Retirer** à gauche (saisie, bases courantes, lignes d'une recette). **Toute suppression, tout retrait et tout archivage par glissement est annulable pendant 4 s** (notification « Annuler ») : une suppression est **différée** (l'élément est masqué puis n'est supprimé qu'au bout des 4 s, ou en quittant l'application), si bien que l'annulation le rétablit à l'identique, y compris une prise dont une ligne est « Élément supprimé ». Seule exception : la suppression faite depuis le menu ⋮ de l'écran d'édition d'une prise ayant une ligne « Élément supprimé » n'est pas annulable. Pas de bouton révélé ni de cran ouvert ; équivalents au clavier : flèches gauche / droite, Suppr.
* **Aucun cran** : l'ancien mode à boutons révélés (crans) n'est plus utilisé par aucune liste ; le composant `ligneGlissante` le conserve provisoirement, jusqu'à la validation sur le Samsung S23, avant retrait.
* **Compatibilité** : le geste n'est retenu que s'il est nettement horizontal (le défilement vertical de la page reste libre) ; il ne crée aucune entrée d'historique (le bouton Retour du smartphone garde son comportement, 4.9) ; il est ignoré lorsqu'il démarre dans un champ de saisie ; les boutons restent accessibles au clavier et aux lecteurs d'écran (le focus révèle les actions ; flèche gauche / droite sur la ligne).
* **Actions par ligne** : prise du journal — gauche *Modifier* puis, plus loin, *Supprimer*, droite *Copier* ; ligne d'élément de la saisie — gauche *Retirer* ; aliment, recette, plat préparé — gauche *Modifier* puis *Supprimer* (dialogue 4.6), droite *Archiver* (ou *Restaurer* si archivé) ; type de prise — gauche *Modifier* puis *Supprimer*, droite *Archiver* (archivé : *Restaurer*) ; base courante — gauche *Retirer* ; ligne d'une recette en édition — gauche *Retirer* (annulable 4 s) ; résultat de la recherche unifiée — gauche *Copier* (`RG-CPY-04`) ; poids de l'historique — gauche *Modifier* puis *Supprimer* (confirmation, puis annulation 4 s) ; cible — aucune.
* **Poignée de glissement** : chaque ligne glissante affiche un liseré de 10 px (fond `--couleur-fond`, filet `--couleur-bordure`, trois points `--couleur-texte-secondaire`) sur le bord du côté où un glissement est possible : **à droite** si la ligne a des actions à gauche du geste (glissement vers la gauche), **à gauche** si elle en a vers la droite (Copier). Les deux côtés sont donc marqués pour une prise du journal. Le contenu de la ligne réserve 10 px de ce côté pour ne jamais être recouvert. La poignée est **décorative** (`aria-hidden`) ; la ligne porte une `aria-description` « Actions disponibles : Modifier, Supprimer par glissement vers la gauche ; Copier par glissement vers la droite ». Elle reste affichée tant que le glissement est possible de son côté. La forme (points + filet) porte le signal, pas la couleur seule ; la zone tactile reste la ligne entière (≥ 44 px de haut).
* **Couleur des actions *Archiver*** : taupe « carton d'archive » `--couleur-archiver` (`#6d5d4b`, contraste 6,33:1 avec un texte blanc), distincte du bleu ardoise des actions courantes (*Modifier*, *Restaurer*), de l'orange du surplus, de l'ambre d'avertissement et du rouge de *Supprimer*. Elle s'applique au fond du glissement et aux boutons pleins « Archiver » des dialogues (4.6, archivage d'un type de prise). *Supprimer* reste rouge (`--couleur-danger`).
* **Copier une prise** : place dans le presse-papiers les éléments de la prise au format compact « <élément1>(<quantité1>); <élément2>(<quantité2>); … », la quantité étant la `Portion` saisie (« Poulet(150 g); Riz(1/2); Huile(10 g) »). Une notification confirme « Prise alimentaire copiée. »

### 4.13. Sélecteur de vues et glissement entre vues (accueil, `F-DASH-05`)

* **Sélecteur** : piste grise arrondie à trois segments (Jour, Semaine, 7 jours) ; une pastille blanche (le curseur) se place sous la vue courante, qui est en bleu ardoise et en gras. Le curseur glisse d'une vue à l'autre ; pendant un glissement, il suit le doigt. Rôle `tablist` / `tab` ; flèches gauche et droite au clavier.
* **Glissement** : un glissement horizontal sur la zone de contenu (hors navigation de date, hors lignes glissantes) passe à la vue suivante (vers la gauche) ou précédente (vers la droite), **avec bouclage**. Le geste n'est retenu que s'il est nettement horizontal (mêmes seuils que 4.12), le défilement vertical reste au navigateur et aucune entrée d'historique n'est créée : le bouton Retour est inchangé. Un geste franc (au moins 48 px ou un cinquième de la largeur, ou un geste vif) change de vue ; sinon le contenu revient en place. La date et la semaine affichées ne changent pas.
* **Mouvement réduit** : avec `prefers-reduced-motion`, le contenu et le curseur changent sans animation.
* **Autre usage** : le même geste, avec les mêmes seuils, fait passer d'une prise alimentaire à l'autre dans E-04 en modification (5.4.6, `F-EDIT-06`).

### 4.14. Rail : rangée de puces défilante

* **Rôle** : composant unique pour toute rangée de puces qui défile horizontalement (Suggestions de la saisie, catégories du sélecteur d'icône). Il rend le défilement visible.
* **Structure** : carte (surface, bordure, rayon moyen) contenant, de haut en bas, un titre facultatif avec un compte facultatif, la rangée de puces, puis une piste de position.
* **Groupes** : un Rail peut réunir deux groupes de puces séparés par un filet vertical de 1 px (ex. puces de format, puis portions suggérées, 4.15) ; fondu, piste et amorce portent sur l'ensemble de la rangée. Les puces d'un groupe de formats ont un fond teinté, un libellé complet (« M · 120 g ») et la taille en gras.
* **Fondu de bord** : un fondu de 32 px apparaît du côté où il reste des puces : à droite au départ, des deux côtés au milieu, à gauche seulement en bout de rangée. Sans débordement, aucun fondu.
* **Piste de position** : barre de 48 px sous la rangée, curseur de largeur proportionnelle (au moins 20 %), masquée sans débordement.
* **Amorce** : à l'affichage, les puces glissent une seule fois de 28 px vers la gauche puis reviennent. Avec `prefers-reduced-motion`, aucune animation.
* **Barre de défilement native** masquée ; la rangée garde `overscroll-behavior-x: contain`.
* **Gestes** : un glissement horizontal qui commence dans un Rail défile la rangée ; il ne déclenche ni le glissement entre vues (4.13) ni le passage d'une prise à l'autre.
* **Accessibilité** : la rangée est un groupe nommé ; les puces restent des boutons atteignables au clavier ; la piste est décorative (`aria-hidden`).

### 4.15. Ligne compacte et Écran d'item (`RG-LST-01`, `RG-LST-06`, `NFR-SUP-UI-02`)

* **Ligne compacte** : 46 px de haut, une seule ligne : icône ou heure, nom, valeur principale à droite ; au plus un indicateur de statut (point ambre pour un `Aliment non évalué`). Cible tactile = la ligne entière. Badges, note libre, rendement et ⓘ ne figurent plus sur la ligne.
* **Écran d'item** : écran plein ouvert au tap d'une ligne d'élément de prise (ou après la recherche, pour un ajout). **Conçu pour la moitié haute de l'écran** : le clavier virtuel en occupe environ la moitié, et tout l'essentiel doit rester visible et atteignable sans défiler (`NFR-SUP-UI-03`).
  * **En-tête d'une ligne (48 px)** : icône de nature (recette, plat préparé) et nom, badge d'incomplétude éventuel, ⋮ (**Modifier dans le référentiel** ; **Copier** (4.16, `RG-CPY-04`) ; **Retirer de la prise** pour un élément déjà présent ; règle générique `RG-LST-07`) et ✕. **Modifier dans le référentiel** ouvre la fiche de l'aliment, de la recette ou du plat préparé en édition par-dessus l'écran ; à son enregistrement, la fiche se ferme et l'écran d'item se rouvre avec les saisies en cours et l'élément à jour.
  * **Portion sur une ligne, puis un Rail** : sur une seule ligne, le contrôle segmenté à gauche (**Parts** si le nombre de parts est défini, **Fraction**, **%**, **g** pour une recette ou un plat préparé, `g` seulement avec un poids total ; **Cru / Cuit** pour un aliment cuisinable, aucun présélectionné) et le champ de saisie à droite (« 1 / 6 », nombre de parts, pourcentage ou grammes) ; un aliment à état unique n'a que le champ des grammes. Dessous, un **`Rail`** pleine largeur (4.14 : carte bordée, fondu de bord, piste de position) réunit, **dans cet ordre**, (1) les puces d'aide du mode courant : **puces de format** « M · 120 g » pour un aliment qui en a (`RG-SUG-04`), raccourcis 1/2, 1/3, 1/4 en mode Fraction, « 1 part » et « 2 parts » en mode Parts ; (2) un filet vertical ; (3) les **portions suggérées du mode courant** (`RG-SUG-03`, jusqu'à 5, indépendantes des formats) : changer de mode change le contenu du Rail. Formats et parts ne créent **aucune ligne supplémentaire** : ils prennent place dans le Rail déjà prévu (`NFR-SUP-UI-03`). Rail masqué sans puce. Cibles tactiles de 40 px au moins pour les puces et champs, 44 px pour les boutons d'action. Si la ligne ne tient pas (police agrandie, quatre modes), le champ passe dessous ; ce cas est à contrôler à 360 px et 130 % (O-3).
  * **Note libre sur une ligne** : le libellé est dans le placeholder (« Note libre : ex. poêlé, fait maison »).
  * Lien **Compléter l'aliment** le cas échéant ; avertissements (rendement de cuisson, doublon) sous les champs.
  * **Détail des valeurs de la portion replié** (« ▸ Détail des valeurs de la portion ») : il ne s'ouvre qu'à la demande.
  * **Pied fixe de deux lignes**, au-dessus du clavier : « Portion : 595 kcal » et P · G · L, puis la barre d'action (Annuler, Mettre à jour ou Ajouter à la prise). Clavier : 4.9.
* **Aucune édition en ligne** : un champ de saisie ne figure jamais dans une liste d'éléments de prise.

### 4.16. Feuille Copier et copie d'un élément (`RG-CPY-01` à `05`)

* **Feuille Copier** : feuille basse (comme les feuilles Type et Cible), ouverte depuis le ⋮ d'une fiche ou par le glissement d'un résultat de recherche. Titre « Copier l'aliment / la recette / le plat préparé », champ **Nom de la copie** focalisé, préremplie « <nom> (copie) » et sélectionnée, clavier ouvert. Indication ambre non bloquante sous le champ si le nom existe déjà ; **Continuer** désactivé si le nom est vide ; **Annuler** ferme la feuille sans rien créer.
* **Ensuite** : la fiche de création de l'élément s'ouvre préremplie (5.5.2 à 5.5.4), par-dessus l'écran d'origine, avec le bouton **Créer** habituel. L'élément n'existe qu'à cet enregistrement (`RG-CPY-03`).
* **Depuis l'Écran d'item** (menu ⋮ → **Copier**) : retour sur l'`Écran d'item` rouvert sur la copie, `Portion`, état et note en cours conservés ; la ligne ne change qu'à la validation.
* **Retour** : depuis la recherche d'une prise, retour sur l'`Écran d'item` de la copie ; depuis la recherche d'aliments d'une recette, retour sur la petite feuille de poids de la ligne ajoutée ; depuis une fiche, retour sur la fiche d'origine, liste rafraîchie (`RG-CPY-05`).
* **Sauts vers l'aliment** (`RG-LST-08`) : dans la petite feuille d'une ligne de recette en édition, bouton ↗ à gauche de ✕ ; la pile d'écrans est limitée à prise → recette → aliment, et le retour revient toujours d'un cran.

## 5. Écrans Détaillés

### 5.1. E-01 — Connexion (`connexion`)

**Finalité** : entrer dans un `Mandant` explicitement choisi, avec un compte Google autorisé. L'écran n'apparaît qu'à la première connexion sur un appareil, après une déconnexion, ou si la session ou le `Mandant` mémorisé ne sont plus valides : sinon l'application s'ouvre directement sur E-02 dans le dernier `Mandant` utilisé (`RG-MND-02`).

**Contenu** :
1. Nom et icône de l'application.
2. Titre « Choisissez le mandant ».
3. Deux cartes radio de grande taille, **aucune présélectionnée** (`RG-MND-02`, `CA-01`) :
   * `REAL` — « Usage réel » ;
   * `TEST` — « Essais et tests ».
4. Bouton **Se connecter avec Google**, désactivé tant qu'aucun `Mandant` n'est choisi.

**Comportements** :
* Au tap sur le bouton, le `Mandant` choisi est mémorisé (onglet et appareil) puis l'utilisateur est redirigé vers Google (`04` §5).
* Au retour, un indicateur « Vérification de l'accès… » s'affiche pendant le contrôle d'habilitation (`RG-MND-03`).
* Succès : arrivée sur E-02.

**États d'erreur** :
* Compte absent de la liste des utilisateurs autorisés (`RG-USR-02`, `CA-13`) : « Ce compte Google n'est pas autorisé à utiliser l'application. » L'utilisateur est déconnecté et reste sur E-01.
* Compte autorisé mais sans `Habilitation` sur le `Mandant` choisi : « Votre compte n'a pas accès au mandant TEST. Choisissez un autre mandant. » Retour au choix du `Mandant`, aucune sélection.
* Réseau indisponible : bandeau d'erreur et bouton désactivé jusqu'au retour du réseau.

### 5.2. E-02 — Accueil (`accueil`)

**Finalité** : lire en un coup d'œil le détail de ses `Valeurs nutritionnelles` de la journée et leur position par rapport à ses `Cibles nutritionnelles` (`F-DASH-01`, `F-DASH-02`, `RG-CIB-01` à `07`). Aucune gestion de prise alimentaire n'y est proposée, hormis le bouton central de la navigation basse.

**Structure** : la **vue Jour détaillée** est la vue principale, affichée à l'ouverture. Un **sélecteur segmenté à curseur** en haut de l'écran (4.13) indique la vue courante et donne accès aux vues **Semaine** et **7 jours** (`F-DASH-03`), qui restent dans le MVP ; un glissement horizontal sur la zone de contenu change aussi de vue (`F-DASH-05`).

#### 5.2.1. Vue Jour détaillée (`F-DASH-02`, `RG-CIB-03`)
* Navigation de date : `‹` jour précédent, date affichée (« Lundi 24 novembre », « Aujourd'hui » le cas échéant), `›` jour suivant ; un tap sur la date ouvre un calendrier.
* **Carte Énergie** en tête : sur une première ligne, le libellé « Énergie » et les **calories actives du jour** à droite (4.10, `RG-ACT-02`) ; en dessous, en grand, « consommé / cible » (« 1 214 / 1 841 kcal », ou « 1 214 kcal » sans cible d'énergie) avec l'indicateur d'incomplétude le cas échéant (`F-DASH-04`) ; puis la barre seule (4.8) avec le trait de la cible, sans libellé ni valeur repère. La cible affichée est la `Référence énergétique` du jour : cible d'énergie + calories actives (`RG-CIB-02`, `RG-ACT-03`).
* **Une barre de grandeur par grandeur** (4.8), dans l'ordre de `RG-REF-01` : Lipides (avec le segment « dont acides gras saturés »), Glucides (avec le segment « dont sucres »), Protéines, Fibres, Sel. Chaque barre montre à la fois la valeur en cours (au-dessus), la position par `✓` / `↑` / `↓`, la sous-grandeur sur sa propre ligne, et les valeurs repères de la cible éventuelle (en dessous), sans phrase ni écart chiffré (4.8).
* Si aucune cible n'est définie, un encart discret propose « Définir mes cibles nutritionnelles » (lien vers 5.6.3). Si une cible relative ne peut pas être calculée pour la journée (aucun `Poids de référence` applicable à cette date, ou cible en pourcentage sans cible d'énergie), la grandeur est affichée sans repère avec la mention « Cible non calculable : poids de référence manquant à cette date » ou « … cible d'énergie manquante » (`RG-CIB-04`, `RG-CIB-06`).
* Lien « Voir le journal du jour » vers E-03 à la même date.
* **Journée sans prise alimentaire** : valeurs à `0`, mention « Aucune prise alimentaire ce jour », ni indicateur d'incomplétude ni positionnement par rapport aux cibles (`RG-CIB-03`).

#### 5.2.2. Vue Semaine (`F-DASH-03`)
* Navigation : `‹` semaine précédente, « Semaine du 23 au 29 novembre », `›` semaine suivante. La semaine calendaire va du lundi au dimanche.
* Carte principale : **`Moyenne journalière`** de chaque grandeur (calculée sur les seuls jours comportant au moins une prise alimentaire), chacune avec sa barre de grandeur, comme dans la vue Jour (`RG-CIB-03`) ; mention du nombre de jours pris en compte (« Moyenne sur 5 jours avec prises »). L'`Agrégat nutritionnel` total de la semaine est affiché en dessous, sans repère de cible (les cibles sont journalières).
* Liste des 7 jours (lundi à dimanche) : date, indicateur d'incomplétude et énergie du jour lue « consommé / cible » comme dans la carte Énergie de la vue Jour (« 1 850 / 2 150 kcal », ou « 1 850 kcal » sans cible d'énergie), la cible étant la `Référence énergétique` du jour (cible d'énergie + calories actives, `RG-ACT-03`), sans symbole ✓ / ↑ / ↓ ; un jour sans prise affiche `—`. Un tap sur un jour ouvre E-03 à cette date (`F-DASH-04`).
* Si aucune prise n'existe dans la semaine : `Moyenne journalière` affichée `—`, sans positionnement.

#### 5.2.3. Vue 7 jours (`F-DASH-03`)
* Période glissante des 7 derniers jours, se terminant aujourd'hui inclus.
* **Avec une cible d'énergie** : graphique « Écart à la dépense énergétique » par jour : énergie consommée (calories des prises alimentaires) moins `Dépense énergétique` du jour, égale à la cible d'énergie (assimilée au `Métabolisme de base (BMR)`) + `Calories actives` du jour (`RG-ACT-03`). Barres verticales de part et d'autre d'une ligne zéro (au-dessus : apport supérieur à la dépense ; au-dessous : inférieur), sans légende. Chaque barre porte à son extrémité une **étiquette** donnant l'écart du jour en kcal, signé et sans unité (« +80 », « −215 », « 0 »), au-dessus d'une barre positive et au-dessous d'une barre négative ; pas d'étiquette pour un jour sans prise alimentaire ni dans le graphique sans cible d'énergie.
  * **Couleurs** : **vert** pour un écart de 100 kcal au plus en valeur absolue (dans la cible, même zone que la barre d'énergie) ; au-delà, orange pour un écart positif (au-dessus de la ligne), bleu ardoise pour un écart négatif ; trois nuances par couleur selon |écart| : normale ≤ 300 kcal, sombre ≤ 500 kcal, très sombre au-delà. La nuance normale porte un liseré de la nuance sombre pour rester visible sur la carte (contraste ≥ 3:1) ; le sens reste lisible sans la couleur (position par rapport à la ligne zéro, libellé du jour).
  * **Écart moyen** : sur la ligne du titre du graphique, à droite, la pastille `−215 kcal/j`, sans libellé ni nombre de jours affichés (le nombre de jours figure dans son libellé accessible et son infobulle) : `Écart moyen` des seuls jours où l'énergie consommée et la `Dépense énergétique` sont connues (au moins une prise alimentaire, cible d'énergie), aujourd'hui inclus (Q8). La valeur est une pastille de la couleur et de la nuance qu'aurait une barre de même écart (vert si |écart| ≤ 100 kcal, sinon orange ou bleu ardoise, nuances selon les seuils 300 et 500 kcal ; texte foncé sur les nuances normales, blanc sinon), précédée du symbole `✓` seulement lorsque l'écart est dans la cible (hors de la cible, le signe `+` ou `−` porte le sens, sans flèche) ; son libellé accessible énonce le sens (« Écart moyen de 215 kilocalories par jour, sous la dépense, sur 5 jours »). Ligne absente si aucun jour ne convient.
* **Aucun texte explicatif** : ni légende, ni invitation à définir une cible, ni mention du mode de calcul (révision du 30/11/2026).
* **Sans cible d'énergie** : barres verticales de l'énergie (`kcal`) par jour, sans écart moyen.
* Dans les deux cas, les jours incomplets portent l'indicateur au-dessus de la barre  ; les barres ne sont pas interactives.
* Sous le graphique : `Moyenne journalière` de chaque grandeur avec sa barre de grandeur, sans mention du nombre de jours pris en compte. L'`Agrégat nutritionnel` total de la période n'est pas affiché.
* Aucun texte ni bouton sous le graphique, et aucune action au tap sur une barre (révision du 05/12/2026). Dans les vues Semaine et 7 jours, le tap sur l'indicateur d'incomplétude d'un agrégat de période mène au journal du premier jour incomplet.

### 5.3. E-03 — Journal (`journal`)

**Finalité** : consulter et gérer les prises alimentaires d'une date (`F-JRN-01` à `03`).

**Contenu** :
1. Navigation de date identique à la vue Jour de E-02 (date partagée, 3.5).
2. Rappel compact du total du jour (`kcal` + indicateur d'incomplétude), sans **calories actives** : elles ne sont ni affichées ni modifiables sur cet écran (4.10, `RG-ACT-02`).
3. Liste chronologique des **cartes de prise alimentaire** (`F-JRN-01`) :
   * heure (`08:15`), icône et libellé du `Type de prise alimentaire` ;
   * énergie de la prise en `kcal` et indicateur d'incomplétude ;
   * **prise repliée** : sur une même ligne, le résumé des éléments (3 premiers noms puis « +2 »), sans bouton d'action visible : les actions sont déclenchées par glissement de la carte (vers la gauche **Modifier**, vers la droite **Copier**, 4.12, `F-JRN-03`).
4. Un tap sur la carte la **déplie** (`F-JRN-02`) :
   * une ligne par `Élément de prise alimentaire` : nom (ou « Élément supprimé » en italique), état à la pesée (`Cru` / `Cuit`) pour un aliment cuisinable, `Portion` telle que conservée (« 150 g », « 1/4 », « 50 % » ; jamais un format ni un nombre de parts, `RG-REC-06`), `Note libre` en sous-titre, énergie, badges ;
   * un tap sur une ligne **déplie sous cette ligne** (comme la prise, sans fenêtre ; un second tap la replie) son **détail complet** : bloc de valeurs complet de la portion consommée, IG pour un aliment, et pour un `Aliment non évalué` l'action **Compléter l'aliment** (ouvre la fiche aliment, 5.5.2)  ; pour une **recette** (non supprimée), l'action **Voir la recette** ouvre la feuille de la recette en **consultation** (5.5.3), sans quitter le journal : la croix ✕ ou le bouton retour y ramène, et le journal est rechargé si la recette a été modifiée. Aucune action pour un aliment, un plat préparé ou un élément supprimé ;
   * **prise dépliée** : la ligne du résumé disparaît (le détail la remplace) ; les glissements restent possibles ;
   * bloc de valeurs complet de la prise en pied de carte, **séparé des lignes d'éléments par un filet** de même nature que celui qui sépare les lignes entre elles.

**Actions** (déclenchées en fin de glissement de la carte, 4.12, `RG-LST-03`) :
* **Modifier** (glissement court vers la gauche) : ouvre E-04 en modification.
* **Copier** (glissement vers la droite) : copie dans le presse-papiers « <élément1>(<quantité1>); <élément2>(<quantité2>); … » (4.12).
* **Supprimer** (glissement vers la gauche plus long) : confirmation « Supprimer la prise alimentaire de 12:30 (Déjeuner) ? », puis notification « Prise alimentaire supprimée » avec **Annuler** pendant 4 s. Même action par le menu ⋮ de l'écran d'édition (5.4.1).
* Bouton central de la navigation basse (**Prise**) : nouvelle prise alimentaire à la date affichée par le journal, avec l'heure courante (`F-EDIT-01`).

**État vide** : « Aucune prise alimentaire ce jour » et bouton **Ajouter une prise alimentaire**.

### 5.4. E-04 — Saisie d'une prise alimentaire (`saisie-prise-alimentaire`)

**Finalité** : composer et enregistrer une `Prise alimentaire` en quelques secondes (`F-EDIT-01` à `05`). Écran plein, sans navigation basse.

**Modes** : création (bouton central, journal), modification (`Modifier`). L'action « Dupliquer » n'est plus proposée dans le journal (révision du 05/12/2026) ; la route `#/saisie-prise-alimentaire/dupliquer/<id>` subsiste techniquement, sans point d'entrée. La réutilisation d'une prise passe par `RG-SUG-01` (prise vide) et par Copier.

#### 5.4.1. Zones de l'écran (de haut en bas)

1. **En-tête** : `✕` Annuler, titre « Nouvelle prise alimentaire » ou « Modifier la prise alimentaire », badge du `Mandant` ; en modification, lorsque la date compte au moins deux prises alimentaires, un repère de position « 2 / 4 » encadré de flèches `‹` `›` (5.4.6).
2. **Contexte temporel** (`F-EDIT-01`), sur **une seule ligne compacte** de trois sélecteurs :
   * **`Type de prise alimentaire`** (icône + libellé) : ouvre la liste des types non archivés, ordonnés par `Priorité`, le type présélectionné étant marqué (`RG-TMP-04`) ;
   * **heure** (heure courante par défaut) et **date** (aujourd'hui par défaut, ou la date du journal), par sélecteurs natifs ;
   * tant que l'utilisateur n'a pas touché au type, changer l'heure ou la date recalcule la présélection, qui tient compte des jours de la semaine des types (`RG-TMP-04`, `RG-TMP-08`, `CA-36`, `CA-02`, `CA-03`, `CA-12`) ; dès qu'il choisit un type, le type ne change plus automatiquement (`RG-TMP-05`) ;
   * en **modification** d'une prise déjà enregistrée, le type est considéré comme choisi : changer l'heure ne le modifie pas  (`RG-TMP-04`, `F-JRN-03`).
3. **Accélérateurs** :
   * **Prise vide** (`F-EDIT-02`, `RG-SUG-01`, `CA-08`) : bloc « Reprendre une prise récente » avec les **2 dernières prises du même type** (date, heure, résumé des éléments, `kcal`). Un tap copie tous les éléments, portions, états et notes libres ; si des éléments archivés ou supprimés sont ignorés, une notification l'indique (« 1 élément archivé n'a pas été copié »). Le bloc suit le type sélectionné : changer de type change les 2 propositions. S'il n'existe aucune prise de ce type, le bloc n'est pas affiché.
   * **Suggestions** (`F-EDIT-03`, `RG-SUG-02`, `CA-07`, `CA-08`), prise vide ou non : elles ne sont plus un carrousel sur l'écran mais la **première section de la feuille « Suggestions et bases »** (second bouton d'action ★, ci-dessous), suivie de la section **Bases courantes**. Puces portant le **nom seul** (ni grammage ni icône d'élément). Ordre : les 5 éléments les plus utilisés sur les 30 jours précédents pour le type (décroissant, puis alphabétique), puis les recettes et plats préparés de la dernière prise antérieure du même type (alphabétique). Les éléments utilisés lors de cette dernière prise, y compris les bases, sont **mis en évidence** (contour épais et texte en gras, sans icône ; l'étiquette accessible précise « utilisé lors de la dernière prise de ce type »). Les bases n'apparaissent pas dans la section Suggestions ; les éléments déjà présents dans la prise en sont retirés et y reviennent s'ils sont retirés. Un tap sur une suggestion ferme la feuille et ouvre l'`Écran d'item` (5.4.2). La liste suit le type et la date de la prise ; en l'absence de suggestion : « Aucune suggestion pour ce type de prise. »
   * **Deux boutons d'action** en bas à droite, juste au-dessus du pied fixe, présents en création, modification et duplication (ils remplacent la rangée « Bases » et le champ de recherche qui occupaient le haut de l'écran) :
     * **bouton principal « + »** (« Ajouter un aliment, une recette ou un plat préparé ») : ouvre la recherche unifiée (4.5) avec son filtre ;
     * **second bouton ★, plus petit et placé au-dessus du principal** (« Suggestions et bases courantes », `RG-SUG-02`, `RG-REF-06`) : ouvre une feuille « Suggestions et bases » listant d'abord les **suggestions** (voir ci-dessus), puis les **Bases courantes** (ex. *Huile d'olive*, *Beurre*), comportement d'ajout décrit en 5.4.3. Le grammage par défaut n'est pas affiché sur la puce ; il reste dans le libellé accessible. Sans base courante, la feuille renvoie à la Configuration ;
     * les boutons se masquent quand le clavier est ouvert.
4. **Liste des lignes** (`Éléments de prise alimentaire`) : **même affichage que les éléments du `Journal`** (5.3) : nom, état à la pesée, `Portion`, `Note libre`, énergie, indicateur d'incomplétude, **en lecture seule** (`RG-LST-01`). Un tap sur la ligne ouvre l'`Écran d'item` (4.15, 5.4.2), qui porte la modification de la `Portion` et de l'état, la `Note libre`, le détail des valeurs et **Retirer de la prise**. Avertissement non bloquant en ligne si un même couple `(Aliment, état)` figure deux fois (`RG-REC-04`, `CA-07`) : « Cet aliment figure déjà dans la prise avec le même état. » Un glissement d'une ligne vers la gauche la **retire** (4.12), avec « Annuler » pendant 4 s. En modification d'une prise existante, l'en-tête porte un menu **⋮** avec **Supprimer la prise** : confirmation « Supprimer la prise alimentaire de 12:30 (Déjeuner) ? », retour au journal et notification **Annuler** pendant 4 s (`RG-LST-04`).
5. **Pied fixe** (`F-EDIT-05`) :
   * total de la prise recalculé à chaque modification : `kcal` en grand, lipides / glucides / protéines en petit, indicateur d'incomplétude ; un tap déploie le bloc complet ;
   * **total de la journée avec cette prise** (« Journée : 1 750 / 1 841 kcal ») sur une barre de grandeur (4.8) face à la cible d'énergie du jour (cible + calories actives) si elle existe ; le déploiement montre les barres de toutes les grandeurs de la journée ;
   * bouton **Enregistrer**. S'il est indisponible, une ligne explique pourquoi : « Ajoutez au moins un élément », « Choisissez un type de prise alimentaire », « Choisissez l'état de *Riz* (Cru ou Cuit) ».

#### 5.4.2. Écran d'item (ajout ou édition d'une ligne)

Ouverte en choisissant un élément (recherche, suggestion) ou en touchant le nom d'une ligne existante (`F-EDIT-04`) ; la portion et l'état ne sont plus modifiables sur la ligne (`RG-LST-01`) : écran plein à barre d'action fixe, valeurs de la portion rattachées en bas (4.15) :
* nom de l'élément et badges ; pour un aliment non évalué, lien **Compléter l'aliment** (5.4.4) ;
* **état à la pesée** (aliment cuisinable seulement, `RG-ETAT-02`, `CA-04`) : puces **Cru** / **Cuit**, aucune présélectionnée, choix obligatoire ; aucune puce pour un aliment à état unique. Si l'aliment n'a pas de rendement de cuisson et que **Cuit** est choisi, une aide s'affiche sous les puces : « Rendement de cuisson non renseigné : cette ligne compte pour 0. » avec le lien **Renseigner le rendement** (5.4.4) ;
* **`Portion`** : sélecteur de portion avec suggestions (4.4, `RG-SUG-03`), puces de format pour un aliment et parts pour une recette ou un plat préparé dont le nombre de parts est défini (`RG-SUG-04`) ;
* **`Note libre`** : champ texte court facultatif, placeholder « ex. poêlé, fait maison » (`RG-ETAT-04`) ;
* aperçu des valeurs de la portion (bloc complet, IG pour un aliment) ;
* boutons **Ajouter** (ou **Mettre à jour**) et, en édition, **Retirer de la prise**.

#### 5.4.3. Ajout rapide d'une base courante

Les bases utilisées lors de la dernière prise du même type (date strictement antérieure à celle de la prise) sont mises en évidence par le même contour épais que les suggestions (`RG-SUG-02`), sans icône.

Un tap sur une puce de la feuille des Bases courantes ferme la feuille et ouvre l'**`Écran d'item`** (5.4.2), comme pour une suggestion, avec la `Portion` **pré-renseignée** : première portion suggérée (dernière portion utilisée, sinon grammage par défaut, `RG-SUG-03`). L'utilisateur confirme ou ajuste la quantité, puis touche **Ajouter** ; pour un aliment cuisinable, il choisit aussi l'état à la pesée.

#### 5.4.4. Création et complément d'aliment à la volée

* **Créer un aliment à la volée** (`RG-REF-02`, `F-EDIT-03`), depuis la recherche unifiée :
  1. nom pré-rempli avec le texte recherché ;
  2. choix obligatoire **« Se cuisine (pesé cru ou cuit) »** ou **« État unique »** (`RG-ETAT-01`) ; pour un aliment qui se cuisine, champ **Rendement de cuisson** facultatif (aide : « Poids cuit ÷ poids cru, ex. 2,5 pour du riz ») ;
  3. section repliée « Renseigner les valeurs nutritionnelles maintenant (facultatif) » avec les 9 grandeurs (intitulée « … aux 100 g cru » pour un aliment qui se cuisine) ;
  4. **Créer et ajouter** : l'aliment est enregistré (statut calculé selon `RG-REF-04`, donc `Aliment non évalué` si des grandeurs manquent) et l'`Écran d'item` s'ouvre pour la portion.
* **Renseigner le rendement à la volée** (`RG-ETAT-02`, `CA-04`) : feuille courte avec le seul champ **Rendement de cuisson** et une aide de calcul facultative (« Poids cru pesé » et « Poids cuit pesé », le rendement étant calculé automatiquement) ; à l'enregistrement, le rendement est enregistré dans le référentiel, le statut de l'aliment et les totaux de la prise sont recalculés.
* **Compléter l'aliment** (`RG-REF-05`) : ouvre la fiche aliment (5.5.2) en feuille plein écran, sans quitter E-04 ; à la fermeture, les totaux de la prise sont recalculés (`RG-CAL-06`).

#### 5.4.5. Enregistrement, abandon et erreurs

* **Enregistrer** : bouton en état de chargement, interface verrouillée le temps de l'appel ; en cas de succès, retour à E-03 sur la date de la prise et notification « Prise alimentaire enregistrée ».
* **Erreur réseau ou Supabase** (`F-AUTH-04`, `CA-10`) : bandeau d'erreur « La prise alimentaire n'a pas pu être enregistrée. Vérifiez votre connexion puis réessayez. », bouton **Réessayer** ; **tout le contenu saisi reste à l'écran** ; aucune notification de succès.
* **Passer à une autre prise alimentaire** avec des modifications non enregistrées : dialogue **Enregistrer et passer** / **Abandonner** / **Rester** (5.4.6).
* **Annuler** avec des modifications non enregistrées : confirmation « Abandonner cette saisie ? Les éléments ajoutés seront perdus. » (aucune saisie n'est conservée après fermeture ou rechargement, `F-EDIT-05`).
* **Session expirée pendant la saisie** (`F-EDIT-05`, exception) : si le renouvellement de la session échoue, un dialogue « Votre session a expiré. Reconnectez-vous pour enregistrer cette prise alimentaire. » propose **Se reconnecter**. La saisie en cours est conservée dans le stockage de l'onglet le temps de la reconnexion Google, puis réaffichée dans E-04 et effacée de ce stockage. Si la reconnexion se fait avec un autre compte ou sur un autre `Mandant`, elle est effacée sans être réaffichée.
* **Modification d'une prise dont le type est archivé** : le type archivé reste affiché et sélectionné, marqué `Archivé` ; il n'est pas proposé pour une nouvelle sélection (`RG-TMP-07`).

#### 5.4.6. Passer d'une prise alimentaire à l'autre (`F-EDIT-06`)

* **Périmètre** : en **modification** uniquement. En création, la prise alimentaire n'existe pas encore : ni geste ni repère.
* **Prises parcourues** : celles de la date de la prise alimentaire ouverte, dans l'ordre du journal (heure croissante), figées à l'ouverture de E-04. Le passage ne change jamais de date.
* **Geste** : un glissement horizontal franc sur la zone de contenu, entre l'en-tête et le pied, ouvre la prise alimentaire suivante (vers la gauche) ou précédente (vers la droite), **avec bouclage** : de la dernière on revient à la première, et inversement. Mêmes seuils et même comportement que 4.13 ; le contenu suit le doigt puis revient en place si le geste n'est pas franc.
* **Zones exclues** : le geste est ignoré lorsqu'il démarre dans un Rail (suggestions, 4.14), un champ de saisie, un sélecteur ou un bouton d'une ligne, ou dans une feuille ouverte.
* **Repère** : « 2 / 4 » dans l'en-tête, encadré des flèches `‹` (précédente) et `›` (suivante), qui font le même passage au tap et au clavier. Avec une seule prise alimentaire à cette date, ni repère ni geste.
* **Historique** : le passage remplace l'adresse (`#/saisie-prise-alimentaire/<id>`) sans créer d'entrée d'historique : le bouton Retour et **Annuler** ramènent à l'écran d'origine, pas à la prise alimentaire précédente.
* **Modifications non enregistrées** : un dialogue « Cette prise alimentaire a été modifiée. » propose **Enregistrer et passer**, **Abandonner** (passe sans enregistrer) et **Rester**. Si la prise ne peut pas être enregistrée (5.4.1, pied), **Enregistrer et passer** est remplacé par le motif, et seuls **Abandonner** et **Rester** restent proposés. En cas d'erreur à l'enregistrement, on reste sur la prise alimentaire avec le bandeau d'erreur (5.4.5).
* **Prise alimentaire déplacée** : si l'enregistrement change la date de la prise alimentaire, elle sort de la liste parcourue ; si seule l'heure change, la liste est retriée. Le passage se fait vers la voisine qu'elle avait avant enregistrement.
* **Enregistrer** (bouton du pied) garde son comportement : retour à E-03 sur la date de la prise alimentaire (5.4.5).

### 5.5. E-05 — Référentiel (`referentiel`)

**Structure** : une **liste unique** mêlant `Aliments`, `Recettes` et `Plats préparés` (plus d'onglets). En tête, sur **une même ligne**, le champ de recherche et le bouton **Filtre** (compteur des filtres actifs, ex. « Filtre (2) »). Menu `⋯` : **Importer des aliments**, **Exporter les aliments** (`F-CAT-04`). Bouton `+` flottant : menu de création (aliment, recette, plat préparé).

#### 5.5.1. Listes (`F-CAT-01`)
* Champ de recherche par nom, tolérant (4.5), sur la même ligne que le bouton **Filtre**.
* **Feuille Filtre** (ouverte par le bouton, boutons **Réinitialiser** et **Terminer**) : regroupe tous les filtres, appliqués immédiatement. **Une ligne par option** : libellé à gauche, **interrupteur** (toggle, `role="switch"`, cible ≥ 44 px) à droite :
  * **Types d'éléments** : trois cases **indépendantes** — Aliments, Recettes, Plats préparés — **toutes cochées par défaut** ; chacune se (dé)coche sans effet sur les autres ; aucune cochée → message invitant à en choisir ;
  * **« Aliments évalués »** et **« Aliments non évalués à compléter »** (compteurs affichés, ex. « 4 »), **cochés par défaut**, indépendants : ils ne concernent que les aliments et ne masquent jamais les recettes ni les plats préparés ;
  * **« Éléments actifs »** (non archivés, coché par défaut) et **« Éléments archivés »** (décoché par défaut), compteurs affichés, indépendants : cocher les archivés ne masque pas les actifs, et inversement. Aucun des deux coché → liste vide.
* Liste triée par ordre alphabétique (français), quel que soit le type ; à nom égal, aliment avant recette avant plat préparé. Chaque ligne garde sa structure et son comportement propres à son type.
* Chaque ligne est une **`Ligne compacte`** (4.15, `RG-LST-06`) : icône, nom, énergie pour 100 g, point ambre pour un `Aliment non évalué`. Badges et mention « Se cuisine · × 2,5 » (rendement, ou « rendement à renseigner ») sont dans la fiche. Le tap ne change pas ; les glissements sont ceux du journal (4.12, `RG-LST-03`) : gauche court = Modifier, gauche long = Supprimer, droite = Archiver / Restaurer, déclenchés en fin de geste ; l'archivage propose **Annuler** pendant 4 s (même notification que la suppression d'une prise).
* Un tap ouvre la fiche correspondante : pour une **recette**, la feuille en **consultation** (5.5.3) ; pour un aliment ou un plat préparé, la fiche. L'action **Modifier** (glissement court à gauche) ouvre la fiche recette directement en édition.
* **Restauration** (`RG-SUP-04`) : avec le filtre « Éléments archivés », chaque élément archivé porte le badge `Archivé` et une action **Restaurer** (glissement à droite ; également présente dans le ⋮ de sa fiche). Une notification confirme : « Crème fraîche est de nouveau disponible. »

#### 5.5.2. Fiche aliment (`F-CAT-01`, `RG-REF-*`, `RG-ETAT-*`)
**Disposition avec clavier ouvert (`NFR-SUP-UI-04`)** : la fiche est organisée en **quatre panneaux, un seul visible à la fois**, atteints par une **ligne d'onglets de 38 px** sous l'en-tête (**Identité**, **Valeurs** avec une pastille ambre du nombre de valeurs manquantes, **Formats**, **Autres**), par des **points de carrousel** sous le panneau et par un **balayage horizontal** (ignoré pour un geste surtout vertical). **Identité** : nom, icône, contrôle Cuisson et champ Rendement sur la même ligne, lien « Calculer le rendement à partir d'une pesée… ». **Valeurs** : grille à 2 colonnes, libellés courts sur une seule ligne, sans bouton d'effacement (Énergie / Sel, Lipides / Saturés, Glucides / Sucres, Protéines / Fibres ; la valeur cuite calculée est une ligne de texte sous le champ ; l'`IG` n'est plus saisi dans la fiche, il reste en base et est conservé à l'enregistrement). **Formats** (`RG-REF-08`) : cinq champs facultatifs XS, S, M, L, XL (poids en g, décimal) en grille de **3 colonnes sur deux lignes** (XS, S, M puis L, XL), étiquette de taille au-dessus de chaque champ, sans bouton d'effacement ; une ligne d'aide et, sous la grille, l'avertissement d'ordre non bloquant ; pas de pastille (champs facultatifs). **Autres** : interrupteur « non évalué », source, référence externe, base courante et grammage. À la création, le panneau Identité est affiché ; à la modification, le panneau Valeurs. La touche **Suivant** du clavier enchaîne les champs dans l'ordre d'affichage (écart assumé avec l'ordre de `RG-REF-01`, sans effet sur les données) en changeant de panneau si besoin ; le champ actif est amené au centre de la zone visible. En-tête de 48 px : titre, **badge de statut** `Évalué` / `Non évalué` (et `Archivé`), pastille ronde **M** (Manuel) si « Marquer non évalué » est cochée (sans texte ajouté ; la liste des valeurs manquantes est portée par la pastille de l'onglet Valeurs), ⋮ (**Archiver** ou **Restaurer**, **Supprimer…**, `RG-LST-07`) et ✕ ; pied fixe : Annuler / Enregistrer. Libellés courts du panneau Autres sur une ligne : « Marquer non évalué », « Base courante », « Référence externe ». Les puces ci-dessous décrivent le contenu des blocs.
* Nom, icône facultative (sélecteur d'icône, 4.11).
* **Statut** : badge `Évalué` ou `Non évalué` calculé automatiquement (`RG-REF-04`), avec la liste des valeurs manquantes (« Manquent : fibres, rendement de cuisson » ; l'IG n'en fait pas partie, `RG-REF-04`) ; interrupteur **« Marquer comme non évalué (estimation à vérifier) »** pour la dérogation manuelle (`CA-05`).
* **Cuisson** : contrôle segmenté **« Se cuisine »** / **« État unique »** (`RG-ETAT-01`). Si l'aliment est utilisé dans une prise alimentaire ou une recette, le contrôle porte un cadenas et ne peut pas être changé ; l'explication s'affiche au tap : « Cet aliment est utilisé dans 3 prises alimentaires. Pour ne plus l'utiliser, archivez-le. » (`RG-ETAT-05`, `CA-14`).
* **Rendement de cuisson** (aliment qui se cuisine seulement) : champ décimal strictement positif, avec l'aide « Poids cuit = poids cru × rendement (ex. riz 2,3 ; lentilles 2,6 ; viande 0,8) » et l'aide de calcul « Poids cru pesé / Poids cuit pesé » ; toujours modifiable, la modification recalculant l'historique (`RG-CAL-06`).
* **Valeurs aux 100 g** : un seul bloc avec les 9 grandeurs de `RG-REF-01`, intitulé « Valeurs aux 100 g (cru) » pour un aliment qui se cuisine et « Valeurs aux 100 g » sinon. Pour un aliment qui se cuisine dont le rendement est renseigné, une colonne en lecture seule affiche à côté les valeurs aux 100 g cuit calculées (valeur crue ÷ rendement). Champ vide = non renseigné (`—`), distinct de `0` (`RG-REF-03`) ; un bouton d'effacement remet un champ à vide. L'IG est facultatif et sans effet sur le statut.
* **Source et référence externe** : deux champs texte informatifs (repliés par défaut), modifiables dans la fiche ; sans effet sur le statut ni sur les calculs.
* **Base courante** : case « Base courante » et, lorsqu'elle est cochée, champ « Grammage par défaut (g) » facultatif, enregistrés avec l'aliment (`RG-REF-06`) ; E-06 reste disponible pour gérer la liste.
* **Formats** (`RG-REF-08`) : cinq champs facultatifs « XS », « S », « M », « L », « XL » (poids de référence en g, strictement positifs), aide « Poids de référence : un tap les reporte dans la portion à la saisie. » ; si les formats renseignés ne croissent pas de XS à XL : « Les formats ne sont pas dans l'ordre croissant. » (avertissement, l'enregistrement reste possible). Sans effet sur le statut ni sur les valeurs.
* Actions : **Enregistrer**, **Archiver** / **Supprimer** (dialogue 4.6) ; le menu **⋮** de l'en-tête propose aussi **Copier** (4.16, `RG-CPY-04`).

#### 5.5.3. Fiche recette (`F-CAT-02`, `RG-REC-01`)

Une **seule feuille plein écran à deux modes**, ouverte depuis le Référentiel et depuis le journal (5.3).

**Mode consultation** (par défaut pour une recette existante) :
* Titre = nom de la recette, badge `Archivée` le cas échéant, croix ✕ (et bouton retour) pour revenir à l'écran d'origine.
* Aliments, une ligne chacun, **de même structure que les lignes de la liste du Référentiel** (5.5.1) : à gauche icône + nom ; à droite, en texte secondaire, le poids (« 150 g ») puis l'énergie (« 230 kcal ») ; en seconde ligne les badges `Cru` / `Cuit` (seulement pour un aliment qui se cuisine) et `Non évalué` le cas échéant. Une ligne d'élément supprimé affiche « Élément supprimé » en italique. Un tap déplie les valeurs de la ligne sous elle (comme dans le Référentiel). Pas de glissement.
* Poids total net et nombre de parts s'ils sont renseignés (sur une ligne) ; valeurs calculées : **choix d'affichage** Entière / Par part / aux 100 g (4.3, `RG-REC-06`) au-dessus d'un seul bloc de valeurs, *Par part* par défaut si le nombre de parts est défini, sinon *Entière* ; pas d'IG ; badge `Partiellement évalué` et liste des aliments en cause (`RG-CAL-05`).
* Bouton **Modifier** en pied : bascule la même feuille en édition, **sans avertissement**.

**Mode édition** (création : directement) :
* Nom ; sur une même ligne, deux champs côte à côte, étiquette au-dessus de chacun : **Poids total net (g)** et **Nombre de parts**, tous deux facultatifs (le second passe sous le premier si la ligne ne tient pas, police agrandie) ; le nombre de parts n'accepte que des entiers strictement positifs (`RG-REC-05`) ; aide commune sous la ligne : « Poids total : portion en grammes. Nombre de parts : portion en parts et valeurs par part. » Les valeurs calculées en pied suivent le même choix d'affichage (4.3), recalculées à chaque modification.
* Aliments : même ligne qu'en consultation (icône + nom, poids, énergie, badges) ; « poids à saisir » en texte secondaire à la place du poids s'il est vide. Le **tap** ouvre une petite feuille reprenant le champ **Poids (g)** et, pour un aliment qui se cuisine, le choix **Cru / Cuit** (pas d'état présélectionné, `RG-ETAT-02`). Le **glissement à gauche** déclenche **Retirer** en fin de geste, annulable pendant 4 s (4.12). Un aliment ajouté ouvre aussitôt cette petite feuille ; si elle est quittée sans poids, la ligne est retirée. Une ligne d'aliment supprimé affiche « Élément supprimé ».
* Ajout via la recherche unifiée restreinte aux aliments, avec création d'un aliment à la volée (5.4.4, `RG-REF-02`).
* Pied : **Annuler** et **Enregistrer** (« Créer la recette » en création). **Annuler** sur une recette existante demande « Abandonner les modifications en cours ? » seulement si elle a changé, puis revient en consultation ; en création, il ferme la feuille. La croix ✕ et le retour ferment la feuille (même confirmation).
* **Enregistrer** (recette existante) : retour en **consultation** sur la recette à jour, la feuille reste ouverte ; le journal ou la liste sont rechargés et les prises alimentaires concernées recalculées (`RG-CAL-06`). En création, la feuille se ferme.

* **Copier** (`RG-CPY-04`) : le menu **⋮** de la fiche, en consultation comme en édition, propose **Copier** (4.16). **Saut vers l'aliment** (`RG-LST-08`) : la petite feuille ouverte par le tap d'une ligne d'aliment porte, dans son en-tête, un bouton ↗ à gauche de la croix ✕ ; il ouvre la fiche de l'aliment par-dessus, et la petite feuille se rouvre ensuite avec les saisies en cours.

* **Réalisation (chantier C1)** : la recherche d'aliments est une feuille dédiée (aliments actifs, « Créer l'aliment « texte » » via la fiche aliment) ; enregistrement atomique par la RPC `enregistrer_recette` (`04` §3.4). Les adresses des onglets sont `#/referentiel`, `#/referentiel/recettes` et `#/referentiel/plats`. L'archivage et la suppression restent dans la liste du Référentiel (glissement, 5.5.1).

#### 5.5.4. Fiche plat préparé (`F-CAT-03`, `RG-REC-02`)
* Nom.
* **Base des valeurs** : contrôle segmenté **« Aux 100 g »** / **« Pour le plat entier »**.
* **Poids total** : obligatoire avec « Aux 100 g » (enregistrement bloqué avec message sinon), facultatif avec « Pour le plat entier ».
* **Nombre de parts** : facultatif, sur la même ligne que le poids total (champs côte à côte, étiquette au-dessus), entier strictement positif (`RG-REC-05`).
* 8 grandeurs (sans IG), champs vides distincts de `0` ; badge `Partiellement évalué` si une valeur manque.
* **Valeurs calculées** : sous la grille de saisie, sous le titre « Valeurs calculées », le **choix d'affichage** Entier / Par part / aux 100 g (4.3, `RG-REC-06`) ; pour un plat saisi aux 100 g, *Entier* = valeurs × poids total ÷ 100 et *Par part* = *Entier* ÷ nombre de parts. Il ne se confond pas avec le contrôle « Base des valeurs » de la saisie, en haut de la fiche.
* Actions : **Enregistrer**, **Archiver** / **Supprimer**.

* Le menu **⋮** de la fiche propose **Copier** (4.16, `RG-CPY-04`). Pas de saut vers un aliment : un plat préparé n'a pas de liste d'aliments.

#### 5.5.5. Import / Export (`F-CAT-04`, `RG-REF-07`)
* **Exporter** : choix du format **JSON** ou **CSV**, puis téléchargement d'un fichier nommé avec le `Mandant` et la date (ex. `aliments-REAL-2026-11-24.json`).
* **Importer** :
  1. sélection d'un fichier JSON ou CSV ;
  2. écran de **prévisualisation** : nombre d'aliments lus, erreurs bloquantes par ligne (format, nom manquant, valeur négative ou non numérique (un format nul ou négatif compris), rendement nul ou négatif, rendement renseigné sur un aliment à état unique, changement du caractère cuisinable d'un aliment déjà utilisé), aliments qui seront `Non évalué`, avertissement non bloquant pour des formats qui ne croissent pas de XS à XL ;
  3. **doublons de nom** : pour chacun, choix **Ignorer**, **Mettre à jour** ou **Créer** ; une action « Appliquer à tous les doublons » évite la saisie répétée ;
  4. **Importer** puis compte-rendu (« 42 créés, 3 mis à jour, 2 ignorés, 5 non évalués »).
* L'import se fait toujours dans le `Mandant` actif, rappelé en tête de l'écran de prévisualisation.
* La **référence externe** et la **source** d'un aliment (champs informatifs) sont affichées sous son nom dans la liste du référentiel (« Réf. 3017620422003 · Open Food Facts ») ; ils n'ont aucun effet sur le statut.

### 5.6. E-06 — Configuration (`configuration`)

Écran de base (`#/configuration`) : trois cartes menant aux sous-pages Types de prise alimentaire (`#/configuration/types`), Bases courantes (`#/configuration/bases`) et Cibles nutritionnelles (`#/configuration/cibles`), puis la section Compte et `Mandant` (5.6.4). Il n'y a pas de barre de navigation entre les sections, pour gagner de la place à l'écran.

Chaque sous-page porte en tête son titre à gauche et une **croix de fermeture à droite** (comme les fiches des autres écrans), qui ramène à l'écran de base ; le bouton Retour du navigateur et du téléphone produit le même effet.

#### 5.6.1. Types de prise alimentaire (`F-CFG-01`, `RG-TMP-02` à `08`)
* Liste ordonnée par `Priorité` (1 en haut) : icône, libellé, badge `Par défaut`, puis « Priorité n · fenêtre temporelle · jours » (« 16:00 – 18:00 » ; « 23:00 – 05:00 · traverse minuit » ; jours : « Tous les jours », « Lun – Ven », « Week-end » ou « Lun, Mer, Sam »).
* Réordonnancement par poignée de glisser-déposer, doublée de boutons **Monter** / **Descendre** pour l'accessibilité ; les priorités sont renumérotées automatiquement et restent uniques.
* Fiche d'un type (`NFR-SUP-UI-05`, `CA-37`) : plein écran compact, **deux panneaux** à onglets de 38 px, un seul visible à la fois (onglets, points, balayage, comme la fiche aliment, 5.5.2) ; en-tête de 48 px (titre, ✕) et pied fixe (Annuler, Enregistrer). **Type** : libellé et sélecteur d'icône (4.11, obligatoire) sur une ligne, puis une rangée d'icônes rapides défilant horizontalement ; c'est le seul panneau qui ouvre le clavier, la touche du clavier est « OK ». **Horaires** : heure de début et heure de fin côte à côte (sélecteur d'heure natif, sans clavier), mention de passage de minuit, **Jours** (`RG-TMP-08`) en sept puces rondes L M M J V S D à cocher, des raccourcis **Tous**, **Semaine**, **Week-end** et un résumé textuel (« Tous les jours »), interrupteur **Type par défaut**. Tous les jours sont cochés à la création. Validation : au moins un jour (« Choisissez au moins un jour de la semaine. », qui ouvre le panneau Horaires) ; début et fin identiques refusés (« L'heure de début et l'heure de fin doivent être différentes. ») ; si début > fin, mention « Cette fenêtre traverse minuit » (`RG-TMP-03`). Le Type par défaut reste le repli de la présélection même un jour non coché.
* Retrait d'un type (glissement de la ligne déclenché en fin de geste, 4.12 : **Archiver** à droite, sans dialogue et annulable 4 s — l'annulation restaure le type en dernière priorité ; **Supprimer** à gauche, plus long, avec dialogue) : **Supprimer** s'il n'est référencé par aucune prise, sinon **Archiver** seulement, avec explication (`RG-TMP-07`, `CA-12`) ; le `Type par défaut` ne peut être ni archivé ni supprimé : « Désignez d'abord un autre type par défaut. »
* Section repliée « Types archivés », chaque type portant, au glissement, les actions **Restaurer** et **Supprimer** : il revient en bas de la liste, avec la priorité la plus basse, et peut ensuite être réordonné (`RG-TMP-07`).

#### 5.6.2. Bases courantes (`F-CFG-02`, `RG-REF-06`)
* Une base peut aussi être désignée depuis la fiche aliment (5.5.2). Liste des aliments désignés avec leur grammage par défaut, modifiable en ligne ; **Retirer** (glissement de la ligne à gauche, déclenché en fin de geste, annulable 4 s, 4.12) ; l'ajout d'une base courante se fait par l'action flottante **Base** (3.2), via la recherche unifiée restreinte aux aliments actifs.
* L'ordre de la liste est celui des puces dans E-04.

#### 5.6.3. Cibles nutritionnelles (`F-CFG-04`, `RG-CIB-01` à `06`)
* **Poids de référence** en tête de section : valeur applicable aujourd'hui (« 75 kg depuis le 24/11/2026 »), sans bouton dans le contenu. Les actions sont dans le menu du bouton d'action flottant (3.2) :
  * **Rétablir les cibles de départ** (voir plus bas) ;
  * **Modifier le poids de référence** : ouvre la fiche de saisie du poids et de la **date d'effet**, aujourd'hui par défaut. Elle ajoute une valeur à l'historique, ou remplace la valeur existante si un poids existe déjà à cette date d'effet (mention « Un poids de <valeur> kg existe déjà au <date> : il sera remplacé. ») ; choisir une date passée affiche « Les cibles par kg seront recalculées à partir du <date>. » (`RG-CIB-06`) ;
  * **Historique du poids de référence** : affiche toutes les valeurs avec leur date d'effet. Un tap sur une ligne ouvre sa modification ; un glissement à gauche déclenche **Modifier** (court) ou **Supprimer** (long, après confirmation) en fin de geste (4.12) ; le bouton **Ajouter un poids** de l'historique et le tap sur une ligne ouvrent la même fiche de saisie que *Modifier le poids de référence*, vierge ou préremplie.
* Une ligne par grandeur agrégeable (Énergie, Lipides, dont acides gras saturés, Glucides, dont sucres, Protéines, Fibres, Sel), avec la définition et la cible effective du jour : « 2 000 kcal », « 25–35 % de l'énergie · 55,6–77,8 g », « 1,6–2 g/kg · 120–150 g », « 25–38 g », « ≤ 5 g », ou « Aucune cible ». L'index glycémique n'apparaît pas. Disposition : chaque ligne prend toute la largeur, le libellé à gauche et la définition à droite, la cible effective du jour (« soit 120 à 150 g aujourd'hui ») sous la définition, alignée à droite ; les sous-grandeurs (dont acides gras saturés, affiché « dont saturés » en liste pour tenir sur deux lignes ; dont sucres) sont en léger retrait avec un filet vertical à gauche. Un tap sur la ligne ouvre la fiche (pas de glissement). Le bloc du poids de référence affiche le titre à gauche et la valeur à droite, la date d'effet (« depuis le 24/11/2026 ») dessous, alignée à droite. Un tap sur le bloc du poids ouvre l'historique du poids de référence.
* Fiche d'une cible (feuille du bas, comme la fiche du poids ; pas de plein écran) :
  * disposition compacte avec clavier ouvert (`NFR-SUP-UI-05`, `CA-37`) : en-tête de 48 px (titre, ✕), choix Forme et Base chacun sur une ligne, champs de 40 px, pied fixe (Annuler, Enregistrer) ; l'unité est affichée dans le champ, à droite (« g », « g/kg », « % ») ; la touche **Suivant** du clavier passe de la valeur basse à la valeur haute ;
  * contrôle segmenté **Valeur cible** / **Plage cible** ;
  * base : **Absolue**, **Par kg** ou **% énergie** (ce dernier pour les lipides, acides gras saturés, glucides, sucres et protéines seulement) ;
  * un champ pour la valeur cible, ou deux champs côte à côte « Valeur basse » et « Valeur haute » dont un seul peut rester vide ;
  * la cible effective du jour est affichée en direct (« soit 120 à 150 g aujourd'hui ») ;
  * l'énergie n'accepte qu'une valeur cible absolue, avec la mention « Augmentée des calories actives du jour, elle sert de référence aux cibles en % de l'énergie. » ;
  * les cibles sont en nombre fixe : il n'y a ni suppression ni glissement ; la ligne ouvre la fiche au tap (4.12).
* Validation : valeur cible strictement positive ; en plage, au moins une borne, et valeur basse strictement inférieure à la valeur haute (« La valeur basse doit être inférieure à la valeur haute. »).
* Mention sous la liste : « La définition des cibles s'applique à toutes les dates, y compris passées. Un changement de poids s'applique à partir de sa date d'effet. » (`RG-CIB-05`, `RG-CIB-06`).
* **Cibles de départ** (`RG-CIB-07`) : à la première connexion, la liste est déjà remplie avec : lipides 25 à 35 % de l'énergie ; dont acides gras saturés ≤ 8 % de l'énergie ; glucides 35 à 55 % de l'énergie ; dont sucres ≤ 50 g (sucres totaux) ; protéines 1,6 à 2 g/kg ; fibres 25 à 38 g ; sel ≤ 5 g. Tant que la cible d'énergie et le poids de référence ne sont pas saisis, un encart en tête de section invite à les renseigner (« Renseignez votre cible d'énergie et votre poids pour calculer les cibles en % et par kg »). L'action **Rétablir les cibles de départ** du menu du bouton flottant remplace, après confirmation (« Vos cibles de lipides, glucides, protéines, fibres et sel seront remplacées par les valeurs de départ. La cible d'énergie et votre poids ne changent pas. »), les cibles de ces sept grandeurs.

#### 5.6.4. Compte et `Mandant` (`F-CFG-03`, `RG-MND-04`)
* Profil Google connecté (nom, adresse, photo).
* `Mandant` actif.
* **Changer de mandant** : choix du `Mandant` cible (`REAL`, `TEST`), puis confirmation « Passer au mandant TEST ? L'écran sera réinitialisé. » ; l'application rouvre E-02 dans le nouveau `Mandant`, sans nouvelle connexion Google (`RG-MND-04`). Si le compte n'a pas d'habilitation sur le `Mandant` cible, un message l'indique et le `Mandant` actif reste inchangé.
* **Se déconnecter** : la session et le `Mandant` mémorisé sont effacés ; retour à E-01 sans sélection.

---

## 6. Parcours Principaux

Chaque parcours indique les écrans traversés, les règles appliquées et les critères d'acceptation vérifiés.

### P-01 — Première connexion
1. E-01 : l'utilisateur choisit `REAL`, touche **Se connecter avec Google**.
2. Google OAuth, retour, « Vérification de l'accès… ».
3. Compte présent dans la liste : habilitations et types de prise alimentaire initiaux créés (`RG-USR-02`) ; arrivée sur E-02 vue Jour, valeurs à `0`, « Aucune prise alimentaire ce jour ».
4. Réouvertures suivantes de l'application sur cet appareil : arrivée directe sur E-02 dans `REAL`, sans E-01 ni Google (`RG-MND-02`, `F-AUTH-03`).
5. Variante : compte absent de la liste → message d'accès refusé et déconnexion (`CA-13`).

*Critères* : `CA-01`, `CA-13`.

### P-02 — Saisie rapide d'une prise habituelle (copie)
1. E-02 : tap sur **+ Prise alimentaire** à 12:40.
2. E-04 : date du jour, 12:40, *Déjeuner* présélectionné (`RG-TMP-04`).
3. Tap sur le déjeuner d'hier : éléments, portions, états et notes copiés.
4. Ajustement éventuel d'une portion via ses puces de suggestion.
5. **Enregistrer** → E-03 sur la date du jour, prise mise en évidence.

*Critères* : `CA-02`, `CA-08`. *Visée* : 4 taps sans ajustement (UX-PRI-01).

### P-03 — Composition d'une prise avec recherche et aliment créé à la volée
1. E-04 en création ; prise vide.
2. Tap sur une suggestion de la feuille « Suggestions et bases » (★) ou recherche « riz » → choix de *Riz basmati* (aliment qui se cuisine, rendement `2,5`) → choix obligatoire de l'état `Cuit`, portion `150 g` via suggestion → **Ajouter**.
3. Tap sur la puce de base courante *Huile d'olive* → ligne ajoutée directement.
4. Recherche « sauce satay » → aucun résultat → **Créer l'aliment « sauce satay »** → « État unique », valeurs non renseignées → **Créer et ajouter** → portion `30 g`, note libre « maison ».
5. Pied de l'écran : total recalculé avec indicateur « Contient un aliment non évalué ».
6. **Enregistrer**.

*Critères* : `CA-04`, `CA-05`, `CA-07`.

### P-04 — Compléter un aliment non évalué a posteriori
1. E-02 : le total du jour porte l'indicateur d'incomplétude ; tap sur l'indicateur → E-03 à la date du jour (`F-DASH-04`).
2. Dépli de la prise signalée ; tap sur la ligne *sauce satay* → **Compléter l'aliment**.
3. Fiche aliment : saisie des 8 grandeurs agrégeables (IG facultatif) → statut `Évalué`.
4. Retour au journal : avertissement disparu, totaux de la prise, du jour et de la semaine à jour (`RG-CAL-06`).
5. Variante : depuis E-05, filtre **« Aliments non évalués à compléter »**, traitement de la liste un par un.

*Critères* : `CA-05`, `CA-06`.

### P-05 — Consulter sa semaine
1. E-02 → vue **Semaine** : agrégat de la semaine en cours, `Moyenne journalière` sur les jours avec prises, liste des 7 jours.
2. `‹` semaine précédente pour comparer.
3. Un jour porte l'indicateur d'incomplétude → tap → E-03 à cette date.
4. Vue **7 jours** : graphique de l'écart entre l'énergie consommée et la dépense énergétique de chaque jour (cible d'énergie + calories actives) sur la période glissante, ou de l'énergie par jour sans cible d'énergie.

*Critères* : `CA-06` (mise à jour des agrégats de semaine).

### P-06 — Créer une recette et en consommer une part
1. E-05 → `+` → **Créer une recette**.
2. Nom « Gâteau au yaourt » ; ajout des aliments avec poids et états ; poids total net laissé vide.
3. **Enregistrer** : valeurs de la recette entière affichées, pas de valeurs aux 100 g.
4. E-04 : recherche « gâteau » → `Écran d'item` : modes `Fraction` et `%` seuls (pas de `g`, pas de `Parts` sans nombre de parts) → `Fraction` `1/8` → **Ajouter** → **Enregistrer**.
5. Variante plat préparé : *Lasagnes surgelées* « Pour le plat entier » sans poids total → consommées en `1/2` ; avec « Aux 100 g » et poids total `400 g`, le mode `g` est proposé.
6. Variante : portion `150 %` acceptée.

*Critères* : `CA-11`.

### P-07 — Supprimer un aliment déjà utilisé
1. E-05 → fiche *Crème fraîche* → **Supprimer**.
2. Dialogue : « Cet aliment est utilisé dans 8 prises alimentaires et 1 recette. » (`RG-SUP-01`).
3. **Archiver** : l'aliment disparaît des recherches, suggestions et bases courantes ; l'historique et les agrégats passés sont inchangés.
4. Variante **Supprimer définitivement** (seconde confirmation) : les lignes concernées affichent « Élément supprimé », comptent pour `0`, et les prises, la recette et les agrégats concernés portent l'indicateur d'incomplétude.

*Critères* : `CA-09`.

### P-08 — (retiré le 05/12/2026)
L'action « Dupliquer » du journal est retirée ; voir `RG-SUG-01` et l'action Copier.

### P-09 — Changer de `Mandant`
1. Tap sur le badge `REAL` → E-06 section Compte → **Changer de mandant** → choix de `TEST` → confirmation.
2. Réinitialisation complète du contexte affiché, sans nouvelle connexion Google.
3. E-02 avec le bandeau `TEST` ; aucune donnée de `REAL` n'est visible. À la réouverture suivante, l'application s'ouvre dans `TEST`, dernier `Mandant` utilisé.

*Critères* : `CA-01`.

### P-10 — Perte de réseau pendant l'enregistrement
1. E-04 : prise composée de 4 éléments ; **Enregistrer**.
2. Échec réseau : bandeau d'erreur, bouton **Réessayer**, les 4 éléments restent à l'écran, aucune notification de succès.
3. Retour du réseau → **Réessayer** → enregistrement et retour à E-03.

*Critères* : `CA-10`.

### P-11 — Définir ses cibles et lire sa journée
1. E-06 → **Cibles nutritionnelles** → Énergie : **Valeur cible** `2 000` kcal ; Lipides : **Plage cible** `25` – `35` **% de l'énergie** (soit 55,6 à 77,8 g) ; Fibres : **Plage cible** `25` – `38` g ; Sel : **Plage cible** avec valeur haute `5` g seule ; Protéines : **Plage cible** `1,6` – `2` **par kg**, avec un poids de référence de `75` kg saisi aujourd'hui (soit 120 à 150 g à partir d'aujourd'hui).
2. E-02 vue Jour : énergie « 1 850 / 2 000 kcal », fibres « 22,4 g ↓ » (barre bleu ardoise) avec les repères 25 et 38 sous la barre, sel « 4,8 g ✓ », protéines « 110 g ↑ » (barre orange), glucides et sucres lus sur la même barre, « dont sucres » sur sa propre ligne ; aucun écart chiffré.
3. Vue Semaine : moyenne journalière de chaque grandeur positionnée par rapport à la moyenne des cibles effectives des jours avec prises ; les jours antérieurs au premier poids de référence n'ont pas de cible de protéines.
4. Le poids passe à `73` kg avec date d'effet aujourd'hui : les cibles de protéines des jours passés ne changent pas. Variante : date d'effet choisie au 1er du mois, les jours depuis cette date sont recalculés.
5. Une journée contenant un aliment non évalué affiche la barre accompagnée de l'indicateur d'incomplétude.

*Critères* : `CA-16`.

### P-12 — Saisir un aliment par format et une recette en parts
1. E-05 → fiche *Pomme* → onglet **Formats** : S `120`, M `180`, L `220` → **Enregistrer** (si M était inférieur à S, avertissement d'ordre sans blocage).
2. E-04 : recherche « pomme » → `Écran d'item` : le Rail affiche « S · 120 g », « M · 180 g », « L · 220 g », puis les portions suggérées → tap sur M (`180`), ajusté à `270` au clavier → **Ajouter** : la ligne affiche « 270 g ».
3. E-05 → recette *Gâteau au yaourt* → **Modifier** → **Nombre de parts** `8` → **Enregistrer** : la consultation affiche les valeurs « Par part » par défaut ; le choix Entière / aux 100 g reste disponible (aux 100 g si le poids total net est renseigné).
4. E-04 : *Gâteau au yaourt* → `Écran d'item` en mode Parts → puce « 2 parts » → **Ajouter** : la ligne affiche « 2/8 ».

*Critères* : `CA-31` à `CA-33`, `CA-35`.

### P-13 — Copier une recette depuis la saisie d'une prise
1. E-04 (déjeuner) : bouton **+** → recherche unifiée → « gratin ».
2. Glissement de *Gratin dauphinois* vers la gauche → feuille **Copier** : nom « Gratin sans crème » → **Continuer**.
3. Fiche de création préremplie : retrait de la crème fraîche → **Créer la recette**.
4. `Écran d'item` de *Gratin sans crème* : portion « 1 part » → **Ajouter à la prise** : nouvelle ligne, l'original est intact.

*Critères* : `CA-38`, `CA-39`.

### P-14 — Sauter d'une recette vers la fiche d'un aliment
1. E-05 → recette *Gratin sans crème* → **Modifier** → tap sur la ligne *Lait* : petite feuille (poids, état).
2. ↗ (à gauche de ✕) → fiche *Lait* : correction de l'énergie → **Enregistrer**.
3. La petite feuille se rouvre, poids saisi conservé ; la recette est recalculée.

*Critères* : `CA-40`, `CA-41`.

---

## 7. États d'Interface Transverses

| État | Présentation | Règles |
| :--- | :--- | :--- |
| **Chargement initial d'un écran** | Squelettes de contenu (formes grises) plutôt qu'un indicateur plein écran ; le badge de `Mandant` est affiché immédiatement. | — |
| **Action en cours** | Bouton concerné en état de chargement et désactivé ; pas de double soumission. | `F-EDIT-05` |
| **Liste vide** | Phrase explicative et action principale (ex. « Aucune recette. Créez votre première recette. »). | — |
| **Erreur réseau / Supabase** | Bandeau persistant avec **Réessayer** ; contenu saisi conservé ; aucune réussite affichée. | `F-AUTH-04`, `CA-10` |
| **Hors connexion à l'ouverture** | Écran « Connexion réseau requise » avec **Réessayer** ; aucune donnée n'est affichée depuis un cache. | `01` §3.3, `04` §1.2 |
| **Session expirée** | Renouvellement silencieux du jeton ; en cas d'échec, message « Votre session a expiré » et retour à E-01 ; une saisie en cours dans E-04 est conservée le temps de la reconnexion (5.4.5). | `F-AUTH-03`, `F-EDIT-05`, `04` §5 |
| **Perte du `Mandant` actif** (aucun `Mandant` mémorisé, ou `Mandant` mémorisé sans habilitation active) | Accès aux données bloqué, retour à E-01 sans sélection, sans repli vers `REAL`. | `RG-MND-02`, `04` §5 |
| **Total incomplet** | Indicateur d'incomplétude (4.1). | `RG-CAL-05` |

**Accessibilité et confort** (`04` §2.1) : thème clair uniquement ; contrastes conformes WCAG AA ; libellés textuels pour toutes les icônes ; navigation au clavier possible ; animations supprimées si `prefers-reduced-motion` ; champs numériques avec `inputmode="decimal"` et acceptation de la virgule ; formats français pour les dates (« lun. 24 nov. ») et heures sur 24 h.

---

## 8. Mobile et Desktop

* **MVP** : seule la PWA mobile (`apps/mobile/`) est livrée. Sur un écran large, elle s'affiche en colonne centrée (largeur maximale ~480 px) sans adaptation spécifique.
* **V2+ (hors MVP)** : l'expérience Desktop (`01` §3.2) reprendra les mêmes écrans en disposition multi-colonnes maître-détail, par exemple :
  * Journal : liste des prises à gauche, détail ou saisie à droite ;
  * Référentiel : liste à gauche, fiche à droite ;
  * Accueil : vues Jour, Semaine et 7 jours visibles simultanément ;
  * raccourcis clavier pour la saisie (recherche, ajout, enregistrement).
* Les briques du `design-system/` et la logique de `shared/` sont communs ; aucune règle de gestion ne diffère entre Mobile et Desktop.

---

## 9. Traçabilité

### 9.1. Fonctionnalités → écrans

| Fonctionnalité | Écran / section |
| :--- | :--- |
| `F-AUTH-01` à `04` | E-01 (5.1), 3.3, 7 |
| `F-DASH-01` à `04` | E-02 (5.2), 4.1, 4.8, 4.10 |
| `RG-ACT-01` à `03` | 4.10, E-02 (5.2.1), E-03 (5.3) |
| `RG-ICO-01` à `03` | 4.11, 5.5.1, 5.5.2, 5.6.1 |
| `F-JRN-01` à `03`, `RG-LST-01` à `08` | E-03 (5.3), 4.12, 4.15, 4.16, 5.4.1, 5.4.2, 5.5.1, 5.5.3 |
| `F-EDIT-01` à `06` | E-04 (5.4), 4.4, 4.5, 4.13 |
| `F-CAT-01` à `05`, `RG-CPY-01` à `05` | E-05 (5.5), 4.5, 4.6, 4.16 |
| `RG-REF-08`, `RG-REC-05`, `RG-REC-06`, `RG-SUG-04` | 4.3, 4.4, 4.14, 4.15, 5.4.2, 5.5.2 à 5.5.5 |
| `F-CFG-01` à `04` | E-06 (5.6) |

### 9.2. Critères d'acceptation → parcours

| Critère | Parcours / écran |
| :--- | :--- |
| `CA-01` | P-01, P-09, E-01 |
| `CA-02` | P-02, 5.4.1 |
| `CA-03` | 5.4.1 |
| `CA-04` | P-03, 5.4.2, 5.4.4 |
| `CA-05` | P-03, P-04, 5.5.2 |
| `CA-06` | P-04, P-05 |
| `CA-07` | P-03, 5.4.1 |
| `CA-08` | P-02, 5.4.1 |
| `CA-09` | P-07, 4.6 |
| `CA-10` | P-10, 5.4.5 |
| `CA-11` | P-06, 4.4 |
| `CA-12` | 5.4.1, 5.6.1 |
| `CA-13` | P-01, 5.1 |
| `CA-14` | 5.5.2 |
| `CA-15` | 4.5, 5.4.5, 5.5.1, 5.5.3, 5.6.1 |
| `CA-16` | P-11, 4.8, 5.2, 5.6.3 |
| `CA-17` | 4.4, 5.4.3, 5.5.5 |
| `CA-18` | 4.3 |
| `CA-24` | 4.13, 5.4.6 |
| `CA-31` | P-12, 4.4, 4.15, 5.5.2 |
| `CA-32` | P-06, P-12, 4.4, 4.15 |
| `CA-33` | P-12, 4.3, 5.5.3, 5.5.4 |
| `CA-34` | 5.5.5 |
| `CA-35` | 4.15, 5.5.2, 5.5.3, 5.5.4 |
| `CA-36` | 5.4.1, 5.6.1 |
| `CA-37` | 5.6.1, 5.6.3 |

---

## 10. Arbitrages UX

### 10.1. Points arbitrés

Validés par Philippe les 24 et 25/11/2026 et reportés dans les documents de référence.

| ID | Question | Décision | Report |
| :--- | :--- | :--- | :--- |
| **Q1** | Présentation de l'accueil. | Vue Jour détaillée en vue principale, chaque grandeur étant située par rapport à une cible nutritionnelle (valeur cible ou plage cible) ; vues Semaine et 7 jours conservées et comparées aux cibles via la moyenne journalière (5.2, 4.8, 5.6.3). | `00` *Cible nutritionnelle* ; `01` §3.1, §3.2 ; `02` `RG-CIB-01` à `06`, `F-DASH-02`, `F-DASH-03`, `F-CFG-04`, `CA-16` ; `04` §3.7 |
| **Q2** | Référentiel et Configuration dans la navigation basse. | Oui, 5 onglets avec le bouton central de saisie (3.2). | — |
| **Q3** | Restauration d'un élément archivé. | Action **Restaurer** sur un aliment, une recette, un plat préparé ou un type archivé (5.5.1, 5.6.1). | `RG-SUP-04`, `RG-TMP-07`, `F-CAT-01` à `03`, `F-CFG-01`, `CA-15` |
| **Q4** | Création à la volée hors saisie d'une prise alimentaire. | Aliment créé à la volée aussi depuis la fiche recette ; jamais de plat préparé ni de recette à la volée dans le MVP (4.5, 5.5.3). | `RG-REF-02`, `F-CAT-02`, `CA-15` |
| **Q5** | Date d'une prise créée depuis le journal d'un autre jour. | La date affichée par le journal, avec l'heure courante (3.2, 5.3). | `F-EDIT-01` |
| **Q6** | Type lors d'une modification d'heure. | Prise existante : type conservé (5.4.1). | `RG-TMP-04`, `F-JRN-03` |
| **Q7** | Session expirée pendant une saisie. | Saisie conservée dans le stockage de l'onglet le temps de la reconnexion, réaffichée seulement pour le même compte et le même `Mandant`, puis effacée (5.4.5). | `F-EDIT-05`, `CA-15` |
| **Q8** | Fin de la vue 7 jours. | Aujourd'hui inclus (5.2.3). | — |
| **Q9** | Ajout direct d'une base courante. | Oui lorsque l'aliment est à état unique ; sinon (aliment cuisinable) ouverture de l'`Écran d'item` (5.4.3). | — |
| **Q10** | Portée des modifications. | La définition d'une cible s'applique à toutes les dates ; un changement de poids de référence s'applique par défaut à partir du jour même, avec rétroactivité possible par une date d'effet antérieure. | `00` *Poids de référence* ; `RG-CIB-05`, `RG-CIB-06` ; `04` table `poids_reference` |
| **Q11** | Visualisation des cibles. | Une seule barre par grandeur montrant la valeur, la cible et la sous-grandeur « dont » (4.8). | — |
| **Q12** | Bases des cibles. | Valeur absolue (ex. sel), par kg de poids de référence (ex. protéines 1,6 à 2 g/kg) ou en pourcentage de la référence énergétique (ex. lipides 25 à 35 %), la référence énergétique étant, au MVP, la cible d'énergie augmentée des calories actives du jour (révision du 29/11/2026). | `00` *Poids de référence*, *Référence énergétique* ; `RG-CIB-02`, `F-CFG-04`, `CA-16` ; `04` §3.7 |
| **Q13** | Cible d'énergie dans le MVP, sans dépense énergétique. | Cible fixe saisie en configuration, assimilée au métabolisme de base ; la cible effective du jour est cette cible + les calories actives du jour (révision du 29/11/2026). En V2, le métabolisme de base viendra de l'intégration. | `00` *Cible nutritionnelle* ; `RG-CIB-01` |
| **Q14** | Pourcentage de la cible atteinte. | Jamais affiché, pas plus que l'écart chiffré : position par `✓` / `↑` / `↓` et couleur vert / orange / bleu ardoise (révision du 29/11/2026) ; seule la vue 7 jours montre l'écart entre l'énergie consommée et la dépense énergétique du jour : par jour sur le graphique, et chiffré en `Écart moyen` de la période (révision du 30/11/2026). | `RG-CIB-03` |
| **Q15** | Cible des glucides. | Plage de 35 à 55 % de l'énergie, sans calcul de l'énergie restante après lipides et protéines (5.6.3). | — |
| **Q16** | Cible des sucres. | Cible sur les sucres totaux (« dont sucres »), avec une valeur haute de départ à 50 g, les sucres ajoutés n'étant pas distingués (5.6.3). | — |
| **Q17** | Cibles de départ. | Créées automatiquement à la première connexion, modifiables, avec l'action « Rétablir les cibles de départ » du menu du bouton flottant (5.6.3). | `RG-USR-02`, `RG-CIB-07` ; `04` §3.1, §3.7 |
| **Q18** | Reconnexion à chaque ouverture. | Session conservée sur l'appareil (Google sollicité seulement à la première connexion ou après déconnexion) ; dernier `Mandant` mémorisé et rouvert automatiquement ; changement de `Mandant` depuis E-06 sans nouvelle authentification (validé le 27/11/2026). | `00` *Mandant* ; `01` §3.1 ; `RG-MND-02`, `RG-MND-04`, `F-AUTH-01`, `F-AUTH-03`, `F-CFG-03`, `CA-01` ; `04` §4.1, §5 |
| **Q19** | Harmoniser actions de liste et édition (20/12/2026). | Plus d'édition dans une liste : `Écran d'item` obligatoire ; journal inchangé dans son affichage (premier essai avec modes Édition / Analyse et boutons ＋ ✎ abandonné : trop à l'étroit) ; glissements déclenchés en fin de geste (journal : droite = Copier, gauche court = Modifier, gauche long = Supprimer ; saisie : gauche = Retirer), menus ⋮ en équivalent (Supprimer la prise, Retirer de la prise), ajout d'éléments dans l'écran d'édition ; saisie : lignes identiques aux éléments du journal, pied inchangé ; référentiel : `Ligne compacte`, tap et glissement inchangés (4.12, 4.15, 5.3, 5.4, 5.5.1). | `RG-LST-01` à `07`, `CA-27` à `CA-30` ; `04` `NFR-SUP-UI-02` |
| **Q20** | Format d'aliment et nombre de parts (20/12/2026). | Aide à la saisie de la quantité : un aliment peut porter cinq formats XS à XL (poids de référence en g) proposés en puces dans l'`Écran d'item` ; une recette ou un plat préparé peut porter un nombre de parts, saisi en parts (conservées en fraction `k/N`) et affiché par part (choix Entière / Par part / aux 100 g). Le mode « Part » (`a/b`) est renommé « Fraction ». Pas de multiplicateur de format (« 1,5 M »), pas de demi-part, pas de migration de l'historique. Adaptation aux écrans actuels : formats et parts dans le Rail unique de l'`Écran d'item` (aucune ligne ajoutée), quatrième panneau **Formats** de la fiche aliment, nombre de parts à côté du poids total dans les fiches recette et plat préparé, choix d'affichage en contrôle segmenté (4.3). | `RG-REF-08`, `RG-REC-05`, `RG-REC-06`, `RG-SUG-04`, `CA-31` à `CA-35` ; `00` *Format*, *Nombre de parts*, *Fraction* ; `04` §3.3, §3.4, §3.5, §3.8 |
| **Q21** | Jours de la semaine d'un type (21/12/2026). | Chaque type porte des jours (lundi à dimanche), tous cochés par défaut ; ils n'agissent que sur la présélection, jamais sur la sélection manuelle ; le jour est celui de la date calendaire de la prise (même pour une fenêtre traversant minuit) ; le Type par défaut reste le repli quel que soit son jour ; au moins un jour obligatoire (5.6.1). Feuilles Type et Cible compactes pour le clavier ouvert (5.6.1, 5.6.3). | `RG-TMP-04`, `RG-TMP-08`, `F-CFG-01`, `CA-36`, `CA-37` ; `00` *Jours d'un type* ; `04` §3.2, `NFR-SUP-UI-05` |
| **Q22** | Copie d'un élément et saut vers l'aliment (22/12/2026). | Nom demandé tout de suite (feuille Copier), indication non bloquante si le nom existe ; copie créée seulement à l'enregistrement de sa fiche ; points d'entrée : ⋮ des fiches, ⋮ de l'`Écran d'item` d'une prise et glissement gauche d'un résultat de recherche (rien sur la liste du Référentiel ni sur les lignes) ; la copie lancée d'une recherche est ajoutée comme nouvelle ligne, jamais en remplacement ; saut vers l'aliment par un bouton ↗ à gauche de ✕ dans la petite feuille de ligne d'une recette, pas sur la ligne, pas pour un plat préparé (4.16). | `RG-CPY-01` à `05`, `RG-LST-08`, `F-CAT-05` |
| **R1** | Reprise des maquettes de l'ancienne version. | Repris : ligne de contexte compacte, portion et état modifiables sur la ligne (**remplacé par Q19** : écran d'item), total de la journée face à la cible dans le pied de la saisie, écarts à la dépense énergétique dans la vue 7 jours (5.2.3, 5.4.1). Écartés : vocabulaire (*repas*, *ingrédient*), état sur une recette, gestion des prises sur l'accueil, synchronisation Garmin, boutons d'ajout séparés par nature. | — |

### 10.2. Points ouverts

* **O-1 — Grammage d'une base courante** (5.6.2) : encore « modifiable en ligne » dans le texte et dans le code ; à aligner sur `RG-LST-01` (écran d'item) dans un second temps.
* **O-2 — Enregistrer en modification** : la saisie se ferme après Enregistrer (5.4.5, inchangé, décision de Philippe du 20/12/2026) ; à réévaluer après usage du nouveau parcours.
* **O-3 — Place sur mobile des formats et des parts** (4.4, 4.15, 5.5.2) : à valider sur le Samsung S23 (360 et 393 px, police à 130 %, clavier ouvert, `CA-35`). Repli prévu si cela ne tient pas : (1) les quatre modes Parts / Fraction / % / g de l'`Écran d'item` → pas de mode Parts propre, les puces « 1 part » et « 2 parts » étant proposées dans le mode Fraction ; (2) les puces de format dans le Rail unique → rangée de formats distincte au-dessus du Rail ; (3) les quatre onglets de la fiche aliment → formats ramenés dans le panneau Autres.
* **O-4 — Jours de la semaine d'un type** (5.6.1, `RG-TMP-08`) : à valider sur le Samsung S23 (feuille Type à deux onglets et feuille Cible, 360 et 393 px, clavier ouvert, `CA-37`) ; interprétation retenue pour une fenêtre traversant minuit : le jour de la date calendaire de la prise (une prise à 02:00 le mardi relève du mardi) — confirmé par Philippe le 21/12/2026.
