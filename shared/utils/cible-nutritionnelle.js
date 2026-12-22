// Cibles nutritionnelles : cible effective d'une journée, positionnement et écart
// (RG-CIB-02 à 04, RG-CIB-06 ; docs/04 §3.7). Fonctions pures, sans arrondi : l'arrondi
// n'intervient qu'à l'affichage (RG-CAL-01). Les résultats ne sont jamais stockés.
//
// Une cible (ligne de `cibles_nutritionnelles`) : { grandeur: 'LIPIDES_G', forme_cible: 'PLAGE'|'VALEUR',
// base_cible: 'ABSOLUE'|'PAR_KG'|'POURCENTAGE_ENERGIE', valeur_cible, valeur_basse, valeur_haute }.
// Une cible effective, exprimée dans l'unité de la grandeur (g ou kcal) :
//   { grandeur, calculable: true, forme: 'VALEUR'|'PLAGE', base, valeur, basse, haute }
//   { grandeur, calculable: false, motif: 'POIDS_MANQUANT'|'ENERGIE_MANQUANTE', forme, base }
import { GRANDEUR_DE_CIBLE, UNITES_GRANDEURS, estRenseigne } from './grandeurs.js';

/** kcal par gramme pour les cibles en % de l'énergie (RG-CIB-02). */
export const FACTEUR_ENERGETIQUE = Object.freeze({
  lipides_g: 9,
  acides_gras_satures_g: 9,
  glucides_g: 4,
  sucres_g: 4,
  proteines_g: 4,
});

export const MOTIFS_NON_CALCULABLE = Object.freeze({
  POIDS_MANQUANT: 'Cible non calculable : poids de référence manquant à cette date',
  ENERGIE_MANQUANTE: 'Cible non calculable : cible d\'énergie manquante',
});

// Tolérance contre les erreurs d'arithmétique flottante (ex. 25 % × 2 000 ÷ 9), sans arrondi.
const EPSILON = 1e-9;
/** Demi-largeur (kcal, bornes incluses) de la zone « dans la cible » autour d'une valeur cible d'énergie (RG-CIB-03). */
export const TOLERANCE_VALEUR_CIBLE_KCAL = 100;

const nombre = (v) => (estRenseigne(v) ? Number(v) : null);

/** Poids de référence applicable à une date (RG-CIB-06) : date d'effet la plus récente ≤ date ; null avant la première. */
export function poidsApplicable(historique, date) {
  const ligne = lignePoidsApplicable(historique, date);
  return ligne ? Number(ligne.poids_kg) : null;
}

/** Ligne de l'historique du poids applicable à une date (date d'effet la plus récente ≤ date), ou null. */
export function lignePoidsApplicable(historique, date) {
  let retenu = null;
  for (const p of historique ?? []) {
    if (p.date_effet <= date && (retenu === null || p.date_effet > retenu.date_effet)) retenu = p;
  }
  return retenu;
}

/**
 * Référence énergétique d'une journée (RG-CIB-02, RG-ACT-03) : cible d'énergie saisie + calories actives
 * de la journée, ou null sans cible d'énergie.
 */
export function referenceEnergetique(cibles, caloriesActives = 0) {
  const c = (cibles ?? []).find((x) => x.grandeur === 'ENERGIE_KCAL');
  const base = c && c.forme_cible === 'VALEUR' ? nombre(c.valeur_cible) : null;
  return base === null ? null : base + (nombre(caloriesActives) ?? 0);
}

