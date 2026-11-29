// Glisser pour agir (swipe-to-action, docs/03 §4.12) : une ligne de liste dont les actions autres que le
// clic sont des boutons dédiés, révélés à droite par un glissement vers la gauche. Un second glissement
// révèle les actions annexes, s'il y en a. Le geste n'est retenu que s'il est nettement horizontal :
// `touch-action: pan-y` laisse le défilement vertical au navigateur, et aucune entrée d'historique n'est
// créée (le bouton Retour reste inchangé). Les boutons restent accessibles au clavier (le focus révèle tout).
import { el } from './dom.js';

let ouverte = null; // une seule ligne ouverte à la fois
const SEUIL_INTENTION = 8; // px avant de décider horizontal / vertical
const RATIO_HORIZONTAL = 1.5;

document.addEventListener('pointerdown', (e) => {
  if (ouverte && !ouverte.noeud.contains(e.target)) ouverte.fermer();
}, true);

/**
 * @param {object} p
 * @param {Node|Node[]} p.contenu contenu de la ligne (le clic simple reste géré par ce contenu)
 * @param {{libelle:string, onclick:Function, danger?:boolean, ariaLabel?:string}[]} p.actions actions principales
 * @param {{libelle:string, onclick:Function, danger?:boolean, ariaLabel?:string}[]} [p.annexes] actions annexes (second glissement)
 * @param {string} [p.classe] classes ajoutées à la ligne
 */
export function ligneGlissante({ contenu, actions = [], annexes = [], classe = '' }) {
  const bouton = (a) => el('button', {
    class: `glisser__action${a.danger ? ' glisser__action--danger' : ''}`, type: 'button', 'aria-label': a.ariaLabel ?? a.libelle,
    onclick: (e) => { e.stopPropagation(); fermer(); a.onclick(e); },
  }, a.libelle);
  const groupeAnnexes = annexes.length > 0 ? el('div', { class: 'glisser__groupe' }, annexes.map(bouton)) : null;
  const groupeActions = el('div', { class: 'glisser__groupe' }, actions.map(bouton));
  const piste = el('div', { class: 'glisser__piste' }, groupeAnnexes, groupeActions);
  const corps = el('div', { class: 'glisser__contenu' }, contenu);
  const noeud = el('div', { class: `glisser ${classe}`.trim(), role: 'group' }, piste, corps);

  let etat = 0; // 0 fermée, 1 actions, 2 actions + annexes
  const positions = () => {
    const w1 = groupeActions.offsetWidth;
    const w2 = groupeAnnexes ? groupeAnnexes.offsetWidth : 0;
    return [0, -w1, -(w1 + w2)].slice(0, groupeAnnexes ? 3 : 2);
  };
  const appliquer = (x, anime) => {
    corps.style.transition = anime ? '' : 'none';
    corps.style.transform = x === 0 ? '' : `translateX(${x}px)`;
  };
  function aller(n) {
    etat = n;
    appliquer(positions()[n], true);
    noeud.classList.toggle('glisser--ouvert', n > 0);
    if (n > 0) ouverte = { noeud, fermer };
    else if (ouverte?.noeud === noeud) ouverte = null;
  }
  function fermer() { aller(0); }
  const ouvrirTout = () => aller(groupeAnnexes ? 2 : 1);

  // ------------------------------------------------------------ geste
  let depart = null;
  let gliss = false;
  let click = false;
  corps.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || e.target.closest('input, textarea, select')) return;
    if (ouverte && ouverte.noeud !== noeud) ouverte.fermer();
    depart = { id: e.pointerId, x: e.clientX, y: e.clientY, base: positions()[etat], decide: false };
    gliss = false;
  });
  corps.addEventListener('pointermove', (e) => {
    if (!depart || e.pointerId !== depart.id) return;
    const dx = e.clientX - depart.x;
    const dy = e.clientY - depart.y;
    if (!depart.decide) {
      if (Math.abs(dx) < SEUIL_INTENTION && Math.abs(dy) < SEUIL_INTENTION) return;
      depart.decide = true;
      if (Math.abs(dx) < Math.abs(dy) * RATIO_HORIZONTAL) { depart = null; return; } // défilement vertical
      gliss = true;
      try { corps.setPointerCapture(e.pointerId); } catch { /* le suivi fonctionne sans capture */ }
    }
    const pos = positions();
    const x = Math.min(0, Math.max(pos[pos.length - 1], depart.base + dx));
    appliquer(x, false);
  });
  const fin = (e) => {
    if (!depart || e.pointerId !== depart.id) return;
    const d = depart;
    depart = null;
    if (!gliss) return;
    click = true; // le clic qui suit le relâchement n'est pas un tap
    setTimeout(() => { click = false; }, 0);
    if (e.type === 'pointercancel') { aller(etat); return; }
    const pos = positions();
    const x = Math.min(0, Math.max(pos[pos.length - 1], d.base + (e.clientX - d.x)));
    let proche = 0;
    pos.forEach((p, i) => { if (Math.abs(p - x) < Math.abs(pos[proche] - x)) proche = i; });
    // Un geste franc (au quart de la largeur) suffit à passer au cran suivant ou précédent.
    const delta = e.clientX - d.x;
    const cran = Math.max(1, Math.abs(pos[1] ?? 0) / 4);
    if (proche === etat && Math.abs(delta) > cran) proche = Math.min(pos.length - 1, Math.max(0, etat + (delta < 0 ? 1 : -1)));
    aller(proche);
  };
  corps.addEventListener('pointerup', fin);
  corps.addEventListener('pointercancel', fin);
  // Un tap sur une ligne ouverte la referme sans déclencher le clic ; un glissement ne déclenche pas non plus de clic.
  corps.addEventListener('click', (e) => {
    if (click || etat > 0) { e.stopPropagation(); e.preventDefault(); if (!click) fermer(); }
  }, true);

  // ------------------------------------------------------------ clavier et lecteur d'écran
  piste.addEventListener('focusin', () => { noeud.scrollLeft = 0; ouvrirTout(); });
  noeud.addEventListener('focusout', (e) => { if (!noeud.contains(e.relatedTarget)) fermer(); });
  corps.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { aller(Math.min(etat + 1, groupeAnnexes ? 2 : 1)); }
    else if (e.key === 'ArrowRight' && etat > 0) { aller(etat - 1); }
  });
  return noeud;
}
