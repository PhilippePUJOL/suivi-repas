# suivi-repas — consignes pour Claude Code

Application PWA mobile de suivi nutritionnel personnel (MVP), JavaScript vanilla + Supabase + Google OAuth.

## Sources de vérité
- Les specs de `docs/` font référence, dans l'ordre `00` > `01` > `02` > `03` > `04`. `docs/XX-idees-et-backlog.md` n'est jamais une source de vérité.
- Vocabulaire du dictionnaire `docs/00-dictionnaire-metier.md`, y compris dans le code (identifiants français sans accents, `snake_case` ; fichiers en `kebab-case`). Synonymes proscrits interdits (pas de *repas*, *ingrédient*, *macros*…).
- Toute modification de règle est reportée dans tous les docs concernés. Sauvegarder un document avant de le modifier en profondeur.
- Les choix structurants sont proposés à Philippe avec une recommandation, et attendent sa validation.
- Plan de réalisation : `plan-realisation-mvp.md`.

## Architecture (docs/04 §2)
- `shared/utils/` : fonctions pures, sans DOM ni Supabase, testées avec `node --test`.
- `shared/services/` : accès Supabase, filtrage systématique par `mandant_id`, vérification de `error`, aucun accès au DOM.
- `shared/lib/` : client Supabase. `shared/lib/vendor/supabase.js` est la bibliothèque officielle figée (ne pas modifier).
- `apps/mobile/` : écrans, routage par fragment (`#/…`), DOM construit avec `createElement` / `textContent` (jamais `innerHTML` avec des données, jamais `eval`).
- `design-system/` : tokens et briques CSS, thème clair.
- `supabase/migrations/` : toute évolution de schéma = nouvelle migration (ne jamais réécrire une migration appliquée). Tests pgTAP dans `supabase/tests/`, exécutés par GitHub Actions, jamais sur le projet réel.
- Aucune dépendance d'exécution installée par npm. npm ne sert qu'aux outils de développement (Supabase CLI).

## Poste de développement
- **Rien sur le disque C** (caches, temporaires, téléchargements). npm récent : `D:\Utilisateurs\Ophélie\Documents\VS Code\_outils-dev\npm.cmd` (cache et temporaires sur D). Ne pas utiliser le npm de `C:\Program Files\nodejs` (obsolète).
- Tests unitaires : `node --test tests/unit/`
- Serveur local : `python -m http.server 8000` depuis la racine, puis `http://localhost:8000/apps/mobile/`.
- Ne jamais versionner de secret (`service_role`, secret OAuth). `apps/mobile/config.js` est versionné : il ne contient que l'URL et la clé publique (publishable) de Supabase, nécessaires au site publié sur GitHub Pages.

## Git
- Pousser directement sur `main` par défaut (décision de Philippe, 05/12/2026) : pas de branche ni de pull request, sauf demande explicite.
- **Nettoyage par défaut après chaque livraison** (décision de Philippe, 05/12/2026), sans attendre de demande :
  - supprimer les fichiers temporaires créés pendant le travail (patchs, copies, sauvegardes éphémères hors `docs/_sauvegardes/`) et les fichiers `.lock` vides laissés par git ;
  - supprimer les branches (distantes et locales) entièrement fusionnées dans `main`, après avoir vérifié qu'elles n'ont aucun commit en avance (`ahead_by = 0`) ; ne jamais supprimer une branche qui porte des commits absents de `main` ;
  - si l'environnement refuse une suppression (proxy GitHub, droits du dossier), le dire à Philippe avec la liste exacte et la commande ou le lien pour le faire, sans contourner le refus.

## Rendu mobile (`NFR-SUP-UI-01`, docs/04 §6.2)
- Avant de pousser un écran modifié : le contrôler à 360 px et 393 px de large, police agrandie à 130 %, puis sur l'appareil réel de Philippe (Samsung S23) quand il peut le valider.
- CSS : une ligne d'en-tête (titre + valeur) reste sur une ligne (`flex-wrap: nowrap`, `min-width: 0`, `white-space: nowrap` sur la valeur) ; une étiquette n'est jamais placée à l'intérieur d'un élément dimensionné en pourcentage.
- Les captures d'écran automatisées (Playwright) ne sont pas encore en place.
