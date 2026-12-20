// Sélecteur de portion (docs/02 RG-REC-03, CA-11 ; docs/03 §4.4). Fonctions pures.
// Un aliment se pèse en grammes ; une recette ou un plat préparé se saisit en part ou en
// pourcentage sans aucun poids, et en grammes uniquement si le poids total est renseigné.
import { estRenseigne } from './grandeurs.js';

// PARTS n'existe que dans l'interface (RG-REC-05) : une portion en parts est conservée en FRACTION (k/N).
export const MODES_PORTION = Object.freeze({ PARTS: 'PARTS', FRACTION: 'FRACTION', POURCENTAGE: 'POURCENTAGE', GRAMMES: 'GRAMMES' });

/** Raccourcis de parts proposés sous les champs numérateur / dénominateur (docs/03 §4.4). */
export const RACCOURCIS_PARTS = Object.freeze([[1, 2], [1, 3], [1, 4]]);

export const LIBELLES_MODES = Object.freeze({ PARTS: 'Parts', FRACTION: 'Fraction', POURCENTAGE: '%', GRAMMES: 'g' });

const CHAMPS_PORTION = ['portion_grammes', 'portion_pourcentage', 'portion_numerateur', 'portion_denominateur'];

export const entierPositif = (v) => estRenseigne(v) && Number.isInteger(Number(v)) && Number(v) > 0;

/** Nombre de parts d'une recette ou d'un plat préparé (RG-REC-05), ou null. */
export function nombrePartsElement(element) {
  const brut = element.type_element === 'RECETTE' ? element.recette?.nombre_parts
    : element.type_element === 'PLAT_PREPARE' ? element.plat_prepare?.nombre_parts : null;
  return entierPositif(brut) ? Number(brut) : null;
}

/** Portion de k parts d'un élément à N parts : conservée comme la fraction k/N (RG-REC-05). */
export function portionEnParts(k, nombreParts) {
  return portionDuMode(MODES_PORTION.FRACTION, { portion_numerateur: k, portion_denominateur: nombreParts });
}

/** Nombre de parts k d'une portion en fraction de dénominateur N, sinon null (RG-SUG-04 : réouverture, historique). */
export function partsDepuisPortion(portion, nombreParts) {
  if (!entierPositif(nombreParts) || portion?.mode_portion !== MODES_PORTION.FRACTION) return null;
  return Number(portion.portion_denominateur) === Number(nombreParts) && entierPositif(portion.portion_numerateur)
    ? Number(portion.portion_numerateur) : null;
}

/** « 1 part », « 3 parts ». */
export const libelleParts = (k) => `${k} ${Number(k) > 1 ? 'parts' : 'part'}`;

/** Motif de refus d'un nombre de parts saisi (vide = non défini), ou null (RG-REC-05). */
export function motifNombrePartsInvalide(texte) {
  const t = String(texte ?? '').trim();
  if (t === '') return null;
  return /^[1-9]\d*$/.test(t) ? null : 'Le nombre de parts doit être un entier supérieur à 0.';
}

/** Poids total de l'élément (poids total net d'une recette, poids total d'un plat), ou null. */
export function poidsTotalElement(element) {
  const brut = element.type_element === 'RECETTE' ? element.recette?.poids_total_net_g
    : element.type_element === 'PLAT_PREPARE' ? element.plat_prepare?.poids_total_g : null;
  return estRenseigne(brut) && Number(brut) > 0 ? Number(brut) : null;
}

/**
 * Modes de portion proposés, dans l'ordre d'affichage. Aliment : grammes seulement (le contrôle
 * segmenté n'est alors pas affiché) ; recette ou plat : Fraction et % toujours, Parts (en premier) seulement si le
 * nombre de parts est défini, g seulement si le
 * poids total est renseigné (RG-REC-03, CA-11).
 */
