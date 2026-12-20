// Sélecteur de portion d'une recette ou d'un plat préparé (docs/03 §4.4, RG-REC-03, CA-11).
// Contrôle segmenté Parts / Fraction / % / g (Parts seulement si le nombre de parts est défini, g seulement si le
// poids total est renseigné), champs de saisie, raccourcis 1/2, 1/3, 1/4 ou « 1 part », « 2 parts » et puces de
// portions suggérées (RG-SUG-03, RG-SUG-04). Une portion en parts reste une FRACTION k/N (RG-REC-05). La ligne reçue est modifiée
// en place ; `surChangement` est appelé à chaque modification.
import { el, remplacer } from '../../dom.js';
import { rail } from '../../ui-rail.js';
import { formaterNombre, lireNombre, libellePortion } from '../../../../shared/utils/calcul-nutritionnel.js';
import {
  modesDisponibles, poidsTotalElement, portionInitiale, appliquerPortion, RACCOURCIS_PARTS, LIBELLES_MODES,
  nombrePartsElement, modePortionUi, portionEnParts, partsDepuisPortion, libelleParts,
} from '../../../../shared/utils/portion.js';

const valeurNombre = (texte) => {
  const v = lireNombre(texte);
  return Number.isFinite(v) && v > 0 ? v : null;
};

/**
 * @param {object} p
 * @param {object} p.ligne ligne de recette ou de plat préparé (modifiée en place)
 * @param {Promise<object[]>|null} [p.suggestions] portions suggérées déjà filtrées par mode (RG-SUG-03)
 * @param {Function} p.surChangement appelé après chaque modification de la portion
 * @param {string} [p.nom] nom de l'élément, pour les libellés accessibles
 * @param {boolean} [p.avecRaccourcis] raccourcis 1/2, 1/3, 1/4 (feuille d'élément) ; absents de la ligne pour la garder compacte
 * @param {boolean} [p.compact] écran d'item avec clavier ouvert : champs sur une ligne, puis un Rail pleine largeur avec les raccourcis et les suggestions du mode courant
 */
