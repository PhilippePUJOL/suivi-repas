// E-05 — Fiche aliment (docs/03 §5.5.2, F-CAT-01, RG-REF-*, RG-ETAT-*, RG-SUP-*) :
// création et édition complètes d'un aliment depuis le référentiel, en feuille plein écran.
import { el, remplacer } from '../../dom.js';
import { ouvrirFeuille, barreActions, bandeauErreur, notifier, choisir } from '../../ui.js';
import { archiverOuRestaurer, supprimerOuArchiver } from './actions-referentiel.js';
import { copierElement } from './copier.js';
import { creerSelecteurIcone } from '../../selecteur-icone.js';
import {
  creerAliment, modifierAliment, compterUtilisations,
} from '../../../../shared/services/aliment.service.js';
import { GRANDEURS_ALIMENT, LIBELLES_GRANDEURS, UNITES_GRANDEURS } from '../../../../shared/utils/grandeurs.js';
import { statutAliment, grandeursManquantes } from '../../../../shared/utils/statut-aliment.js';
import { lireNombre, formaterNombre, formaterValeur } from '../../../../shared/utils/calcul-nutritionnel.js';
import { FORMATS, motifFormatInvalide, formatsNonCroissants, AVERTISSEMENT_ORDRE_FORMATS } from '../../../../shared/utils/formats-aliment.js';

const ORDRE_SAISIE = ['energie_kcal', 'sel_g', 'lipides_g', 'acides_gras_satures_g', 'glucides_g', 'sucres_g', 'proteines_g', 'fibres_g']; // l'IG n'est plus saisi dans la fiche
const LIBELLES_MANQUANTS = { ...LIBELLES_GRANDEURS, rendement_cuisson: 'rendement de cuisson' };

function libelleChamp(g) {
  const base = g === 'sucres_g' ? 'Sucres' : g === 'acides_gras_satures_g' ? 'Saturés' : LIBELLES_GRANDEURS[g];
  const unite = UNITES_GRANDEURS[g];
  return unite ? `${base} (${unite})` : base;
}

/**
 * Ouvre la fiche d'un aliment : { mandantId, aliment (absent = création), nomInitial, modele (copie), surChange }.
 * surChange(aliment|null) est appelé après toute modification (null = aliment supprimé).
 */
