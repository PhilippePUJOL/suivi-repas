// Sélecteur de portion d'une recette ou d'un plat préparé (docs/03 §4.4, RG-REC-03, CA-11).
// Contrôle segmenté Part / % / g (g seulement si le poids total est renseigné), champs de saisie,
// raccourcis 1/2, 1/3, 1/4 et puces de portions suggérées (RG-SUG-03). La ligne reçue est modifiée
// en place ; `surChangement` est appelé à chaque modification.
import { el, remplacer } from '../../dom.js';
import { formaterNombre, lireNombre, libellePortion } from '../../../../shared/utils/calcul-nutritionnel.js';
import {
  modesDisponibles, poidsTotalElement, portionDuMode, appliquerPortion, RACCOURCIS_PARTS, LIBELLES_MODES,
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
 * @param {boolean} [p.compact] écran d'item avec clavier ouvert : champs sur une ligne, raccourcis et suggestions réunis dans un rail défilable à droite
 */
export function selecteurPortion({ ligne, suggestions = null, surChangement, nom = 'élément', avecRaccourcis = true, compact = false }) {
  const modes = modesDisponibles(ligne.type_element, poidsTotalElement(ligne));
  const racine = el('div', { class: `selecteur-portion${compact ? ' selecteur-portion--compact' : ''}` });
  const zoneSaisie = el('div', { class: 'selecteur-portion__saisie' });
  const zonePuces = el('div', { class: 'portions-suggerees' });
  const zoneRaccourcis = el('div', { class: 'puces', role: 'group', 'aria-label': 'Raccourcis de parts' });

  function appliquer(portion) {
    appliquerPortion(ligne, portion);
    dessiner();
    surChangement();
  }

  function changerMode(mode) {
    if (ligne.mode_portion === mode) return;
    Object.assign(ligne, portionDuMode(mode));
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
    switch (ligne.mode_portion) {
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
          onclick: () => appliquer({ mode_portion: 'PART', portion_numerateur: n, portion_denominateur: d }),
        }, `${n}/${d}`));
        if (compact) {
          remplacer(zoneRaccourcis, avecRaccourcis ? raccourcis() : null);
          return el('div', { class: 'ligne' }, numerateur, el('span', { 'aria-hidden': 'true' }, '/'), denominateur);
        }
        return el('div', { class: 'pile' },
          el('div', { class: 'ligne' }, numerateur, el('span', { 'aria-hidden': 'true' }, '/'), denominateur),
          avecRaccourcis && el('div', { class: 'puces', role: 'group', 'aria-label': 'Raccourcis de parts' }, raccourcis()));
      }
    }
  }

  function dessiner() {
    if (compact) remplacer(zoneRaccourcis, null); // reconstruit par la saisie « Part » seulement
    remplacer(zoneSaisie, dessinerSaisie());
  }

  const segmente = el('div', { class: 'segmente', role: 'group', 'aria-label': `Mode de la portion de ${nom}` });
  function dessinerModes() {
    remplacer(segmente, modes.map((m) => el('button', {
      type: 'button', 'aria-pressed': String(ligne.mode_portion === m),
      onclick: () => { changerMode(m); dessinerModes(); },
    }, LIBELLES_MODES[m])));
  }
  dessinerModes();
  dessiner();

  if (suggestions) {
    suggestions.then((portions) => {
      // une part déjà proposée par un raccourci n'est pas répétée en puce suggérée
      const dejaRaccourci = (p) => avecRaccourcis && p.mode_portion === 'PART' && RACCOURCIS_PARTS.some(([n, d]) => n === p.portion_numerateur && d === p.portion_denominateur);
      const utiles = portions.filter((p) => modes.includes(p.mode_portion) && !dejaRaccourci(p));
      if (utiles.length === 0) return;
      remplacer(zonePuces, el('div', { class: 'puces', role: 'group', 'aria-label': 'Portions suggérées' },
        utiles.map((p) => el('button', {
          class: 'puce', type: 'button', 'aria-label': `Portion ${libellePortion(p)}`,
          onclick: () => { appliquer(p); dessinerModes(); },
        }, libellePortion(p)))));
    });
  }

  if (compact) {
    remplacer(racine, modes.length > 1 && segmente,
      el('div', { class: 'selecteur-portion__ligne' }, zoneSaisie, el('div', { class: 'rail-portion' }, zoneRaccourcis, zonePuces)));
  } else {
    remplacer(racine, modes.length > 1 && segmente, zoneSaisie, zonePuces);
  }
  return racine;
}
