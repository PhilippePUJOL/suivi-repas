// E-05 — Référentiel (docs/03 §5.5). Trois onglets : Aliments (liste avec recherche et filtres,
// fiche aliment, F-CAT-01), Recettes (F-CAT-02) et Plats préparés (F-CAT-03).
// Adresses : #/referentiel, #/referentiel/recettes, #/referentiel/plats.
// La création passe par le bouton d'action flottant (menu Aliment / Recette / Plat préparé, F-NAV-01) ;
// l'import / export est dans la Configuration (F-CFG-05).
import { el, remplacer, normaliserTexte } from '../../dom.js';
import { bandeauErreur, chargement, blocValeurs } from '../../ui.js';
import { ligneGlissante } from '../../glisser.js';
import { archiverOuRestaurer, supprimerOuArchiver } from './actions-referentiel.js';
import { naviguer, definirActionCentrale } from '../../navigation.js';
import { listerTousAliments } from '../../../../shared/services/aliment.service.js';
import { statutAliment } from '../../../../shared/utils/statut-aliment.js';
import { formaterValeur, formaterNombre } from '../../../../shared/utils/calcul-nutritionnel.js';
import { ouvrirFicheAliment } from './fiche-aliment.js';
import { afficherRecettes, afficherPlatsPrepares } from './onglets-recettes-plats.js';

const ONGLETS = [
  { cle: 'aliments', libelle: 'Aliments', chemin: 'referentiel', afficher: (c, ctx) => afficherAliments(c, ctx) },
  { cle: 'recettes', libelle: 'Recettes', chemin: 'referentiel/recettes', afficher: afficherRecettes },
  { cle: 'plats', libelle: 'Plats préparés', chemin: 'referentiel/plats', afficher: afficherPlatsPrepares },
];

/** Natures proposées par le menu du bouton d'action flottant (docs/03 §3.2). */
export const CREATIONS_REFERENTIEL = Object.freeze([
  { cle: 'aliments', libelle: 'Créer un aliment' },
  { cle: 'recettes', libelle: 'Créer une recette' },
  { cle: 'plats', libelle: 'Créer un plat préparé' },
]);

/**
 * Création demandée par le bouton d'action flottant : sur l'onglet affiché, ouvre directement la fiche ;
 * sinon, affiche l'onglet de la nature choisie, qui ouvre la fiche à son arrivée.
 */
export function demanderCreation(contexte, cle) {
  const onglet = ONGLETS.find((o) => o.cle === cle);
  if (!onglet) return;
  if (contexte.ongletReferentiel === cle && contexte.actionCentrale) {
    contexte.actionCentrale();
    return;
  }
  contexte.creationDemandee = cle;
  naviguer(onglet.chemin);
}

export function afficher(conteneur, contexte, params = []) {
  const onglet = ONGLETS.find((o) => o.cle === params[0]) ?? ONGLETS[0];
  const zone = el('div', { class: 'pile' });
  remplacer(conteneur,
    el('div', { class: 'segmente referentiel-onglets', role: 'tablist', 'aria-label': 'Référentiel' },
      ONGLETS.map((o) => el('button', {
        type: 'button', role: 'tab', 'aria-selected': String(o === onglet), 'aria-pressed': String(o === onglet),
        onclick: () => { if (o !== onglet) naviguer(o.chemin); },
      }, o.libelle))),
    zone);
  const retirer = onglet.afficher(zone, contexte);
  contexte.ongletReferentiel = onglet.cle;
  if (contexte.creationDemandee === onglet.cle) {
    contexte.creationDemandee = null;
    contexte.actionCentrale?.();
  }
  return () => {
    if (contexte.ongletReferentiel === onglet.cle) contexte.ongletReferentiel = null;
    retirer?.();
  };
}