export function modesDisponibles(typeElement, poidsTotal = null, nombreParts = null) {
  if (typeElement === 'ALIMENT') return [MODES_PORTION.GRAMMES];
  const modes = [MODES_PORTION.FRACTION, MODES_PORTION.POURCENTAGE];
  if (entierPositif(nombreParts)) modes.unshift(MODES_PORTION.PARTS);
  if (estRenseigne(poidsTotal) && Number(poidsTotal) > 0) modes.push(MODES_PORTION.GRAMMES);
  return modes;
}

/** Mode initial : celui de la première portion suggérée, sinon g (aliment), Parts (recette ou plat à nombre de parts) ou Fraction. */
export function modeInitial(typeElement, modes, suggestions = []) {
  const premier = suggestions[0]?.mode_portion;
  if (premier && modes.includes(premier)) return premier;
  if (typeElement === 'ALIMENT') return MODES_PORTION.GRAMMES;
  return modes.includes(MODES_PORTION.PARTS) ? MODES_PORTION.PARTS : MODES_PORTION.FRACTION;
}

/** Portion vide d'un mode donné : les champs des autres modes sont remis à null. */
export function portionDuMode(mode, valeurs = {}) {
  return {
    mode_portion: mode,
    portion_grammes: mode === 'GRAMMES' ? (valeurs.portion_grammes ?? null) : null,
    portion_pourcentage: mode === 'POURCENTAGE' ? (valeurs.portion_pourcentage ?? null) : null,
    portion_numerateur: mode === 'FRACTION' ? (valeurs.portion_numerateur ?? null) : null,
    portion_denominateur: mode === 'FRACTION' ? (valeurs.portion_denominateur ?? null) : null,
  };
}

/**
 * Portion vide d'un mode, avec le dénominateur déjà fixé à N pour le mode Parts (RG-REC-05) :
 * la ligne reste une FRACTION, seul l'état de l'interface connaît « Parts ».
 */
export function portionInitiale(mode, nombreParts = null) {
  return mode === MODES_PORTION.PARTS
    ? portionDuMode(MODES_PORTION.FRACTION, { portion_denominateur: nombreParts })
    : portionDuMode(mode);
}

/** Mode affiché pour une ligne : Parts si sa fraction a pour dénominateur le nombre de parts actuel (RG-SUG-04). */
export function modePortionUi(ligne, nombreParts = null) {
  return ligne.mode_portion === MODES_PORTION.FRACTION && entierPositif(nombreParts) && Number(ligne.portion_denominateur) === Number(nombreParts)
    ? MODES_PORTION.PARTS : ligne.mode_portion;
}

/** Applique une portion suggérée (ou saisie) à une ligne, sans conserver les champs d'un autre mode. */
export function appliquerPortion(ligne, portion) {
  return Object.assign(ligne, portionDuMode(portion.mode_portion, portion));
}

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
      ? 'La portion en grammes exige le poids total : choisissez Fraction ou %.'
      : 'Choisissez le mode de la portion.';
  }
  switch (ligne.mode_portion) {
    case 'GRAMMES': return positif(ligne.portion_grammes) ? null : 'Saisissez une portion en grammes.';
    case 'POURCENTAGE': return positif(ligne.portion_pourcentage) ? null : 'Saisissez une portion en pourcentage.';
    case 'FRACTION':
      if (modePortionUi(ligne, nombrePartsElement(ligne)) === MODES_PORTION.PARTS) {
        return entierPositif(ligne.portion_numerateur) ? null : 'Saisissez un nombre entier de parts.';
      }
      return entierPositif(ligne.portion_numerateur) && entierPositif(ligne.portion_denominateur)
        ? null : 'Saisissez une fraction avec un numérateur et un dénominateur entiers (ex. 1 / 4).';
    default: return 'Choisissez le mode de la portion.';
  }
}

/** Ligne dont toutes les valeurs de portion sont absentes (ligne neuve avant saisie). */
export function portionVide(ligne) {
  // Le dénominateur seul (fixé à N en mode Parts) n'est pas une saisie.
  return CHAMPS_PORTION.every((c) => !estRenseigne(ligne[c]) || (c === 'portion_denominateur' && !estRenseigne(ligne.portion_numerateur)));
}
