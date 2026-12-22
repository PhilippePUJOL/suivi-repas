// Barre de grandeur (docs/03 §4.8) : valeur, segment « dont » et cible sur une seule barre.
// Brique réutilisable (accueil, pied de la saisie). Le texte porte toujours l'information ;
// la barre elle-même est décorative (aria-hidden) et la couleur ne la porte jamais seule.
import { el } from './dom.js';
import { LIBELLES_GRANDEURS, UNITES_GRANDEURS, estRenseigne } from '../../shared/utils/grandeurs.js';
import {
  formaterCompact, indicateurPosition, sensPosition, echelleBarre, echelleBarreAvecCible, libelleEnergieSurCible, MOTIFS_NON_CALCULABLE,
} from '../../shared/utils/cible-nutritionnelle.js';
import { indicateurIncompletude } from './ui.js';

const part = (v, echelle) => Math.max(0, Math.min(100, (v / echelle) * 100));
const pourcent = (v, echelle) => `${part(v, echelle)}%`;

/** Positionne un nœud par le CSSOM (compatible avec une politique CSP stricte, sans attribut style). */
function placer(noeud, proprietes) {
  Object.assign(noeud.style, proprietes);
  return noeud;
}

/** Bande horizontale entre deux valeurs de l'échelle. */
function bande(classe, de, a, echelle) {
  const gauche = part(de, echelle);
  return placer(el('span', { class: classe }), { left: `${gauche}%`, width: `${Math.max(0, part(a, echelle) - gauche)}%` });
}

function avecUnite(grandeur, valeur) {
  const u = UNITES_GRANDEURS[grandeur];
  return `${formaterCompact(grandeur, valeur)}${u ? ` ${u}` : ''}`;
}

/** Valeurs à afficher sur l'échelle d'une barre : valeur, bornes et valeur cible, y compris celles du « dont ». */
function valeursEchelle(valeur, cible, dont) {
  const v = [valeur];
  const ajouterCible = (c) => { if (c?.calculable) v.push(c.valeur, c.basse, c.haute); };
  ajouterCible(cible);
  if (dont) { v.push(dont.valeur); ajouterCible(dont.cible); }
  return v;
}

/**
 * Échelle propre d'une barre dotée d'une cible calculable : 1,2 × le plus grand repère (cible, bornes, y compris du « dont »),
 * étendue à la valeur dès que celle-ci atteint le bord droit (elle reste alors pleinement à droite).
 */
export function echellePropre(valeur, cible, dont) {
  const reperes = [];
  const ajouter = (c) => { if (c?.calculable) reperes.push(c.valeur, c.basse, c.haute); };
  ajouter(cible);
  if (dont) ajouter(dont.cible);
  return echelleBarreAvecCible([valeur, dont?.valeur], reperes);
}

/** Positions des repères d'une cible : valeur cible, ou bornes renseignées d'une plage (ouverte ou non). */
function positionsCible(cible) {
  if (!cible?.calculable) return [];
  if (cible.forme === 'VALEUR') return [cible.valeur];
  return [cible.basse, cible.haute].filter((v) => v !== null && v !== undefined);
}

/** Zone hachurée de la plage cible de la grandeur (plage ouverte : de 0 ou jusqu'au bord de la barre). */
function bandeCible(cible, echelle) {
  if (!cible?.calculable || cible.forme === 'VALEUR') return null;
  return bande('barre__plage', cible.basse ?? 0, cible.haute ?? echelle, echelle);
}

/** Traits verticaux sur la barre : valeur cible ou bornes de la plage (même épaisseur que l'énergie). */
function traitsCible(cible, echelle, classe = '') {
  return positionsCible(cible).map((v) => placer(el('span', { class: `barre__trait${classe}` }), { left: pourcent(v, echelle) }));
}

/** Valeurs repères (nombres seuls), centrées sous leur trait ; collées au bord près des extrémités. */
function valeursReperes(grandeur, cible, echelle, classe = '') {
  return positionsCible(cible).map((v) => {
    const x = part(v, echelle);
    const bord = x < 10 ? ' barre__valeur-repere--gauche' : x > 90 ? ' barre__valeur-repere--droite' : '';
    return placer(el('span', { class: `barre__valeur-repere${bord}${classe}` }, formaterCompact(grandeur, v)), { left: `${x}%` });
  });
}

/** Indicateur ✓ (dans la cible, vert), ↑ (surplus, orange) ou ↓ (déficit, bleu ardoise), sans écart chiffré (RG-CIB-03). */
function pastillePosition(grandeur, positionnement) {
  const p = indicateurPosition(grandeur, positionnement);
  return p && el('span', {
    class: `barre__position barre__position--${p.sens}`, role: 'img', 'aria-label': p.libelle, title: p.libelle,
  }, p.symbole);
}

