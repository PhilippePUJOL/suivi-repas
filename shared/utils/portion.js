// Sélecteur de portion (docs/02 RG-REC-03, CA-11 ; docs/03 §4.4). Fonctions pures.
// Un aliment se pèse en grammes ; une recette ou un plat préparé se saisit en part ou en
// pourcentage sans aucun poids, et en grammes uniquement si le poids total est renseigné.
import { estRenseigne } from './grandeurs.js';

export const MODES_PORTION = Object.freeze({ PART: 'PART', POURCENTAGE: 'POURCENTAGE', GRAMMES: 'GRAMMES' });

/** Raccourcis de parts proposés sous les champs numérateur / dénominateur (docs/03 §4.4). */
export const RACCOURCIS_PARTS = Object.freeze([[1, 2], [1, 3], [1, 4]]);

export const LIBELLES_MODES = Object.freeze({ PART: 'Part', POURCENTAGE: '%', GRAMMES: 'g' });

const CHAMPS_PORTION = ['portion_grammes', 'portion_pourcentage', 'portion_numerateur', 'portion_denominateur'];

/** Poids total de l'élément (poids total net d'une recette, poids total d'un plat), ou null. */
export function poidsTotalElement(element) {
  const brut = element.type_element === 'RECETTE' ? element.recette?.poids_total_net_g
    : element.type_element === 'PLAT_PREPARE' ? element.plat_prepare?.poids_total_g : null;
  return estRenseigne(brut) && Number(brut) > 0 ? Number(brut) : null;
}

/**
 * Modes de portion proposés, dans l'ordre d'affichage. Aliment : grammes seulement (le contrôle
 * segmenté n'est alors pas affiché) ; recette ou plat : Part et % toujours, g seulement si le
 * poids total est renseigné (RG-REC-03, CA-11).
 */
export function modesDisponibles(typeElement, poidsTotal = null) {
  if (typeElement === 'ALIMENT') return [MODES_PORTION.GRAMMES];
  const modes = [MODES_PORTION.PART, MODES_PORTION.POURCENTAGE];
  if (estRenseigne(poidsTotal) && Number(poidsTotal) > 0) modes.push(MODES_PORTION.GRAMMES);
  return modes;
}

/** Mode initial : celui de la première portion suggérée, sinon g (aliment) ou Part (recette, plat). */
export function modeInitial(typeElement, modes, suggestions = []) {
  const premier = suggestions[0]?.mode_portion;
  if (premier && modes.includes(premier)) return premier;
  return typeElement === 'ALIMENT' ? MODES_PORTION.GRAMMES : MODES_PORTION.PART;
}

/** Portion vide d'un mode donné : les champs des autres modes sont remis à null. */
export function portionDuMode(mode, valeurs = {}) {
  return {
    mode_portion: mode,
    portion_grammes: mode === 'GRAMMES' ? (valeurs.portion_grammes ?? null) : null,
    portion_pourcentage: mode === 'POURCENTAGE' ? (valeurs.portion_pourcentage ?? null) : null,
    portion_numerateur: mode === 'PART' ? (valeurs.portion_numerateur ?? null) : null,
    portion_denominateur: mode === 'PART' ? (valeurs.portion_denominateur ?? null) : null,
  };
}

/** Applique une portion suggérée (ou saisie) à une ligne, sans conserver les champs d'un autre mode. */
export function appliquerPortion(ligne, portion) {
  return Object.assign(ligne, portionDuMode(portion.mode_portion, portion));
}

const entierPositif = (v) => estRenseigne(v) && Number.isInteger(Number(v)) && Number(v) > 0;
const positif = (v) => estRenseigne(v) && Number.isFinite(Number(v)) && Number(v) > 0;

/**
 * Motif pour lequel la portion d'une ligne est inutilisable, ou null si elle est valide.
 * Les valeurs au-dessus de 100 % ou d'une part entière sont acceptées (RG-REC-03).
 */
export function motifPortionInvalide(ligne) {
  const typeElement = ligne.type_element;
  const modes = modesDisponibles(typeElement, poidsTotalElement(ligne));
  if (!modes.includes(ligne.mode_portion)) {
    return ligne.mode_portion === 'GRAMMES' && typeElement !== 'ALIMENT'
      ? 'La portion en grammes exige le poids total : choisissez Part ou %.'
      : 'Choisissez le mode de la portion.';
  }
  switch (ligne.mode_portion) {
    case 'GRAMMES': return positif(ligne.portion_grammes) ? null : 'Saisissez une portion en grammes.';
    case 'POURCENTAGE': return positif(ligne.portion_pourcentage) ? null : 'Saisissez une portion en pourcentage.';
    case 'PART':
      return entierPositif(ligne.portion_numerateur) && entierPositif(ligne.portion_denominateur)
        ? null : 'Saisissez une part avec un numérateur et un dénominateur entiers (ex. 1 / 4).';
    default: return 'Choisissez le mode de la portion.';
  }
}

/** Ligne dont toutes les valeurs de portion sont absentes (ligne neuve avant saisie). */
export function portionVide(ligne) {
  return CHAMPS_PORTION.every((c) => !estRenseigne(ligne[c]));
}
