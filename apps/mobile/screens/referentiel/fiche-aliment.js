// E-05 — Fiche aliment (docs/03 §5.5.2, F-CAT-01, RG-REF-*, RG-ETAT-*, RG-SUP-*) :
// création et édition complètes d'un aliment depuis le référentiel, en feuille plein écran.
import { el, remplacer } from '../../dom.js';
import { ouvrirFeuille, barreActions, bandeauErreur, confirmer, notifier } from '../../ui.js';
import { creerSelecteurIcone } from '../../selecteur-icone.js';
import {
  creerAliment, modifierAliment, archiverAliment, supprimerAliment, compterUtilisations,
} from '../../../../shared/services/aliment.service.js';
import { GRANDEURS_ALIMENT, LIBELLES_GRANDEURS, UNITES_GRANDEURS } from '../../../../shared/utils/grandeurs.js';
import { statutAliment, grandeursManquantes } from '../../../../shared/utils/statut-aliment.js';
import { lireNombre, formaterNombre, formaterValeur } from '../../../../shared/utils/calcul-nutritionnel.js';

const LIBELLES_MANQUANTS = { ...LIBELLES_GRANDEURS, rendement_cuisson: 'rendement de cuisson' };

function libelleChamp(g) {
  const base = g === 'sucres_g' ? 'Dont sucres' : g === 'acides_gras_satures_g' ? 'Dont acides gras saturés' : LIBELLES_GRANDEURS[g];
  const unite = UNITES_GRANDEURS[g];
  return unite ? `${base} (${unite})` : base;
}

/**
 * Ouvre la fiche d'un aliment : { mandantId, aliment (absent = création), nomInitial, surChange }.
 * surChange(aliment|null) est appelé après toute modification (null = aliment supprimé).
 */