/** Cible effective d'une cible, pour un poids et une référence énergétique donnés. */
export function cibleEffective(cible, { poidsKg = null, referenceEnergie = null } = {}) {
  const grandeur = GRANDEUR_DE_CIBLE[cible.grandeur];
  const forme = cible.forme_cible;
  const base = cible.base_cible ?? 'ABSOLUE';
  let facteur = 1;
  if (base === 'PAR_KG') {
    if (poidsKg === null) return { grandeur, calculable: false, motif: 'POIDS_MANQUANT', forme, base };
    facteur = poidsKg;
  } else if (base === 'POURCENTAGE_ENERGIE') {
    if (referenceEnergie === null) return { grandeur, calculable: false, motif: 'ENERGIE_MANQUANTE', forme, base };
    facteur = referenceEnergie / 100 / FACTEUR_ENERGETIQUE[grandeur];
  }
  const applique = (v) => (nombre(v) === null ? null : nombre(v) * facteur);
  return {
    grandeur, calculable: true, forme, base,
    valeur: applique(cible.valeur_cible),
    basse: applique(cible.valeur_basse),
    haute: applique(cible.valeur_haute),
  };
}

/**
 * Cibles effectives d'une journée : { <grandeur>: cible effective } pour chaque grandeur dotée d'une cible.
 * Le poids est celui applicable à la date ; la référence énergétique est la cible d'énergie augmentée des
 * calories actives de la journée, et la cible effective d'énergie est cette référence (RG-CIB-02, RG-ACT-03).
 */
export function ciblesEffectivesDuJour(cibles, historiquePoids, date, caloriesActives = 0) {
  const referenceEnergie = referenceEnergetique(cibles, caloriesActives);
  const contexte = { poidsKg: poidsApplicable(historiquePoids, date), referenceEnergie };
  const resultat = {};
  for (const c of cibles ?? []) {
    const eff = cibleEffective(c, contexte);
    if (eff.grandeur === 'energie_kcal' && eff.calculable && eff.forme === 'VALEUR') eff.valeur = referenceEnergie;
    resultat[eff.grandeur] = eff;
  }
  return resultat;
}

/**
 * Cible effective d'une période (RG-CIB-03) : moyenne des cibles effectives des jours comportant au
 * moins une prise alimentaire. Seuls les jours où la cible est calculable sont pris en compte ;
 * si aucun ne l'est, la cible est non calculable (motif du premier jour). Une borne ouverte reste ouverte.
 * @param {Array<object>} ciblesJours cibles effectives (une grandeur) des jours avec prises
 */
export function moyenneCiblesEffectives(ciblesJours) {
  if (ciblesJours.length === 0) return null;
  const calculables = ciblesJours.filter((c) => c.calculable);
  if (calculables.length === 0) return ciblesJours[0];
  const moyenne = (cle) => {
    const valeurs = calculables.map((c) => c[cle]).filter((v) => v !== null);
    return valeurs.length === 0 ? null : valeurs.reduce((s, v) => s + v, 0) / valeurs.length;
  };
  const { grandeur, forme, base } = calculables[0];
  return {
    grandeur, calculable: true, forme, base,
    valeur: moyenne('valeur'), basse: moyenne('basse'), haute: moyenne('haute'),
    nbJoursCible: calculables.length,
  };
}

/**
 * Positionnement d'une valeur (non arrondie) par rapport à une cible effective (RG-CIB-03).
 * - plage : position 'SOUS' | 'DANS' | 'AU_DESSUS' ; ecart = valeur − borne la plus proche (0 dans la plage) ;
 * - valeur : position 'VALEUR' ; ecart signé valeur − cible ;
 * - cible absente ou non calculable : null.
 */
export function positionner(valeur, cible) {
  if (!cible || !cible.calculable || !estRenseigne(valeur)) return null;
  const v = Number(valeur);
  if (cible.forme === 'VALEUR') {
    // Valeur cible (énergie) : zone « dans la cible » de ± TOLERANCE_VALEUR_CIBLE_KCAL autour de la valeur ; l'écart reste signé.
    const ecart = v - cible.valeur;
    const position = Math.abs(ecart) <= TOLERANCE_VALEUR_CIBLE_KCAL + EPSILON ? 'DANS' : ecart > 0 ? 'AU_DESSUS' : 'SOUS';
    return { position, ecart, valeurCible: true };
  }
  if (cible.basse !== null && v < cible.basse - EPSILON) return { position: 'SOUS', ecart: v - cible.basse };
  if (cible.haute !== null && v > cible.haute + EPSILON) return { position: 'AU_DESSUS', ecart: v - cible.haute };
  return { position: 'DANS', ecart: 0 };
}

