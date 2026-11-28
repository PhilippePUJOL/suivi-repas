// E-05 — Référentiel (docs/03 §5.5). Version actuelle : liste des aliments en lecture,
// import / export de la table d'aliments (F-CAT-04). Fiches, recettes et plats préparés :
// étapes suivantes du plan.
import { el, remplacer } from '../../dom.js';
import { bandeauErreur, chargement, notifier } from '../../ui.js';
import { naviguer } from '../../navigation.js';
import { listerAlimentsActifs } from '../../../../shared/services/aliment.service.js';
import { statutAliment } from '../../../../shared/utils/statut-aliment.js';
import { formaterValeur, formaterNombre } from '../../../../shared/utils/calcul-nutritionnel.js';
import { afficherImport, exporterAliments } from './import-export.js';

export function afficher(conteneur, contexte, params = []) {
  if (params[0] === 'import') return afficherImport(conteneur, contexte);

  let actif = true;
  const exporter = (format) => async (e) => {
    const bouton = e.currentTarget;
    bouton.disabled = true;
    try {
      await exporterAliments(contexte, format);
    } catch (erreur) {
      notifier(erreur.message);
    } finally {
      bouton.disabled = false;
    }
  };
  const actions = el('div', { class: 'ligne', style: 'flex-wrap: wrap' },
    el('button', { class: 'bouton', type: 'button', onclick: () => naviguer('referentiel/import') }, 'Importer des aliments'),
    el('button', { class: 'bouton', type: 'button', onclick: exporter('json') }, 'Exporter (JSON)'),
    el('button', { class: 'bouton', type: 'button', onclick: exporter('csv') }, 'Exporter (CSV)'));
  const zone = el('div', { class: 'pile' });

  const charger = async () => {
    remplacer(zone, chargement());
    try {
      const aliments = await listerAlimentsActifs(contexte.mandant.id);
      if (!actif) return;
      const nonEvalues = aliments.filter((a) => statutAliment(a) === 'NON_EVALUE').length;
      remplacer(zone,
        el('p', { class: 'texte-secondaire' }, `${aliments.length} aliment(s), dont ${nonEvalues} non évalué(s). La gestion complète du référentiel arrive dans une prochaine étape.`),
        aliments.length === 0
          ? el('p', {}, 'Aucun aliment pour l\'instant. Importez un fichier ou créez des aliments à la volée depuis la saisie d\'une prise alimentaire.')
          : el('div', { class: 'carte' }, aliments.map((a) => el('div', { class: 'ligne-detail' },
            el('span', { class: 'grandit' }, a.icone ? `${a.icone} ` : '', a.nom, ' ',
              a.est_cuisinable ? el('span', { class: 'badge' }, a.rendement_cuisson ? `Se cuisine · × ${formaterNombre(a.rendement_cuisson)}` : 'Se cuisine · rendement à renseigner') : null, ' ',
              statutAliment(a) === 'NON_EVALUE' ? el('span', { class: 'badge badge--ambre' }, 'Non évalué') : null,
              a.reference_externe || a.source
                ? el('span', { class: 'texte-secondaire', style: 'display:block' },
                  [a.reference_externe ? `Réf. ${a.reference_externe}` : null, a.source].filter(Boolean).join(' · '))
                : null),
            el('span', { class: 'texte-secondaire' }, `${formaterValeur('energie_kcal', a.energie_kcal)} kcal/100 g`)))));
    } catch (erreur) {
      if (actif) remplacer(zone, bandeauErreur(erreur.message, charger));
    }
  };
  remplacer(conteneur, actions, zone);
  charger();
  return () => { actif = false; };
}
