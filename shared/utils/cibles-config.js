// Définition des cibles nutritionnelles pour l'écran Configuration (RG-CIB-01, 02, 06).
// Fonctions pures. Le calcul de la cible effective et du positionnement des journées est unique :
// il se trouve dans cible-nutritionnelle.js, que ce module réutilise pour les libellés.
import { formaterNombre, lireNombre } from './calcul-nutritionnel.js';
import { cibleEffective, libelleCibleEffective, lignePoidsApplicable } from './cible-nutritionnelle.js';

export const GRANDEURS_CIBLE = Object.freeze([
  'ENERGIE_KCAL', 'GLUCIDES_G', 'SUCRES_G', 'LIPIDES_G', 'ACIDES_GRAS_SATURES_G', 'PROTEINES_G', 'FIBRES_G', 'SEL_G',
]);
export const LIBELLES_CIBLES = Object.freeze({
  ENERGIE_KCAL: 'Énergie', GLUCIDES_G: 'Glucides', SUCRES_G: 'dont sucres', LIPIDES_G: 'Lipides',
  ACIDES_GRAS_SATURES_G: 'dont acides gras saturés', PROTEINES_G: 'Protéines', FIBRES_G: 'Fibres', SEL_G: 'Sel',
});
export const SOUS_GRANDEURS_CIBLE = new Set(['SUCRES_G', 'ACIDES_GRAS_SATURES_G']);
export const UNITES_CIBLES = Object.freeze({ ENERGIE_KCAL: 'kcal' });
export const GRANDEURS_POURCENTAGE = Object.freeze(['GLUCIDES_G', 'SUCRES_G', 'LIPIDES_G', 'ACIDES_GRAS_SATURES_G', 'PROTEINES_G']);

export const unite = (grandeur) => UNITES_CIBLES[grandeur] ?? 'g';
export const basesPossibles = (grandeur) => (grandeur === 'ENERGIE_KCAL' ? ['ABSOLUE']
  : GRANDEURS_POURCENTAGE.includes(grandeur) ? ['ABSOLUE', 'PAR_KG', 'POURCENTAGE_ENERGIE'] : ['ABSOLUE', 'PAR_KG']);

/**
 * Validation d'une cible saisie : { grandeur, forme, base, valeur, basse, haute } (textes ou nombres).
 * Renvoie { erreur } ou { ligne } (colonnes de cibles_nutritionnelles, sans id).
 */
export function validerCible({ grandeur, forme, base, valeur, basse, haute }) {
  if (!GRANDEURS_CIBLE.includes(grandeur)) return { erreur: 'Aucune cible ne peut être définie pour cette grandeur.' };
  if (grandeur === 'ENERGIE_KCAL' && (forme !== 'VALEUR' || base !== 'ABSOLUE')) {
    return { erreur: 'La cible d\'énergie est une valeur absolue.' };
  }
  if (!basesPossibles(grandeur).includes(base)) return { erreur: 'Base de cible non permise pour cette grandeur.' };
  if (forme === 'VALEUR') {
    const v = lireNombre(valeur);
    if (v === null || Number.isNaN(v) || v <= 0) return { erreur: 'La valeur cible doit être un nombre strictement positif.' };
    return { ligne: { grandeur, forme_cible: 'VALEUR', base_cible: base, valeur_cible: v, valeur_basse: null, valeur_haute: null } };
  }
  if (forme !== 'PLAGE') return { erreur: 'Choisissez une valeur cible ou une plage cible.' };
  const b = lireNombre(basse);
  const h = lireNombre(haute);
  if (Number.isNaN(b) || Number.isNaN(h) || (b !== null && b < 0) || (h !== null && h < 0)) {
    return { erreur: 'Les bornes doivent être des nombres positifs ou nuls.' };
  }
  if (b === null && h === null) return { erreur: 'Renseignez au moins une borne (valeur basse ou valeur haute).' };
  if (b !== null && h !== null && b >= h) return { erreur: 'La valeur basse doit être inférieure à la valeur haute.' };
  return { ligne: { grandeur, forme_cible: 'PLAGE', base_cible: base, valeur_cible: null, valeur_basse: b, valeur_haute: h } };
}


/** Suffixe d'unité selon la base : « g », « g/kg », « % de l'énergie ». */
function suffixe(cible) {
  if (cible.base_cible === 'PAR_KG') return `${unite(cible.grandeur)}/kg`;
  if (cible.base_cible === 'POURCENTAGE_ENERGIE') return '% de l\'énergie';
  return unite(cible.grandeur);
}

/** « 2 000 kcal », « 25–38 g », « ≤ 5 g », « ≥ 25 g », « 1,6–2 g/kg », « 25–35 % de l'énergie ». */
export function libelleDefinition(cible) {
  if (!cible) return 'Aucune cible';
  const s = suffixe(cible);
  const n = (v) => formaterNombre(v);
  if (cible.forme_cible === 'VALEUR') return `${n(cible.valeur_cible)} ${s}`;
  const { valeur_basse: b, valeur_haute: h } = cible;
  if (b != null && h != null) return `${n(b)}–${n(h)} ${s}`;
  return h != null ? `≤ ${n(h)} ${s}` : `≥ ${n(b)} ${s}`;
}

/** Poids applicable à une date (ligne de l'historique) : date d'effet la plus récente ≤ date (RG-CIB-06) ; null avant la première. */
export const poidsApplicable = lignePoidsApplicable;

/**
 * « 120–150 g », « ≤ 8,9 g », ou la raison de l'absence de calcul. contexte : { poidsKg, energieKcal }.
 * Calcul délégué à cible-nutritionnelle.js (une seule implémentation de la cible effective).
 */
export function libelleEffective(cible, { poidsKg = null, energieKcal = null } = {}) {
  const effective = cibleEffective({ ...cible, valeur_cible: cible.valeur_cible ?? null }, {
    poidsKg: poidsKg || null, referenceEnergie: energieKcal || null,
  });
  if (!effective.calculable) {
    return effective.motif === 'POIDS_MANQUANT' ? 'poids de référence manquant' : "cible d'énergie manquante";
  }
  return libelleCibleEffective(effective);
}

/** Un poids est un nombre strictement positif. Renvoie { erreur } ou { poids }. */
export function validerPoids(texte, dateEffet) {
  const p = lireNombre(texte);
  if (p === null || Number.isNaN(p) || p <= 0) return { erreur: 'Le poids doit être un nombre strictement positif (en kg).' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateEffet ?? ''))) return { erreur: 'Choisissez une date d\'effet.' };
  return { poids: p };
}

/** Date d'effet suivante dans l'historique (fin de la période d'une valeur), ou null. */
export function dateEffetSuivante(historique, date) {
  const apres = historique.map((p) => p.date_effet).filter((d) => d > date).sort();
  return apres[0] ?? null;
}
