// E-07 — Analyse de la journée (docs/03 §5.3bis, F-ANA-01 à 03, RG-ANA-01 à 05). Adresse #/analyse/<date>.
// Bloc A : répartition des 8 grandeurs entre les prises (barres empilées + tableau avec ligne Total).
// Bloc B : classement des éléments par grandeur pivot (décroissant par défaut), part journalière.
// Valeurs absolues du jour, sans cible. Calcul côté client (shared/utils/analyse-journee.js).
import { el, remplacer } from '../../dom.js';
import { bandeauErreur, chargement, indicateurIncompletude, blocValeurs, navigationDate } from '../../ui.js';
import { rail } from '../../ui-rail.js';
import { ouvrirComplementAliment } from '../saisie-prise-alimentaire/formulaire-aliment.js';
import { listerPrisesDuJour } from '../../../../shared/services/prise-alimentaire.service.js';
import {
  analyserJournee, segmentsGrandeur, classerElements, partJournaliere,
} from '../../../../shared/utils/analyse-journee.js';
import { GRANDEURS_AFFICHAGE, LIBELLES_GRANDEURS, UNITES_GRANDEURS } from '../../../../shared/utils/grandeurs.js';
import { formaterValeur, libellePortion } from '../../../../shared/utils/calcul-nutritionnel.js';
import { heureLocale } from '../../../../shared/utils/fenetre-temporelle.js';
import { statutAliment } from '../../../../shared/utils/statut-aliment.js';
import { nomElement } from '../../../../shared/utils/suggestions.js';
import { etatRail } from '../../../../shared/utils/rail.js';

const LIBELLES_COURTS = {
  energie_kcal: 'Énergie', lipides_g: 'Lipides', acides_gras_satures_g: 'dont saturés', glucides_g: 'Glucides',
  sucres_g: 'dont sucres', proteines_g: 'Protéines', fibres_g: 'Fibres', sel_g: 'Sel',
};
const SOUS_GRANDEURS = new Set(['sucres_g', 'acides_gras_satures_g']);
const FORMAT_DATE = /^\d{4}-\d{2}-\d{2}$/;

const avecUnite = (g, v) => {
  const texte = formaterValeur(g, v);
  return texte === '—' ? texte : `${texte} ${UNITES_GRANDEURS[g]}`; // non renseigné : « — » seul (RG-ANA-04)
};
const pourcentage = (part) => `${Math.round(part * 100)} %`;

/** Teinte d'une prise : une gamme de bleus, du plus foncé (première prise) au plus clair (docs/03 §5.3bis). */
function teinte(rang, nombre) {
  const clarte = nombre <= 1 ? 38 : 24 + (rang / (nombre - 1)) * 50;
  return `hsl(210, 48%, ${clarte.toFixed(1)}%)`;
}

const libellePrise = (prise) => `${heureLocale(new Date(prise.horodatage_prise))} ${prise.type_prise_alimentaire?.libelle ?? ''}`.trim();

