// Dialogues du référentiel des recettes et plats préparés (docs/03 §4.6, RG-SUP-01 à 04).
import { el, remplacer } from '../../dom.js';
import { ouvrirFeuille, confirmer } from '../../ui.js';
import { phraseUsage } from '../../../../shared/utils/recette-referentiel.js';

/** Dialogue de suppression d'un élément référencé : Archiver (recommandé) / Supprimer définitivement / Annuler. */
export function choisirModeSuppression(titre, message) {
  return new Promise((resoudre) => {
    let reponse = 'ANNULER';
    const { feuille, fermer } = ouvrirFeuille({ titre, surFermeture: () => resoudre(reponse) });
    const choisir = (valeur) => () => { reponse = valeur; fermer(); };
    remplacer(feuille,
      el('p', {}, message),
      el('div', { class: 'pile' },
        el('button', { class: 'bouton bouton--principal bouton--large', type: 'button', onclick: choisir('ARCHIVER') }, 'Archiver'),
        el('p', { class: 'texte-secondaire' }, 'Il ne sera plus proposé, l\'historique reste intact.'),
        el('button', { class: 'bouton bouton--danger bouton--large', type: 'button', onclick: choisir('SUPPRIMER') }, 'Supprimer définitivement'),
        el('p', { class: 'texte-secondaire' }, 'Les lignes concernées afficheront « Élément supprimé » et compteront pour 0.'),
        el('button', { class: 'bouton bouton--large', type: 'button', onclick: fermer }, 'Annuler')));
  });
}

/**
 * Parcours de suppression d'une recette ou d'un plat préparé (RG-SUP-01 à 03, CA-09).
 * `nature` : 'recette' | 'plat'. `utilisations` : { prises, recettes }.
 * Renvoie 'SUPPRIMER' (confirmé, à exécuter), 'ARCHIVER' ou 'ANNULER'.
 */
export async function decisionSuppression(nature, nom, utilisations) {
  const phrase = phraseUsage(nature, utilisations);
  if (!phrase) {
    const oui = await confirmer({ message: `Supprimer définitivement « ${nom} » ?`, libelleOui: 'Supprimer', danger: true });
    return oui ? 'SUPPRIMER' : 'ANNULER';
  }
  const choix = await choisirModeSuppression(nature === 'recette' ? 'Supprimer une recette utilisée' : 'Supprimer un plat préparé utilisé', phrase);
  if (choix !== 'SUPPRIMER') return choix;
  const confirme = await confirmer({
    message: 'Les lignes concernées afficheront « Élément supprimé » et compteront pour 0. Cette action est définitive.',
    libelleOui: 'Supprimer définitivement', danger: true,
  });
  return confirme ? 'SUPPRIMER' : 'ANNULER';
}
