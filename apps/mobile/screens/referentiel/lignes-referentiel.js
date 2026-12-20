// E-05 — Lignes de la liste unique du Référentiel (docs/03 §5.5.1) : aliment, recette, plat préparé.
import { el } from '../../dom.js';
import { blocValeurs } from '../../ui.js';
import { ligneGlissante } from '../../glisser.js';
import { archiverOuRestaurer, supprimerOuArchiver } from './actions-referentiel.js';
import { archiverRecette } from '../../../../shared/services/recette.service.js';
import { archiverPlatPrepare } from '../../../../shared/services/plat-prepare.service.js';
import { statutAliment } from '../../../../shared/utils/statut-aliment.js';
import { formaterValeur, formaterNombre } from '../../../../shared/utils/calcul-nutritionnel.js';
import { resumeRecette, resumePlat } from '../../../../shared/utils/recette-referentiel.js';
import { GRANDEURS_AGREGEABLES } from '../../../../shared/utils/grandeurs.js';
import { ICONE_RECETTE, ICONE_PLAT_PREPARE } from '../../../../shared/utils/banque-icones.js';

// Ligne compacte (docs/03 §4.15, RG-LST-06) : une seule ligne de 46 px ; les badges détaillés sont dans le panneau déplié.
const pointStatut = (libelle) => el('span', { class: 'point-statut', role: 'img', 'aria-label': libelle, title: libelle });

const NATURES = {
  recette: {
    singulier: 'recette', pluriel: 'recettes', icone: ICONE_RECETTE, genre: 'f',
    recherche: 'Rechercher une recette',
    vide: 'Aucune recette pour l\'instant. Créez-en une avec le bouton « + ».',
    archiver: archiverRecette,
    resume: (r) => {
      const res = resumeRecette({ poidsTotalNet: r.poids_total_net_g, lignes: r.compositions.map((c) => ({ ...c, poids_g: c.poids_g })) });
      return { partiel: res.partiellementEvalue, valeurs: res.valeurs, poids: r.poids_total_net_g, pour100g: res.valeursPour100g };
    },
  },
  plat: {
    singulier: 'plat préparé', pluriel: 'plats préparés', icone: ICONE_PLAT_PREPARE, genre: 'm',
    recherche: 'Rechercher un plat préparé',
    vide: 'Aucun plat préparé pour l\'instant. Créez-en un avec le bouton « + ».',
    archiver: archiverPlatPrepare,
    resume: (p) => {
      const res = resumePlat({ baseValeurs: p.base_valeurs, poidsTotal: p.poids_total_g, valeurs: Object.fromEntries(GRANDEURS_AGREGEABLES.map((g) => [g, p[g]])) });
      return { partiel: res.partiellementEvalue, valeurs: res.valeurs, poids: p.poids_total_g, pour100g: res.valeursPour100g };
    },
  },
};

/** Options de suppression annulable d'une ligne : elle est masquée 4 s, puis la liste est rechargée (RG-LST-03). */
function optionsSuppression(noeud, charger) {
  return { masquer: () => { noeud.style.display = 'none'; }, restituer: () => { noeud.style.display = ''; }, apres: charger };
}

