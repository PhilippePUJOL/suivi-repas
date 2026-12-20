// Suggestions de saisie rapide (docs/02 RG-SUG-01 à 03, RG-REF-06). Fonctions pures : l'historique
// est fourni par le service (prises alimentaires du Mandant actif), aucun accès réseau ni DOM.

import { dateLocale } from './fenetre-temporelle.js';

/**
 * Types d'élément proposés par les suggestions et la recherche : aliments, recettes et plats
 * préparés (RG-SUG-02). La copie d'une prise ne dépend pas de cette constante : elle conserve les
 * lignes de recette ou de plat préparé telles quelles.
 */
export const TYPES_ELEMENT_SUPPORTES = Object.freeze(['ALIMENT', 'RECETTE', 'PLAT_PREPARE']);

const NB_PRISES_COPIE = 2; // RG-SUG-01
const NB_SUGGESTIONS = 5; // RG-SUG-02, RG-SUG-03
const NB_DERNIERS = 3; // RG-SUG-03
const JOURS_FENETRE = 30; // RG-SUG-02
const NB_FREQUENTS = 2; // RG-SUG-03

const CHAMP_OBJET = { ALIMENT: 'aliment', RECETTE: 'recette', PLAT_PREPARE: 'plat_prepare' };
const CHAMP_ID = { ALIMENT: 'aliment_id', RECETTE: 'recette_id', PLAT_PREPARE: 'plat_prepare_id' };

/** Nom affiché d'un élément de prise alimentaire (« Élément supprimé » si la référence a disparu). */
export function nomElement(e) {
  if (e.est_element_supprime) return e.libelle_element_supprime ?? 'Élément supprimé';
  return e.aliment?.nom ?? e.recette?.nom ?? e.plat_prepare?.nom ?? 'Élément supprimé';
}

/** « Riz, Poulet, Huile +2 » : trois premiers noms puis le reste (docs/03 §5.3). */
export function resumeElements(elements) {
  const noms = elements.map(nomElement);
  return noms.slice(0, 3).join(', ') + (noms.length > 3 ? ` +${noms.length - 3}` : '');
}

/** Clé d'unicité d'un élément (un aliment cru et cuit compte pour un seul élément suggéré). */
export function cleElement(e) {
  const champ = CHAMP_ID[e.type_element];
  const id = champ ? e[champ] : null;
  return id ? `${e.type_element}:${id}` : null;
}

/** Clé d'identité d'une portion : même mode et même valeur (RG-SUG-03). */
export function clePortion(p) {
  switch (p.mode_portion) {
    case 'GRAMMES': return `G:${Number(p.portion_grammes)}`;
    case 'POURCENTAGE': return `P:${Number(p.portion_pourcentage)}`;
    case 'FRACTION': return `T:${Number(p.portion_numerateur)}/${Number(p.portion_denominateur)}`;
    default: return null;
  }
}

const horodatage = (p) => new Date(p.horodatage_prise).getTime();

/** Prises du type demandé (hors prise en cours), de la plus récente à la plus ancienne. */
function prisesDuType(prises, typeId, exclureIdPrise) {
  return prises
    .filter((p) => p.type_prise_alimentaire_id === typeId && (!exclureIdPrise || p.id !== exclureIdPrise))
    .sort((a, b) => horodatage(b) - horodatage(a));
}

/**
 * RG-SUG-01 — les 2 dernières prises du même type que celui sélectionné, prise en cours exclue.
 * Une prise sans élément n'a rien à copier : elle n'est pas proposée.
 */
export function suggererPrisesACopier(prises, { typeId, exclureIdPrise = null, max = NB_PRISES_COPIE } = {}) {
  if (!typeId) return [];
  return prisesDuType(prises, typeId, exclureIdPrise).filter((p) => (p.elements ?? []).length > 0).slice(0, max);
}

/**
 * Copie les éléments d'une prise vers de nouvelles lignes (RG-SUG-01, F-JRN-03). Les éléments
 * archivés ou supprimés entre-temps sont ignorés et comptés. Les lignes de recette et de plat
 * préparé actifs sont conservées telles quelles. Renvoie { lignes, archives, supprimes, message }.
 */
export function copierElements(elements) {
  const lignes = [];
  let archives = 0;
  let supprimes = 0;
  for (const e of elements) {
    const objet = e[CHAMP_OBJET[e.type_element]];
    if (e.est_element_supprime || !objet) { supprimes += 1; continue; }
    if (objet.est_archive) { archives += 1; continue; }
    lignes.push({
      type_element: e.type_element,
      aliment_id: e.aliment_id ?? null,
      recette_id: e.recette_id ?? null,
      plat_prepare_id: e.plat_prepare_id ?? null,
      aliment: e.aliment ?? null,
      recette: e.recette ?? null,
      plat_prepare: e.plat_prepare ?? null,
      etat_aliment: e.etat_aliment ?? null,
      mode_portion: e.mode_portion,
      portion_grammes: e.portion_grammes ?? null,
      portion_pourcentage: e.portion_pourcentage ?? null,
      portion_numerateur: e.portion_numerateur ?? null,
      portion_denominateur: e.portion_denominateur ?? null,
      note_libre: e.note_libre ?? null,
      est_element_supprime: false,
    });
  }
  return { lignes, archives, supprimes, message: messageIgnores(archives, supprimes) };
}

