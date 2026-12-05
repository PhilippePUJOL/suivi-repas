// Bouton d'action flottant (docs/03 §3.2, F-NAV-01, F-CFG-05) : en bas à droite, au-dessus de la barre
// basse. Aucun sur l'Accueil et l'Analyse ; « + » nouvelle prise alimentaire sur le Journal ; menu
// Aliment / Recette / Plat préparé sur le Référentiel ; menu Importer / Exporter sur la Configuration.
// Dans les sections de la Configuration (types, bases, cibles), « + » déclenche l'ajout propre à la section.
import { el } from './dom.js';
import { contexte, naviguer } from './navigation.js';
import { choisir, notifier } from './ui.js';
import { CREATIONS_REFERENTIEL, demanderCreation } from './screens/referentiel/referentiel.screen.js';
import { exporterAliments } from './screens/configuration/import-export.js';

const AJOUTS_CONFIGURATION = {
  types: 'Ajouter un type de prise alimentaire',
  bases: 'Ajouter une base courante',
  cibles: 'Ajouter un poids de référence',
};

/** Renvoie la zone du bouton d'action flottant de l'écran, ou null s'il n'en a pas. */
export function boutonFlottant(nom, params = []) {
  switch (nom) {
    case 'journal':
      return el('div', { class: 'fab-zone' },
        el('a', { href: '#/saisie-prise-alimentaire', class: 'fab', 'aria-label': 'Ajouter une prise alimentaire' },
          el('span', { 'aria-hidden': 'true' }, '+')));
    case 'referentiel':
      return menuFlottant({
        libelle: 'Créer dans le référentiel',
        groupes: [{
          entrees: CREATIONS_REFERENTIEL.map((c) => ({ libelle: c.libelle, action: () => demanderCreation(contexte, c.cle) })),
        }],
      });
    case 'configuration': {
      const section = params[0];
      if (!section) return menuFlottant({ libelle: 'Importer ou exporter', icone: '⇅', groupes: groupesImportExport() });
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

function groupesImportExport() {
  return [
    { titre: 'Aliments', entrees: [
      { libelle: 'Importer', action: () => naviguer('configuration/import') },
      { libelle: 'Exporter', action: exporter },
    ] },
    { titre: 'Recettes', entrees: [
      { libelle: 'Importer', aVenir: true, action: aVenir('des recettes') },
      { libelle: 'Exporter', aVenir: true, action: aVenir('des recettes') },
    ] },
    { titre: 'Plats préparés', entrees: [
      { libelle: 'Importer', aVenir: true, action: aVenir('des plats préparés') },
      { libelle: 'Exporter', aVenir: true, action: aVenir('des plats préparés') },
    ] },
  ];
}

// ---------------------------------------------------------------- menu déplié par le bouton
function menuFlottant({ libelle, icone = '+', groupes }) {
  const symbole = el('span', { 'aria-hidden': 'true' }, icone);
  const bouton = el('button', {
    type: 'button', class: 'fab', 'aria-label': libelle, 'aria-haspopup': 'menu', 'aria-expanded': 'false',
    onclick: () => (menu.hidden ? ouvrir() : fermer()),
  }, symbole);
  const menu = el('div', { class: 'fab-menu', role: 'menu', 'aria-label': libelle, hidden: true },
    groupes.map((g) => el('div', { class: g.titre ? 'fab-groupe fab-groupe--titre' : 'fab-groupe', role: 'group', 'aria-label': g.titre ?? libelle },
      g.titre && el('span', { class: 'fab-groupe-titre', 'aria-hidden': 'true' }, g.titre),
      el('div', { class: 'fab-entrees' }, g.entrees.map((e) => el('button', {
        type: 'button', role: 'menuitem', class: `fab-entree${e.aVenir ? ' fab-entree--a-venir' : ''}`,
        'aria-label': g.titre ? `${e.libelle} : ${g.titre.toLowerCase()}${e.aVenir ? ' (à venir)' : ''}` : undefined,
        onclick: () => { fermer(); e.action(); },
      }, e.libelle))))));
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
