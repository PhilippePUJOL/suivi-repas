// Glisser pour agir (swipe-to-action, docs/03 §4.12) : une ligne de liste dont les actions autres que le
// clic sont des boutons dédiés. Un glissement vers la gauche révèle les actions à droite (un seul cran ;
// `annexes` n'est plus utilisé par les écrans) ; un glissement vers la droite révèle
// les actions de gauche, s'il y en a. Le geste n'est retenu que s'il est nettement horizontal :
// `touch-action: pan-y` laisse le défilement vertical au navigateur, et aucune entrée d'historique n'est
// créée (le bouton Retour reste inchangé). Les boutons restent accessibles au clavier (le focus révèle tout).
import { el } from './dom.js';

let ouverte = null; // une seule ligne ouverte à la fois
const indicesFaits = new Set(); // indice d'entrouverture : une fois par session et par type de liste
const DECALAGE_INDICE = 44; // px
const SEUIL_INTENTION = 8; // px avant de décider horizontal / vertical
const RATIO_HORIZONTAL = 1.5;

document.addEventListener('pointerdown', (e) => {
  if (ouverte && !ouverte.noeud.contains(e.target)) ouverte.fermer();
}, true);

/**
 * @param {object} p
 * @param {Node|Node[]} p.contenu contenu de la ligne (le clic simple reste géré par ce contenu)
 * @param {{libelle:string, onclick:Function, danger?:boolean, archiver?:boolean, ariaLabel?:string}[]} p.actions actions principales (à droite)
 * @param {{libelle:string, onclick:Function, danger?:boolean, archiver?:boolean, ariaLabel?:string}[]} [p.annexes] actions annexes (second glissement vers la gauche)
 * @param {{libelle:string, onclick:Function, danger?:boolean, archiver?:boolean, ariaLabel?:string}[]} [p.gauche] actions révélées à gauche par un glissement vers la droite
 * @param {string} [p.classe] classes ajoutées à la ligne
 * @param {string} [p.cleIndice] clé de l'indice d'entrouverture (défaut : `classe`) ; il n'est joué qu'une fois par session et par clé
 */