/** Écart à la cible, pour le graphique des 7 jours : signé, 0 dans la plage, null si non positionnable. */
export function ecartACible(valeur, cible) {
  const p = positionner(valeur, cible);
  return p ? p.ecart : null;
}

/** Seuils (kcal, bornes incluses) des nuances du graphique d'écart de la vue 7 jours : claire, normale, sombre ; au-delà, très sombre. */
export const SEUILS_NUANCE_ECART = [100, 300, 500];

/**
 * Nuance d'une barre du graphique d'écart : { sens: 'cible'|'positif'|'negatif', niveau },
 * ou null si l'écart est absent. |écart| ≤ 100 → 'cible' (vert) ; ≤ 300 → 2 ; ≤ 500 → 3 ; au-delà → 4.
 */
export function nuanceEcart(ecart) {
  if (ecart === null || ecart === undefined || !Number.isFinite(Number(ecart))) return null;
  const e = Number(ecart);
  const a = Math.abs(e);
  const niveau = 1 + SEUILS_NUANCE_ECART.filter((s) => a > s).length;
  if (a <= SEUILS_NUANCE_ECART[0]) return { sens: 'cible', niveau: 1 }; // dans la cible (vert)
  return { sens: e > 0 ? 'positif' : 'negatif', niveau };
}

/**
 * Écart moyen (F-DASH-03) : (Σ énergie consommée − Σ dépense énergétique) ÷ n, sur les seuls jours où les deux
 * sont connues : au moins une prise alimentaire et cible effective d'énergie calculable sous forme de valeur cible
 * (dépense énergétique = cible d'énergie + calories actives, RG-ACT-03). Journée en cours incluse. Non arrondi.
 * @param {{ energie: number|null, nbPrises: number, cible: object|null }[]} jours
 * @returns {{ ecart: number, nbJours: number } | null} null si aucun jour ne convient.
 */
export function ecartMoyenEnergie(jours) {
  const retenus = jours.filter((j) => j.nbPrises > 0 && j.cible?.calculable && j.cible.forme === 'VALEUR');
  if (retenus.length === 0) return null;
  const somme = retenus.reduce((t, j) => t + (estRenseigne(j.energie) ? Number(j.energie) : 0) - j.cible.valeur, 0);
  return { ecart: somme / retenus.length, nbJours: retenus.length };
}

// ---------- Affichage

const FORMAT_ENTIER = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0, useGrouping: 'always' });
const FORMAT_UNE_DECIMALE = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, useGrouping: 'always' });

/** Nombre pour une barre : entier pour les kcal, une décimale au plus pour les grammes (« 120 », « 55,6 »). */
export function formaterCompact(grandeur, valeur) {
  if (!estRenseigne(valeur)) return '—';
  const v = Number(valeur);
  const texte = (grandeur === 'energie_kcal' ? FORMAT_ENTIER : FORMAT_UNE_DECIMALE).format(Math.abs(v));
  return v < 0 && texte !== '0' ? `−${texte}` : texte;
}

function avecUnite(grandeur, v) {
  return `${formaterCompact(grandeur, v)} ${UNITES_GRANDEURS[grandeur]}`;
}

/** « 1 214 / 1 841 kcal » (énergie consommée / cible effective d'énergie), ou « 1 214 kcal » sans cible calculable. */
export function libelleEnergieSurCible(valeur, cible) {
  const consomme = formaterCompact('energie_kcal', estRenseigne(valeur) ? valeur : 0);
  return cible?.calculable && cible.forme === 'VALEUR'
    ? `${consomme} / ${formaterCompact('energie_kcal', cible.valeur)} kcal`
    : `${consomme} kcal`;
}

