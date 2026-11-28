// Barre de grandeur (docs/03 §4.8) : valeur, segment « dont » et cible sur une seule barre.
// Brique réutilisable (accueil, pied de la saisie). Le texte porte toujours l'information ;
// la barre elle-même est décorative (aria-hidden) et la couleur ne la porte jamais seule.
import { el } from './dom.js';
import { LIBELLES_GRANDEURS, UNITES_GRANDEURS, estRenseigne } from '../../shared/utils/grandeurs.js';
import {
  formaterCompact, libelleCibleEffective, libellePosition, estHorsCible, echelleBarre, MOTIFS_NON_CALCULABLE,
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

/** Échelle propre d'une barre dotée d'une cible calculable (0 à 1,2 × la plus grande valeur affichée). */
export function echellePropre(valeur, cible, dont) {
  return echelleBarre(valeursEchelle(valeur, cible, dont));
}

/** Texte de cible : « Cible 25–38 g · Sous la plage de 2,6 g », ou la mention « Cible non calculable… ». */
function texteCible(grandeur, cible, positionnement) {
  if (!cible) return null;
  if (!cible.calculable) return MOTIFS_NON_CALCULABLE[cible.motif];
  const libelle = libelleCibleEffective(cible);
  const position = libellePosition(grandeur, positionnement);
  if (cible.forme === 'VALEUR' && position) {
    return `${position} de ${libelle}`;
  }
  return position ? `Cible ${libelle} · ${position}` : `Cible ${libelle}`;
}

function reperePetit(cible, echelle) {
  if (!cible?.calculable) return null;
  if (cible.forme === 'PLAGE' && cible.basse !== null && cible.haute !== null) {
    return bande('barre__repere-bande', cible.basse, cible.haute, echelle);
  }
  const position = cible.forme === 'VALEUR' ? cible.valeur : (cible.haute ?? cible.basse);
  return placer(el('span', { class: 'barre__repere-triangle' }), { left: pourcent(position, echelle) });
}

function bandeCible(cible, echelle) {
  if (!cible?.calculable) return null;
  if (cible.forme === 'VALEUR') return placer(el('span', { class: 'barre__trait' }), { left: pourcent(cible.valeur, echelle) });
  // plage ouverte : part de 0 ou va jusqu'au bord de la barre
  return bande('barre__plage', cible.basse ?? 0, cible.haute ?? echelle, echelle);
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
 * @param {boolean} [p.masquerValeur] n'affiche pas la valeur dans l'en-tête (carte Énergie : total déjà en grand)
 * @param {string} [p.titre] libellé (par défaut celui de la grandeur)
 */
export function barreGrandeur({
  grandeur, valeur, cible = null, positionnement = null, dont = null, echelleCommune = null,
  causes = [], surIncompletude = null, masquerValeur = false, titre = LIBELLES_GRANDEURS[grandeur],
}) {
  const avecCible = Boolean(cible?.calculable || dont?.cible?.calculable); // échelle propre dès qu'une cible est dessinée
  const echelle = avecCible ? echellePropre(valeur, cible, dont) : (echelleCommune ?? echelleBarre(valeursEchelle(valeur, null, dont)));
  const v = estRenseigne(valeur) ? Number(valeur) : 0;
  const hors = estHorsCible(positionnement);
  const dontHors = dont ? estHorsCible(dont.positionnement) : false;

  const entete = [el('span', { class: 'barre__titre' }, titre)];
  if (!masquerValeur) entete.push(el('span', { class: 'barre__valeur' }, avecUnite(grandeur, valeur)));
  if (dont) {
    entete.push(el('span', { class: 'barre__dont-texte' },
      `(${LIBELLES_GRANDEURS[dont.grandeur]} ${avecUnite(dont.grandeur, dont.valeur)})`));
  }
  if (positionnement && causes.length > 0) entete.push(indicateurIncompletude(causes, surIncompletude));

  const lignesCible = [];
  const texte = texteCible(grandeur, cible, positionnement);
  if (texte) lignesCible.push(el('p', { class: `barre__cible${hors ? ' barre__cible--hors' : ''}` }, texte));
  if (dont?.cible) {
    const t = dont.cible.calculable
      ? texteCible(dont.grandeur, dont.cible, dont.positionnement).replace(/^Cible /, '')
      : 'cible non calculable';
    lignesCible.push(el('p', { class: `barre__cible barre__cible--dont${dontHors ? ' barre__cible--hors' : ''}` },
      `${LIBELLES_GRANDEURS[dont.grandeur]} : ${t}`));
  }

  const piste = el('div', { class: 'barre__piste', 'aria-hidden': 'true' },
    bandeCible(cible, echelle),
    placer(el('span', { class: `barre__remplissage${hors ? ' barre__remplissage--hors' : ''}` }), { width: pourcent(v, echelle) }),
    dont && placer(el('span', { class: `barre__dont${dontHors ? ' barre__dont--hors' : ''}` }), { width: pourcent(dont.valeur, echelle) }));

  const reperes = dont?.cible?.calculable
    ? el('div', { class: 'barre__reperes', 'aria-hidden': 'true' }, reperePetit(dont.cible, echelle))
    : null;

  return el('div', { class: 'barre', 'data-grandeur': grandeur },
    el('div', { class: 'barre__entete' }, entete),
    lignesCible,
    piste,
    reperes);
}
