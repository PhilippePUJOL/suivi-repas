// E-05 — Fiche plat préparé (docs/03 §5.5.4, F-CAT-03, RG-REC-02, RG-CAL-05, RG-SUP-*) :
// valeurs saisies directement, aux 100 g (poids total obligatoire) ou pour le plat entier ;
// pas d'index glycémique. En feuille plein écran.
import { el, remplacer } from '../../dom.js';
import { ouvrirFeuille, barreActions, bandeauErreur, notifier, blocValeurs } from '../../ui.js';
import {
  creerPlatPrepare, modifierPlatPrepare, archiverPlatPrepare, supprimerPlatPrepare, compterUtilisationsPlat,
} from '../../../../shared/services/plat-prepare.service.js';
import { GRANDEURS_AGREGEABLES, LIBELLES_GRANDEURS, UNITES_GRANDEURS } from '../../../../shared/utils/grandeurs.js';
import { lireNombre, formaterNombre } from '../../../../shared/utils/calcul-nutritionnel.js';
import { erreurPlat, resumePlat } from '../../../../shared/utils/recette-referentiel.js';
import { decisionSuppression } from './dialogues-referentiel.js';

function libelleChamp(g) {
  const base = g === 'sucres_g' ? 'Dont sucres' : g === 'acides_gras_satures_g' ? 'Dont acides gras saturés' : LIBELLES_GRANDEURS[g];
  return `${base} (${UNITES_GRANDEURS[g]})`;
}

/**
 * Ouvre la fiche d'un plat préparé : { mandantId, plat (absent = création), surChange }.
 * surChange() est appelé après toute modification (enregistrement, archivage, restauration, suppression).
 */
