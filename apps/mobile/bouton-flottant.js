// Bouton d'action flottant (docs/03 §3.2, F-NAV-01, F-CFG-05) : en bas à droite, au-dessus de la barre
// basse. Aucun sur l'Accueil et l'Analyse ; menu « Créer à partir d'une prise passée » / « Créer une prise vide »
// sur le Journal ; menu de création Aliment / Recette / Plat préparé sur le Référentiel ; menu Importer /
// Exporter sur la Configuration.
// Dans les sections Types et Bases de la Configuration, « + » déclenche l'ajout propre à la section ; dans Cibles,
// le menu propose Rétablir les cibles de départ, Modifier le poids de référence et Historique du poids de référence.
import { el } from './dom.js';
import { contexte, naviguer } from './navigation.js';
import { choisir, notifier } from './ui.js';
import { CREATIONS_REFERENTIEL, demanderCreation } from './screens/referentiel/referentiel.screen.js';
import { exporterAliments } from './screens/configuration/import-export.js';
import { ouvrirSelecteurPrisePassee } from './screens/journal/selecteur-prise-passee.js';

const AJOUTS_CONFIGURATION = {
  types: 'Ajouter un type de prise alimentaire',
  bases: 'Ajouter une base courante',
};

/** Renvoie la zone du bouton d'action flottant de l'écran, ou null s'il n'en a pas. */
export function boutonFlottant(nom, params = []) {
  switch (nom) {
    case 'journal':
      return menuFlottant({
        libelle: 'Créer une prise alimentaire',
        entrees: [
          { libelle: 'Créer à partir d\'une prise passée', action: () => ouvrirSelecteurPrisePassee(contexte) },
          { libelle: 'Créer une prise vide', action: () => naviguer('saisie-prise-alimentaire') },
        ],
      });
    case 'referentiel':
      return menuFlottant({
        libelle: 'Créer dans le référentiel',
        entrees: CREATIONS_REFERENTIEL.map((c) => ({ libelle: c.libelle, action: () => demanderCreation(contexte, c.cle) })),
      });
    case 'configuration': {
      const section = params[0];
      if (!section) return menuFlottant({ libelle: 'Importer ou exporter', icone: '⇅', entrees: entreesImportExport() });
      if (section === 'cibles') {
        const lancer = (cle) => () => contexte.actionsCentrales?.[cle]?.();
        return menuFlottant({
          libelle: 'Actions sur les cibles', icone: '⋮',
          entrees: [
            { libelle: 'Rétablir les cibles de départ', action: lancer('retablir') },
            { libelle: 'Modifier le poids de référence', action: lancer('poids') },
            { libelle: 'Historique du poids de référence', action: lancer('historique') },
          ],
        });
      }
      const libelle = AJOUTS_CONFIGURATION[section];
      if (!libelle) return null;
      return el('div', { class: 'fab-zone' },
        el('button', { type: 'button', class: 'fab', 'aria-label': libelle, onclick: () => contexte.actionCentrale?.() },
          el('span', { 'aria-hidden': 'true' }, '+')));
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------- import / export (F-CFG-05)
async function exporter() {
  const format = await choisir({
    titre: 'Exporter les aliments',
    message: 'Format du fichier d\'export des aliments :',
    options: [{ libelle: 'JSON', valeur: 'json', principal: true }, { libelle: 'CSV', valeur: 'csv' }],
  });
  if (!format) return;
  try {
    await exporterAliments(contexte, format);
  } catch (erreur) {
    notifier(erreur.message);
  }
}

// Recettes et plats préparés : formats à définir (docs/02 F-CFG-05 [À valider]) — entrées présentes, traitées dans un autre lot.
const aVenir = (nature) => () => notifier(`L'import / export ${nature} n'est pas encore disponible.`);

function entreesImportExport() {
  return [
    { libelle: 'Importer des aliments', action: () => naviguer('configuration/import') },
    { libelle: 'Exporter les aliments', action: exporter },
    { libelle: 'Importer des recettes', aVenir: true, action: aVenir('des recettes') },
    { libelle: 'Exporter les recettes', aVenir: true, action: aVenir('des recettes') },
    { libelle: 'Importer des plats préparés', aVenir: true, action: aVenir('des plats préparés') },
    { libelle: 'Exporter les plats préparés', aVenir: true, action: aVenir('des plats préparés') },
  ];
}

// ---------------------------------------------------------------- menu déplié par le bouton
// Une pastille par option, empilées au-dessus du bouton, aux couleurs du bouton (fond bleu, texte blanc).
// Une option « à venir » reste lisible, grisée et signalée comme désactivée (aria-disabled).
function menuFlottant({ libelle, icone = '+', entrees }) {
  const symbole = el('span', { 'aria-hidden': 'true' }, icone);
  const bouton = el('button', {
    type: 'button', class: 'fab', 'aria-label': libelle, 'aria-haspopup': 'menu', 'aria-expanded': 'false',
    onclick: () => (menu.hidden ? ouvrir() : fermer()),
  }, symbole);
  const menu = el('div', { class: 'fab-menu', role: 'menu', 'aria-label': libelle, hidden: true },
    entrees.map((e) => el('button', {
      type: 'button', role: 'menuitem', class: `fab-option${e.aVenir ? ' fab-option--a-venir' : ''}`,
      'aria-disabled': e.aVenir ? 'true' : false,
      'aria-label': e.aVenir ? `${e.libelle} (pas encore disponible)` : undefined,
      onclick: () => { fermer(); e.action(); },
    }, e.libelle, e.aVenir && el('span', { class: 'fab-option-mention', 'aria-hidden': 'true' }, 'à venir'))));
  const zone = el('div', { class: 'fab-zone' }, menu, bouton);

  const surClic = (ev) => { if (!zone.contains(ev.target)) fermer(); };
  const surTouche = (ev) => { if (ev.key === 'Escape') { fermer(); bouton.focus(); } };
  function ouvrir() {
    menu.hidden = false;
    bouton.setAttribute('aria-expanded', 'true');
    symbole.textContent = '×';
    document.addEventListener('click', surClic, true);
    document.addEventListener('keydown', surTouche);
    window.addEventListener('hashchange', fermer);
    menu.querySelector('button')?.focus();
  }
  function fermer() {
    menu.hidden = true;
    bouton.setAttribute('aria-expanded', 'false');
    symbole.textContent = icone;
    document.removeEventListener('click', surClic, true);
    document.removeEventListener('keydown', surTouche);
    window.removeEventListener('hashchange', fermer);
  }
  return zone;
}
