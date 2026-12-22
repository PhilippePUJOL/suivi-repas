// Écran d'item (docs/03 §4.15 et §5.4.2, RG-LST-01) : seul lieu d'édition d'un élément de prise alimentaire.
// Utilisé par la saisie (E-04). Écran plein, valeurs de la portion rattachées en bas, barre d'action fixe.
// L'écran appelant décide de ce qu'implique la validation.
import { el, remplacer } from '../../dom.js';
import { barreActions, bandeauErreur, choisir, indicateurIncompletude, blocValeurs, ouvrirFeuille } from '../../ui.js';
import { selecteurPortion } from './selecteur-portion.js';
import { rail } from '../../ui-rail.js';
import { listerHistoriquePortions } from '../../../../shared/services/prise-alimentaire.service.js';
import { contributionElement, formaterNombre, formaterValeur, lireNombre, libellePortion } from '../../../../shared/utils/calcul-nutritionnel.js';
import { modesDisponibles, modeInitial, motifPortionInvalide, portionInitiale, modePortionUi, nombrePartsElement, partsDepuisPortion, portionVide, poidsTotalElement } from '../../../../shared/utils/portion.js';
import { badgeElement, NATURES } from '../../../../shared/utils/recherche-elements.js';
import { formatsDefinis } from '../../../../shared/utils/formats-aliment.js';
import { statutAliment } from '../../../../shared/utils/statut-aliment.js';
import { nomElement, suggererPortions } from '../../../../shared/utils/suggestions.js';

/** Ligne dont la portion est invalide : comptée pour 0 dans les aperçus. */
export function calculable(ligne) {
  if (ligne.est_element_supprime || !motifPortionInvalide(ligne)) return ligne;
  return ligne.type_element === 'ALIMENT'
    ? { ...ligne, portion_grammes: 0 }
    : { ...ligne, mode_portion: 'POURCENTAGE', portion_pourcentage: 0, portion_grammes: null, portion_numerateur: null, portion_denominateur: null };
}

/** Badge de la ligne : « Non évalué » (aliment), « Partiellement évalué » (recette, plat préparé). */
export function badgeLigne(ligne) {
  if (ligne.est_element_supprime) return null;
  const objet = ligne.aliment ?? ligne.recette ?? ligne.plat_prepare;
  const texte = badgeElement(ligne.type_element, objet);
  return texte ? el('span', { class: 'badge badge--ambre' }, texte) : null;
}

const cachePortions = new Map();
/** Portions suggérées pour un élément (RG-SUG-03) ; en cas de panne, le grammage par défaut seul. */
export function portionsElement(mandantId, typeElement, objet, exclureId = null) {
  const modes = modesDisponibles(typeElement, typeElement === 'RECETTE' ? objet.poids_total_net_g : objet.poids_total_g, objet.nombre_parts);
  const grammageDefaut = typeElement === 'ALIMENT' && objet.est_base_courante ? objet.grammage_base_defaut : null;
  const cle = `${mandantId}:${typeElement}:${objet.id}:${modes.join('')}:${exclureId ?? ''}`;
  if (!cachePortions.has(cle)) {
    cachePortions.set(cle, listerHistoriquePortions(mandantId, typeElement, objet.id, { exclureId })
      .then((occurrences) => suggererPortions(occurrences, { modes, grammageDefaut }))
      .catch(() => { cachePortions.delete(cle); return suggererPortions([], { modes, grammageDefaut }); }));
  }
  return cachePortions.get(cle);
}

export function pucesPortions(portions, surChoix) {
  if (portions.length === 0) return null;
  return el('div', { class: 'puces', role: 'group', 'aria-label': 'Portions suggérées' },
    portions.map((p) => el('button', {
      class: 'puce', type: 'button', 'aria-label': `Portion ${libellePortion(p)}`,
      onmousedown: (e) => e.preventDefault(), // garde le focus sur le champ de portion pendant le tap
      onclick: () => surChoix(p),
    }, libellePortion(p))));
}

