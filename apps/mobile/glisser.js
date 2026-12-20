// Glisser pour agir (swipe-to-action, docs/03 §4.12) : une ligne de liste dont les actions autres que le
// clic sont des boutons dédiés. Un glissement vers la gauche révèle les actions à droite (un seul cran ;
// `annexes` n'est plus utilisé par les écrans) ; un glissement vers la droite révèle
// les actions de gauche, s'il y en a. Le geste n'est retenu que s'il est nettement horizontal :
// `touch-action: pan-y` laisse le défilement vertical au navigateur, et aucune entrée d'historique n'est
// créée (le bouton Retour reste inchangé). Les boutons restent accessibles au clavier (le focus révèle tout).
import { el } from './dom.js';

let ouverte = null; // une seule ligne ouverte à la fois
const SEUIL_INTENTION = 8; // px avant de décider horizontal / vertical
const RATIO_HORIZONTAL = 1.5;
const SEUIL_DECLENCHEMENT = 64; // px de glissement pour déclencher la première action en mode `declencher`
const SEUIL_LONG = 150; // px au-delà desquels c'est la seconde action du côté (ex. Supprimer) qui est déclenchée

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
 * @param {boolean} [p.declencher] mode « déclenchement en fin de geste » : la première action du côté glissé s'exécute quand le
 *   glissement dépasse le seuil, puis la ligne revient seule en place (aucun cran ouvert, RG-LST-03). Une seconde action
 *   du même côté (ex. Supprimer, danger) se déclenche par un glissement plus long ; le fond coloré annonce l'action visée.
 */
export function ligneGlissante({ contenu, actions = [], annexes = [], gauche = [], classe = '', declencher = false }) {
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
  // Mode `declencher` : un fond coloré (libellé de l'action visée) remplace les boutons révélés.
  const fond = declencher ? el('div', { class: 'glisser__fond', 'aria-hidden': 'true' }, el('span')) : null;
  const noeud = el('div', { class: `glisser ${classe}`.trim(), role: 'group' }, declencher ? fond : pisteGauche, declencher ? null : piste, corps);
  const niveauDe = (x) => {
    const cote = x < 0 ? actions : gauche;
    const abs = Math.abs(x);
    if (!cote.length || abs < SEUIL_DECLENCHEMENT) return { cote, niveau: -1 };
    return { cote, niveau: cote.length > 1 && abs >= SEUIL_LONG ? 1 : 0 };
  };
  const majFond = (x) => {
    if (!fond) return;
    const { cote, niveau } = niveauDe(x);
    const a = cote[Math.max(0, niveau)];
    fond.className = `glisser__fond ${x < 0 ? 'glisser__fond--droite' : 'glisser__fond--gauche'}${a?.danger ? ' glisser__fond--danger' : ''}${niveau < 0 ? ' glisser__fond--attente' : ''}`;
    fond.firstChild.textContent = a?.libelle ?? '';
    fond.hidden = x === 0 || !a;
  };
  if (fond) fond.hidden = true;
  const libelles = (l) => l.map((a) => a.libelle).join(', ');
  const aide = [];
  if (groupeActions) aide.push(`${libelles([...annexes, ...actions])} par glissement vers la gauche${declencher && actions.length > 1 ? ` (${actions[0].libelle}), puis ${actions[1].libelle} par un glissement plus long` : ''}`);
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
    const [min, max] = declencher
      ? [actions.length ? -noeud.offsetWidth * 0.6 : 0, gauche.length ? noeud.offsetWidth * 0.6 : 0]
      : bornes(positions());
    const x = Math.min(max, Math.max(min, depart.base + dx));
    appliquer(x, false);
    majFond(x);
  });
  const fin = (e) => {
    if (!depart || e.pointerId !== depart.id) return;
    const d = depart;
    depart = null;
    if (!gliss) return;
    click = true; // le clic qui suit le relâchement n'est pas un tap
    setTimeout(() => { click = false; }, 0);
    if (e.type === 'pointercancel') { aller(etat); return; }
    if (declencher) {
      const delta = e.clientX - d.x;
      const { cote, niveau } = niveauDe(delta);
      aller(0); // la ligne revient seule en place
      if (fond) fond.hidden = true;
      if (niveau >= 0) cote[niveau].onclick(e);
      return;
    }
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
    if (declencher) {
      // Accès au clavier : flèche gauche / droite déclenche la première action du côté, Suppr la seconde.
      const cote = e.key === 'ArrowLeft' || e.key === 'Delete' ? actions : e.key === 'ArrowRight' ? gauche : [];
      const a = cote[e.key === 'Delete' ? 1 : 0];
      if (a) { e.preventDefault(); a.onclick(e); }
      return;
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const n = voisin(etat, e.key === 'ArrowLeft');
    if (positions()[n] !== undefined) aller(n);
  });
  return noeud;
}
