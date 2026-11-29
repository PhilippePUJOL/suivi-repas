// Écran « Connexion réseau requise » (docs/03 §7, docs/04 §1.2) : l'application exige le réseau en
// lecture comme en écriture ; hors connexion à l'ouverture, aucune donnée n'est affichée depuis un cache.
import { el, remplacer } from '../dom.js';

/**
 * @param {HTMLElement} racine conteneur de l'application
 * @param {() => void} reessayer relance l'affichage de la route courante
 */
export function afficherReseauRequis(racine, reessayer) {
  remplacer(racine, el('main', { class: 'contenu reseau-requis', id: 'contenu' },
    el('h1', {}, 'Connexion réseau requise'),
    el('p', {}, 'Suivi nutritionnel a besoin d\'une connexion Internet pour lire et enregistrer vos données. Aucune donnée n\'est conservée hors connexion.'),
    el('p', { class: 'texte-secondaire', role: 'status' }, navigator.onLine === false ? 'Vous êtes hors connexion.' : 'Le serveur est injoignable.'),
    el('button', { class: 'bouton bouton--principal bouton--large', type: 'button', onclick: reessayer }, 'Réessayer')));
}