/** Notification des éléments non copiés (docs/03 §5.4.1) ; null si tout a été copié. */
export function messageIgnores(archives, supprimes) {
  const n = archives + supprimes;
  if (n === 0) return null;
  if (n === 1) return archives === 1 ? '1 élément archivé n\'a pas été copié.' : '1 élément supprimé n\'a pas été copié.';
  if (supprimes === 0) return `${n} éléments archivés n'ont pas été copiés.`;
  if (archives === 0) return `${n} éléments supprimés n'ont pas été copiés.`;
  return `${n} éléments archivés ou supprimés n'ont pas été copiés.`;
}

/**
 * Sélection « derniers + plus fréquents » commune à RG-SUG-02 et RG-SUG-03.
 * `occurrences` : de la plus récente à la plus ancienne. Prend les 3 derniers distincts, puis les
 * 2 plus fréquents non encore pris, puis complète avec les plus fréquents suivants jusqu'à `max`.
 * Égalité de fréquence : le plus récemment utilisé d'abord.
 */
function deriersEtFrequents(occurrences, cle, max) {
  const groupes = new Map(); // clé → { premiere (occurrence la plus récente), nombre }
  for (const o of occurrences) {
    const k = cle(o);
    if (k === null) continue;
    const g = groupes.get(k);
    if (g) g.nombre += 1;
    else groupes.set(k, { cle: k, premiere: o, nombre: 1, rang: groupes.size });
  }
  const parRecence = [...groupes.values()];
  const parFrequence = [...parRecence].sort((a, b) => b.nombre - a.nombre || a.rang - b.rang);
  const choisis = [];
  const dejaPris = new Set();
  const prendre = (g) => { if (!dejaPris.has(g.cle) && choisis.length < max) { dejaPris.add(g.cle); choisis.push(g); } };
  parRecence.slice(0, NB_DERNIERS).forEach(prendre);
  let frequents = 0;
  for (const g of parFrequence) {
    if (frequents >= NB_FREQUENTS) break;
    if (!dejaPris.has(g.cle)) { prendre(g); frequents += 1; }
  }
  parFrequence.forEach(prendre); // doublons ou historique réduit : suite des plus fréquents
  return choisis;
}

/** Jour précédent ou suivant d'une date 'AAAA-MM-JJ' (calendrier, sans fuseau). */
function decalerJour(jour, delta) {
  const [a, m, j] = jour.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j + delta)).toISOString().slice(0, 10);
}

const comparerNoms = (a, b) => nomElement(a).localeCompare(nomElement(b), 'fr', { sensitivity: 'base' });

/**
 * Clés (`cleElement`) des éléments de la dernière prise du type dont la date locale est strictement
 * antérieure à `dateReference` : sert à mettre en évidence ce qui a été utilisé lors de cette prise
 * (suggestions, `RG-SUG-02`, et Bases courantes, `RG-REF-06`). Ensemble vide si aucune prise.
 */
export function clesDerniereprise(prises, {
  typeId, dateReference, exclureIdPrise = null, jourDe = (p) => dateLocale(new Date(p.horodatage_prise)),
} = {}) {
  if (!typeId || !dateReference) return new Set();
  const derniere = prisesDuType(prises, typeId, exclureIdPrise).find((p) => jourDe(p) < dateReference);
  return new Set((derniere?.elements ?? []).filter((e) => !e.est_element_supprime).map(cleElement).filter(Boolean));
}

/**
 * RG-SUG-02 — suggestions d'éléments pour le type de prise sélectionné, sans doublon :
 *  1. les 5 éléments les plus utilisés sur les 30 jours précédant la date de la prise (nombre de
 *     prises du type qui les contiennent, décroissant ; égalité : ordre alphabétique) ;
 *  2. puis les recettes et plats préparés de la dernière prise du même type de date strictement antérieure, par
 *     ordre alphabétique, hors celles déjà dans le premier groupe.
 * Chaque proposition porte `utilise_veille` : l'élément figure dans cette dernière prise antérieure.
 * Sont exclus : éléments archivés ou supprimés, types non supportés, bases courantes
 * (`basesIds` : ensemble d'identifiants d'aliments), éléments déjà présents dans la prise en
 * cours (`dejaPresents`, clés `cleElement`), prise en cours (`exclureIdPrise`).
 * `dateReference` : date locale 'AAAA-MM-JJ' de la prise ; `jourDe(prise)` : date locale d'une prise
 * de l'historique (par défaut, `dateLocale` de son horodatage).
 */
