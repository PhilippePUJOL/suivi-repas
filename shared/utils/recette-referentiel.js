// Règles du référentiel des recettes et plats préparés (RG-REC-01, RG-REC-02, RG-CAL-05,
// RG-SUP-01). Fonctions pures, sans DOM ni Supabase.
//
// - ligne de recette : { aliment (objet ou null), est_element_supprime, etat_aliment ('CRU'|'CUIT'|null), poids_g }
// - recette : { nom, poids_total_net_g, compositions: ligne[] } (forme attendue par valeursRecetteEntiere)
import { GRANDEURS_AGREGEABLES, LIBELLES_GRANDEURS, valeursAZero, estRenseigne } from './grandeurs.js';
import { estEvalue, grandeursManquantes } from './statut-aliment.js';
import { valeursRecetteEntiere, valeursPlatEntier, poidsEquivalent } from './calcul-nutritionnel.js';

export const LIBELLE_ELEMENT_SUPPRIME = 'Élément supprimé';

/** Valeurs aux 100 g d'un total : null si le poids total n'est pas renseigné (docs/03 §5.5.3). */
export function valeursPour100g(valeurs, poidsTotal) {
  if (!estRenseigne(poidsTotal) || Number(poidsTotal) <= 0) return null;
  const r = {};
  for (const g of GRANDEURS_AGREGEABLES) r[g] = (valeurs[g] * 100) / Number(poidsTotal);
  return r;
}

/** Valeurs par part (RG-REC-06) : élément entier ÷ N, sans arrondi ; null sans nombre de parts valide. */
export function valeursParPart(valeurs, nombreParts) {
  const n = Number(nombreParts);
  if (!estRenseigne(nombreParts) || !Number.isInteger(n) || n <= 0) return null;
  const r = {};
  for (const g of GRANDEURS_AGREGEABLES) r[g] = valeurs[g] / n;
  return r;
}

export const AFFICHAGES = Object.freeze({ ENTIERE: 'ENTIERE', PAR_PART: 'PAR_PART', PAR_100G: 'PAR_100G' });

/**
 * Choix d'affichage des valeurs d'une recette ou d'un plat (RG-REC-06) : seuls les choix possibles,
 * Par part par défaut si le nombre de parts est défini, sinon Entière. Moins de deux choix : aucun contrôle.
 */
export function choixAffichage({ nombreParts, poidsTotal }) {
  const parts = estRenseigne(nombreParts) && Number(nombreParts) > 0;
  const poids = estRenseigne(poidsTotal) && Number(poidsTotal) > 0;
  const choix = [AFFICHAGES.ENTIERE];
  if (parts) choix.push(AFFICHAGES.PAR_PART);
  if (poids) choix.push(AFFICHAGES.PAR_100G);
  return { choix, defaut: parts ? AFFICHAGES.PAR_PART : AFFICHAGES.ENTIERE, controle: choix.length > 1 };
}

/** Une ligne d'aliment exige un état à la pesée si l'aliment se cuisine (RG-ETAT-02). */
export function etatRequis(aliment) {
  return Boolean(aliment?.est_cuisinable);
}

/**
 * Validation d'une recette avant enregistrement. Renvoie un message d'erreur (français) ou null.
 * Les doublons d'aliments ne bloquent pas (docs/03 §5.5.3).
 */
export function erreurRecette({ nom, poidsTotalNet, nombreParts = null, lignes }) {
  if (!String(nom ?? '').trim()) return 'Saisissez le nom de la recette.';
  const motifParts = erreurNombreParts(nombreParts);
  if (motifParts) return motifParts;
  if (poidsTotalNet !== null && poidsTotalNet !== undefined && (Number.isNaN(poidsTotalNet) || !(poidsTotalNet > 0))) {
    return 'Le poids total net doit être un nombre strictement positif, ou rester vide.';
  }
  if (!lignes || lignes.length === 0) return 'Ajoutez au moins un aliment à la recette.';
  for (const [i, l] of lignes.entries()) {
    const nomLigne = l.est_element_supprime ? `la ligne ${i + 1}` : `« ${l.aliment?.nom ?? 'aliment'} »`;
    const poids = Number(l.poids_g);
    if (l.poids_g === null || l.poids_g === undefined || Number.isNaN(poids) || !(poids > 0)) {
      return `Indiquez un poids en grammes strictement positif pour ${nomLigne}.`;
    }
    if (!l.est_element_supprime && etatRequis(l.aliment) && l.etat_aliment !== 'CRU' && l.etat_aliment !== 'CUIT') {
      return `Indiquez si le poids de « ${l.aliment.nom} » est un poids cru ou cuit.`;
    }
  }
  return null;
}

/** Nombre de parts saisi (null = non défini) : entier strictement positif, sinon motif de refus (RG-REC-05). */
export function erreurNombreParts(nombreParts) {
  if (nombreParts === null || nombreParts === undefined) return null;
  return Number.isInteger(nombreParts) && nombreParts > 0 ? null : 'Le nombre de parts doit être un entier supérieur à 0, ou rester vide.';
}

