// Éléments communs aux sections de l'écran Configuration (docs/03 §5.6).
import { el } from '../../dom.js';

export const SECTIONS = [
  { cle: 'types', libelle: 'Types de prise', icone: '🍽️' },
  { cle: 'bases', libelle: 'Bases courantes', icone: '🫒' },
  { cle: 'cibles', libelle: 'Cibles', icone: '🎯' },
  { cle: 'compte', libelle: 'Compte', icone: '👤' },
];

/** Barre de navigation entre les sections, présente en tête de chaque section. */
export function barreSections(actif) {
  return el('nav', { class: 'config-sections', 'aria-label': 'Sections de la configuration' },
    SECTIONS.map((s) => el('a', {
      class: 'puce', href: s.cle === 'compte' ? '#/configuration' : `#/configuration/${s.cle}`,
      'aria-current': s.cle === actif ? 'page' : false,
    }, `${s.icone} ${s.libelle}`)));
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
