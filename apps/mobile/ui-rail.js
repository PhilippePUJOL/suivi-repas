// Composant Rail (docs/03 §4.14) : rangée de puces défilante horizontalement, avec fondu de bord,
// indicateur de position et amorce animée unique. La rangée interne reste `.rail-puces` : on la
// remplit avec `rail.puces` (remplacer(rail.puces, …)).
import { el } from './dom.js';
import { etatRail } from '../../shared/utils/rail.js';

/**
 * @param {{titre?:string, libelle:string, compte?:number}} options
 * @returns {HTMLElement & {puces:HTMLElement, actualiser:()=>void}}
 */
export function rail({ titre, libelle, compte } = {}) {
  const puces = el('div', { class: 'rail-puces', role: 'group', 'aria-label': libelle });
  const curseur = el('div', { class: 'rail-curseur' });
  const racine = el('div', { class: 'rail anime' },
    (titre || compte !== undefined) && el('div', { class: 'rail-tete' },
      el('span', { class: 'rail-titre' }, titre ?? ''),
      compte !== undefined && el('span', { class: 'rail-compte' }, String(compte))),
    puces,
    el('div', { class: 'rail-piste', 'aria-hidden': 'true' }, curseur));

  const actualiser = () => {
    const e = etatRail(puces);
    racine.classList.toggle('a-gauche', e.aGauche);
    racine.classList.toggle('a-droite', e.aDroite);
    racine.classList.toggle('sans-debord', e.sansDebord);
    curseur.style.width = `${e.largeurPct}%`;
    curseur.style.left = `${e.positionPct}%`;
  };
  puces.addEventListener('scroll', actualiser, { passive: true });
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(actualiser);
    ro.observe(puces);
    new MutationObserver(actualiser).observe(puces, { childList: true });
  }
  racine.puces = puces;
  racine.actualiser = actualiser;
  return racine;
}
