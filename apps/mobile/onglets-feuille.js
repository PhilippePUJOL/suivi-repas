// Panneaux à onglets d'une feuille d'édition compacte (docs/03 §4.9, NFR-SUP-UI-04) : un seul panneau visible à la fois,
// ligne d'onglets de 38 px, points de carrousel, balayage horizontal. Mêmes classes CSS que la fiche aliment.
import { el } from './dom.js';

let compteur = 0;

/**
 * @param {Array<{ titre: string, contenu: Node|Node[] }>} definitions
 * @param {{ ouvert?: number }} [options]
 * @returns {{ barre: HTMLElement, zone: HTMLElement, points: HTMLElement, panneaux: Array<{ ouvrir: () => void, ouvert: boolean }> }}
 */
export function creerOnglets(definitions, { ouvert = 0 } = {}) {
  const prefixe = `onglets-${++compteur}`;
  const panneaux = definitions.map((d, i) => {
    const corps = el('div', { class: 'fiche-panneau pile', role: 'tabpanel', id: `${prefixe}-${i}` }, d.contenu);
    const onglet = el('button', { type: 'button', role: 'tab', class: 'fiche-onglet', 'aria-controls': corps.id }, d.titre);
    const point = el('b', { 'aria-hidden': 'true' });
    const p = { corps, onglet, point, ouvert: false };
    p.regler = (o) => {
      p.ouvert = o; corps.hidden = !o; onglet.setAttribute('aria-selected', String(o)); onglet.tabIndex = o ? 0 : -1; point.classList.toggle('on', o);
    };
    p.ouvrir = () => panneaux.forEach((x) => x.regler(x === p));
    onglet.addEventListener('click', p.ouvrir);
    return p;
  });
  panneaux.forEach((p, i) => p.regler(i === ouvert));

  const zone = el('div', { class: 'fiche-panneaux' }, panneaux.map((p) => p.corps));
  let depart = null;
  zone.addEventListener('touchstart', (e) => { depart = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
  zone.addEventListener('touchend', (e) => {
    if (!depart) return;
    const dx = e.changedTouches[0].clientX - depart.x;
    const dy = e.changedTouches[0].clientY - depart.y;
    depart = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    const i = panneaux.findIndex((x) => x.ouvert) + (dx < 0 ? 1 : -1);
    if (i >= 0 && i < panneaux.length) panneaux[i].ouvrir();
  }, { passive: true });

  return {
    barre: el('div', { class: 'fiche-onglets', role: 'tablist' }, panneaux.map((p) => p.onglet)),
    zone,
    points: el('div', { class: 'fiche-points', 'aria-hidden': 'true' }, panneaux.map((p) => p.point)),
    panneaux,
  };
}