function afficherAliments(conteneur, contexte) {
  let actif = true;
  let aliments = [];
  const filtres = { texte: '', nonEvalues: false, archives: false };

  const recherche = el('input', {
    class: 'saisie', type: 'search', placeholder: 'Rechercher un aliment', autocomplete: 'off', 'aria-label': 'Rechercher un aliment',
    oninput: () => { filtres.texte = recherche.value; dessinerListe(); },
  });
  const zonePuces = el('div', { class: 'puces' });
  const zoneListe = el('div', { class: 'pile' });
  const zoneErreur = el('div', { 'aria-live': 'assertive' });

  const ouvrirFiche = (aliment, nomInitial = '') => ouvrirFicheAliment({
    mandantId: contexte.mandant.id, aliment, nomInitial, surChange: () => charger(),
  });

  function dessinerPuces() {
    const nbNonEvalues = aliments.filter((a) => !a.est_archive && statutAliment(a) === 'NON_EVALUE').length;
    const nbArchives = aliments.filter((a) => a.est_archive).length;
    remplacer(zonePuces,
      el('button', {
        class: 'puce', type: 'button', 'aria-pressed': String(filtres.nonEvalues),
        onclick: () => { filtres.nonEvalues = !filtres.nonEvalues; dessinerPuces(); dessinerListe(); },
      }, `Aliments non évalués à compléter (${nbNonEvalues})`),
      el('button', {
        class: 'puce', type: 'button', 'aria-pressed': String(filtres.archives),
        onclick: () => { filtres.archives = !filtres.archives; dessinerPuces(); dessinerListe(); },
      }, `Afficher les archivés (${nbArchives})`));
  }

  function ligneAliment(a) {
    const evalue = statutAliment(a) === 'EVALUE';
    const cuisson = a.est_cuisinable
      ? (a.rendement_cuisson ? `Se cuisine · × ${formaterNombre(a.rendement_cuisson)}` : 'Se cuisine · rendement à renseigner')
      : null;
    const panneau = el('div', { class: 'detail-referentiel pile', hidden: true },
      el('h3', {}, a.est_cuisinable ? "Aux 100 g (à l'état cru)" : 'Aux 100 g'),
      blocValeurs(a, { indexGlycemique: a.index_glycemique }),
      (a.reference_externe || a.source) && el('span', { class: 'texte-secondaire' },
        [a.reference_externe ? `Réf. ${a.reference_externe}` : null, a.source].filter(Boolean).join(' · ')));
    const ligne = el('button', {
      class: 'resultat-recherche', type: 'button', style: 'flex-direction: column; align-items: stretch; gap: 2px',
      'aria-label': `Détail de ${a.nom}`, 'aria-expanded': 'false',
      onclick: () => { panneau.hidden = !panneau.hidden; ligne.setAttribute('aria-expanded', String(!panneau.hidden)); },
    },
    el('div', { class: 'ligne' },
      el('span', { class: 'grandit' }, a.icone ? `${a.icone} ` : '', a.nom),
      el('span', { class: 'texte-secondaire' }, `${formaterValeur('energie_kcal', a.energie_kcal)} kcal/100 g`)),
    el('div', { class: 'ligne', style: 'flex-wrap: wrap' },
      cuisson && el('span', { class: 'badge' }, cuisson),
      !evalue && el('span', { class: 'badge badge--ambre' }, 'Non évalué'),
      a.est_base_courante && el('span', { class: 'badge' }, 'Base courante'),
      a.est_archive && el('span', { class: 'badge' }, 'Archivé')),
    (a.reference_externe || a.source) && el('span', { class: 'texte-secondaire' },
      [a.reference_externe ? `Réf. ${a.reference_externe}` : null, a.source].filter(Boolean).join(' · ')));
    const id = contexte.mandant.id;
    return ligneGlissante({
      contenu: [ligne, panneau],
      actions: [
        { libelle: 'Modifier', ariaLabel: `Modifier ${a.nom}`, onclick: () => ouvrirFiche(a) },
        a.est_archive
          ? { libelle: 'Restaurer', ariaLabel: `Restaurer ${a.nom}`, onclick: async () => { if (await archiverOuRestaurer('aliment', id, a, false)) charger(); } }
          : { libelle: 'Archiver', archiver: true, ariaLabel: `Archiver ${a.nom}`, onclick: async () => { if (await archiverOuRestaurer('aliment', id, a, true)) charger(); } },
        { libelle: 'Supprimer', ariaLabel: `Supprimer ${a.nom}`, danger: true, onclick: async () => { if (await supprimerOuArchiver('aliment', id, a)) charger(); } },
      ],
    });
  }

  function dessinerListe() {
    const cle = normaliserTexte(filtres.texte);
    const visibles = aliments
      .filter((a) => filtres.archives || !a.est_archive)
      .filter((a) => !filtres.nonEvalues || (!a.est_archive && statutAliment(a) === 'NON_EVALUE'))
      .filter((a) => !cle || normaliserTexte(a.nom).includes(cle));
    remplacer(zoneListe,
      el('p', { class: 'texte-secondaire' }, `${visibles.length} aliment(s) affiché(s).`),
      aliments.length === 0
        ? el('p', {}, 'Aucun aliment pour l\'instant. Créez un aliment avec le bouton « + », importez un fichier depuis la Configuration, ou créez-en à la volée depuis la saisie d\'une prise alimentaire.')
        : visibles.length === 0
          ? el('p', {}, 'Aucun aliment ne correspond.')
          : el('div', { class: 'carte', style: 'padding: 0; overflow: hidden' }, visibles.map(ligneAliment)));
  }

  async function charger() {
    remplacer(zoneErreur);
    try {
      aliments = await listerTousAliments(contexte.mandant.id);
      if (!actif) return;
      dessinerPuces();
      dessinerListe();
    } catch (erreur) {
      if (actif) remplacer(zoneErreur, bandeauErreur(erreur.message, charger));
    }
  }

  remplacer(conteneur,
    zoneErreur,
    recherche,
    zonePuces,
    zoneListe);
  remplacer(zoneListe, chargement());
  charger();
  const retirerAction = definirActionCentrale(() => ouvrirFiche(null, filtres.texte.trim()));
  return () => { actif = false; retirerAction(); };
}
