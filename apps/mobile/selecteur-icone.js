// Sélecteur d'icône (RG-ICO-01, docs/03 §4.11) : bouton affichant l'icône courante, qui ouvre une feuille avec
// recherche par mot-clé, catégories, saisie libre d'un emoji et, si l'icône est facultative, « Aucune icône ».
import { el, remplacer } from './dom.js';
import { ouvrirFeuille } from './ui.js';
import { rail } from './ui-rail.js';
import { CATEGORIES_ICONES, rechercherIcones, validerIcone } from '../../shared/utils/banque-icones.js';

/**
 * @param {{ valeur?: string|null, obligatoire?: boolean, libelle?: string }} p
 * @returns {{ noeud: HTMLElement, value: string }} `value` : icône choisie ('' si aucune), à valider avec validerIcone
 */
export function creerSelecteurIcone({ valeur = '', obligatoire = false, libelle = 'Icône' } = {}) {
  let courante = valeur ?? '';
  const affichage = el('span', { class: 'selecteur-icone__valeur', 'aria-hidden': 'true' });
  const bouton = el('button', { class: 'bouton selecteur-icone', type: 'button', onclick: () => ouvrir() }, affichage);
  const maj = () => {
    affichage.textContent = courante || '＋';
    bouton.setAttribute('aria-label', courante ? `${libelle} : ${courante}. Changer` : `${libelle} : aucune. Choisir`);
  };
  maj();

  function ouvrir() {
    const { feuille, fermer, annuler } = ouvrirFeuille({ titre: `Choisir une icône`, pleine: true, confirmerAbandon: false });
    let categorie = null;
    const recherche = el('input', {
      class: 'saisie', type: 'search', placeholder: 'Rechercher (ex. pâtes, pomme, soupe)', autocomplete: 'off', 'aria-label': 'Rechercher une icône',
    });
    const libre = el('input', { class: 'saisie', type: 'text', maxlength: '8', placeholder: 'ou collez un emoji', 'aria-label': 'Emoji personnalisé' });
    const grille = el('div', { class: 'grille-icones', role: 'group', 'aria-label': 'Icônes proposées' });
    const railCategories = rail({ libelle: 'Catégories' });
    const puces = railCategories.puces;

    const choisir = (i) => { courante = i; maj(); fermer(); };
    const rendreGrille = () => {
      const trouvees = rechercherIcones(recherche.value, categorie);
      remplacer(grille, trouvees.length === 0
        ? el('p', { class: 'texte-secondaire' }, 'Aucune icône ne correspond. Essayez un autre mot ou collez un emoji ci-dessous.')
        : trouvees.map((i) => el('button', {
          class: 'puce puce--icone', type: 'button', 'aria-label': `Icône ${i.icone} (${i.motsCles.split(' ').slice(0, 3).join(', ')})`,
          'aria-pressed': String(i.icone === courante), onclick: () => choisir(i.icone),
        }, i.icone)));
    };
    const rendrePuces = () => remplacer(puces,
      [{ code: null, libelle: 'Toutes' }, ...CATEGORIES_ICONES].map((c) => el('button', {
        class: 'puce', type: 'button', 'aria-pressed': String(c.code === categorie),
        onclick: () => { categorie = c.code; rendrePuces(); rendreGrille(); },
      }, c.libelle)));
    recherche.addEventListener('input', rendreGrille);

    const erreur = el('p', { class: 'texte-secondaire', role: 'alert' });
    const utiliserLibre = el('button', { class: 'bouton', type: 'button' }, 'Utiliser');
    utiliserLibre.onclick = () => {
      const v = validerIcone(libre.value, { obligatoire: true });
      if (v.erreur) { erreur.textContent = v.erreur; return; }
      choisir(v.valeur);
    };

    remplacer(feuille,
      el('div', { class: 'ligne ligne--espacee' },
        el('h2', {}, 'Choisir une icône'),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕')),
      recherche, railCategories, grille,
      el('div', { class: 'ligne' }, el('div', { class: 'grandit' }, libre), utiliserLibre), erreur,
      !obligatoire && el('button', { class: 'bouton bouton--large', type: 'button', onclick: () => choisir('') }, 'Aucune icône'));
    rendrePuces();
    rendreGrille();
  }

  return {
    noeud: bouton,
    get value() { return courante; },
    set value(v) { courante = v ?? ''; maj(); },
  };
}
