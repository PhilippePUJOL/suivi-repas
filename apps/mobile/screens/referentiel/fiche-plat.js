// E-05 — Fiche plat préparé (docs/03 §5.5.4, F-CAT-03, RG-REC-02, RG-CAL-05, RG-SUP-*) :
// valeurs saisies directement, aux 100 g (poids total obligatoire) ou pour le plat entier ;
// pas d'index glycémique. En feuille plein écran.
import { el, remplacer } from '../../dom.js';
import { ouvrirFeuille, barreActions, bandeauErreur, notifier, blocValeurs, choisir } from '../../ui.js';
import { copierElement } from './copier.js';
import {
  creerPlatPrepare, modifierPlatPrepare,
} from '../../../../shared/services/plat-prepare.service.js';
import { GRANDEURS_AGREGEABLES, GRANDEURS_AFFICHAGE, LIBELLES_GRANDEURS, UNITES_GRANDEURS } from '../../../../shared/utils/grandeurs.js';
import { lireNombre, formaterNombre } from '../../../../shared/utils/calcul-nutritionnel.js';
import { erreurPlat, resumePlat } from '../../../../shared/utils/recette-referentiel.js';
import { valeursAvecChoix } from '../../ui-affichage-valeurs.js';

function libelleChamp(g) {
  const base = g === 'sucres_g' ? 'Dont sucres' : g === 'acides_gras_satures_g' ? 'Dont acides gras saturés' : LIBELLES_GRANDEURS[g];
  return `${base} (${UNITES_GRANDEURS[g]})`;
}

/**
 * Ouvre la fiche d'un plat préparé : { mandantId, plat (absent = création), surChange }.
 * surChange() est appelé après toute modification (enregistrement, archivage, restauration, suppression).
 */