/** « 25–38 g », « ≤ 5 g », « ≥ 25 g », « 2 000 kcal » : cible effective, sans le mot « Cible ». */
export function libelleCibleEffective(cible) {
  const g = cible.grandeur;
  const u = UNITES_GRANDEURS[g];
  if (cible.forme === 'VALEUR') return avecUnite(g, cible.valeur);
  if (cible.basse !== null && cible.haute !== null) return `${formaterCompact(g, cible.basse)}–${formaterCompact(g, cible.haute)} ${u}`;
  if (cible.haute !== null) return `≤ ${avecUnite(g, cible.haute)}`;
  return `≥ ${avecUnite(g, cible.basse)}`;
}

/** Texte de position, toujours affiché (ne repose pas sur la couleur seule, docs/03 §4.8). */
export function libellePosition(grandeur, positionnement) {
  if (!positionnement) return null;
  const { position, ecart } = positionnement;
  const ecartTexte = avecUnite(grandeur, Math.abs(ecart));
  if (positionnement.valeurCible) { // valeur cible (énergie) : écart signé, et zone « dans la cible » le cas échéant
    const signe = Math.abs(ecart) < EPSILON ? 'Égale à la cible' : `${ecart < 0 ? '−' : '+'}${ecartTexte} par rapport à la cible`;
    return position === 'DANS' && Math.abs(ecart) >= EPSILON ? `${signe}, dans la cible` : signe;
  }
  switch (position) {
    case 'SOUS': return `Sous la plage de ${ecartTexte}`;
    case 'AU_DESSUS': return `Au-dessus de la plage de ${ecartTexte}`;
    default: return 'Dans la plage';
  }
}

/** Sens de la position par rapport à la cible : 'dans' (vert), 'surplus' (orange), 'deficit' (bleu ardoise) ou null. */
export function sensPosition(positionnement) {
  switch (positionnement?.position) {
    case 'DANS': return 'dans';
    case 'AU_DESSUS': return 'surplus';
    case 'SOUS': return 'deficit';
    default: return null;
  }
}

/**
 * Indicateur de position (RG-CIB-03, docs/03 §4.8) : un symbole seul, sans écart chiffré.
 * ✓ dans la cible (vert), ↑ au-dessus (surplus, orange), ↓ en dessous (déficit, bleu ardoise).
 * Renvoie { symbole, sens, hors, libelle (texte pour les lecteurs d'écran) } ou null.
 */
export function indicateurPosition(grandeur, positionnement) {
  const sens = sensPosition(positionnement);
  if (sens === 'dans') return { symbole: '✓', sens, hors: false, libelle: 'Dans la cible' };
  if (sens === 'deficit') return { symbole: '↓', sens, hors: true, libelle: 'Hors cible, en dessous (déficit)' };
  if (sens === 'surplus') return { symbole: '↑', sens, hors: true, libelle: 'Hors cible, au-dessus (surplus)' };
  return null;
}

/** Vrai si la valeur est hors cible (sous ou au-dessus). */
export function estHorsCible(positionnement) {
  return positionnement?.position === 'SOUS' || positionnement?.position === 'AU_DESSUS';
}

/** Échelle d'une barre : de 0 à 1,2 fois la plus grande des valeurs affichées (docs/03 §4.8). */
export function echelleBarre(valeurs) {
  const max = Math.max(0, ...valeurs.filter((v) => estRenseigne(v)).map(Number));
  return max > 0 ? max * 1.2 : 1;
}

/**
 * Échelle d'une barre dotée d'une cible : de 0 à 1,2 fois la plus grande des valeurs repères (valeur cible, bornes),
 * pour garder un espace libre à droite des bornes. Cet espace se réduit à zéro dès que la valeur atteint le bord droit :
 * la valeur reste alors pleinement à droite et seul le reste de la barre se comprime (docs/03 §4.8).
 */
export function echelleBarreAvecCible(valeur, reperes) {
  const maxReperes = Math.max(0, ...reperes.filter((v) => estRenseigne(v)).map(Number));
  const maxValeurs = Math.max(0, ...[].concat(valeur).filter((v) => estRenseigne(v)).map(Number));
  const echelle = Math.max(maxReperes * 1.2, maxValeurs);
  return echelle > 0 ? echelle : 1;
}
