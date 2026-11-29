// E-05 — Onglets Recettes et Plats préparés du référentiel (docs/03 §5.5.1, F-CAT-02, F-CAT-03) :
// liste avec recherche, filtre « Afficher les archivés », badges, restauration (RG-SUP-04).
import { definirActionCentrale } from '../../navigation.js';
import { el, remplacer, normaliserTexte } from '../../dom.js';
import { bandeauErreur, chargement, notifier } from '../../ui.js';
import { listerRecettes, archiverRecette } from '../../../../shared/services/recette.service.js';
import { listerPlatsPrepares, archiverPlatPrepare } from '../../../../shared/services/plat-prepare.service.js';
import { formaterValeur, formaterNombre } from '../../../../shared/utils/calcul-nutritionnel.js';
import { resumeRecette, resumePlat } from '../../../../shared/utils/recette-referentiel.js';
import { GRANDEURS_AGREGEABLES } from '../../../../shared/utils/grandeurs.js';
import { ICONE_RECETTE, ICONE_PLAT_PREPARE } from '../../../../shared/utils/banque-icones.js';
import { ouvrirFicheRecette } from './fiche-recette.js';
import { ouvrirFichePlat } from './fiche-plat.js';

const NATURES = {
  recette: {
    singulier: 'recette', pluriel: 'recettes', icone: ICONE_RECETTE, genre: 'f',
    creer: '+ Créer une recette', recherche: 'Rechercher une recette',
    vide: 'Aucune recette pour l\'instant. Créez-en une avec le bouton « + Créer une recette ».',
    lister: listerRecettes,
    archiver: archiverRecette,
    resume: (r) => {
      const res = resumeRecette({ poidsTotalNet: r.poids_total_net_g, lignes: r.compositions.map((c) => ({ ...c, poids_g: c.poids_g })) });
      return { partiel: res.partiellementEvalue, valeurs: res.valeurs, poids: r.poids_total_net_g };
    },
  },
  plat: {
    singulier: 'plat préparé', pluriel: 'plats préparés', icone: ICONE_PLAT_PREPARE, genre: 'm',
    creer: '+ Créer un plat préparé', recherche: 'Rechercher un plat préparé',
    vide: 'Aucun plat préparé pour l\'instant. Créez-en un avec le bouton « + Créer un plat préparé ».',
    lister: listerPlatsPrepares,
    archiver: archiverPlatPrepare,
    resume: (p) => {
      const res = resumePlat({ baseValeurs: p.base_valeurs, poidsTotal: p.poids_total_g, valeurs: Object.fromEntries(GRANDEURS_AGREGEABLES.map((g) => [g, p[g]])) });
      return { partiel: res.partiellementEvalue, valeurs: res.valeurs, poids: p.poids_total_g };
    },
  },
};

function afficherListe(conteneur, contexte, nature) {
  const n = NATURES[nature];
  let actif = true;
  let elements = [];
  const filtres = { texte: '', archives: false };

  const recherche = el('input', {
    class: 'saisie', type: 'search', placeholder: n.recherche, autocomplete: 'off', 'aria-label': n.recherche,
    oninput: () => { filtres.texte = recherche.value; dessinerListe(); },
  });
  const zonePuces = el('div', { class: 'puces' });
  const zoneListe = el('div', { class: 'pile' });
  const zoneErreur = el('div', { 'aria-live': 'assertive' });

  const ouvrirFiche = (element) => (nature === 'recette'
    ? ouvrirFicheRecette({ mandantId: contexte.mandant.id, recette: element, surChange: () => charger() })
    : ouvrirFichePlat({ mandantId: contexte.mandant.id, plat: element, nomInitial: element ? '' : filtres.texte.trim(), surChange: () => charger() }));

  function dessinerPuces() {
    const nbArchives = elements.filter((e) => e.est_archive).length;
    remplacer(zonePuces, el('button', {
      class: 'puce', type: 'button', 'aria-pressed': String(filtres.archives),
      onclick: () => { filtres.archives = !filtres.archives; dessinerPuces(); dessinerListe(); },
    }, `Afficher les archivés (${nbArchives})`));
  }

  async function restaurer(e) {
    try {
      await n.archiver(contexte.mandant.id, e.id, false);
      notifier(`« ${e.nom} » est de nouveau disponible.`);
      await charger();
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
    }
  }

  function ligneElement(e) {
    const { partiel, valeurs, poids } = n.resume(e);
    const detail = el('button', {
      class: 'resultat-recherche grandit', type: 'button', style: 'flex-direction: column; align-items: stretch; gap: 2px',
      'aria-label': `Modifier ${e.nom}`, onclick: () => ouvrirFiche(e),
    },
    el('div', { class: 'ligne' },
      el('span', { class: 'grandit' }, `${n.icone} `, e.nom),
      el('span', { class: 'texte-secondaire' }, `${formaterValeur('energie_kcal', valeurs.energie_kcal)} kcal ${poids ? `/ ${formaterNombre(poids)} g` : (nature === 'recette' ? '(recette entière)' : '(plat entier)')}`)),
    el('div', { class: 'ligne', style: 'flex-wrap: wrap' },
      partiel && el('span', { class: 'badge badge--ambre' }, 'Partiellement évalué'),
      e.est_archive && el('span', { class: 'badge' }, 'Archivé')));
    return el('div', { class: 'ligne' }, detail,
      e.est_archive && el('button', { class: 'bouton', type: 'button', 'aria-label': `Restaurer ${e.nom}`, onclick: () => restaurer(e) }, 'Restaurer'));
  }

  function dessinerListe() {
    const cle = normaliserTexte(filtres.texte);
    const visibles = elements
      .filter((e) => filtres.archives || !e.est_archive)
      .filter((e) => !cle || normaliserTexte(e.nom).includes(cle));
    remplacer(zoneListe,
      el('p', { class: 'texte-secondaire' }, `${visibles.length} ${visibles.length > 1 ? n.pluriel : n.singulier} affiché${n.genre === 'f' ? 'e' : ''}${visibles.length > 1 ? 's' : ''}.`),
      elements.length === 0
        ? el('p', {}, n.vide)
        : visibles.length === 0
          ? el('p', {}, n.genre === 'f' ? 'Aucune recette ne correspond.' : 'Aucun plat préparé ne correspond.')
          : el('div', { class: 'carte', style: 'padding: 0; overflow: hidden' }, visibles.map(ligneElement)));
  }

  async function charger() {
    remplacer(zoneErreur);
    try {
      elements = await n.lister(contexte.mandant.id);
      if (!actif) return;
      dessinerPuces();
      dessinerListe();
    } catch (erreur) {
      if (actif) remplacer(zoneErreur, bandeauErreur(erreur.message, charger));
    }
  }

  remplacer(conteneur,
    el('div', { class: 'ligne', style: 'flex-wrap: wrap' },
      el('button', { class: 'bouton bouton--principal', type: 'button', onclick: () => ouvrirFiche(null) }, n.creer)),
    zoneErreur,
    recherche,
    zonePuces,
    zoneListe);
  remplacer(zoneListe, chargement());
  charger();
  const retirerAction = definirActionCentrale(() => ouvrirFiche(null));
  return () => { actif = false; retirerAction(); };
}

export const afficherRecettes = (conteneur, contexte) => afficherListe(conteneur, contexte, 'recette');
export const afficherPlatsPrepares = (conteneur, contexte) => afficherListe(conteneur, contexte, 'plat');