/**
 * @param {object} p
 * @param {string} p.grandeur colonne (ex. 'glucides_g')
 * @param {number|null} p.valeur valeur non arrondie
 * @param {object|null} [p.cible] cible effective (cible-nutritionnelle.js), absente ou non calculable
 * @param {object|null} [p.positionnement] résultat de positionner()
 * @param {{grandeur:string, valeur:number, cible?:object, positionnement?:object}|null} [p.dont] sous-grandeur
 * @param {number} [p.echelleCommune] échelle utilisée lorsqu'aucune cible calculable n'est affichée
 * @param {string[]} [p.causes] causes d'incomplétude à signaler à côté d'un positionnement (RG-CIB-04)
 * @param {Function} [p.surIncompletude] tap sur l'indicateur (mène au journal)
 * @param {boolean} [p.sansEntete] barre seule : l'en-tête est porté ailleurs (carte Énergie, pied de saisie)
 * @param {string} [p.titre] libellé (par défaut celui de la grandeur)
 */
export function barreGrandeur({
  grandeur, valeur, cible = null, positionnement = null, dont = null, echelleCommune = null,
  causes = [], surIncompletude = null, sansEntete = false, titre = LIBELLES_GRANDEURS[grandeur],
}) {
  const avecCible = Boolean(cible?.calculable || dont?.cible?.calculable); // échelle propre dès qu'une cible est dessinée
  const echelle = avecCible ? echellePropre(valeur, cible, dont) : (echelleCommune ?? echelleBarre(valeursEchelle(valeur, null, dont)));
  const v = estRenseigne(valeur) ? Number(valeur) : 0;
  const sens = sensPosition(positionnement); // 'dans' | 'surplus' | 'deficit' | null
  const dontSens = dont ? sensPosition(dont.positionnement) : null;
  const dontSuffixe = dontSens && dontSens !== 'dans' ? dontSens : null; // « dont » : vert par défaut
  const estEnergie = grandeur === 'energie_kcal';

  // En-tête : libellé, valeur (énergie : « consommé / cible »), ✓, ↑ ou ↓.
  const entete = sansEntete ? null : el('div', { class: 'barre__entete' },
    el('span', { class: 'barre__titre' }, titre),
    el('span', { class: 'barre__valeur' }, estEnergie ? libelleEnergieSurCible(valeur, cible) : avecUnite(grandeur, valeur)),
    pastillePosition(grandeur, positionnement),
    positionnement && causes.length > 0 && indicateurIncompletude(causes, surIncompletude));

  // Sous-grandeur sur sa propre ligne, dans la couleur de son segment (légende de la barre).
  const ligneDont = dont && el('div', { class: `barre__dont-ligne${dontSuffixe ? ` barre__dont-ligne--${dontSuffixe}` : ''}` },
    el('span', {}, `${LIBELLES_GRANDEURS[dont.grandeur]} ${avecUnite(dont.grandeur, dont.valeur)}`),
    pastillePosition(dont.grandeur, dont.positionnement));

  // Cible non calculable : seule mention textuelle conservée (elle dit quoi renseigner).
  const nonCalculable = [cible, dont?.cible].find((c) => c && !c.calculable);
  const mention = nonCalculable && el('p', { class: 'barre__cible' }, MOTIFS_NON_CALCULABLE[nonCalculable.motif]);

  const piste = el('div', { class: 'barre__piste', 'aria-hidden': 'true' },
    bandeCible(cible, echelle),
    placer(el('span', { class: `barre__remplissage${sens ? ` barre__remplissage--${sens}` : ''}` }), { width: pourcent(v, echelle) }),
    dont && placer(el('span', { class: `barre__dont${dontSuffixe ? ` barre__dont--${dontSuffixe}` : ''}` }), { width: pourcent(dont.valeur, echelle) }),
    traitsCible(cible, echelle),
    dont && traitsCible(dont.cible, echelle));

  // Sous la barre, sur une seule ligne : valeurs des bornes de la grandeur et de la cible de la sous-grandeur
  // (cette dernière dans la couleur de la sous-grandeur). L'énergie n'en a pas : sa cible est dans l'en-tête.
  const reperes = estEnergie ? [] : [
    ...valeursReperes(grandeur, cible, echelle),
    ...(dont ? valeursReperes(dont.grandeur, dont.cible, echelle, ` barre__valeur-repere--dont${dontSuffixe ? ` barre__valeur-repere--dont-${dontSuffixe}` : ''}`) : []),
  ];

  return el('div', { class: 'barre', 'data-grandeur': grandeur },
    entete,
    ligneDont,
    mention,
    piste,
    reperes.length > 0 && el('div', { class: 'barre__reperes', 'aria-hidden': 'true' }, reperes));
}