export function selecteurPortion({ ligne, suggestions = null, surChangement, nom = 'élément', avecRaccourcis = true, compact = false }) {
  const nombreParts = nombrePartsElement(ligne);
  const modes = modesDisponibles(ligne.type_element, poidsTotalElement(ligne), nombreParts);
  let modeUi = modePortionUi(ligne, nombreParts); // PARTS n'existe que dans l'interface
  const racine = el('div', { class: `selecteur-portion${compact ? ' selecteur-portion--compact' : ''}` });
  const zoneSaisie = el('div', { class: 'selecteur-portion__saisie' });
  const zonePuces = el('div', { class: 'portions-suggerees' });
  // Mode compact : raccourcis de parts et portions suggérées du MODE COURANT dans un Rail pleine largeur (docs/03 §4.14).
  const railPortions = compact ? rail({ libelle: 'Portions suggérées' }) : null;
  railPortions?.classList.add('rail--portions');
  let suggerees = [];
  const raccourcisEnParts = () => [1, 2].map((k) => el('button', {
    class: 'puce', type: 'button', 'aria-label': libelleParts(k),
    onclick: () => { appliquer(portionEnParts(k, nombreParts)); dessinerModes(); },
  }, libelleParts(k)));
  const raccourcisParts = () => RACCOURCIS_PARTS.map(([n, d]) => el('button', {
    class: 'puce', type: 'button', 'aria-label': `Part ${n} sur ${d}`,
    onclick: () => { appliquer({ mode_portion: 'FRACTION', portion_numerateur: n, portion_denominateur: d }); dessinerModes(); },
  }, `${n}/${d}`));
  function majRail() {
    if (!railPortions) return;
    const dejaRaccourci = (p) => p.mode_portion === 'FRACTION' && RACCOURCIS_PARTS.some(([n, d]) => n === p.portion_numerateur && d === p.portion_denominateur);
    // Historique en fraction de dénominateur N : proposé en « k parts » dans le mode Parts, jamais en Fraction (RG-SUG-04).
    const enParts = (p) => partsDepuisPortion(p, nombreParts);
    const doMode = modeUi === 'PARTS'
      ? suggerees.filter((p) => enParts(p) !== null && ![1, 2].includes(enParts(p)))
      : suggerees.filter((p) => p.mode_portion === modeUi && enParts(p) === null && !(avecRaccourcis && dejaRaccourci(p)));
    const puces = [
      modeUi === 'PARTS' ? raccourcisEnParts() : [],
      modeUi === 'FRACTION' && avecRaccourcis ? raccourcisParts() : [],
      doMode.map((p) => el('button', {
        class: 'puce', type: 'button', 'aria-label': `Portion ${modeUi === 'PARTS' ? libelleParts(enParts(p)) : libellePortion(p)}`,
        onclick: () => { appliquer(p); dessinerModes(); },
      }, modeUi === 'PARTS' ? libelleParts(enParts(p)) : libellePortion(p))),
    ].flat();
    railPortions.hidden = puces.length === 0;
    remplacer(railPortions.puces, puces);
    railPortions.actualiser();
  }

  function appliquer(portion) {
    appliquerPortion(ligne, portion);
    dessiner();
    surChangement();
  }

  function changerMode(mode) {
    if (modeUi === mode) return;
    modeUi = mode;
    Object.assign(ligne, portionInitiale(mode, nombreParts));
    dessiner();
    surChangement();
  }

  function champNombre(valeur, libelle, surSaisie) {
    return el('input', {
      class: 'saisie portion', type: 'text', inputmode: 'decimal', autocomplete: 'off',
      value: formaterNombre(valeur), 'aria-label': libelle,
      oninput: (e) => { surSaisie(valeurNombre(e.target.value)); surChangement(); },
    });
  }

  function champEntier(valeur, libelle, surSaisie) {
    return el('input', {
      class: 'saisie portion portion--part', type: 'text', inputmode: 'numeric', autocomplete: 'off',
      value: formaterNombre(valeur), 'aria-label': libelle,
      oninput: (e) => {
        const v = lireNombre(e.target.value);
        surSaisie(Number.isInteger(v) && v > 0 ? v : null);
        surChangement();
      },
    });
  }

  function dessinerSaisie() {
    switch (modeUi) {
      case 'PARTS':
        // Un seul champ entier ; le dénominateur est fixé au nombre de parts de l'élément (RG-REC-05).
        return el('label', { class: 'ligne' },
          champEntier(ligne.portion_numerateur, `Nombre de parts de ${nom}`, (v) => { ligne.portion_numerateur = v; ligne.portion_denominateur = nombreParts; }),
          el('span', { 'aria-label': `parts sur ${nombreParts}`, style: 'white-space: nowrap' }, compact ? `/ ${nombreParts}` : `parts sur ${nombreParts}`));
      case 'GRAMMES':
        return el('label', { class: 'ligne' },
          champNombre(ligne.portion_grammes, `Portion de ${nom} en grammes`, (v) => { ligne.portion_grammes = v; }), el('span', {}, 'g'));
      case 'POURCENTAGE':
        return el('label', { class: 'ligne' },
          champNombre(ligne.portion_pourcentage, `Portion de ${nom} en pourcentage`, (v) => { ligne.portion_pourcentage = v; }), el('span', {}, '%'));
      default: {
        // Part divisible : numérateur / dénominateur, raccourcis 1/2, 1/3, 1/4 (docs/03 §4.4).
        const numerateur = champEntier(ligne.portion_numerateur, `Numérateur de la part de ${nom}`, (v) => { ligne.portion_numerateur = v; });
        const denominateur = champEntier(ligne.portion_denominateur, `Dénominateur de la part de ${nom}`, (v) => { ligne.portion_denominateur = v; });
        const raccourcis = () => RACCOURCIS_PARTS.map(([n, d]) => el('button', {
          class: 'puce', type: 'button', 'aria-label': `Part ${n} sur ${d}`,
          onclick: () => appliquer({ mode_portion: 'FRACTION', portion_numerateur: n, portion_denominateur: d }),
        }, `${n}/${d}`));
        if (compact) return el('div', { class: 'ligne' }, numerateur, el('span', { 'aria-hidden': 'true' }, '/'), denominateur);
        return el('div', { class: 'pile' },
          el('div', { class: 'ligne' }, numerateur, el('span', { 'aria-hidden': 'true' }, '/'), denominateur),
          avecRaccourcis && el('div', { class: 'puces', role: 'group', 'aria-label': 'Raccourcis de parts' }, raccourcis()));
      }
    }
  }

  function dessiner() {
    remplacer(zoneSaisie, dessinerSaisie());
    majRail();
  }

  const segmente = el('div', { class: 'segmente', role: 'group', 'aria-label': `Mode de la portion de ${nom}` });
  function dessinerModes() {
    remplacer(segmente, modes.map((m) => el('button', {
      type: 'button', 'aria-pressed': String(modeUi === m),
      onclick: () => { changerMode(m); dessinerModes(); },
    }, LIBELLES_MODES[m])));
  }
  dessinerModes();
  dessiner();

  if (suggestions) {
    suggestions.then((portions) => {
      if (compact) { suggerees = portions.filter((p) => modes.includes(p.mode_portion) || (p.mode_portion === 'FRACTION' && modes.includes('PARTS'))); majRail(); return; }
      // une part déjà proposée par un raccourci n'est pas répétée en puce suggérée
      const dejaRaccourci = (p) => avecRaccourcis && p.mode_portion === 'FRACTION' && RACCOURCIS_PARTS.some(([n, d]) => n === p.portion_numerateur && d === p.portion_denominateur);
      // Fraction de dénominateur N : présentée en « k parts » si le mode Parts existe (RG-SUG-04).
      const libelle = (p) => (modes.includes('PARTS') && partsDepuisPortion(p, nombreParts) !== null ? libelleParts(partsDepuisPortion(p, nombreParts)) : libellePortion(p));
      const utiles = portions.filter((p) => modes.includes(p.mode_portion) && !dejaRaccourci(p));
      if (utiles.length === 0) return;
      remplacer(zonePuces, el('div', { class: 'puces', role: 'group', 'aria-label': 'Portions suggérées' },
        utiles.map((p) => el('button', {
          class: 'puce', type: 'button', 'aria-label': `Portion ${libelle(p)}`,
          onclick: () => { appliquer(p); modeUi = modePortionUi(ligne, nombreParts); dessinerModes(); dessiner(); },
        }, libelle(p)))));
    });
  }

  if (compact) {
    // Une seule ligne : contrôle de mode à gauche, champ(s) à droite ; puis le Rail des suggestions.
    remplacer(racine, el('div', { class: 'selecteur-portion__ligne' }, modes.length > 1 && segmente, zoneSaisie), railPortions);
    majRail();
  } else {
    remplacer(racine, modes.length > 1 && segmente, zoneSaisie, zonePuces);
  }
  return racine;
}
