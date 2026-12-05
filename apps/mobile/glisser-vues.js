// Glisser pour changer de vue (docs/03 §4.13) : un glissement horizontal franc sur une surface fait passer
// à la vue suivante (vers la gauche) ou précédente (vers la droite). Même détection que les lignes
// glissantes (glisser.js) : le geste n'est retenu que s'il est nettement horizontal, `touch-action: pan-y`
// laisse le défilement vertical au navigateur, et aucune entrée d'historique n'est créée.
const SEUIL_INTENTION = 8; // px avant de décider horizontal / vertical
const RATIO_HORIZONTAL = 1.5;
const SEUIL_MIN = 48; // px : distance minimale pour changer de vue
const FRACTION_LARGEUR = 0.2; // ou un cinquième de la largeur, si c'est plus
const VITESSE_FRANCHE = 0.5; // px/ms : un geste vif suffit, quelle que soit la distance
const EXCLUSIONS_PAR_DEFAUT = 'input, textarea, select, .glisser, .rail';

/**
 * @param {HTMLElement} surface zone qui reçoit le geste
 * @param {object} p
 * @param {(dx:number, largeur:number) => void} p.suivre appelé pendant le geste (dx < 0 : vers la gauche)
 * @param {(sens:-1|0|1) => void} p.conclure appelé au relâchement : 1 vue suivante, -1 précédente, 0 annulé
 * @param {string} [p.exclure] sélecteur des zones où un geste qui y démarre est ignoré
 * @returns {() => void} retire les écouteurs
 */
export function activerGlissementVues(surface, { suivre, conclure, exclure = EXCLUSIONS_PAR_DEFAUT }) {
  let depart = null;
  let bloquerClic = false;

  const surDebut = (e) => {
    if (e.button > 0 || e.target.closest(exclure)) return;
    depart = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, decide: false, horizontal: false };
  };
  const surMouvement = (e) => {
    if (!depart || e.pointerId !== depart.id) return;
    const dx = e.clientX - depart.x;
    const dy = e.clientY - depart.y;
    if (!depart.decide) {
      if (Math.abs(dx) < SEUIL_INTENTION && Math.abs(dy) < SEUIL_INTENTION) return;
      depart.decide = true;
      if (Math.abs(dx) < Math.abs(dy) * RATIO_HORIZONTAL) { depart = null; return; } // défilement vertical
      depart.horizontal = true;
      try { surface.setPointerCapture(e.pointerId); } catch { /* le suivi fonctionne sans capture */ }
    }
    suivre(dx, surface.offsetWidth);
  };
  const surFin = (e) => {
    if (!depart || e.pointerId !== depart.id) return;
    const d = depart;
    depart = null;
    if (!d.horizontal) return;
    bloquerClic = true; // le clic qui suit le relâchement n'est pas un tap
    setTimeout(() => { bloquerClic = false; }, 0);
    if (e.type === 'pointercancel') { conclure(0); return; }
    const dx = e.clientX - d.x;
    const vitesse = Math.abs(dx) / Math.max(1, e.timeStamp - d.t);
    const franc = Math.abs(dx) > Math.max(SEUIL_MIN, surface.offsetWidth * FRACTION_LARGEUR) || (vitesse > VITESSE_FRANCHE && Math.abs(dx) > SEUIL_INTENTION * 3);
    conclure(franc ? (dx < 0 ? 1 : -1) : 0);
  };
  const surClic = (e) => { if (bloquerClic) { e.stopPropagation(); e.preventDefault(); } };

  surface.classList.add('vues-glissantes');
  surface.addEventListener('pointerdown', surDebut);
  surface.addEventListener('pointermove', surMouvement);
  surface.addEventListener('pointerup', surFin);
  surface.addEventListener('pointercancel', surFin);
  surface.addEventListener('click', surClic, true);
  return () => {
    surface.classList.remove('vues-glissantes');
    surface.removeEventListener('pointerdown', surDebut);
    surface.removeEventListener('pointermove', surMouvement);
    surface.removeEventListener('pointerup', surFin);
    surface.removeEventListener('pointercancel', surFin);
    surface.removeEventListener('click', surClic, true);
  };
}

/**
 * Identifiant voisin dans une liste ordonnée, avec bouclage ; null si `id` n'y figure pas ou s'il est seul.
 * Sert au passage d'une prise alimentaire à l'autre dans la saisie (F-EDIT-06).
 */
export function voisinDansListe(ids, id, sens) {
  const i = ids.indexOf(id);
  if (i < 0 || ids.length < 2) return null;
  return ids[vueVoisine(i, sens, ids.length)];
}

/** Indice de la vue voisine, avec bouclage (après la dernière vient la première). */
export function vueVoisine(indice, sens, nombre) {
  return (((indice + sens) % nombre) + nombre) % nombre;
}
