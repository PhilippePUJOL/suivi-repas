// Calories actives de la journée (RG-ACT-01 à 03) : lecture d'une saisie et libellés. Fonctions pures.
import { lireNombre, formaterNombre } from './calcul-nutritionnel.js';

export const CALORIES_ACTIVES_MAX = 20000;

/** Valide une saisie. Vide = 0. Renvoie { valeur } ou { erreur }. */
export function validerCaloriesActives(texte) {
  const n = lireNombre(texte);
  if (n === null) return { valeur: 0 };
  if (Number.isNaN(n)) return { erreur: 'Saisissez un nombre de kilocalories.' };
  if (n < 0 || n > CALORIES_ACTIVES_MAX) return { erreur: 'Les calories actives doivent être comprises entre 0 et 20 000 kcal.' };
  return { valeur: Math.round(n * 10) / 10 };
}

/** Texte affiché (0 par défaut) : « 320 kcal actives ». */
export function libelleCaloriesActives(kcal) {
  return `${formaterNombre(kcal || 0)} kcal actives`;
}