export function ouvrirFicheAliment({ mandantId, aliment = null, nomInitial = '', modele = null, surChange }) {
  const creation = !aliment;
  const src = aliment ?? modele; // `modele` : brouillon d'une copie (RG-CPY-03), la fiche reste une création
  const { feuille, fermer, annuler } = ouvrirFeuille({ titre: creation ? 'Créer un aliment' : aliment.nom, pleine: true });
  const etat = {
    est_cuisinable: src ? Boolean(src.est_cuisinable) : null,
    est_archive: Boolean(aliment?.est_archive),
    utilisations: { prises: 0, recettes: 0 },
  };
  const zoneErreur = el('div', { 'aria-live': 'assertive' });

  // ---------------------------------------------------------------- champs
  const nom = el('input', { class: 'saisie', type: 'text', value: src?.nom ?? nomInitial, autocomplete: 'off', required: true });
  const icone = creerSelecteurIcone({ valeur: src?.icone ?? '', libelle: "Icône de l'aliment" });
  const source = el('input', { class: 'saisie', type: 'text', value: src?.source ?? '', autocomplete: 'off' });
  const reference = el('input', { class: 'saisie', type: 'text', value: src?.reference_externe ?? '', autocomplete: 'off' });
  const rendement = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: formaterNombre(src?.rendement_cuisson) });
  const base = el('input', { type: 'checkbox', checked: Boolean(src?.est_base_courante) });
  const grammage = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'Ex. 10', 'aria-label': 'Grammage par défaut, en grammes', value: formaterNombre(src?.grammage_base_defaut) });
  const zoneGrammage = el('label', { class: 'champ' }, el('span', {}, 'Grammage par défaut (g)'), grammage);
  const majBase = () => { zoneGrammage.hidden = !base.checked; };
  base.addEventListener('change', majBase);
  majBase();
  const manuel = el('input', { type: 'checkbox', checked: Boolean(src?.est_non_evalue_manuel) });

  // Formats XS à XL (RG-REF-08) : poids de référence facultatifs ; un ordre non croissant n'est qu'un avertissement.
  const formats = {};
  const avertFormats = el('p', { class: 'avertissement', hidden: true, 'aria-live': 'polite' }, AVERTISSEMENT_ORDRE_FORMATS);
  const majAvertFormats = () => {
    const lus = Object.fromEntries(FORMATS.map((f) => [f.champ, lireNombre(formats[f.champ].value)]));
    avertFormats.hidden = !formatsNonCroissants(lus);
  };
  for (const f of FORMATS) {
    const saisie = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': `Format ${f.taille}, poids en grammes`, value: formaterNombre(src?.[f.champ]) });
    saisie.addEventListener('input', majAvertFormats);
    formats[f.champ] = saisie;
    saisie.noeud = el('label', { class: 'champ' }, el('span', {}, `${f.taille} (g)`), saisie);
  }

  const champs = {};
  const lignesCuit = {};
  for (const g of GRANDEURS_ALIMENT) {
    const saisie = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': libelleChamp(g), value: formaterNombre(src?.[g]) });
    const cuit = el('small', { class: 'texte-secondaire' });
    lignesCuit[g] = cuit;
    champs[g] = saisie;
    saisie.addEventListener('input', majApercu);
    champs[g].noeud = el('label', { class: 'champ' }, el('span', {}, libelleChamp(g)), saisie, cuit);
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

  let majResumes = null;
  const zoneStatut = el('div', { class: 'fiche-statut', 'aria-live': 'polite' });
  function majApercu() {
    const lu = lireFormulaire();
    const valeurs = lu.erreur ? {} : lu.valeurs;
    const courant = { est_cuisinable: Boolean(etat.est_cuisinable), rendement_cuisson: lu.rendement ?? null, est_non_evalue_manuel: manuel.checked, ...valeurs };
    const evalue = statutAliment(courant) === 'EVALUE';
    const manquants = grandeursManquantes(courant).map((g) => LIBELLES_MANQUANTS[g].toLowerCase());
    remplacer(zoneStatut,
      el('span', { class: evalue ? 'badge' : 'badge badge--ambre', title: `Manquent : ${manquants.join(', ') || 'rien'}` }, evalue ? 'Évalué' : 'Non évalué'),
      manuel.checked && el('span', { class: 'fiche-manuel', role: 'img', 'aria-label': 'Marqué non évalué manuellement', title: 'Marqué non évalué manuellement' }, 'M'),
      etat.est_archive && el('span', { class: 'badge' }, 'Archivé'));
    majResumes?.();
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
      el('div', { class: 'fiche-cuisson' },
        el('div', { class: 'champ' },
          el('span', {}, verrou ? 'Cuisson 🔒' : 'Cuisson'),
          el('div', { class: 'segmente', role: 'group', 'aria-label': 'Cuisson de l\'aliment' }, choix(true, 'Se cuisine'), choix(false, 'État unique'))),
        etat.est_cuisinable && el('label', { class: 'champ fiche-cuisson__rendement' },
          el('span', {}, 'Rendement'), rendement)));
    remplacer(zoneRendement, etat.est_cuisinable
      ? [el('small', { class: 'texte-secondaire' }, 'Poids cuit = poids cru × rendement (ex. riz 2,3 ; viande 0,8).'), calculRendement()]
      : null);
    titreValeurs.textContent = etat.est_cuisinable ? 'Valeurs aux 100 g (cru)' : 'Valeurs aux 100 g';
    majResumes?.();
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
      el('summary', { class: 'fiche-lien' }, 'Calculer le rendement à partir d\'une pesée…'),
      el('div', { class: 'grille-valeurs' },
        el('label', { class: 'champ' }, el('span', {}, 'Poids cru pesé (g)'), cru),
        el('label', { class: 'champ' }, el('span', {}, 'Poids cuit pesé (g)'), cuit)));
  }
  const titreValeurs = { textContent: '' };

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
    const poidsFormats = {};
    for (const f of FORMATS) {
      const v = lireNombre(formats[f.champ].value);
      const motif = Number.isNaN(v) ? motifFormatInvalide('x') : motifFormatInvalide(v);
      if (motif) return remplacer(zoneErreur, bandeauErreur(`Format ${f.taille} : ${motif}`));
      poidsFormats[f.champ] = v;
    }
    const champsAliment = {
      ...poidsFormats,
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

  // ---------------------------------------------------------------- assemblage : quatre panneaux, onglets + points + balayage (docs/03 §5.5.2)
  const blocs = [];
  function bloc(id, titre, resume, contenu, ouvert) {
    const corps = el('div', { class: 'fiche-panneau pile', role: 'tabpanel', id: `fiche-${id}` }, contenu);
    const pastille = el('i', { class: 'fiche-onglet__pastille', hidden: true });
    const onglet = el('button', { type: 'button', role: 'tab', class: 'fiche-onglet', 'aria-controls': `fiche-${id}` }, titre, pastille);
    const point = el('b', { 'aria-hidden': 'true' });
    const b = { id, racine: corps, onglet, point, pastille, corps, resume: () => {} };
    b.regler = (o) => { b.ouvert = o; corps.hidden = !o; onglet.setAttribute('aria-selected', String(o)); onglet.tabIndex = o ? 0 : -1; point.classList.toggle('on', o); };
    b.ouvrir = () => { for (const x of blocs) x.regler(x === b); };
    onglet.addEventListener('click', b.ouvrir);
    b.regler(ouvert);
    blocs.push(b);
    return b;
  }
  const nbRenseignes = () => ORDRE_SAISIE.filter((g) => champs[g].value.trim() !== '').length;
  const blocIdentite = bloc('identite', 'Identité',
    () => `${nom.value.trim() || '—'} · ${etat.est_cuisinable === null ? 'cuisson ?' : etat.est_cuisinable ? 'se cuisine' : 'état unique'}`,
    [el('div', { class: 'fiche-identite' },
      el('label', { class: 'champ grandit' }, el('span', {}, 'Nom'), nom),
      el('div', { class: 'champ' }, el('span', {}, 'Icône'), icone.noeud)),
    zoneCuisson, zoneRendement], creation);
  const blocValeurs = bloc('valeurs', 'Valeurs',
    () => `${nbRenseignes()} / ${ORDRE_SAISIE.length}`,
    [el('div', { class: 'grille-valeurs grille-valeurs--serree' }, ORDRE_SAISIE.map((g) => champs[g].noeud))], !creation);
  const blocFormats = bloc('formats', 'Formats',
    () => FORMATS.filter((f) => formats[f.champ].value.trim() !== '').map((f) => f.taille).join(' ') || 'aucun',
    [el('div', { class: 'grille-formats' }, FORMATS.map((f) => formats[f.champ].noeud)),
    el('p', { class: 'texte-secondaire' }, 'Poids de référence : un tap les reporte dans la portion à la saisie.'),
    avertFormats], false);
  majAvertFormats();
  const blocAutres = bloc('autres', 'Autres',
    () => base.checked ? 'base courante' : (source.value.trim() ? 'source renseignée' : 'source, base courante'),
    [el('label', { class: 'ligne' }, manuel, el('span', {}, 'Marquer non évalué')),
    el('label', { class: 'champ' }, el('span', {}, 'Source'), source),
    el('label', { class: 'champ' }, el('span', {}, 'Référence externe'), reference),
    el('label', { class: 'ligne' }, base, el('span', {}, 'Base courante')),
    zoneGrammage], false);
  majResumes = () => {
    const manque = ORDRE_SAISIE.length - nbRenseignes();
    blocValeurs.pastille.hidden = manque === 0;
    blocValeurs.pastille.textContent = String(manque);
  };

  // Balayage horizontal entre panneaux (ignoré si le geste part d'un champ de saisie ou est surtout vertical).
  const zonePanneaux = el('div', { class: 'fiche-panneaux' }, blocs.map((b) => b.racine));
  let depart = null;
  zonePanneaux.addEventListener('touchstart', (e) => { depart = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
  zonePanneaux.addEventListener('touchend', (e) => {
    if (!depart) return;
    const dx = e.changedTouches[0].clientX - depart.x;
    const dy = e.changedTouches[0].clientY - depart.y;
    depart = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    const i = blocs.findIndex((x) => x.ouvert) + (dx < 0 ? 1 : -1);
    if (i >= 0 && i < blocs.length) blocs[i].ouvrir();
  }, { passive: true });
  const barreOnglets = el('div', { class: 'fiche-onglets', role: 'tablist' }, blocs.map((b) => b.onglet));
  const points = el('div', { class: 'fiche-points', 'aria-hidden': 'true' }, blocs.map((b) => b.point));

  // Touche « Suivant » du clavier : enchaîne les champs dans l'ordre de RG-REF-01, en ouvrant le bloc concerné.
  const ordre = [[nom, blocIdentite], [rendement, blocIdentite], ...ORDRE_SAISIE.map((g) => [champs[g], blocValeurs]),
    ...FORMATS.map((f) => [formats[f.champ], blocFormats]),
    [source, blocAutres], [reference, blocAutres], [grammage, blocAutres]];
  ordre.forEach(([champ], i) => {
    champ.setAttribute('enterkeyhint', i === ordre.length - 1 ? 'done' : 'next');
    champ.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      for (let j = i + 1; j < ordre.length; j += 1) {
        const [suivant, cible] = ordre[j];
        if (!suivant.isConnected || (suivant === grammage && zoneGrammage.hidden)) continue;
        if (!cible.ouvert) cible.ouvrir();
        suivant.focus();
        return;
      }
      champ.blur();
    });
    // Le champ actif est amené dans la zone visible au-dessus du clavier.
    champ.addEventListener('focus', () => setTimeout(() => champ.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300));
  });

  async function menuFiche() {
    const choix = await choisir({
      titre: aliment.nom, message: 'Que faire de cet aliment ?',
      options: [
        { libelle: 'Copier', valeur: 'copier' },
        { libelle: etat.est_archive ? 'Restaurer' : 'Archiver', valeur: 'archiver' },
        { libelle: 'Supprimer…', valeur: 'supprimer', danger: true },
      ],
    });
    if (choix === 'copier') {
      // La copie s'ouvre par-dessus cette fiche ; à son enregistrement, la liste appelante est rafraîchie (RG-CPY-05).
      await copierElement({ mandantId, type: 'ALIMENT', element: aliment, surChange: () => surChange?.(aliment) });
      return;
    }
    let fait = false;
    if (choix === 'archiver') fait = await archiverOuRestaurer('aliment', mandantId, aliment, !etat.est_archive, () => surChange?.(null));
    if (choix === 'supprimer') fait = await supprimerOuArchiver('aliment', mandantId, aliment, {
      masquer: () => fermer(), restituer: () => surChange?.(null), apres: () => surChange?.(null),
    });
    if (fait) { fermer(); surChange?.(null); }
  }

  feuille.classList.add('fiche-aliment');
  remplacer(feuille,
    el('div', { class: 'ligne ligne--espacee fiche-entete' },
      el('h2', {}, creation ? 'Créer un aliment' : aliment.nom),
      el('div', { class: 'ligne' }, zoneStatut,
        !creation && el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Plus d\'actions', onclick: menuFiche }, '⋮'),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕'))),
    zoneErreur,
    barreOnglets,
    zonePanneaux,
    points,
    el('div', { class: 'fiche-pied' },
      barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), boutonEnregistrer)));

  dessinerCuisson();
  majApercu();
  nom.addEventListener('input', () => majResumes?.());

  if (!creation) {
    compterUtilisations(mandantId, aliment.id).then((u) => {
      etat.utilisations = u;
      dessinerCuisson();
    }).catch(() => {
      // Sans le décompte, le verrou ne s'affiche pas ; la base refuse de toute façon un changement interdit.
    });
  }
  if (creation) nom.focus();
}
