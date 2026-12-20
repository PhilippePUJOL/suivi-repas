// Formats d'un aliment (docs/02 RG-REF-08, RG-SUG-04) : cinq poids de référence facultatifs, en grammes.
// Fonctions pures, sans DOM ni Supabase.
import { estRenseigne } from './grandeurs.js';
import { formaterNombre } from './calcul-nutritionnel.js';

/** Tailles de XS à XL, avec la colonne `aliments` correspondante. */
export const FORMATS = Object.freeze([
  Object.freeze({ taille: 'XS', champ: 'poids_format_xs_g' }),
  Object.freeze({ taille: 'S', champ: 'poids_format_s_g' }),
  Object.freeze({ taille: 'M', champ: 'poids_format_m_g' }),
  Object.freeze({ taille: 'L', champ: 'poids_format_l_g' }),
  Object.freeze({ taille: 'XL', champ: 'poids_format_xl_g' }),
]);

export const CHAMPS_FORMATS = Object.freeze(FORMATS.map((f) => f.champ));

const valide = (v) => estRenseigne(v) && Number.isFinite(Number(v)) && Number(v) > 0;

/** Formats définis, de XS à XL : [{ taille, champ, poids, libelle }] ; libellé « M · 120 g ». */
export function formatsDefinis(aliment) {
  return FORMATS
    .filter((f) => valide(aliment?.[f.champ]))
    .map((f) => ({ ...f, poids: Number(aliment[f.champ]), libelle: `${f.taille} · ${formaterNombre(Number(aliment[f.champ]))} g` }));
}

/** Motif de refus d'un poids de format saisi (vide = non défini), ou null (RG-REF-08 : > 0). */
export function motifFormatInvalide(valeur) {
  if (valeur === null || valeur === undefined || valeur === '') return null;
  const n = Number(valeur);
  return Number.isFinite(n) && n > 0 ? null : 'Un format est un poids en grammes strictement positif, ou reste vide.';
}

/** Vrai si les formats renseignés ne croissent pas strictement de XS à XL (avertissement non bloquant). */
export function formatsNonCroissants(aliment) {
  const poids = formatsDefinis(aliment).map((f) => f.poids);
  return poids.some((p, i) => i > 0 && p <= poids[i - 1]);
}

export const AVERTISSEMENT_ORDRE_FORMATS = 'Les formats ne sont pas dans l\'ordre croissant.';