export function ouvrirFichePlat({ mandantId, plat = null, nomInitial = '', modele = null, surChange }) {
  const creation = !plat;
  const src = plat ?? modele; // `modele` : brouillon d'une copie (RG-CPY-03), la fiche reste une création
  const { feuille, fermer, annuler } = ouvrirFeuille({ titre: creation ? 'Créer un plat préparé' : plat.nom, pleine: true });
  const etat = { base: src?.base_valeurs ?? 'PAR_100G', est_archive: Boolean(plat?.est_archive) };
  const zoneErreur = el('div', { 'aria-live': 'assertive' });
  const nom = el('input', { class: 'saisie', type: 'text', value: src?.nom ?? nomInitial, autocomplete: 'off', required: true });
  const poidsTotal = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Poids total du plat en grammes', value: formaterNombre(src?.poids_total_g) });
  const nombreParts = el('input', { class: 'saisie', type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': 'Nombre de parts du plat', value: src?.nombre_parts ?? '' });
  let affichageDemande = null; // choix Entier / Par part / aux 100 g : non mémorisé (RG-REC-06)
  const aidePoids = el('small', { class: 'texte-secondaire' });
  const titreValeurs = el('h2', {});

  const champs = {};
  for (const g of GRANDEURS_AGREGEABLES) {
    const saisie = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': libelleChamp(g), value: formaterNombre(src?.[g]) });
    saisie.addEventListener('input', dessinerResume);
    const effacer = el('button', {
      class: 'bouton bouton--icone bouton--discret', type: 'button', 'aria-label': `Effacer ${LIBELLES_GRANDEURS[g]} (non renseigné)`,
      onclick: () => { saisie.value = ''; dessinerResume(); },
    }, '✕');
    champs[g] = { saisie, noeud: el('div', { class: 'champ' }, el('span', {}, libelleChamp(g)), el('div', { class: 'ligne' }, el('div', { class: 'grandit' }, saisie), effacer)) };
  }

  function lireFormulaire() {
    const valeurs = {};
    for (const g of GRANDEURS_AGREGEABLES) valeurs[g] = lireNombre(champs[g].saisie.value);
    return { nom: nom.value, baseValeurs: etat.base, poidsTotal: lireNombre(poidsTotal.value), nombreParts: lireNombre(nombreParts.value), valeurs };
  }

  // ---------------------------------------------------------------- base des valeurs
  const zoneBase = el('div', { class: 'champ' });
  function dessinerBase() {
    const choix = (valeur, libelle) => el('button', {
      type: 'button', 'aria-pressed': String(etat.base === valeur),
      onclick: () => { etat.base = valeur; dessinerBase(); dessinerResume(); },
    }, libelle);
    remplacer(zoneBase,
      el('span', {}, 'Base des valeurs'),
      el('div', { class: 'segmente', role: 'group', 'aria-label': 'Base des valeurs' }, choix('PAR_100G', 'Aux 100 g'), choix('PLAT_ENTIER', 'Pour le plat entier')));
    titreValeurs.textContent = etat.base === 'PAR_100G' ? 'Valeurs aux 100 g' : 'Valeurs pour le plat entier';
    aidePoids.textContent = etat.base === 'PAR_100G'
      ? 'Obligatoire avec des valeurs aux 100 g.'
      : 'Poids total facultatif (portion en grammes). Nombre de parts facultatif (portion en parts, valeurs par part).';
  }

  // ---------------------------------------------------------------- valeurs calculées
  const zoneResume = el('div', { class: 'pile', 'aria-live': 'polite' });
  function dessinerResume() {
    const lu = lireFormulaire();
    const poids = lu.poidsTotal > 0 ? lu.poidsTotal : null;
    const nombresValides = Object.fromEntries(Object.entries(lu.valeurs).map(([g, v]) => [g, Number.isNaN(v) ? null : v]));
    const parts = Number.isInteger(lu.nombreParts) && lu.nombreParts > 0 ? lu.nombreParts : null;
    const r = resumePlat({ baseValeurs: lu.baseValeurs, poidsTotal: poids, nombreParts: parts, valeurs: nombresValides });
    const manquantes = r.manquantes.map((g) => LIBELLES_GRANDEURS[g].toLowerCase());
    remplacer(zoneResume,
      el('h2', {}, 'Valeurs calculées'),
      el('div', { class: 'ligne', style: 'flex-wrap: wrap' },
        el('span', { class: r.partiellementEvalue ? 'badge badge--ambre' : 'badge' }, r.partiellementEvalue ? 'Partiellement évalué' : 'Complet')),
      manquantes.length > 0 && el('p', { class: 'texte-secondaire' }, `Non renseigné : ${manquantes.join(', ')}.`),
      valeursAvecChoix({ resume: r, nombreParts: parts, poidsTotal: poids, demande: affichageDemande, masculin: true, surChoix: (c) => { affichageDemande = c; dessinerResume(); } }));
  }
  poidsTotal.addEventListener('input', dessinerResume);
  nombreParts.addEventListener('input', dessinerResume);

  // ---------------------------------------------------------------- enregistrement
  const boutonEnregistrer = el('button', { class: 'bouton bouton--principal bouton--large', type: 'button' }, creation ? 'Créer le plat préparé' : 'Enregistrer');
  boutonEnregistrer.addEventListener('click', async () => {
    remplacer(zoneErreur);
    const lu = lireFormulaire();
    const message = erreurPlat(lu);
    if (message) return remplacer(zoneErreur, bandeauErreur(message));
    const champsPlat = { nom: lu.nom, base_valeurs: lu.baseValeurs, poids_total_g: lu.poidsTotal, nombre_parts: lu.nombreParts, ...lu.valeurs };
    boutonEnregistrer.disabled = true;
    boutonEnregistrer.setAttribute('aria-busy', 'true');
    try {
      const resultat = creation
        ? await creerPlatPrepare(mandantId, champsPlat)
        : await modifierPlatPrepare(mandantId, plat.id, champsPlat);
      fermer();
      notifier(creation ? `« ${lu.nom.trim()} » créé.` : `« ${lu.nom.trim()} » enregistré.`);
      surChange?.(resultat);
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
      boutonEnregistrer.disabled = false;
      boutonEnregistrer.removeAttribute('aria-busy');
    }
  });

  async function menuFiche() {
    const choix = await choisir({ titre: plat.nom, message: 'Que faire de ce plat préparé ?', options: [{ libelle: 'Copier', valeur: 'copier' }] });
    if (choix === 'copier') await copierElement({ mandantId, type: 'PLAT_PREPARE', element: plat, surChange: () => surChange?.(plat) });
  }

  // ---------------------------------------------------------------- assemblage
  remplacer(feuille,
    el('div', { class: 'ligne ligne--espacee' },
      el('h2', {}, creation ? 'Créer un plat préparé' : 'Fiche plat préparé'),
      el('div', { class: 'ligne' },
        !creation && el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Plus d\'actions', onclick: menuFiche }, '⋮'),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕'))),
    zoneErreur,
    etat.est_archive && el('div', { class: 'ligne' }, el('span', { class: 'badge' }, 'Archivé')),
    el('label', { class: 'champ' }, el('span', {}, 'Nom'), nom),
    zoneBase,
    el('div', { class: 'champs-cote-a-cote' },
      el('label', { class: 'champ' }, el('span', {}, 'Poids total (g)'), poidsTotal),
      el('label', { class: 'champ' }, el('span', {}, 'Nombre de parts'), nombreParts)),
    aidePoids,
    titreValeurs,
    el('div', { class: 'grille-valeurs' }, GRANDEURS_AFFICHAGE.map((g) => champs[g].noeud)),
    zoneResume,
    barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), boutonEnregistrer));

  dessinerBase();
  dessinerResume();
  if (creation) nom.focus();
}