/**
 * Ouvre l'écran d'item.
 * @param {object} o
 * @param {string} o.mandantId
 * @param {object} o.ligne           élément à modifier (copié, jamais muté)
 * @param {boolean} [o.estNouvelle]  true : bouton « Ajouter » et pas de « Retirer »
 * @param {string} [o.libelleValider] libellé du bouton de validation (défaut : Ajouter / Mettre à jour)
 * @param {string|null} [o.idPriseExclue] prise exclue des portions suggérées
 * @param {(ligne:object)=>void|Promise<void>} o.surValider  appelé avec la ligne validée ; l'écran se ferme ensuite
 * @param {()=>void|Promise<void>} [o.surRetirer]  « Retirer de la prise » (menu ⋮ de l'en-tête ; absent : menu non affiché)
 * @param {(aliment:object)=>void} [o.surCompleter] « Compléter l'aliment »
 * @param {(ligne:object, rouvrir:(ligne:object)=>void)=>void} [o.surModifierReferentiel] « Modifier dans le référentiel » (menu ⋮) :
 *   l'appelant ouvre la fiche de l'élément ; une fois la fiche enregistrée, il appelle `rouvrir` avec la ligne à jour
 *   et l'écran se rouvre avec les saisies en cours (portion, état, note).
 * @param {(ligne:object, rouvrir:(ligne:object)=>void)=>void} [o.surCopier] « Copier » (menu ⋮, RG-CPY-04) : l'appelant lance la copie de
 *   l'élément ; une fois la copie enregistrée, il appelle `rouvrir` avec la ligne pointant vers la copie (saisies en cours conservées).
 */
