// Bouton « calories actives » du jour, avec édition au clic (RG-ACT-01 à 03, docs/03 §4.10).
// Elles s'ajoutent à la cible d'énergie (référence énergétique du jour, RG-ACT-03), sans effet sur les agrégats.
import { el, remplacer } from './dom.js';
import { notifier, ouvrirFeuille, barreActions, bandeauErreur } from './ui.js';
import { lireCaloriesActives, definirCaloriesActives } from '../../shared/services/calories-actives.service.js';
import { validerCaloriesActives, libelleCaloriesActives } from '../../shared/utils/calories-actives.js';
import { formaterNombre } from '../../shared/utils/calcul-nutritionnel.js';
import { libelleDate } from '../../shared/utils/fenetre-temporelle.js';

/**
 * @param {{ mandantId: string, date: string, kcalInitiales?: number, surChangement?: (kcal: number) => void }} p
 *   kcalInitiales : valeur déjà lue (évite une seconde lecture) ; surChangement : appelé après enregistrement
 * @returns {{ noeud: HTMLElement }} bouton qui se charge seul ; en cas d'échec de lecture il reste à 0 sans bloquer l'écran
 */
export function boutonCaloriesActives({ mandantId, date, kcalInitiales = null, surChangement = null }) {
  let kcal = kcalInitiales ?? 0;
  const texte = el('span', {}, libelleCaloriesActives(kcal));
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
        surChangement?.(kcal);
      } catch (e) {
        enregistrer.disabled = false;
        remplacer(erreur, bandeauErreur(e.message));
      }
    };
    remplacer(feuille,
      el('h2', {}, 'Calories actives'),
      el('p', { class: 'texte-secondaire' }, `${libelleDate(date)} · énergie dépensée en activité physique. Elle s'ajoute à la cible d'énergie du jour et aux cibles qui en dépendent ; elle ne modifie pas les valeurs du jour. 0 par défaut.`),
      el('label', { class: 'champ' }, el('span', {}, 'kcal'), champ),
      erreur,
      barreActions(el('button', { class: 'bouton', type: 'button', onclick: annuler }, 'Annuler'), enregistrer));
    champ.focus();
  }

  afficher();
  if (kcalInitiales === null) lireCaloriesActives(mandantId, date).then((v) => { kcal = v; afficher(); }).catch((e) => notifier(e.message));
  return { noeud: bouton };
}
