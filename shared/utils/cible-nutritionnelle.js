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
  if (cible.forme === 'VALEUR') return { position: 'VALEUR', ecart: v - cible.valeur };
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
 * Nuance d'une barre du graphique d'écart : { sens: 'positif'|'negatif'|'nul', niveau: 1 (claire) à 4 (très sombre) },
 * ou null si l'écart est absent. |écart| ≤ 100 → 1 ; ≤ 300 → 2 ; ≤ 500 → 3 ; au-delà → 4.
 */
export function nuanceEcart(ecart) {
  if (ecart === null || ecart === undefined || !Number.isFinite(Number(ecart))) return null;
  const e = Number(ecart);
  const a = Math.abs(e);
  const niveau = 1 + SEUILS_NUANCE_ECART.filter((s) => a > s).length;
  return { sens: e > 0 ? 'positif' : e < 0 ? 'negatif' : 'nul', niveau };
}

/**
 * Sommes de l'énergie consommée et de la dépense énergétique sur les seuls jours où les deux sont connues :
 * au moins une prise alimentaire et cible effective d'énergie calculable sous forme de valeur cible
 * (référence énergétique = cible d'énergie + calories actives, RG-ACT-03).
 * @param {{ energie: number|null, nbPrises: number, cible: object|null }[]} jours
 * @returns {{ consommee: number, depense: number, nbJours: number } | null} null si aucun jour ne convient.
 */
export function sommesEnergieEtDepense(jours) {
  const retenus = jours.filter((j) => j.nbPrises > 0 && j.cible?.calculable && j.cible.forme === 'VALEUR');
  if (retenus.length === 0) return null;
  return {
    consommee: retenus.reduce((t, j) => t + (estRenseigne(j.energie) ? Number(j.energie) : 0), 0),
    depense: retenus.reduce((t, j) => t + j.cible.valeur, 0),
    nbJours: retenus.length,
  };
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
  switch (position) {
    case 'DANS': return 'Dans la plage';
    case 'SOUS': return `Sous la plage de ${ecartTexte}`;
    case 'AU_DESSUS': return `Au-dessus de la plage de ${ecartTexte}`;
    default: {
      if (Math.abs(ecart) < EPSILON) return 'Égale à la cible';
      return `${ecart < 0 ? '−' : '+'}${ecartTexte} par rapport à la cible`;
    }
  }
}

/**
 * Indicateur de position (RG-CIB-03, docs/03 §4.8) : un symbole seul, sans écart chiffré.
 * ✓ dans la plage ou égale à la cible ; ✗ hors de la plage ; rien pour une valeur cible non atteinte
 * exactement (énergie : la barre et le trait suffisent).
 * Renvoie { symbole, hors, libelle (texte pour les lecteurs d'écran) } ou null.
 */
export function indicateurPosition(grandeur, positionnement) {
  if (!positionnement) return null;
  const { position, ecart } = positionnement;
  if (position === 'DANS') return { symbole: '✓', hors: false, libelle: 'Dans la cible' };
  if (position === 'SOUS') return { symbole: '✗', hors: true, libelle: 'Hors cible, en dessous' };
  if (position === 'AU_DESSUS') return { symbole: '✗', hors: true, libelle: 'Hors cible, au-dessus' };
  if (Math.abs(ecart) < EPSILON) return { symbole: '✓', hors: false, libelle: 'Égale à la cible' };
  return null;
}

/** Vrai si la valeur est hors cible (sous ou au-dessus d'une plage) : colore la barre en rouge (docs/03 §4.8). */
export function estHorsCible(positionnement) {
  return positionnement?.position === 'SOUS' || positionnement?.position === 'AU_DESSUS';
}

/** Échelle d'une barre : de 0 à 1,2 fois la plus grande des valeurs affichées (docs/03 §4.8). */
export function echelleBarre(valeurs) {
  const max = Math.max(0, ...valeurs.filter((v) => estRenseigne(v)).map(Number));
  return max > 0 ? max * 1.2 : 1;
}