export function ouvrirEcranItem(options) {
  const { mandantId, ligne: ligneSource, estNouvelle = false, libelleValider, idPriseExclue = null, surValider, surRetirer, surCompleter, surModifierReferentiel, surCopier } = options;
  const ligne = { ...ligneSource };
  const a = ligne.aliment;
  const { feuille, fermer, annuler } = ouvrirFeuille({ titre: nomElement(ligne), pleine: true });
  feuille.classList.add('ecran-item');
  const zoneErreur = el('div', { 'aria-live': 'polite' });
  const apercu = el('div');
  const resume = el('div', { class: 'valeurs-portion', 'aria-live': 'polite' });
  const objet = a ?? ligne.recette ?? ligne.plat_prepare;
  const majApercu = () => {
    const c = contributionElement(calculable(ligne));
    const v = c.valeurs;
    remplacer(apercu, blocValeurs(v, a ? { indexGlycemique: a.index_glycemique } : {}), indicateurIncompletude(c.causes));
    remplacer(resume,
      el('strong', {}, `Portion : ${formaterValeur('energie_kcal', v.energie_kcal)} kcal`),
      el('span', { class: 'texte-secondaire' },
        `P ${formaterValeur('proteines_g', v.proteines_g)} · G ${formaterValeur('glucides_g', v.glucides_g)} · L ${formaterValeur('lipides_g', v.lipides_g)}`),
      indicateurIncompletude(c.causes));
  };
  const elements = [el('div', { class: 'ligne ligne--espacee' },
    el('h2', { class: 'titre-item' }, ligne.type_element !== 'ALIMENT' && el('span', { 'aria-label': NATURES[ligne.type_element].libelle }, `${NATURES[ligne.type_element].icone} `), nomElement(ligne), ' ', badgeLigne(ligne)),
    el('span', { class: 'ligne' },
      (surModifierReferentiel || surCopier || (!estNouvelle && surRetirer)) && el('button', {
        class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Actions sur l\'élément', 'aria-haspopup': 'dialog',
        onclick: async () => {
          const options_ = [];
          if (surModifierReferentiel && !ligne.est_element_supprime) options_.push({ libelle: 'Modifier dans le référentiel', valeur: 'referentiel' });
          if (surCopier && !ligne.est_element_supprime) options_.push({ libelle: 'Copier', valeur: 'copier' });
          if (!estNouvelle && surRetirer) options_.push({ libelle: 'Retirer de la prise', valeur: 'retirer', danger: true });
          const choix = await choisir({ titre: 'Actions', message: `${nomElement(ligne)}`, options: options_ });
          if (choix === 'referentiel') {
            ligne.note_libre = note.value.trim() || null; // les saisies en cours sont conservées à la réouverture
            surModifierReferentiel(ligne, (nouvelle) => { fermer(); ouvrirEcranItem({ ...options, ligne: nouvelle }); });
          } else if (choix === 'copier') {
            ligne.note_libre = note.value.trim() || null;
            surCopier(ligne, (nouvelle) => { fermer(); ouvrirEcranItem({ ...options, ligne: nouvelle }); });
          } else if (choix === 'retirer') {
            try { await surRetirer(); fermer(); } catch (erreur) { remplacer(zoneErreur, bandeauErreur(erreur.message)); }
          }
        },
      }, '⋮'),
      el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕')))];
  if (a && surCompleter && statutAliment(a) === 'NON_EVALUE') {
    elements.push(el('button', { class: 'bouton', type: 'button', onclick: () => { fermer(); surCompleter(a); } }, 'Compléter l\'aliment'));
  }
  let portion = null;
  let etatCuisson = null; // { puces, aide } : état à la pesée d'un aliment cuisinable, placé sur la ligne du champ de portion
  if (ligne.type_element === 'ALIMENT' && a) {
    if (a.est_cuisinable) {
      const puces = el('div', { class: 'segmente segmente--plein', role: 'group', 'aria-label': 'État à la pesée' });
      const aide = el('div');
      const dessinerPuces = () => {
        remplacer(puces, ['CRU', 'CUIT'].map((v) => el('button', {
          type: 'button', 'aria-pressed': String(ligne.etat_aliment === v),
          onclick: () => { ligne.etat_aliment = v; dessinerPuces(); majApercu(); },
        }, v === 'CRU' ? 'Cru' : 'Cuit')));
        remplacer(aide, ligne.etat_aliment === 'CUIT' && a.rendement_cuisson == null
          ? el('p', { class: 'avertissement' }, 'Rendement de cuisson non renseigné : cette ligne compte pour 0.')
          : '');
      };
      dessinerPuces();
      etatCuisson = { puces, aide };
    }
    portion = el('input', {
      class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: formaterNombre(ligne.portion_grammes),
      oninput: () => { const v = lireNombre(portion.value); ligne.portion_grammes = Number.isFinite(v) && v > 0 ? v : null; majApercu(); },
    });
    portion.setAttribute('aria-label', 'Portion en grammes');
    // Portions suggérées : composant Rail (docs/03 §4.14), pleine largeur sous le champ, masqué sans suggestion.
    const railPortions = rail({ libelle: 'Portions suggérées' });
    railPortions.classList.add('rail--portions');
    railPortions.hidden = true;
    // Une seule ligne : état à la pesée (si cuisinable) à gauche, champ des grammes à droite ; puis le Rail des suggestions.
    elements.push(el('div', { class: 'selecteur-portion__ligne' }, etatCuisson?.puces, el('label', { class: 'ligne portion-g' }, portion, el('span', {}, 'g'))), etatCuisson?.aide, railPortions);
    // Rail : puces de format de l'aliment (RG-SUG-04), filet, puis portions suggérées (RG-SUG-03). Les formats
    // forment un groupe à part : ils ne consomment aucun des 5 emplacements de suggestion.
    const remplirPortion = (grammes) => { portion.value = formaterNombre(grammes); portion.dispatchEvent(new Event('input')); };
    const puceRail = (libelle, aria, grammes, classe = '') => el('button', {
      class: `puce${classe}`, type: 'button', 'aria-label': aria,
      onmousedown: (e) => e.preventDefault(), // garde le focus (et le clavier) sur le champ de portion
      onclick: () => remplirPortion(grammes),
    }, libelle);
    const puceFormat = (f) => {
      const puce = puceRail('', `Format ${f.taille}, ${formaterNombre(f.poids)} g`, f.poids, ' puce--format');
      puce.append(el('strong', {}, f.taille), ` · ${formaterNombre(f.poids)} g`);
      return puce;
    };
    const dessinerRail = (portions) => {
      const definis = formatsDefinis(a);
      const formats = definis.map(puceFormat);
      // Une suggestion au même poids qu'un format n'est pas répétée : la puce de format suffit.
      const suggestions = portions.filter((p) => !definis.some((f) => Number(f.poids) === Number(p.portion_grammes))).map((p) => puceRail(libellePortion(p), `Portion ${libellePortion(p)}`, p.portion_grammes));
      railPortions.hidden = formats.length + suggestions.length === 0;
      remplacer(railPortions.puces, formats, formats.length > 0 && suggestions.length > 0 && el('span', { class: 'rail-filet', 'aria-hidden': 'true' }), suggestions);
      railPortions.actualiser();
    };
    dessinerRail([]);
    portionsElement(mandantId, 'ALIMENT', a, idPriseExclue).then(dessinerRail);
  } else if (objet && !ligne.est_element_supprime) {
    // Recette ou plat préparé : sélecteur de portion (docs/03 §4.4). Le mode initial est celui de la
    // première portion suggérée tant que l'utilisateur n'a rien saisi.
    const zonePortion = el('div', { class: 'champ' });
    const suggestions = portionsElement(mandantId, ligne.type_element, objet, idPriseExclue);
    const montrerSelecteur = () => remplacer(zonePortion,
      selecteurPortion({ ligne, suggestions, nom: objet.nom, surChangement: majApercu, compact: true }));
    montrerSelecteur();
    if (estNouvelle) {
      suggestions.then((portions) => {
        if (!portionVide(ligne)) return;
        const n = nombrePartsElement(ligne);
        // Une fraction de dénominateur N de l'historique compte comme une suggestion du mode Parts (RG-SUG-04).
        const vues = portions.map((p) => (partsDepuisPortion(p, n) !== null ? { ...p, mode_portion: 'PARTS' } : p));
        const mode = modeInitial(ligne.type_element, modesDisponibles(ligne.type_element, poidsTotalElement(ligne), n), vues);
        if (mode === modePortionUi(ligne, n)) return;
        Object.assign(ligne, portionInitiale(mode, n));
        montrerSelecteur();
        majApercu();
      });
    }
    elements.push(zonePortion);
  }
  const note = el('input', { class: 'saisie', type: 'text', value: ligne.note_libre ?? '', placeholder: 'Note libre : ex. poêlé, fait maison', 'aria-label': 'Note libre', maxlength: '200' });
  // Détail des valeurs replié : inutile pendant la saisie, le résumé du pied suffit (docs/03 §4.15).
  const detailValeurs = el('details', { class: 'detail-valeurs' }, el('summary', {}, 'Détail des valeurs de la portion'), apercu);
  // Clavier ouvert : le détail déplié est ramené dans la zone visible (au-dessus du pied fixe).
  detailValeurs.addEventListener('toggle', () => { if (detailValeurs.open) setTimeout(() => detailValeurs.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50); });
  elements.push(note, zoneErreur, detailValeurs);

  const valider = el('button', {
    class: 'bouton bouton--principal bouton--large', type: 'button',
    onclick: async () => {
      if (ligne.type_element === 'ALIMENT' && a) {
        if (a.est_cuisinable && !ligne.etat_aliment) return remplacer(zoneErreur, bandeauErreur('Choisissez l\'état à la pesée : Cru ou Cuit.'));
        if (!(ligne.portion_grammes > 0)) return remplacer(zoneErreur, bandeauErreur('Saisissez une portion en grammes.'));
      } else if (!ligne.est_element_supprime) {
        const motif = motifPortionInvalide(ligne);
        if (motif) return remplacer(zoneErreur, bandeauErreur(motif));
      }
      ligne.note_libre = note.value.trim() || null;
      valider.disabled = true;
      try {
        await surValider(ligne);
        fermer();
      } catch (erreur) {
        valider.disabled = false;
        remplacer(zoneErreur, bandeauErreur(erreur.message));
      }
    },
  }, libelleValider ?? (estNouvelle ? 'Ajouter' : 'Mettre à jour'));
  elements.push(el('div', { class: 'pied-item' }, resume,
    barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), valider)));
  remplacer(feuille, elements);
  majApercu();
  (portion ?? feuille.querySelector('.selecteur-portion input') ?? note).focus();
}
