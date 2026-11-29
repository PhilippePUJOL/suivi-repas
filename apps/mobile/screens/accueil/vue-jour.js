// Vue Jour détaillée (docs/03 §5.2.1, F-DASH-02, RG-CIB-03).
import { el } from '../../dom.js';
import { indicateurIncompletude } from '../../ui.js';
import { boutonCaloriesActives } from '../../calories-actives.js';
import { barreGrandeur } from '../../ui-barres.js';
import { construireBarres } from '../../ui-barres-groupes.js';
import { listerPrisesDuJour } from '../../../../shared/services/prise-alimentaire.service.js';
import { agregerElements, formaterValeur } from '../../../../shared/utils/calcul-nutritionnel.js';
import { ciblesEffectivesDuJour, positionner } from '../../../../shared/utils/cible-nutritionnelle.js';

/**
 * @returns {Promise<Node[]>} blocs de la vue
 * @param {{ mandantId: string, date: string, cibles: object[], poids: object[], versJournal: (date?: string) => void, versCibles: () => void }} p
 */
export async function construireVueJour({ mandantId, date, cibles, poids, versJournal, versCibles }) {
  const prises = await listerPrisesDuJour(mandantId, date);
  const total = agregerElements(prises.flatMap((p) => p.elements));
  const avecPrises = prises.length > 0;
  const effectives = ciblesEffectivesDuJour(cibles, poids, date);
  const surIncompletude = () => versJournal(date);
  const causes = avecPrises ? total.causes : [];

  const energie = el('section', { class: 'carte pile', 'aria-labelledby': 'titre-energie' },
    el('h2', { id: 'titre-energie', class: 'texte-secondaire' }, 'Énergie'),
    el('div', { class: 'ligne-total' },
      el('span', { class: 'total-jour' }, `${formaterValeur('energie_kcal', total.valeurs.energie_kcal)} kcal`),
      avecPrises && indicateurIncompletude(causes, surIncompletude),
      boutonCaloriesActives({ mandantId, date }).noeud),
    effectives.energie_kcal && barreGrandeur({
      grandeur: 'energie_kcal', valeur: total.valeurs.energie_kcal, cible: effectives.energie_kcal ?? null,
      positionnement: avecPrises ? positionner(total.valeurs.energie_kcal, effectives.energie_kcal) : null,
      masquerValeur: true, titre: 'Cible d\'énergie',
    }),
    !avecPrises && el('p', { class: 'texte-secondaire' }, 'Aucune prise alimentaire ce jour'));

  const grandeurs = el('section', { class: 'carte pile', 'aria-label': 'Valeurs nutritionnelles du jour' },
    construireBarres({ valeurs: total.valeurs, cibles: effectives, avecPositionnement: avecPrises, causes, surIncompletude }));

  const blocs = [energie, grandeurs];

  if (cibles.length === 0) {
    blocs.push(el('div', { class: 'encart-cibles' },
      el('span', { class: 'grandit texte-secondaire' }, 'Aucune cible nutritionnelle définie.'),
      el('button', { class: 'bouton bouton--discret', type: 'button', onclick: versCibles }, 'Définir mes cibles nutritionnelles')));
  }

  blocs.push(el('button', { class: 'bouton', type: 'button', onclick: () => versJournal(date) }, 'Voir le journal du jour'));
  return blocs;
}
