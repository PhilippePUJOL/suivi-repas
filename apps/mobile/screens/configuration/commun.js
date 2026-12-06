// Éléments communs aux sections de l'écran Configuration (docs/03 §5.6).
import { el } from '../../dom.js';

/** En-tête d'une sous-section : titre à gauche, croix de fermeture à droite (retour à la liste de la Configuration). */
export function enteteSection(titre) {
  return el('div', { class: 'ligne ligne--espacee config-entete' },
    el('h2', {}, titre),
    el('a', { class: 'bouton bouton--icone', href: '#/configuration', 'aria-label': 'Fermer' }, '✕'));
}

/** Signale aux technologies d'assistance l'avancement d'un enregistrement. */
export async function avecBouton(bouton, travail) {
  bouton.disabled = true;
  bouton.setAttribute('aria-busy', 'true');
  try {
    return await travail();
  } finally {
    bouton.disabled = false;
    bouton.removeAttribute('aria-busy');
  }
}
