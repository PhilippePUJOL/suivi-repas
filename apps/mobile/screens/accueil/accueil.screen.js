// E-02 — Accueil (docs/03 §5.2) : vues Jour détaillée, Semaine et 7 jours, avec barres de grandeur
// et cibles nutritionnelles (F-DASH-01 à 04, RG-CIB-02 à 04).
import { el, remplacer } from '../../dom.js';
import { bandeauErreur, chargement, navigationDate } from '../../ui.js';
import { naviguer } from '../../navigation.js';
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

  function barreVues() {
    return el('div', { class: 'ligne ligne--espacee' },
      el('div', { class: 'segmente', role: 'group', 'aria-label': 'Période affichée' },
        VUES.map((v) => el('button', {
          type: 'button', 'aria-pressed': String(v.code === vueCourante),
          onclick: () => { vueCourante = v.code; rendre(); },
        }, v.libelle))));
  }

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
    remplacer(conteneur, barreVues(), navigation, zone);
    charger();
  }

  rendre();
  return () => { actif = false; };
}