export function ouvrirFichePlat({ mandantId, plat = null, nomInitial = '', surChange }) {
  const creation = !plat;
  const { feuille, fermer, annuler } = ouvrirFeuille({ titre: creation ? 'Créer un plat préparé' : plat.nom, pleine: true });
  const etat = { base: plat?.base_valeurs ?? 'PAR_100G', est_archive: Boolean(plat?.est_archive) };
  const zoneErreur = el('div', { 'aria-live': 'assertive' });
  const nom = el('input', { class: 'saisie', type: 'text', value: plat?.nom ?? nomInitial, autocomplete: 'off', required: true });
  const poidsTotal = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Poids total du plat en grammes', value: formaterNombre(plat?.poids_total_g) });
  const aidePoids = el('small', { class: 'texte-secondaire' });
  const titreValeurs = el('h2', {});

  const champs = {};
  for (const g of GRANDEURS_AGREGEABLES) {
    const saisie = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': libelleChamp(g), value: formaterNombre(plat?.[g]) });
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
    return { nom: nom.value, baseValeurs: etat.base, poidsTotal: lireNombre(poidsTotal.value), valeurs };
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
      : 'Facultatif. Renseignez-le pour pouvoir saisir une portion en grammes.';
  }

  // ---------------------------------------------------------------- valeurs calculées
  const zoneResume = el('div', { class: 'pile', 'aria-live': 'polite' });
  function dessinerResume() {
    const lu = lireFormulaire();
    const poids = lu.poidsTotal > 0 ? lu.poidsTotal : null;
    const nombresValides = Object.fromEntries(Object.entries(lu.valeurs).map(([g, v]) => [g, Number.isNaN(v) ? null : v]));
    const r = resumePlat({ baseValeurs: lu.baseValeurs, poidsTotal: poids, valeurs: nombresValides });
    const manquantes = r.manquantes.map((g) => LIBELLES_GRANDEURS[g].toLowerCase());
    remplacer(zoneResume,
      el('div', { class: 'ligne', style: 'flex-wrap: wrap' },
        el('span', { class: r.partiellementEvalue ? 'badge badge--ambre' : 'badge' }, r.partiellementEvalue ? 'Partiellement évalué' : 'Complet')),
      manquantes.length > 0 && el('p', { class: 'texte-secondaire' }, `Non renseigné : ${manquantes.join(', ')}.`),
      el('h3', {}, 'Plat entier'), blocValeurs(r.valeurs),
      r.valeursPour100g && lu.baseValeurs === 'PLAT_ENTIER' && [el('h3', {}, 'Aux 100 g'), blocValeurs(r.valeursPour100g)]);
  }
  poidsTotal.addEventListener('input', dessinerResume);

  // ---------------------------------------------------------------- enregistrement
  const boutonEnregistrer = el('button', { class: 'bouton bouton--principal bouton--large', type: 'button' }, creation ? 'Créer le plat préparé' : 'Enregistrer');
  boutonEnregistrer.addEventListener('click', async () => {
    remplacer(zoneErreur);
    const lu = lireFormulaire();
    const message = erreurPlat(lu);
    if (message) return remplacer(zoneErreur, bandeauErreur(message));
    const champsPlat = { nom: lu.nom, base_valeurs: lu.baseValeurs, poids_total_g: lu.poidsTotal, ...lu.valeurs };
    boutonEnregistrer.disabled = true;
    boutonEnregistrer.setAttribute('aria-busy', 'true');
    try {
      if (creation) await creerPlatPrepare(mandantId, champsPlat);
      else await modifierPlatPrepare(mandantId, plat.id, champsPlat);
      fermer();
      notifier(creation ? `« ${lu.nom.trim()} » créé.` : `« ${lu.nom.trim()} » enregistré.`);
      surChange?.();
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
      boutonEnregistrer.disabled = false;
      boutonEnregistrer.removeAttribute('aria-busy');
    }
  });

  // ---------------------------------------------------------------- archivage / suppression (docs/03 §4.6)
  async function archiverOuRestaurer(archive) {
    try {
      await archiverPlatPrepare(mandantId, plat.id, archive);
      fermer();
      notifier(archive ? `« ${plat.nom} » est archivé : il ne sera plus proposé.` : `« ${plat.nom} » est de nouveau disponible.`);
      surChange?.();
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
    }
  }

  async function supprimer() {
    remplacer(zoneErreur);
    let decision;
    try {
      decision = await decisionSuppression('plat', plat.nom, await compterUtilisationsPlat(mandantId, plat.id));
    } catch (erreur) {
      return remplacer(zoneErreur, bandeauErreur(erreur.message));
    }
    if (decision === 'ARCHIVER') return archiverOuRestaurer(true);
    if (decision !== 'SUPPRIMER') return;
    try {
      await supprimerPlatPrepare(mandantId, plat.id);
      fermer();
      notifier(`« ${plat.nom} » est supprimé.`);
      surChange?.();
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
    }
  }

  const actions = creation ? null : el('div', { class: 'pile' },
    etat.est_archive
      ? el('button', { class: 'bouton bouton--large', type: 'button', onclick: () => archiverOuRestaurer(false) }, 'Restaurer')
      : el('button', { class: 'bouton bouton--large', type: 'button', onclick: () => archiverOuRestaurer(true) }, 'Archiver'),
    el('button', { class: 'bouton bouton--danger bouton--large', type: 'button', onclick: supprimer }, 'Supprimer'));

  // ---------------------------------------------------------------- assemblage
  remplacer(feuille,
    el('div', { class: 'ligne ligne--espacee' },
      el('h2', {}, creation ? 'Créer un plat préparé' : 'Fiche plat préparé'),
      el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕')),
    zoneErreur,
    etat.est_archive && el('div', { class: 'ligne' }, el('span', { class: 'badge' }, 'Archivé')),
    el('label', { class: 'champ' }, el('span', {}, 'Nom'), nom),
    zoneBase,
    el('label', { class: 'champ' }, el('span', {}, 'Poids total (g)'), poidsTotal, aidePoids),
    titreValeurs,
    el('div', { class: 'grille-valeurs' }, GRANDEURS_AGREGEABLES.map((g) => champs[g].noeud)),
    zoneResume,
    actions,
    barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), boutonEnregistrer));

  dessinerBase();
  dessinerResume();
  if (creation) nom.focus();
}
