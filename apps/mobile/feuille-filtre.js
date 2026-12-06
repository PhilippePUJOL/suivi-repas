// Feuille « Filtre » partagée par le Référentiel (E-05) et la recherche d'ajout d'un élément (E-04).
import { el, remplacer } from './dom.js';
import { ouvrirFeuille, barreActions } from './ui.js';
import { TYPES_REFERENTIEL, nbFiltresActifs, compteursFiltre, reinitialiserFiltres } from '../../shared/utils/filtre-referentiel.js';

/** Libellé et libellé accessible du bouton Filtre. */
export function majBoutonFiltre(bouton, filtres) {
  const n = nbFiltresActifs(filtres);
  remplacer(bouton, n ? `Filtre (${n})` : 'Filtre');
  bouton.setAttribute('aria-label', n ? `Filtre, ${n} actif(s)` : 'Filtre');
}

/** Ouvre la feuille ; `filtres` est modifié en place, `surChange` est rappelé à chaque interrupteur. */
export function ouvrirFeuilleFiltre({ filtres, donnees, surChange }) {
  const { feuille, fermer } = ouvrirFeuille({ titre: 'Filtre', confirmerAbandon: false });
  const { nbEvalues, nbNonEvalues, nbArchives, nbActifs } = compteursFiltre(donnees);
  const case_ = (libelle, coche, surCase) => {
    const saisie = el('input', { class: 'interrupteur', type: 'checkbox', role: 'switch', checked: coche, onchange: () => surCase(saisie.checked) });
    return el('label', { class: 'filtre-option' }, el('span', {}, libelle), saisie);
  };
  remplacer(feuille,
    el('h2', {}, 'Filtre'),
    el('fieldset', { style: 'border: 0; padding: 0; margin: 0' },
      el('legend', { class: 'titre-bloc' }, 'Types d\'éléments'),
      TYPES_REFERENTIEL.map((t) => case_(t.libelle, filtres.types.has(t.cle), (v) => { if (v) filtres.types.add(t.cle); else filtres.types.delete(t.cle); surChange(); }))),
    el('fieldset', { style: 'border: 0; padding: 0; margin: 0' },
      el('legend', { class: 'titre-bloc' }, 'Affichage'),
      case_(`Aliments évalués (${nbEvalues})`, filtres.evalues, (v) => { filtres.evalues = v; surChange(); }),
      case_(`Aliments non évalués à compléter (${nbNonEvalues})`, filtres.nonEvalues, (v) => { filtres.nonEvalues = v; surChange(); }),
      case_(`Éléments actifs (${nbActifs})`, filtres.actifs, (v) => { filtres.actifs = v; surChange(); }),
      case_(`Éléments archivés (${nbArchives})`, filtres.archives, (v) => { filtres.archives = v; surChange(); })),
    barreActions(
      el('button', { class: 'bouton', type: 'button', onclick: () => { reinitialiserFiltres(filtres); surChange(); fermer(); } }, 'Réinitialiser'),
      el('button', { class: 'bouton bouton--principal', type: 'button', onclick: fermer }, 'Terminer')));
}
