// Logique pure du composant Rail (docs/03 §4.14) : états de défilement et géométrie de l'indicateur.

const SEUIL_PX = 2;

/**
 * @param {{scrollLeft:number, scrollWidth:number, clientWidth:number}} m
 * @returns {{aGauche:boolean, aDroite:boolean, sansDebord:boolean, largeurPct:number, positionPct:number}}
 */
export function etatRail({ scrollLeft, scrollWidth, clientWidth }) {
  const max = Math.max(0, scrollWidth - clientWidth);
  const sansDebord = max <= SEUIL_PX;
  const part = scrollWidth > 0 ? Math.max(0.2, Math.min(1, clientWidth / scrollWidth)) : 1;
  return {
    aGauche: scrollLeft > SEUIL_PX,
    aDroite: scrollLeft < max - SEUIL_PX,
    sansDebord,
    largeurPct: part * 100,
    positionPct: max > 0 ? Math.min(1, Math.max(0, scrollLeft / max)) * (1 - part) * 100 : 0,
  };
}