/** Charge utile de la RPC enregistrer_recette (migration 20261129040000). */
export function chargeRecette({ id = null, mandantId, nom, poidsTotalNet, nombreParts = null, lignes }) {
  return {
    recette: { id, mandant_id: mandantId, nom: String(nom).trim(), poids_total_net_g: poidsTotalNet ?? null, nombre_parts: nombreParts ?? null },
    compositions: lignes.map((l) => ({
      aliment_id: l.est_element_supprime ? null : l.aliment.id,
      etat_aliment: !l.est_element_supprime && etatRequis(l.aliment) ? l.etat_aliment : null,
      poids_g: Number(l.poids_g),
      est_element_supprime: Boolean(l.est_element_supprime),
    })),
  };
}

const LIBELLES_MANQUANTS = { ...LIBELLES_GRANDEURS, rendement_cuisson: 'rendement de cuisson' };

/**
 * Totaux d'une recette pour la fiche : valeurs de la recette entière, valeurs aux 100 g
 * (si poids total net), caractère partiellement évalué et détail des éléments en cause (RG-CAL-05).
 */
export function resumeRecette({ poidsTotalNet, nombreParts = null, lignes }) {
  const { valeurs, partiellementEvalue } = valeursRecetteEntiere({ compositions: lignes });
  const enCause = [];
  for (const l of lignes) {
    if (l.est_element_supprime || !l.aliment) {
      enCause.push({ nom: LIBELLE_ELEMENT_SUPPRIME, motif: null });
    } else if (!estEvalue(l.aliment)) {
      const rendementManque = l.aliment.est_cuisinable && l.etat_aliment === 'CUIT' && poidsEquivalent(l.aliment, l.poids_g, 'CUIT') === null;
      const manquants = grandeursManquantes(l.aliment).map((g) => LIBELLES_MANQUANTS[g].toLowerCase());
      enCause.push({
        nom: l.aliment.nom,
        motif: rendementManque ? 'rendement de cuisson manquant' : (manquants.length > 0 ? `manque : ${manquants.join(', ')}` : 'marqué non évalué'),
      });
    }
  }
  return { valeurs, partiellementEvalue, enCause, valeursPour100g: valeursPour100g(valeurs, poidsTotalNet), valeursParPart: valeursParPart(valeurs, nombreParts) };
}

/** Résumé d'une recette sans ligne : valeurs à zéro (affichage initial). */
export function resumeVide() {
  return { valeurs: valeursAZero(), partiellementEvalue: false, enCause: [], valeursPour100g: null, valeursParPart: null };
}

/**
 * Validation d'un plat préparé (RG-REC-02). `valeurs` : grandeur → nombre ou null (non renseigné).
 * Renvoie un message d'erreur ou null.
 */
export function erreurPlat({ nom, baseValeurs, poidsTotal, nombreParts = null, valeurs }) {
  if (!String(nom ?? '').trim()) return 'Saisissez le nom du plat préparé.';
  const motifParts = erreurNombreParts(nombreParts);
  if (motifParts) return motifParts;
  if (baseValeurs !== 'PAR_100G' && baseValeurs !== 'PLAT_ENTIER') return 'Indiquez si les valeurs sont données aux 100 g ou pour le plat entier.';
  if (poidsTotal !== null && poidsTotal !== undefined && (Number.isNaN(poidsTotal) || !(poidsTotal > 0))) {
    return 'Le poids total doit être un nombre strictement positif, ou rester vide.';
  }
  if (baseValeurs === 'PAR_100G' && (poidsTotal === null || poidsTotal === undefined)) {
    return 'Avec des valeurs aux 100 g, le poids total du plat est obligatoire.';
  }
  for (const g of GRANDEURS_AGREGEABLES) {
    const v = valeurs?.[g];
    if (v === undefined || v === null) continue;
    if (Number.isNaN(v) || v < 0) return `${LIBELLES_GRANDEURS[g]} : saisissez un nombre positif ou laissez vide.`;
  }
  return null;
}

/** Valeurs du plat entier, valeurs aux 100 g (si poids total) et grandeurs non renseignées. */
export function resumePlat({ baseValeurs, poidsTotal, nombreParts = null, valeurs }) {
  const plat = { base_valeurs: baseValeurs, poids_total_g: poidsTotal, ...valeurs };
  const { valeurs: entier, partiellementEvalue } = valeursPlatEntier(plat);
  const manquantes = GRANDEURS_AGREGEABLES.filter((g) => !estRenseigne(valeurs?.[g]));
  return { valeurs: entier, partiellementEvalue, manquantes, valeursPour100g: valeursPour100g(entier, poidsTotal), valeursParPart: valeursParPart(entier, nombreParts) };
}

/** Phrase de décompte d'usage (RG-SUP-01, docs/03 §4.6). Null si l'élément n'est pas utilisé. */
export function phraseUsage(nature, { prises = 0, recettes = 0 }) {
  const parties = [];
  if (prises > 0) parties.push(`${prises} prise${prises > 1 ? 's' : ''} alimentaire${prises > 1 ? 's' : ''}`);
  if (recettes > 0) parties.push(`${recettes} recette${recettes > 1 ? 's' : ''}`);
  if (parties.length === 0) return null;
  return nature === 'recette'
    ? `Cette recette est utilisée dans ${parties.join(' et ')}.`
    : `Ce plat préparé est utilisé dans ${parties.join(' et ')}.`;
}
