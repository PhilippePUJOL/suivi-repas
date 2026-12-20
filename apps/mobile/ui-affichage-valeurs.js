// Choix d'affichage des valeurs d'une recette ou d'un plat préparé (docs/03 §4.3, RG-REC-06) :
// contrôle segmenté Entière / Par part / aux 100 g sur une ligne, au-dessus d'un seul bloc de valeurs.
import { el } from './dom.js';
import { blocValeurs } from './ui.js';
import { AFFICHAGES, choixAffichage } from '../../shared/utils/recette-referentiel.js';

/**
 * Affichage effectif : celui que l'utilisateur a demandé s'il est encore possible, sinon le choix par défaut
 * (Par part si le nombre de parts est défini, sinon Entière). Le choix n'est pas mémorisé entre deux ouvertures.
 */
export function affichageEffectif(info, demande) {
  return demande && info.choix.includes(demande) ? demande : info.defaut;
}

/**
 * Contrôle + bloc de valeurs.
 * @param {{ resume:{valeurs:object, valeursParPart:object|null, valeursPour100g:object|null}, nombreParts:number|null, poidsTotal:number|null,
 *   demande:string|null, surChoix:(a:string)=>void, masculin?:boolean }} o
 * @returns {Node[]} nœuds à insérer dans la zone des valeurs
 */
export function valeursAvecChoix({ resume, nombreParts, poidsTotal, demande, surChoix, masculin = false }) {
  const info = choixAffichage({ nombreParts, poidsTotal });
  const actif = affichageEffectif(info, demande);
  const libelleEntier = masculin ? 'Entier' : 'Entière';
  const libelles = { ENTIERE: libelleEntier, PAR_PART: 'Par part', PAR_100G: 'aux 100 g' };
  const valeurs = { ENTIERE: resume.valeurs, PAR_PART: resume.valeursParPart, PAR_100G: resume.valeursPour100g }[actif];
  const titre = { ENTIERE: masculin ? 'Valeurs du plat entier' : 'Valeurs de la recette entière', PAR_PART: `Valeurs par part (÷ ${nombreParts})`, PAR_100G: 'Valeurs aux 100 g' }[actif];
  return [
    info.controle && el('div', { class: 'segmente segmente--plein choix-affichage', role: 'group', 'aria-label': 'Affichage des valeurs' },
      info.choix.map((c) => el('button', { type: 'button', 'aria-pressed': String(c === actif), onclick: () => surChoix(c) }, libelles[c]))),
    el('h3', {}, titre),
    blocValeurs(valeurs ?? resume.valeurs),
  ];
}

export { AFFICHAGES };
