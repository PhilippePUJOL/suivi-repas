// Recherche unifiée (docs/03 §4.5) : aliments, recettes et plats préparés actifs. Fonction pure.
import { valeursRecetteEntiere, valeursPlatEntier } from './calcul-nutritionnel.js';
import { statutAliment } from './statut-aliment.js';
import { ICONE_RECETTE, ICONE_PLAT_PREPARE } from './banque-icones.js';

/** Minuscules sans accents, pour une correspondance insensible à la casse et aux accents. */
export function normaliser(texte) {
  return String(texte ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export const NATURES = Object.freeze({
  ALIMENT: { icone: '🥄', libelle: 'Aliment' },
  RECETTE: { icone: ICONE_RECETTE, libelle: 'Recette' },
  PLAT_PREPARE: { icone: ICONE_PLAT_PREPARE, libelle: 'Plat préparé' },
});

const BADGE_NON_EVALUE = 'Non évalué';
const BADGE_PARTIEL = 'Partiellement évalué';

/** Badge d'un élément du référentiel : « Non évalué » (aliment), « Partiellement évalué » (recette, plat). */
export function badgeElement(typeElement, objet) {
  if (!objet) return null;
  if (typeElement === 'ALIMENT') return statutAliment(objet) === 'NON_EVALUE' ? BADGE_NON_EVALUE : null;
  const { partiellementEvalue } = typeElement === 'RECETTE' ? valeursRecetteEntiere(objet) : valeursPlatEntier(objet);
  return partiellementEvalue ? BADGE_PARTIEL : null;
}

/**
 * Résultats de la recherche unifiée : { type_element, objet, nom, icone, badge }.
 * Les éléments archivés sont exclus (RG-SUP-02). Sans texte, les premiers éléments de chaque nature.
 * `types` restreint la recherche (par défaut, les trois natures).
 */
export function rechercherElements({ aliments = [], recettes = [], plats = [] }, texte, { max = 50, types = ['ALIMENT', 'RECETTE', 'PLAT_PREPARE'] } = {}) {
  const cle = normaliser(texte);
  const sources = [['ALIMENT', aliments], ['RECETTE', recettes], ['PLAT_PREPARE', plats]];
  const resultats = [];
  for (const [type, liste] of sources) {
    if (!types.includes(type)) continue;
    for (const objet of liste) {
      if (objet.est_archive || (cle && !normaliser(objet.nom).includes(cle))) continue;
      resultats.push({ type_element: type, objet, nom: objet.nom, icone: type === 'ALIMENT' ? (objet.icone ?? NATURES.ALIMENT.icone) : NATURES[type].icone, badge: badgeElement(type, objet) });
    }
  }
  // Ordre alphabétique (français) quelle que soit la nature ; à nom égal, aliment avant recette avant plat.
  const rang = { ALIMENT: 0, RECETTE: 1, PLAT_PREPARE: 2 };
  resultats.sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || rang[a.type_element] - rang[b.type_element]);
  return resultats.slice(0, max);
}
