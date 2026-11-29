// E-02 — Accueil (docs/03 §5.2) : vues Jour détaillée, Semaine et 7 jours, avec barres de grandeur
// et cibles nutritionnelles (F-DASH-01 à 04, RG-CIB-02 à 04).
import { el, remplacer } from '../../dom.js';
import { bandeauErreur, chargement, navigationDate } from '../../ui.js';
import { naviguer } from '../../navigation.js';
import { activerGlissementVues, vueVoisine } from '../../glisser-vues.js';
import { listerCibles, listerPoidsReference } from '../../../../shared/services/cible.service.js';
import { decalerDate } from '../../../../shared/utils/fenetre-temporelle.js';
import { joursDeLaSemaine } from '../../../../shared/utils/agregat-periode.js';
import { construireVueJour } from './vue-jour.js';
import { construireVueSemaine, construireVue7Jours, libelleSemaine } from './vue-periode.js';

const VUES = Object.freeze([
  { code: 'jour', libelle: 'Jour' },
  { code: 'semaine', libelle: 'Semaine' },
  { code: '7jours', libelle: '7 jours' },
]);

// La vue choisie est conservée pendant la session (retour depuis le journal).
let vueCourante = 'jour';

export function afficher(conteneur, contexte) {
  let actif = true;
  const zone = el('div', { class: 'pile' });
  const versJournal = (date) => {
    if (date) contexte.dateSelectionnee = date;
    naviguer('journal');
  };
  const versCibles = () => naviguer('configuration/cibles');

  // Sélecteur segmenté à curseur (docs/03 §4.13) : construit une fois, le curseur glisse sous la vue courante.
  const boutonsVues = VUES.map((v, i) => el('button', {
    type: 'button', role: 'tab', 'aria-label': `Vue ${v.libelle}`,
    onclick: () => changerVue(i),
  }, v.libelle));
  const curseur = el('span', { class: 'selecteur-vues__curseur', 'aria-hidden': 'true' });
  const selecteur = el('div', { class: 'selecteur-vues', role: 'tablist', 'aria-label': 'Période affichée' }, curseur, boutonsVues);
  const zoneNavigation = el('div');
  const reduit = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const indiceCourant = () => VUES.findIndex((v) => v.code === vueCourante);
  function poserCurseur(position, anime) {
    curseur.style.transition = anime ? '' : 'none';
    curseur.style.transform = `translateX(${position * 100}%)`;
  }
  function majSelecteur() {
    poserCurseur(indiceCourant(), true);
    boutonsVues.forEach((b, i) => {
      b.setAttribute('aria-selected', String(i === indiceCourant()));
      b.tabIndex = i === indiceCourant() ? 0 : -1;
    });
  }
  function changerVue(indice, sens = 0) {
    if (VUES[indice].code === vueCourante) return;
    const direction = sens || (indice > indiceCourant() ? 1 : -1);
    vueCourante = VUES[indice].code;
    rendre();
    if (reduit()) return;
    // entrée de la nouvelle vue du côté d'où vient le geste
    zone.style.transition = 'none';
    zone.style.transform = `translateX(${direction * 32}px)`;
    zone.style.opacity = '0';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      zone.style.transition = '';
      zone.style.transform = '';
      zone.style.opacity = '';
    }));
  }
  selecteur.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const n = vueVoisine(indiceCourant(), e.key === 'ArrowRight' ? 1 : -1, VUES.length);
    changerVue(n, e.key === 'ArrowRight' ? 1 : -1);
    boutonsVues[n].focus();
  });

  // Glissement horizontal sur la zone de contenu : vue suivante / précédente, avec bouclage (F-DASH-05).
  const arreterGlissement = activerGlissementVues(zone, {
    suivre: (dx, largeur) => {
      zone.style.transition = 'none';
      zone.style.transform = `translateX(${dx / 3}px)`;
      poserCurseur(indiceCourant() - Math.max(-1, Math.min(1, dx / largeur)), false);
    },
    conclure: (sens) => {
      zone.style.transition = '';
      zone.style.transform = '';
      if (sens === 0) { majSelecteur(); return; }
      changerVue(vueVoisine(indiceCourant(), sens, VUES.length), sens);
    },
  });

  function navigationSemaine() {
    const jours = joursDeLaSemaine(contexte.dateSelectionnee);
    const decaler = (n) => { contexte.dateSelectionnee = decalerDate(contexte.dateSelectionnee, n); rendre(); };
    return el('div', { class: 'navigation-date' },
      el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Semaine précédente', onclick: () => decaler(-7) }, '‹'),
      el('span', { class: 'date', role: 'status' }, libelleSemaine(jours)),
      el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Semaine suivante', onclick: () => decaler(7) }, '›'));
  }

  async function charger() {
    const date = contexte.dateSelectionnee;
    const vue = vueCourante;
    remplacer(zone, chargement());
    try {
      const mandantId = contexte.mandant.id;
      const [cibles, poids] = await Promise.all([listerCibles(mandantId), listerPoidsReference(mandantId)]);
      const parametres = { mandantId, date, cibles, poids, versJournal, versCibles, rafraichir: charger };
      let blocs;
      if (vue === 'jour') blocs = await construireVueJour(parametres);
      else if (vue === 'semaine') blocs = (await construireVueSemaine(parametres)).blocs;
      else blocs = (await construireVue7Jours(parametres)).blocs;
      if (!actif || vue !== vueCourante || date !== contexte.dateSelectionnee) return; // réponse périmée
      remplacer(zone, blocs);
    } catch (erreur) {
      if (actif) remplacer(zone, bandeauErreur(erreur.message, charger));
    }
  }

  function rendre() {
    const navigation = vueCourante === 'jour' ? navigationDate(contexte, rendre)
      : vueCourante === 'semaine' ? navigationSemaine()
        : el('p', { class: 'date date--seule' }, '7 derniers jours, aujourd\'hui inclus');
    remplacer(zoneNavigation, navigation);
    majSelecteur();
    charger();
  }

  remplacer(conteneur, selecteur, zoneNavigation, zone);
  rendre();
  return () => { actif = false; arreterGlissement(); };
}