export function afficher(conteneur, contexte, params = []) {
  if (FORMAT_DATE.test(params[0] ?? '')) contexte.dateSelectionnee = params[0];
  let actif = true;
  let jeton = 0;
  const choix = { grandeur: 'energie_kcal', sens: 'desc' }; // conservés au changement de date

  const zoneIndicateur = el('div', { class: 'ligne' });
  const zoneContenu = el('div', { class: 'pile analyse' });

  // L'adresse suit la date affichée, sans nouvelle entrée d'historique (docs/03 §3.6).
  const synchroniserAdresse = () => {
    const cible = `#/analyse/${contexte.dateSelectionnee}`;
    if (location.hash !== cible) history.replaceState(history.state, '', cible);
  };

  function rendre() {
    synchroniserAdresse();
    remplacer(conteneur, navigationDate(contexte, rendre), zoneIndicateur, zoneContenu);
    charger();
  }

  async function charger() {
    const moi = ++jeton;
    const date = contexte.dateSelectionnee;
    remplacer(zoneIndicateur);
    remplacer(zoneContenu, chargement());
    try {
      const prises = await listerPrisesDuJour(contexte.mandant.id, date);
      if (!actif || moi !== jeton) return;
      const analyse = analyserJournee(prises);
      if (analyse.prises.length === 0) {
        remplacer(zoneContenu, el('div', { class: 'carte' }, el('p', {}, 'Aucune prise alimentaire ce jour'))); // RG-ANA-05
        return;
      }
      remplacer(zoneIndicateur,
        el('span', { class: 'texte-secondaire' }, `${analyse.prises.length} prise(s) alimentaire(s) · ${analyse.elements.length} élément(s)`),
        indicateurIncompletude(analyse.total.causes));
      const zoneClassement = el('div', { class: 'pile' });
      remplacer(zoneContenu, blocRepartition(analyse), blocClassement(analyse, zoneClassement));
    } catch (erreur) {
      if (actif && moi === jeton) remplacer(zoneContenu, bandeauErreur(erreur.message, charger));
    }
  }

  // ---------------------------------------------------------------- Bloc A : répartition par prise (F-ANA-01)
  function blocRepartition(analyse) {
    const n = analyse.prises.length;
    const legende = el('ul', { class: 'analyse-legende', 'aria-label': 'Prises alimentaires du jour' },
      analyse.prises.map((p) => el('li', {},
        el('span', { class: 'analyse-pastille', style: `background: ${teinte(p.rang, n)}`, 'aria-hidden': 'true' }),
        libellePrise(p.prise))));

    const barres = el('div', { class: 'analyse-barres' }, GRANDEURS_AFFICHAGE.map((g) => {
      const segments = segmentsGrandeur(analyse, g).filter((s) => s.valeur > 0);
      const description = segments.map((s) => `${libellePrise(s.prise)} ${avecUnite(g, s.valeur)} (${pourcentage(s.part)})`).join(', ');
      return el('div', { class: `analyse-barre${SOUS_GRANDEURS.has(g) ? ' analyse-barre--sous' : ''}` },
        el('div', { class: 'analyse-barre-tete' },
          el('span', { class: 'analyse-barre-libelle' }, LIBELLES_GRANDEURS[g]),
          el('span', { class: 'analyse-barre-valeur' }, avecUnite(g, analyse.total.valeurs[g]))),
        el('div', {
          class: 'analyse-piste', role: 'img',
          'aria-label': `${LIBELLES_GRANDEURS[g]} : ${avecUnite(g, analyse.total.valeurs[g])}${description ? ` ; ${description}` : ''}`,
        }, segments.map((s) => el('span', {
          class: 'analyse-segment', title: `${libellePrise(s.prise)} : ${avecUnite(g, s.valeur)} (${pourcentage(s.part)})`,
          style: `width: ${(s.part * 100).toFixed(3)}%; background: ${teinte(s.rang, n)}`,
        }))));
    }));

    // Tableau prises × grandeurs, défilable horizontalement, première colonne figée.
    const cellules = (valeurs) => GRANDEURS_AFFICHAGE.map((g) => el('td', { class: 'nombre' }, formaterValeur(g, valeurs[g])));
    const table = el('table', { class: 'analyse-tableau' },
      el('caption', { class: 'visuellement-cache' }, 'Valeurs nutritionnelles par prise alimentaire'),
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col' }, 'Prise'),
        GRANDEURS_AFFICHAGE.map((g) => el('th', { scope: 'col' }, LIBELLES_COURTS[g], el('br'), el('span', { class: 'unite' }, UNITES_GRANDEURS[g]))))),
      el('tbody', {}, analyse.prises.map((p) => el('tr', {},
        el('th', { scope: 'row' },
          el('span', { class: 'analyse-pastille', style: `background: ${teinte(p.rang, n)}`, 'aria-hidden': 'true' }),
          libellePrise(p.prise), ' ', indicateurIncompletude(p.causes)),
        cellules(p.valeurs)))),
      el('tfoot', {}, el('tr', {},
        el('th', { scope: 'row' }, 'Total ', indicateurIncompletude(analyse.total.causes)),
        cellules(analyse.total.valeurs))));

    return el('section', { class: 'carte pile', 'aria-labelledby': 'titre-repartition' },
      el('h2', { id: 'titre-repartition' }, 'Répartition par prise'),
      legende, barres, defilant(table, 'Tableau des valeurs par prise'));
  }

  // ---------------------------------------------------------------- Bloc B : classement (F-ANA-02)
  function blocClassement(analyse, zoneListe) {
    const puces = rail({ libelle: 'Grandeur du classement' });
    puces.classList.add('analyse-rail');
    const boutonSens = el('button', { class: 'bouton analyse-sens', type: 'button', onclick: () => { choix.sens = choix.sens === 'desc' ? 'asc' : 'desc'; dessiner(); } });

    function dessiner() {
      remplacer(puces.puces, GRANDEURS_AFFICHAGE.map((g) => el('button', {
        class: 'puce', type: 'button', 'aria-pressed': String(g === choix.grandeur),
        onclick: () => { choix.grandeur = g; dessiner(); },
      }, LIBELLES_COURTS[g])));
      const desc = choix.sens === 'desc';
      remplacer(boutonSens, desc ? '↓ Décroissant' : '↑ Croissant');
      boutonSens.setAttribute('aria-label', `Sens du tri : ${desc ? 'décroissant' : 'croissant'}. Inverser`);
      const classes = classerElements(analyse.elements, choix.grandeur, choix.sens);
      remplacer(zoneListe, el('div', { class: 'carte analyse-liste', style: 'padding: 0; overflow: hidden' },
        classes.map((e) => ligneElement(e, analyse))));
    }

    dessiner();
    return el('section', { class: 'pile', 'aria-labelledby': 'titre-classement' },
      el('div', { class: 'ligne analyse-entete-classement' },
        el('h2', { id: 'titre-classement', class: 'grandit' }, 'Classement'),
        boutonSens),
      puces,
      zoneListe);
  }

  function ligneElement(e, analyse) {
    const g = choix.grandeur;
    const valeur = e.valeurs[g];
    const part = partJournaliere(valeur, analyse.total.valeurs[g]);
    const a = e.element.aliment;
    const nonEvalue = e.element.type_element === 'ALIMENT' && !e.estSupprime && a && statutAliment(a) === 'NON_EVALUE';
    const autres = GRANDEURS_AFFICHAGE.filter((x) => x !== g).map((x) => `${LIBELLES_COURTS[x]} ${avecUnite(x, e.valeurs[x])}`).join(' · ');

    const panneau = el('div', { class: 'analyse-detail pile', hidden: true },
      blocValeurs(e.valeurs, e.element.type_element === 'ALIMENT' && a ? { indexGlycemique: a.index_glycemique } : {}),
      indicateurIncompletude(e.causes),
      nonEvalue && el('button', {
        class: 'bouton', type: 'button',
        onclick: () => ouvrirComplementAliment({ mandantId: contexte.mandant.id, aliment: a, surModifie: () => { if (actif) charger(); } }),
      }, "Compléter l'aliment"));
    const ligne = el('button', {
      class: 'analyse-ligne', type: 'button', 'aria-expanded': 'false', 'aria-label': `Détail de ${nomElement(e.element)}`,
      onclick: () => { panneau.hidden = !panneau.hidden; ligne.setAttribute('aria-expanded', String(!panneau.hidden)); },
    },
    el('span', { class: 'analyse-ligne-tete' },
      el('span', { class: `analyse-ligne-nom${e.estSupprime ? ' element-supprime' : ''}` }, nomElement(e.element)),
      nonEvalue && el('span', { class: 'badge badge--ambre' }, 'Non évalué'),
      el('span', { class: 'analyse-ligne-valeur' }, avecUnite(g, valeur))),
    el('span', { class: 'analyse-ligne-part' },
      part !== null && el('span', { class: 'analyse-mini-piste', 'aria-hidden': 'true' },
        el('span', { class: 'analyse-mini-barre', style: `width: ${Math.min(100, Math.max(0, part * 100)).toFixed(1)}%` })),
      part !== null && el('span', { class: 'analyse-part' }, pourcentage(part)),
      el('span', { class: 'analyse-ligne-prise' },
        el('span', { class: 'analyse-pastille', style: `background: ${teinte(e.rangPrise, analyse.prises.length)}`, 'aria-hidden': 'true' }),
        [libellePrise(e.prise), !e.estSupprime && libellePortion(e.element)].filter(Boolean).join(' · '))),
    el('span', { class: 'analyse-ligne-autres' }, autres));
    return el('div', { class: 'analyse-element' }, ligne, panneau);
  }

  rendre();
  return () => { actif = false; };
}

/** Conteneur défilable horizontalement avec indice visuel (dégradé et chevron) tant qu'il reste à voir à droite. */
function defilant(contenu, libelle) {
  const zone = el('div', { class: 'defilant-zone', tabindex: '0', role: 'region', 'aria-label': libelle }, contenu);
  const racine = el('div', { class: 'defilant' }, zone, el('span', { class: 'defilant-chevron', 'aria-hidden': 'true' }, '›'));
  const actualiser = () => {
    const e = etatRail(zone);
    racine.classList.toggle('a-gauche', e.aGauche);
    racine.classList.toggle('a-droite', e.aDroite);
  };
  zone.addEventListener('scroll', actualiser, { passive: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(actualiser).observe(zone);
  requestAnimationFrame(actualiser);
  return racine;
}
