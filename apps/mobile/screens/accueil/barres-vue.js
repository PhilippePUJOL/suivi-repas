// Construction des barres de grandeur d'une vue de l'accueil (docs/03 §4.8, §5.2).
import { el } from '../../dom.js';
import { barreGrandeur } from '../../ui-barres.js';
import { positionner, echelleBarre } from '../../../../shared/utils/cible-nutritionnelle.js';

// Ordre de RG-REF-01 : Glucides (dont sucres), Lipides (dont acides gras saturés), Protéines, Fibres, Sel.
const GROUPES = Object.freeze([
  { grandeur: 'glucides_g', dont: 'sucres_g' },
  { grandeur: 'lipides_g', dont: 'acides_gras_satures_g' },
  { grandeur: 'proteines_g' },
  { grandeur: 'fibres_g' },
  { grandeur: 'sel_g' },
]);

const calculable = (c) => Boolean(c?.calculable);

/**
 * Barres de grandeur d'une valeur (jour) ou d'une moyenne journalière (semaine, 7 jours).
 * @param {object} p
 * @param {object} p.valeurs valeurs non arrondies par grandeur
 * @param {object} p.cibles cibles effectives par grandeur (jour ou moyenne des jours avec prises)
 * @param {boolean} [p.avecPositionnement] faux pour une journée sans prise (RG-CIB-03)
 * @param {string[]} [p.causes] causes d'incomplétude de l'agrégat comparé
 * @param {Function} [p.surIncompletude] tap sur l'indicateur
 * @param {boolean} [p.avecEnergie] ajoute la barre d'énergie en tête (vues Semaine et 7 jours)
 */
export function construireBarres({ valeurs, cibles, avecPositionnement = true, causes = [], surIncompletude = null, avecEnergie = false }) {
  const pos = (g) => (avecPositionnement ? positionner(valeurs[g], cibles[g]) : null);
  // Sans cible calculable, l'échelle est commune aux grandeurs en grammes de la vue (docs/03 §4.8).
  const sansCible = GROUPES.filter((x) => !calculable(cibles[x.grandeur]) && !calculable(x.dont && cibles[x.dont]));
  const echelleCommune = echelleBarre(sansCible.map((x) => valeurs[x.grandeur]));

  const barres = GROUPES.map(({ grandeur, dont }) => barreGrandeur({
    grandeur,
    valeur: valeurs[grandeur],
    cible: cibles[grandeur] ?? null,
    positionnement: pos(grandeur),
    dont: dont ? { grandeur: dont, valeur: valeurs[dont], cible: cibles[dont] ?? null, positionnement: pos(dont) } : null,
    echelleCommune,
    causes,
    surIncompletude,
  }));
  if (avecEnergie) {
    barres.unshift(barreGrandeur({
      grandeur: 'energie_kcal', valeur: valeurs.energie_kcal, cible: cibles.energie_kcal ?? null,
      positionnement: pos('energie_kcal'), causes, surIncompletude,
    }));
  }
  return el('div', { class: 'pile barres' }, barres);
}
