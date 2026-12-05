// Vue Jour détaillée (docs/03 §5.2.1, F-DASH-02, RG-CIB-03).
import { el } from '../../dom.js';
import { indicateurIncompletude } from '../../ui.js';
import { naviguer } from '../../navigation.js';
import { boutonCaloriesActives } from '../../calories-actives.js';
import { barreGrandeur } from '../../ui-barres.js';
import { construireBarres } from '../../ui-barres-groupes.js';
import { listerPrisesDuJour } from '../../../../shared/services/prise-alimentaire.service.js';
import { agregerElements } from '../../../../shared/utils/calcul-nutritionnel.js';
import { ciblesEffectivesDuJour, positionner, libelleEnergieSurCible } from '../../../../shared/utils/cible-nutritionnelle.js';
import { lireCaloriesActives } from '../../../../shared/services/calories-actives.service.js';

/**
 * @returns {Promise<Node[]>} blocs de la vue
 * @param {{ mandantId: string, date: string, cibles: object[], poids: object[], versJournal: (date?: string) => void, versCibles: () => void }} p
 */
export async function construireVueJour({ mandantId, date, cibles, poids, versJournal, versCibles, rafraichir = null }) {
  const [prises, kcalActives] = await Promise.all([
    listerPrisesDuJour(mandantId, date),
    lireCaloriesActives(mandantId, date).catch(() => 0), // sans calories actives lisibles, la cible reste la cible saisie
  ]);
  const total = agregerElements(prises.flatMap((p) => p.elements));
  const avecPrises = prises.length > 0;
  const effectives = ciblesEffectivesDuJour(cibles, poids, date, kcalActives);
  const surIncompletude = () => versJournal(date);
  const causes = avecPrises ? total.causes : [];

  // Carte Énergie : « Énergie » et calories actives sur une ligne, puis « consommé / cible » et la barre seule.
  // Une modification des calories actives change la cible d'énergie et les cibles en % : la vue est reconstruite.
  const energie = el('section', { class: 'carte pile carte-energie', 'aria-labelledby': 'titre-energie' },
    el('div', { class: 'ligne' },
      el('h2', { id: 'titre-energie', class: 'texte-secondaire grandit' }, 'Énergie'),
      boutonCaloriesActives({ mandantId, date, kcalInitiales: kcalActives, surChangement: rafraichir }).noeud),
    el('div', { class: 'ligne-total' },
      el('span', { class: 'total-jour' }, libelleEnergieSurCible(total.valeurs.energie_kcal, effectives.energie_kcal)),
      avecPrises && indicateurIncompletude(causes, surIncompletude)),
    effectives.energie_kcal && barreGrandeur({
      grandeur: 'energie_kcal', valeur: total.valeurs.energie_kcal, cible: effectives.energie_kcal ?? null,
      positionnement: avecPrises ? positionner(total.valeurs.energie_kcal, effectives.energie_kcal) : null,
      sansEntete: true,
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

  // Liens vers l'analyse (E-07) et le journal (E-03) de la même date (docs/03 §5.2.1).
  blocs.push(el('button', { class: 'bouton', type: 'button', onclick: () => naviguer(`analyse/${date}`) }, 'Analyser la journée'));
  blocs.push(el('button', { class: 'bouton', type: 'button', onclick: () => versJournal(date) }, 'Voir le journal du jour'));
  return blocs;
}
