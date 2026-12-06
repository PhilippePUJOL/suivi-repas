// E-05 — Référentiel (docs/03 §5.5). Liste unique d'aliments, de recettes et de plats préparés, avec
// recherche tolérante (casse, accents, œ/oe : shared/utils/recherche-texte.js) et filtres regroupés dans une feuille « Filtre ».
// Adresse : #/referentiel. La création passe par le bouton d'action flottant (menu Aliment / Recette /
// Plat préparé, F-NAV-01) ; l'import / export est dans la Configuration (F-CFG-05).
import { el, remplacer, correspondRecherche } from '../../dom.js';
import { bandeauErreur, chargement, notifier } from '../../ui.js';
import { naviguer } from '../../navigation.js';
import { listerTousAliments } from '../../../../shared/services/aliment.service.js';
import { listerRecettes, archiverRecette } from '../../../../shared/services/recette.service.js';
import { listerPlatsPrepares, archiverPlatPrepare } from '../../../../shared/services/plat-prepare.service.js';
import { TYPES_REFERENTIEL, filtresParDefaut, elementRetenu } from '../../../../shared/utils/filtre-referentiel.js';
import { ouvrirFeuilleFiltre, majBoutonFiltre } from '../../feuille-filtre.js';
import { ouvrirFicheAliment } from './fiche-aliment.js';
import { ouvrirFicheRecette } from './fiche-recette.js';
import { ouvrirFichePlat } from './fiche-plat.js';
import { ligneAliment, ligneRecettePlat } from './lignes-referentiel.js';

export { TYPES_REFERENTIEL };

/** Natures proposées par le menu du bouton d'action flottant (docs/03 §3.2). */
export const CREATIONS_REFERENTIEL = Object.freeze([
  { cle: 'aliment', libelle: 'Créer un aliment' },
  { cle: 'recette', libelle: 'Créer une recette' },
  { cle: 'plat', libelle: 'Créer un plat préparé' },
]);

/** Création demandée par le bouton d'action flottant : ouvre la fiche, après affichage du Référentiel si besoin. */
export function demanderCreation(contexte, cle) {
  if (contexte.creerDansReferentiel) { contexte.creerDansReferentiel(cle); return; }
  contexte.creationDemandee = cle;
  naviguer('referentiel');
}

export function afficher(conteneur, contexte) {
  let actif = true;
  let donnees = { aliment: [], recette: [], plat: [] };
  const filtres = { texte: '', ...filtresParDefaut() };
  const mandantId = contexte.mandant.id;

  const recherche = el('input', {
    class: 'saisie grandit', type: 'search', placeholder: 'Rechercher', autocomplete: 'off', 'aria-label': 'Rechercher dans le référentiel',
    oninput: () => { filtres.texte = recherche.value; dessinerListe(); },
  });
  const boutonFiltre = el('button', { class: 'bouton', type: 'button', 'aria-haspopup': 'dialog', onclick: () => ouvrirFiltres() });
  const zoneListe = el('div', { class: 'pile' });
  const zoneErreur = el('div', { 'aria-live': 'assertive' });

  const dessinerBoutonFiltre = () => majBoutonFiltre(boutonFiltre, filtres);

  const recharger = () => charger();
  const ouvrirAliment = (aliment, nomInitial = '') => ouvrirFicheAliment({ mandantId, aliment, nomInitial, surChange: recharger });
  const ouvrirRecette = (recette, edition = true) => ouvrirFicheRecette({ mandantId, recette, edition, surChange: recharger });
  const ouvrirPlat = (plat) => ouvrirFichePlat({ mandantId, plat, nomInitial: plat ? '' : filtres.texte.trim(), surChange: recharger });

  async function restaurer(archiver, e) {
    try {
      await archiver(mandantId, e.id, false);
      notifier(`« ${e.nom} » est de nouveau disponible.`);
      await charger();
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
    }
  }

  function creer(cle) {
    if (cle === 'aliment') ouvrirAliment(null, filtres.texte.trim());
    else if (cle === 'recette') ouvrirRecette(null, true);
    else ouvrirPlat(null);
  }

  const ouvrirFiltres = () => ouvrirFeuilleFiltre({ filtres, donnees, surChange: appliquer });
  function appliquer() { dessinerBoutonFiltre(); dessinerListe(); }

  function dessinerListe() {
    const visibles = [];
    for (const cle of ['aliment', 'recette', 'plat']) {
      for (const e of donnees[cle]) {
        if (elementRetenu(cle, e, filtres) && correspondRecherche(e.nom, filtres.texte)) visibles.push({ type: cle, e });
      }
    }
    const rang = { aliment: 0, recette: 1, plat: 2 };
    visibles.sort((a, b) => a.e.nom.localeCompare(b.e.nom, 'fr') || rang[a.type] - rang[b.type]);
    const vide = Object.values(donnees).every((l) => l.length === 0);
    const ligne = ({ type, e }) => (type === 'aliment'
      ? ligneAliment(e, { mandantId, ouvrirFiche: ouvrirAliment, recharger })
      : ligneRecettePlat(type, e, {
        mandantId, recharger,
        ouvrirFiche: (el_, edition = true) => (type === 'recette' ? ouvrirRecette(el_, edition) : ouvrirPlat(el_)),
        restaurer: (x) => restaurer(type === 'recette' ? archiverRecette : archiverPlatPrepare, x),
      }));
    remplacer(zoneListe,
      el('p', { class: 'texte-secondaire' }, `${visibles.length} élément(s) affiché(s).`),
      vide
        ? el('p', {}, 'Rien dans le référentiel pour l\'instant. Créez un aliment, une recette ou un plat préparé avec le bouton « + », importez un fichier depuis la Configuration, ou créez des aliments à la volée depuis la saisie d\'une prise alimentaire.')
        : filtres.types.size === 0
          ? el('p', {}, 'Aucun type d\'élément sélectionné : ouvrez le filtre pour en choisir.')
          : visibles.length === 0
            ? el('p', {}, 'Aucun élément ne correspond.')
            : el('div', { class: 'carte', style: 'padding: 0; overflow: hidden' }, visibles.map(ligne)));
  }

  async function charger() {
    remplacer(zoneErreur);
    try {
      const [aliment, recette, plat] = await Promise.all([listerTousAliments(mandantId), listerRecettes(mandantId), listerPlatsPrepares(mandantId)]);
      if (!actif) return;
      donnees = { aliment, recette, plat };
      dessinerListe();
    } catch (erreur) {
      if (actif) remplacer(zoneErreur, bandeauErreur(erreur.message, charger));
    }
  }

  remplacer(conteneur,
    zoneErreur,
    el('div', { class: 'ligne' }, recherche, boutonFiltre),
    zoneListe);
  dessinerBoutonFiltre();
  remplacer(zoneListe, chargement());
  charger();
  contexte.creerDansReferentiel = creer;
  if (contexte.creationDemandee) { const cle = contexte.creationDemandee; contexte.creationDemandee = null; creer(cle); }
  return () => { actif = false; if (contexte.creerDansReferentiel === creer) contexte.creerDansReferentiel = null; };
}
