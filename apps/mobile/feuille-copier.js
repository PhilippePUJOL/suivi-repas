// Feuille « Copier » (docs/03 §4.16, RG-CPY-02) : demande le nom de la copie avant toute création.
// Résout le nom validé, ou null si l'utilisateur annule (rien n'est créé).
import { el, remplacer } from './dom.js';
import { ouvrirFeuille, barreActions } from './ui.js';
import { nomCopieParDefaut, nomDejaPris } from '../../shared/utils/copie-element.js';

const LIBELLES = {
  ALIMENT: { titre: 'Copier l\'aliment', deja: 'Un aliment' },
  RECETTE: { titre: 'Copier la recette', deja: 'Une recette' },
  PLAT_PREPARE: { titre: 'Copier le plat préparé', deja: 'Un plat préparé' },
};

/**
 * @param {{type:'ALIMENT'|'RECETTE'|'PLAT_PREPARE', nomOriginal:string, noms?:string[]|(()=>Promise<string[]>|string[])}} p
 *   `noms` : noms existants du même type (tableau ou fonction), pour l'indication non bloquante de doublon.
 */
export function demanderNomCopie({ type, nomOriginal, noms = [] }) {
  return new Promise((resoudre) => {
    const lib = LIBELLES[type];
    let reponse = null;
    let existants = [];
    const { feuille, fermer, annuler } = ouvrirFeuille({ titre: lib.titre, confirmerAbandon: false, surFermeture: () => resoudre(reponse) });
    const champ = el('input', { class: 'saisie', type: 'text', value: nomCopieParDefaut(nomOriginal), autocomplete: 'off', 'aria-label': 'Nom de la copie', required: true });
    const indication = el('p', { class: 'avertissement', hidden: true, 'aria-live': 'polite' }, `${lib.deja} porte déjà ce nom. Vous pouvez continuer.`);
    const valider = () => {
      const nom = champ.value.trim();
      if (!nom) return;
      reponse = nom;
      fermer();
    };
    const continuer = el('button', { class: 'bouton bouton--large bouton--principal', type: 'button', onclick: valider }, 'Continuer');
    const majEtat = () => {
      continuer.disabled = champ.value.trim() === '';
      indication.hidden = !nomDejaPris(champ.value, existants);
    };
    champ.addEventListener('input', majEtat);
    champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); valider(); } });
    remplacer(feuille,
      el('div', { class: 'ligne ligne--espacee' }, el('h2', {}, lib.titre),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕')),
      el('label', { class: 'champ' }, el('span', {}, 'Nom de la copie'), champ),
      indication,
      barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), continuer));
    majEtat();
    champ.focus();
    champ.select();
    // L'indication de doublon est facultative : un échec de chargement des noms ne bloque rien.
    Promise.resolve(typeof noms === 'function' ? noms() : noms)
      .then((liste) => { existants = liste ?? []; majEtat(); })
      .catch(() => {});
  });
}