export function suggererElements(prises, {
  typeId, dateReference, exclureIdPrise = null, dejaPresents = new Set(), basesIds = new Set(),
  typesSupportes = TYPES_ELEMENT_SUPPORTES, max = NB_SUGGESTIONS, jourDe = (p) => dateLocale(new Date(p.horodatage_prise)),
} = {}) {
  if (!typeId || !dateReference) return [];
  const debut = decalerJour(dateReference, -JOURS_FENETRE);
  const valide = (e) => {
    if (e.est_element_supprime || !typesSupportes.includes(e.type_element)) return null;
    const objet = e[CHAMP_OBJET[e.type_element]];
    const cle = cleElement(e);
    if (!objet || objet.est_archive || !cle || dejaPresents.has(cle)) return null;
    if (e.type_element === 'ALIMENT' && basesIds.has(e.aliment_id)) return null;
    return cle;
  };
  const anterieures = prisesDuType(prises, typeId, exclureIdPrise)
    .map((p) => ({ p, jour: jourDe(p) })).filter(({ jour }) => jour < dateReference);

  const groupes = new Map(); // clé → { cle, ligne, nombre } (nombre de prises distinctes)
  for (const { p, jour } of anterieures) {
    if (jour < debut) continue;
    const vues = new Set();
    for (const e of p.elements ?? []) {
      const cle = valide(e);
      if (cle === null || vues.has(cle)) continue;
      vues.add(cle);
      const g = groupes.get(cle);
      if (g) g.nombre += 1; else groupes.set(cle, { cle, ligne: e, nombre: 1 });
    }
  }
  const populaires = [...groupes.values()]
    .sort((a, b) => b.nombre - a.nombre || comparerNoms(a.ligne, b.ligne)).slice(0, max);

  const veille = new Map(); // clé → ligne, dernière prise antérieure du type
  for (const e of anterieures[0]?.p.elements ?? []) {
    const cle = valide(e);
    if (cle !== null && !veille.has(cle)) veille.set(cle, e);
  }
  const prises5 = new Set(populaires.map((g) => g.cle));
  const recettes = [...veille].filter(([cle, e]) => e.type_element !== 'ALIMENT' && !prises5.has(cle))
    .map(([cle, ligne]) => ({ cle, ligne }))
    .sort((a, b) => comparerNoms(a.ligne, b.ligne));

  return [...populaires, ...recettes].map(({ cle, ligne: o }) => ({
    cle,
    type_element: o.type_element,
    aliment_id: o.aliment_id ?? null,
    recette_id: o.recette_id ?? null,
    plat_prepare_id: o.plat_prepare_id ?? null,
    aliment: o.aliment ?? null,
    recette: o.recette ?? null,
    plat_prepare: o.plat_prepare ?? null,
    utilise_veille: veille.has(cle),
  }));
}

/**
 * RG-SUG-03 — jusqu'à 5 portions uniques (3 dernières + 2 plus fréquentes) de l'historique d'un
 * élément. `occurrences` : { horodatage_prise, mode_portion, portion_* } (une par ligne passée).
 * `modes` limite les modes proposés (un aliment se pèse toujours en grammes). Pour une base
 * courante sans historique, le grammage par défaut est proposé en premier (et seul).
 */
export function suggererPortions(occurrences, { modes = ['GRAMMES', 'POURCENTAGE', 'FRACTION'], grammageDefaut = null, max = NB_SUGGESTIONS } = {}) {
  const triees = occurrences
    .filter((o) => modes.includes(o.mode_portion) && clePortion(o) !== null)
    .sort((a, b) => horodatage(b) - horodatage(a));
  if (triees.length === 0) {
    return grammageDefaut > 0 && modes.includes('GRAMMES')
      ? [{ mode_portion: 'GRAMMES', portion_grammes: Number(grammageDefaut), portion_pourcentage: null, portion_numerateur: null, portion_denominateur: null, parDefaut: true }]
      : [];
  }
  return deriersEtFrequents(triees, clePortion, max).map(({ premiere: o }) => ({
    mode_portion: o.mode_portion,
    portion_grammes: o.mode_portion === 'GRAMMES' ? Number(o.portion_grammes) : null,
    portion_pourcentage: o.mode_portion === 'POURCENTAGE' ? Number(o.portion_pourcentage) : null,
    portion_numerateur: o.mode_portion === 'FRACTION' ? Number(o.portion_numerateur) : null,
    portion_denominateur: o.mode_portion === 'FRACTION' ? Number(o.portion_denominateur) : null,
    parDefaut: false,
  }));
}
