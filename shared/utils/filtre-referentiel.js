// Filtre commun du Référentiel (E-05) et de la recherche d'ajout d'un élément (E-04, docs/03 §4.5).
// Mêmes interrupteurs indépendants : 3 types, évalués, non évalués, actifs, archivés. Logique pure, sans DOM.
import { statutAliment } from './statut-aliment.js';

/** Types d'éléments filtrables, indépendants les uns des autres (tous actifs par défaut). */
export const TYPES_REFERENTIEL = Object.freeze([
  { cle: 'aliment', libelle: 'Aliments' },
  { cle: 'recette', libelle: 'Recettes' },
  { cle: 'plat', libelle: 'Plats préparés' },
]);

export function filtresParDefaut() {
  return { types: new Set(TYPES_REFERENTIEL.map((t) => t.cle)), evalues: true, nonEvalues: true, actifs: true, archives: false };
}

export function reinitialiserFiltres(filtres) {
  Object.assign(filtres, filtresParDefaut());
}

/** Nombre d'interrupteurs qui s'écartent des valeurs par défaut. */
export function nbFiltresActifs(f) {
  return (f.types.size < TYPES_REFERENTIEL.length ? 1 : 0) + (f.evalues ? 0 : 1) + (f.nonEvalues ? 0 : 1) + (f.actifs ? 0 : 1) + (f.archives ? 1 : 0);
}

/**
 * Un élément passe-t-il les filtres (hors texte) ? `cle` : 'aliment' | 'recette' | 'plat'.
 * Les filtres évalué / non évalué ne concernent que les aliments ; actifs et archivés sont indépendants.
 */
export function elementRetenu(cle, element, f) {
  if (!f.types.has(cle)) return false;
  if (!(element.est_archive ? f.archives : f.actifs)) return false;
  if (cle === 'aliment' && !(statutAliment(element) === 'NON_EVALUE' ? f.nonEvalues : f.evalues)) return false;
  return true;
}

/** Compteurs affichés dans la feuille de filtre. `donnees` : { aliment, recette, plat } (tous éléments, archivés compris). */
export function compteursFiltre(donnees) {
  const tous = Object.values(donnees).flat();
  const nbArchives = tous.filter((e) => e.est_archive).length;
  return {
    nbEvalues: donnees.aliment.filter((a) => !a.est_archive && statutAliment(a) === 'EVALUE').length,
    nbNonEvalues: donnees.aliment.filter((a) => !a.est_archive && statutAliment(a) === 'NON_EVALUE').length,
    nbArchives,
    nbActifs: tous.length - nbArchives,
  };
}