export function ouvrirFicheAliment({ mandantId, aliment = null, nomInitial = '', surChange }) {
  const creation = !aliment;
  const { feuille, fermer, annuler } = ouvrirFeuille({ titre: creation ? 'Créer un aliment' : aliment.nom, pleine: true });
  const etat = {
    est_cuisinable: creation ? null : Boolean(aliment.est_cuisinable),
    est_archive: Boolean(aliment?.est_archive),
    utilisations: { prises: 0, recettes: 0 },
  };
  const zoneErreur = el('div', { 'aria-live': 'assertive' });

  // ---------------------------------------------------------------- champs
  const nom = el('input', { class: 'saisie', type: 'text', value: aliment?.nom ?? nomInitial, autocomplete: 'off', required: true });
  const icone = creerSelecteurIcone({ valeur: aliment?.icone ?? '', libelle: "Icône de l'aliment" });
  const source = el('input', { class: 'saisie', type: 'text', value: aliment?.source ?? '', autocomplete: 'off' });
  const reference = el('input', { class: 'saisie', type: 'text', value: aliment?.reference_externe ?? '', autocomplete: 'off' });
  const rendement = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: formaterNombre(aliment?.rendement_cuisson) });
  const base = el('input', { type: 'checkbox', checked: Boolean(aliment?.est_base_courante) });
  const grammage = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'Ex. 10', 'aria-label': 'Grammage par défaut, en grammes', value: formaterNombre(aliment?.grammage_base_defaut) });
  const zoneGrammage = el('label', { class: 'champ' }, el('span', {}, 'Grammage par défaut (g) — facultatif'), grammage);
  const majBase = () => { zoneGrammage.hidden = !base.checked; };
  base.addEventListener('change', majBase);
  majBase();
  const manuel = el('input', { type: 'checkbox', checked: Boolean(aliment?.est_non_evalue_manuel) });

  const champs = {};
  const lignesCuit = {};
  for (const g of GRANDEURS_ALIMENT) {
    const saisie = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': libelleChamp(g), value: formaterNombre(aliment?.[g]) });
    const effacer = el('button', {
      class: 'bouton bouton--icone bouton--discret', type: 'button', 'aria-label': `Effacer ${LIBELLES_GRANDEURS[g]} (non renseigné)`,
      onclick: () => { saisie.value = ''; majApercu(); },
    }, '✕');
    const cuit = el('small', { class: 'texte-secondaire' });
    lignesCuit[g] = cuit;
    champs[g] = saisie;
    saisie.addEventListener('input', majApercu);
    champs[g].noeud = el('div', { class: 'champ' },
      el('span', {}, libelleChamp(g)),
      el('div', { class: 'ligne' }, el('div', { class: 'grandit' }, saisie), effacer),
      cuit);
  }

  // ---------------------------------------------------------------- lecture et aperçu
  function lireFormulaire() {
    const valeurs = {};
    for (const g of GRANDEURS_ALIMENT) {
      const v = lireNombre(champs[g].value);
      if (Number.isNaN(v) || (v !== null && v < 0)) return { erreur: `${LIBELLES_GRANDEURS[g]} : saisissez un nombre positif ou laissez vide.` };
      if (g === 'index_glycemique' && v !== null && (!Number.isInteger(v) || v > 150)) return { erreur: 'Index glycémique : entier de 0 à 150, ou laissez vide.' };
      valeurs[g] = v;
    }
    let r = null;
    if (etat.est_cuisinable) {
      r = lireNombre(rendement.value);
      if (Number.isNaN(r) || (r !== null && r <= 0)) return { erreur: 'Le rendement de cuisson doit être un nombre strictement positif, ou rester vide.' };
    }
    return { valeurs, rendement: r };
  }

  const zoneStatut = el('div', { class: 'pile', 'aria-live': 'polite' });
  function majApercu() {
    const lu = lireFormulaire();
    const valeurs = lu.erreur ? {} : lu.valeurs;
    const courant = { est_cuisinable: Boolean(etat.est_cuisinable), rendement_cuisson: lu.rendement ?? null, est_non_evalue_manuel: manuel.checked, ...valeurs };
    const evalue = statutAliment(courant) === 'EVALUE';
    const manquants = grandeursManquantes(courant).map((g) => LIBELLES_MANQUANTS[g].toLowerCase());
    remplacer(zoneStatut,
      el('div', { class: 'ligne', style: 'flex-wrap: wrap' },
        el('span', { class: evalue ? 'badge' : 'badge badge--ambre' }, evalue ? 'Évalué' : 'Non évalué'),
        etat.est_archive && el('span', { class: 'badge' }, 'Archivé')),
      manquants.length > 0 && el('p', { class: 'texte-secondaire' }, `Manquent : ${manquants.join(', ')}.`),
      manuel.checked && manquants.length === 0 && el('p', { class: 'texte-secondaire' }, 'Marqué non évalué manuellement.'));
    // Valeurs aux 100 g cuit calculées (valeur crue ÷ rendement), lecture seule.
    for (const g of GRANDEURS_ALIMENT) {
      const v = valeurs[g];
      lignesCuit[g].textContent = g !== 'index_glycemique' && etat.est_cuisinable && lu.rendement && v !== null && v !== undefined
        ? `Cuit : ${formaterValeur(g, v / lu.rendement)} ${UNITES_GRANDEURS[g]}`
        : '';
    }
  }
  manuel.addEventListener('change', majApercu);
  rendement.addEventListener('input', majApercu);

  // ---------------------------------------------------------------- cuisson (RG-ETAT-01, RG-ETAT-05)
  const zoneCuisson = el('div', { class: 'pile' });
  const zoneRendement = el('div', { class: 'pile' });
  function dessinerCuisson() {
    const verrou = !creation && (etat.utilisations.prises > 0 || etat.utilisations.recettes > 0);
    const choix = (valeur, libelle) => el('button', {
      type: 'button', 'aria-pressed': String(etat.est_cuisinable === valeur),
      onclick: () => {
        if (verrou) {
          const parties = [];
          if (etat.utilisations.prises > 0) parties.push(`${etat.utilisations.prises} prise(s) alimentaire(s)`);
          if (etat.utilisations.recettes > 0) parties.push(`${etat.utilisations.recettes} recette(s)`);
          remplacer(zoneErreur, bandeauErreur(`Cet aliment est utilisé dans ${parties.join(' et ')}. Pour ne plus l'utiliser, archivez-le.`));
          return;
        }
        etat.est_cuisinable = valeur;
        dessinerCuisson();
        majApercu();
      },
    }, libelle);
    remplacer(zoneCuisson,
      el('div', { class: 'champ' },
        el('span', {}, verrou ? 'Cuisson 🔒' : 'Cuisson'),
        el('div', { class: 'segmente', role: 'group', 'aria-label': 'Cuisson de l\'aliment' }, choix(true, 'Se cuisine'), choix(false, 'État unique'))));
    remplacer(zoneRendement, etat.est_cuisinable
      ? [el('label', { class: 'champ' },
        el('span', {}, 'Rendement de cuisson'), rendement,
        el('small', { class: 'texte-secondaire' }, 'Poids cuit = poids cru × rendement (ex. riz 2,3 ; lentilles 2,6 ; viande 0,8).')),
      calculRendement()]
      : null);
    titreValeurs.textContent = etat.est_cuisinable ? 'Valeurs aux 100 g (cru)' : 'Valeurs aux 100 g';
  }

  function calculRendement() {
    const cru = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Poids cru en grammes' });
    const cuit = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Poids cuit en grammes' });
    const calculer = () => {
      const a = lireNombre(cru.value);
      const b = lireNombre(cuit.value);
      if (a > 0 && b > 0) { rendement.value = formaterNombre(Math.round((b / a) * 1000) / 1000); majApercu(); }
    };
    cru.addEventListener('input', calculer);
    cuit.addEventListener('input', calculer);
    return el('details', {},
      el('summary', { style: 'cursor: pointer; min-height: 44px; display: flex; align-items: center; color: var(--couleur-principale)' }, 'Calculer à partir d\'une pesée'),
      el('div', { class: 'grille-valeurs' },
        el('label', { class: 'champ' }, el('span', {}, 'Poids cru pesé (g)'), cru),
        el('label', { class: 'champ' }, el('span', {}, 'Poids cuit pesé (g)'), cuit)));
  }
  const titreValeurs = el('h2', {}, 'Valeurs aux 100 g');

  // ---------------------------------------------------------------- enregistrement
  const boutonEnregistrer = el('button', { class: 'bouton bouton--principal bouton--large', type: 'button' }, creation ? 'Créer l\'aliment' : 'Enregistrer');
  boutonEnregistrer.addEventListener('click', async () => {
    remplacer(zoneErreur);
    if (!nom.value.trim()) return remplacer(zoneErreur, bandeauErreur('Saisissez le nom de l\'aliment.'));
    if (etat.est_cuisinable === null) return remplacer(zoneErreur, bandeauErreur('Indiquez si l\'aliment se cuisine ou s\'il est à état unique.'));
    const lu = lireFormulaire();
    if (lu.erreur) return remplacer(zoneErreur, bandeauErreur(lu.erreur));
    let grammageBase = null;
    if (base.checked) {
      grammageBase = lireNombre(grammage.value);
      if (Number.isNaN(grammageBase) || (grammageBase !== null && grammageBase <= 0)) {
        return remplacer(zoneErreur, bandeauErreur('Le grammage doit être un nombre strictement positif (en g), ou rester vide.'));
      }
    }
    const champsAliment = {
      est_base_courante: base.checked,
      grammage_base_defaut: grammageBase,
      nom: nom.value.trim(),
      icone: icone.value.trim() || null,
      est_cuisinable: etat.est_cuisinable,
      rendement_cuisson: etat.est_cuisinable ? lu.rendement : null,
      est_non_evalue_manuel: manuel.checked,
      source: source.value.trim() || null,
      reference_externe: reference.value.trim() || null,
      ...lu.valeurs,
    };
    boutonEnregistrer.disabled = true;
    boutonEnregistrer.setAttribute('aria-busy', 'true');
    try {
      const resultat = creation
        ? await creerAliment(mandantId, champsAliment)
        : await modifierAliment(mandantId, aliment.id, champsAliment);
      fermer();
      notifier(creation ? `« ${resultat.nom} » créé.` : `« ${resultat.nom} » enregistré.`);
      surChange?.(resultat);
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
      boutonEnregistrer.disabled = false;
      boutonEnregistrer.removeAttribute('aria-busy');
    }
  });

  // ---------------------------------------------------------------- archivage / suppression (docs/03 §4.6)
  async function archiverOuRestaurer(archive) {
    try {
      const resultat = await archiverAliment(mandantId, aliment.id, archive);
      fermer();
      notifier(archive ? `« ${aliment.nom} » est archivé : il ne sera plus proposé.` : `« ${aliment.nom} » est de nouveau disponible.`);
      surChange?.(resultat);
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
    }
  }

  async function supprimer() {
    remplacer(zoneErreur);
    const { prises, recettes } = etat.utilisations;
    const utilise = prises > 0 || recettes > 0;
    if (!utilise) {
      if (!(await confirmer({ message: `Supprimer définitivement « ${aliment.nom} » ?`, libelleOui: 'Supprimer', danger: true }))) return;
    } else {
      const parties = [];
      if (prises > 0) parties.push(`${prises} prise${prises > 1 ? 's' : ''} alimentaire${prises > 1 ? 's' : ''}`);
      if (recettes > 0) parties.push(`${recettes} recette${recettes > 1 ? 's' : ''}`);
      const choix = await choisirModeSuppression(`Cet aliment est utilisé dans ${parties.join(' et ')}.`);
      if (choix === 'ARCHIVER') return archiverOuRestaurer(true);
      if (choix !== 'SUPPRIMER') return;
      if (!(await confirmer({
        message: 'Les lignes concernées afficheront « Élément supprimé » et compteront pour 0. Cette action est définitive.',
        libelleOui: 'Supprimer définitivement', danger: true,
      }))) return;
    }
    try {
      await supprimerAliment(mandantId, aliment.id);
      fermer();
      notifier(`« ${aliment.nom} » est supprimé.`);
      surChange?.(null);
    } catch (erreur) {
      remplacer(zoneErreur, bandeauErreur(erreur.message));
    }
  }

  const actionsAliment = creation ? null : el('div', { class: 'pile' },
    etat.est_archive
      ? el('button', { class: 'bouton bouton--large', type: 'button', onclick: () => archiverOuRestaurer(false) }, 'Restaurer')
      : el('button', { class: 'bouton bouton--large', type: 'button', onclick: () => archiverOuRestaurer(true) }, 'Archiver'),
    el('button', { class: 'bouton bouton--danger bouton--large', type: 'button', onclick: supprimer }, 'Supprimer'));

  // ---------------------------------------------------------------- assemblage
  remplacer(feuille,
    el('div', { class: 'ligne ligne--espacee' },
      el('h2', {}, creation ? 'Créer un aliment' : 'Fiche aliment'),
      el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕')),
    zoneErreur,
    el('div', { class: 'ligne' },
      el('label', { class: 'champ grandit' }, el('span', {}, 'Nom'), nom),
      el('div', { class: 'champ' }, el('span', {}, 'Icône'), icone.noeud)),
    zoneStatut,
    el('label', { class: 'ligne' }, manuel, el('span', {}, 'Marquer comme non évalué (estimation à vérifier)')),
    zoneCuisson,
    zoneRendement,
    titreValeurs,
    el('div', { class: 'grille-valeurs' }, GRANDEURS_ALIMENT.map((g) => champs[g].noeud)),
    el('details', {},
      el('summary', { style: 'cursor: pointer; min-height: 44px; display: flex; align-items: center; color: var(--couleur-principale)' }, 'Source et référence (informatif)'),
      el('div', { class: 'pile' },
        el('label', { class: 'champ' }, el('span', {}, 'Source'), source),
        el('label', { class: 'champ' }, el('span', {}, 'Référence externe (code-barres, code Ciqual…)'), reference))),
    el('label', { class: 'ligne' }, base, el('span', {}, 'Base courante (accès rapide « Bases » de la saisie)')),
    zoneGrammage,
    actionsAliment,
    barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), boutonEnregistrer));

  dessinerCuisson();
  majApercu();

  if (!creation) {
    compterUtilisations(mandantId, aliment.id).then((u) => {
      etat.utilisations = u;
      dessinerCuisson();
    }).catch(() => {
      // Sans le décompte, le verrou ne s'affiche pas ; la base refuse de toute façon un changement interdit.
    });
  }
  nom.focus();
}

/** Dialogue de suppression d'un aliment référencé : Archiver (recommandé) / Supprimer définitivement / Annuler. */
function choisirModeSuppression(message) {
  return new Promise((resoudre) => {
    let reponse = 'ANNULER';
    const { feuille, fermer } = ouvrirFeuille({ titre: 'Supprimer un aliment utilisé', surFermeture: () => resoudre(reponse) });
    const choisir = (valeur) => () => { reponse = valeur; fermer(); };
    remplacer(feuille,
      el('p', {}, message),
      el('div', { class: 'pile' },
        el('button', { class: 'bouton bouton--principal bouton--large', type: 'button', onclick: choisir('ARCHIVER') }, 'Archiver'),
        el('p', { class: 'texte-secondaire' }, 'Il ne sera plus proposé, l\'historique reste intact.'),
        el('button', { class: 'bouton bouton--danger bouton--large', type: 'button', onclick: choisir('SUPPRIMER') }, 'Supprimer définitivement'),
        el('p', { class: 'texte-secondaire' }, 'Les lignes concernées afficheront « Élément supprimé » et compteront pour 0.'),
        el('button', { class: 'bouton bouton--large', type: 'button', onclick: fermer }, 'Annuler')));
  });
}