export function ligneGlissante({ contenu, actions = [], annexes = [], gauche = [], classe = '', cleIndice }) {
  const bouton = (a) => el('button', {
    class: `glisser__action${a.danger ? ' glisser__action--danger' : ''}${a.archiver ? ' glisser__action--archiver' : ''}`, type: 'button', 'aria-label': a.ariaLabel ?? a.libelle,
    onclick: (e) => { e.stopPropagation(); fermer(); a.onclick(e); },
  }, a.libelle);
  const groupe = (liste) => (liste.length > 0 ? el('div', { class: 'glisser__groupe' }, liste.map(bouton)) : null);
  const groupeAnnexes = groupe(annexes);
  const groupeActions = groupe(actions);
  const groupeGauche = groupe(gauche);
  const piste = el('div', { class: 'glisser__piste' }, groupeAnnexes, groupeActions);
  const pisteGauche = groupeGauche ? el('div', { class: 'glisser__piste glisser__piste--gauche' }, groupeGauche) : null;
  // Poignées (liserés à points) : une par côté où un glissement est possible. Décoratives (aria-hidden) ;
  // la disponibilité est annoncée par aria-description sur la ligne.
  const poigneeD = groupeActions ? el('span', { class: 'glisser__poignee glisser__poignee--droite', 'aria-hidden': 'true' }) : null;
  const poigneeG = groupeGauche ? el('span', { class: 'glisser__poignee glisser__poignee--gauche', 'aria-hidden': 'true' }) : null;
  const corps = el('div', {
    class: `glisser__contenu${poigneeD ? ' glisser__contenu--poignee-d' : ''}${poigneeG ? ' glisser__contenu--poignee-g' : ''}`,
  }, contenu, poigneeG, poigneeD);
  const noeud = el('div', { class: `glisser ${classe}`.trim(), role: 'group' }, pisteGauche, piste, corps);
  const libelles = (l) => l.map((a) => a.libelle).join(', ');
  const aide = [];
  if (groupeActions) aide.push(`${libelles([...annexes, ...actions])} par glissement vers la gauche`);
  if (groupeGauche) aide.push(`${libelles(gauche)} par glissement vers la droite`);
  if (aide.length > 0) noeud.setAttribute('aria-description', `Actions disponibles : ${aide.join(' ; ')}.`);

  // Crans : -1 actions de gauche, 0 fermée, 1 actions, 2 actions + annexes. Valeur = décalage du contenu (px).
  let etat = 0;
  const positions = () => {
    const w1 = groupeActions ? groupeActions.offsetWidth : 0;
    const w2 = groupeAnnexes ? groupeAnnexes.offsetWidth : 0;
    const p = { 0: 0 };
    if (groupeActions) p[1] = -w1;
    if (groupeActions && groupeAnnexes) p[2] = -(w1 + w2);
    if (groupeGauche) p[-1] = groupeGauche.offsetWidth;
    return p;
  };
  const bornes = (pos) => { const v = Object.values(pos); return [Math.min(...v), Math.max(...v)]; };
  const appliquer = (x, anime) => {
    corps.style.transition = anime ? '' : 'none';
    corps.style.transform = x === 0 ? '' : `translateX(${x}px)`;
  };
  function aller(n) {
    etat = n;
    appliquer(positions()[n] ?? 0, true);
    noeud.classList.toggle('glisser--ouvert', n !== 0);
    majPoignees();
    if (n !== 0) ouverte = { noeud, fermer };
    else if (ouverte?.noeud === noeud) ouverte = null;
  }
  function fermer() { aller(0); }
  // Une poignée reste affichée tant qu'un cran de plus existe de son côté (un second cran à gauche compris).
  function majPoignees() {
    const pos = positions();
    poigneeD?.classList.toggle('glisser__poignee--masquee', !(etat >= 0 && pos[etat + 1] !== undefined));
    poigneeG?.classList.toggle('glisser__poignee--masquee', !(etat <= 0 && pos[etat - 1] !== undefined));
  }
  // Indice : la première ligne visible de chaque type de liste s'entrouvre brièvement, une fois par session.
  const cle = cleIndice ?? (classe || 'defaut');
  if (groupeActions && typeof IntersectionObserver !== 'undefined'
      && !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    const obs = new IntersectionObserver((entrees) => {
      if (!entrees.some((x) => x.isIntersecting)) return;
      obs.disconnect();
      if (indicesFaits.has(cle) || etat !== 0 || !noeud.isConnected) return;
      indicesFaits.add(cle);
      appliquer(-DECALAGE_INDICE, true);
      setTimeout(() => { if (etat === 0) appliquer(0, true); }, 900);
    }, { threshold: 0.9 });
    queueMicrotask(() => obs.observe(noeud));
  }
  majPoignees();
  // Cran voisin dans le sens du geste (vers la gauche : -1 → 0 → 1 → 2 ; vers la droite : l'inverse).
  const voisin = (cran, versGauche) => (versGauche ? cran + 1 : cran - 1);

  // ------------------------------------------------------------ geste
  let depart = null;
  let gliss = false;
  let click = false;
  corps.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || e.target.closest('input, textarea, select')) return;
    if (ouverte && ouverte.noeud !== noeud) ouverte.fermer();
    depart = { id: e.pointerId, x: e.clientX, y: e.clientY, base: positions()[etat] ?? 0, decide: false };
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
    const [min, max] = bornes(positions());
    appliquer(Math.min(max, Math.max(min, depart.base + dx)), false);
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
    const cs = Object.keys(pos).map(Number);
    const [min, max] = bornes(pos);
    const delta = e.clientX - d.x;
    const x = Math.min(max, Math.max(min, d.base + delta));
    let cran = cs.reduce((m, c) => (Math.abs(pos[c] - x) < Math.abs(pos[m] - x) ? c : m), cs[0]);
    // Un geste franc (quart du chemin jusqu'au cran voisin) suffit à changer de cran.
    if (cran === etat) {
      const suivant = voisin(etat, delta < 0);
      if (pos[suivant] !== undefined && Math.abs(delta) > Math.max(24, Math.abs(pos[suivant] - pos[etat]) / 4)) cran = suivant;
    }
    aller(cran);
  };
  corps.addEventListener('pointerup', fin);
  corps.addEventListener('pointercancel', fin);
  // Un tap sur une ligne ouverte la referme sans déclencher le clic ; un glissement ne déclenche pas non plus de clic.
  corps.addEventListener('click', (e) => {
    if (click || etat !== 0) { e.stopPropagation(); e.preventDefault(); if (!click) fermer(); }
  }, true);

  // ------------------------------------------------------------ clavier et lecteur d'écran
  piste.addEventListener('focusin', () => { noeud.scrollLeft = 0; aller(groupeAnnexes ? 2 : 1); });
  pisteGauche?.addEventListener('focusin', () => { noeud.scrollLeft = 0; aller(-1); });
  noeud.addEventListener('focusout', (e) => { if (!noeud.contains(e.relatedTarget)) fermer(); });
  corps.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const n = voisin(etat, e.key === 'ArrowLeft');
    if (positions()[n] !== undefined) aller(n);
  });
  return noeud;
}