export function ligneAliment(a, { mandantId: id, ouvrirFiche, recharger: charger }) {
  const evalue = statutAliment(a) === 'EVALUE';
  const cuisson = a.est_cuisinable
    ? (a.rendement_cuisson ? `Se cuisine · × ${formaterNombre(a.rendement_cuisson)}` : 'Se cuisine · rendement à renseigner')
    : null;
  const panneau = el('div', { class: 'detail-referentiel pile', hidden: true },
    el('div', { class: 'ligne', style: 'flex-wrap: wrap' },
      cuisson && el('span', { class: 'badge' }, cuisson),
      !evalue && el('span', { class: 'badge badge--ambre' }, 'Non évalué'),
      a.est_base_courante && el('span', { class: 'badge' }, 'Base courante')),
    el('h3', {}, a.est_cuisinable ? "Aux 100 g (à l'état cru)" : 'Aux 100 g'),
    blocValeurs(a, { indexGlycemique: a.index_glycemique }),
    (a.reference_externe || a.source) && el('span', { class: 'texte-secondaire' },
      [a.reference_externe ? `Réf. ${a.reference_externe}` : null, a.source].filter(Boolean).join(' · ')));
  const ligne = el('button', {
    class: 'resultat-recherche ligne-compacte', type: 'button',
    'aria-label': `Détail de ${a.nom}`, 'aria-expanded': 'false',
    onclick: () => { panneau.hidden = !panneau.hidden; ligne.setAttribute('aria-expanded', String(!panneau.hidden)); },
  },
  el('span', { class: 'grandit nom-compact' }, a.icone ? `${a.icone} ` : '', a.nom),
  !evalue && pointStatut('Non évalué'),
  a.est_archive && el('span', { class: 'badge' }, 'Archivé'),
  el('span', { class: 'texte-secondaire valeur-compacte' }, `${formaterValeur('energie_kcal', a.energie_kcal)} kcal/100 g`));
  const noeud = ligneGlissante({
    contenu: [ligne, panneau],
    declencher: true,
    // Même geste que le journal : gauche court = Modifier, gauche long = Supprimer, droite = Archiver / Restaurer (RG-LST-03).
    actions: [
      { libelle: 'Modifier', ariaLabel: `Modifier ${a.nom}`, onclick: () => ouvrirFiche(a) },
      { libelle: 'Supprimer', ariaLabel: `Supprimer ${a.nom}`, danger: true, onclick: async () => { if (await supprimerOuArchiver('aliment', id, a, optionsSuppression(noeud, charger))) charger(); } },
    ],
    gauche: [
      a.est_archive
        ? { libelle: 'Restaurer', ariaLabel: `Restaurer ${a.nom}`, onclick: async () => { if (await archiverOuRestaurer('aliment', id, a, false)) charger(); } }
        : { libelle: 'Archiver', archiver: true, ariaLabel: `Archiver ${a.nom}`, onclick: async () => { if (await archiverOuRestaurer('aliment', id, a, true, charger)) charger(); } },
    ],
  });
  return noeud;
}

export function ligneRecettePlat(nature, e, { mandantId: id, ouvrirFiche, restaurer, recharger: charger }) {
  const n = NATURES[nature];
  const { partiel, valeurs, poids, pour100g } = n.resume(e);
  const panneau = el('div', { class: 'detail-referentiel pile', hidden: true },
    el('h3', {}, nature === 'recette' ? 'Recette entière' : 'Plat entier'), blocValeurs(valeurs),
    pour100g && [el('h3', {}, 'Aux 100 g'), blocValeurs(pour100g)]);
  const detail = el('button', {
    class: 'resultat-recherche ligne-compacte', type: 'button',
    'aria-label': `Détail de ${e.nom}`, 'aria-expanded': 'false',
    // Recette : le tap ouvre la feuille en consultation ; plat préparé : détail déplié (docs/03 §5.5.1).
    onclick: () => {
      if (nature === 'recette') { ouvrirFiche(e, false); return; }
      panneau.hidden = !panneau.hidden; detail.setAttribute('aria-expanded', String(!panneau.hidden));
    },
  },
  el('span', { class: 'grandit nom-compact' }, `${n.icone} `, e.nom),
  partiel && pointStatut('Partiellement évalué'),
  e.est_archive && el('span', { class: 'badge' }, 'Archivé'),
  el('span', { class: 'texte-secondaire valeur-compacte' }, `${formaterValeur('energie_kcal', valeurs.energie_kcal)} kcal ${poids ? `/ ${formaterNombre(poids)} g` : (nature === 'recette' ? '(entière)' : '(entier)')}`));
  const noeud = ligneGlissante({
    contenu: [detail, panneau],
    declencher: true,
    actions: [
      { libelle: 'Modifier', ariaLabel: `Modifier ${e.nom}`, onclick: () => ouvrirFiche(e) },
      { libelle: 'Supprimer', ariaLabel: `Supprimer ${e.nom}`, danger: true, onclick: async () => { if (await supprimerOuArchiver(nature, id, e, optionsSuppression(noeud, charger))) charger(); } },
    ],
    gauche: [
      e.est_archive
        ? { libelle: 'Restaurer', ariaLabel: `Restaurer ${e.nom}`, onclick: () => restaurer(e) }
        : { libelle: 'Archiver', archiver: true, ariaLabel: `Archiver ${e.nom}`, onclick: async () => { if (await archiverOuRestaurer(nature, id, e, true, charger)) charger(); } },
    ],
  });
  return noeud;
}
