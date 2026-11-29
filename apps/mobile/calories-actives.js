// Bouton « calories actives » du jour, avec édition au clic (RG-ACT-01 à 03, docs/03 §4.10).
// Information seule : sans effet sur les cibles ni sur les agrégats dans le MVP.
import { el, remplacer } from './dom.js';
import { notifier, ouvrirFeuille, barreActions, bandeauErreur } from './ui.js';
import { lireCaloriesActives, definirCaloriesActives } from '../../shared/services/calories-actives.service.js';
import { validerCaloriesActives, libelleCaloriesActives } from '../../shared/utils/calories-actives.js';
import { formaterNombre } from '../../shared/utils/calcul-nutritionnel.js';
import { libelleDate } from '../../shared/utils/fenetre-temporelle.js';

/**
 * @param {{ mandantId: string, date: string }} p
 * @returns {{ noeud: HTMLElement }} bouton qui se charge seul ; en cas d'échec de lecture il reste à 0 sans bloquer l'écran
 */
export function boutonCaloriesActives({ mandantId, date }) {
  let kcal = 0;
  const texte = el('span', {}, libelleCaloriesActives(0));
  const bouton = el('button', {
    class: 'bouton bouton--discret calories-actives', type: 'button',
    'aria-label': 'Calories actives du jour : 0 kcal. Modifier', onclick: () => editer(),
  }, el('span', { 'aria-hidden': 'true' }, '🔥'), texte);

  function afficher() {
    texte.textContent = libelleCaloriesActives(kcal);
    bouton.setAttribute('aria-label', `Calories actives du jour : ${formaterNombre(kcal)} kcal. Modifier`);
  }

  function editer() {
    const { feuille, fermer, annuler } = ouvrirFeuille({ titre: 'Calories actives du jour' });
    const champ = el('input', {
      class: 'saisie', type: 'text', inputmode: 'decimal', value: kcal ? formaterNombre(kcal) : '', 'aria-label': 'Calories actives (kcal)',
    });
    const erreur = el('div');
    const enregistrer = el('button', { class: 'bouton bouton--principal', type: 'button' }, 'Enregistrer');
    enregistrer.onclick = async () => {
      const v = validerCaloriesActives(champ.value);
      if (v.erreur) { remplacer(erreur, bandeauErreur(v.erreur)); return; }
      enregistrer.disabled = true;
      try {
        await definirCaloriesActives(mandantId, date, v.valeur);
        kcal = v.valeur;
        afficher();
        fermer();
      } catch (e) {
        enregistrer.disabled = false;
        remplacer(erreur, bandeauErreur(e.message));
      }
    };
    remplacer(feuille,
      el('h2', {}, 'Calories actives'),
      el('p', { class: 'texte-secondaire' }, `${libelleDate(date)} · énergie dépensée en activité physique. Information seule : elle ne modifie ni les cibles ni les valeurs du jour. 0 par défaut.`),
      el('label', { class: 'champ' }, el('span', {}, 'kcal'), champ),
      erreur,
      barreActions(el('button', { class: 'bouton', type: 'button', onclick: annuler }, 'Annuler'), enregistrer));
    champ.focus();
  }

  lireCaloriesActives(mandantId, date).then((v) => { kcal = v; afficher(); }).catch((e) => notifier(e.message));
  return { noeud: bouton };
}
