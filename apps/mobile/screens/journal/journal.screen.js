// E-03 — Journal (docs/03 §5.3, F-JRN-01 à 03) : liste du jour, détail dépliable, détail complet
// d'une ligne (dépliable aussi), glissement vers la gauche = Modifier (ouvre l'écran d'édition), vers la droite = Copier ;
// glissement plus long vers la gauche = Supprimer ; l'action est déclenchée en fin de geste et la carte revient seule
// en place (RG-LST-03). Une suppression faite depuis l'écran d'édition est annulable ici au retour (contexte.priseSupprimee).
import { el, remplacer } from '../../dom.js';
import {
  bandeauErreur, chargement, indicateurIncompletude, blocValeurs, navigationDate, confirmer, notifier,
} from '../../ui.js';
import { naviguer } from '../../navigation.js';
import { ligneGlissante } from '../../glisser.js';
import { ouvrirComplementAliment } from '../saisie-prise-alimentaire/formulaire-aliment.js';
import { ouvrirFicheRecette } from '../referentiel/fiche-recette.js';
import { listerPrisesDuJour, supprimerPrise, enregistrerPrise } from '../../../../shared/services/prise-alimentaire.service.js';
import {
  agregerElements, agregerAgregats, contributionElement, formaterValeur, libellePortion,
} from '../../../../shared/utils/calcul-nutritionnel.js';
import { heureLocale } from '../../../../shared/utils/fenetre-temporelle.js';
import { statutAliment } from '../../../../shared/utils/statut-aliment.js';
import { nomElement, resumeElements } from '../../../../shared/utils/suggestions.js';

export { nomElement };

function libelleEtat(e) {
  if (e.etat_aliment === 'CRU') return 'Cru';
  if (e.etat_aliment === 'CUIT') return 'Cuit';
  return null;
}

// Notification de 4 s avec une action (« Annuler » après suppression, docs/03 §5.3).
let minuterieAction = null;
function notifierAvecAction(message, libelleAction, action) {
  document.querySelector('.notification')?.remove();
  clearTimeout(minuterieAction);
  const retirer = () => { clearTimeout(minuterieAction); notification.remove(); };
  const notification = el('div', { class: 'notification notification--action', role: 'status' },
    el('span', {}, message),
    el('button', { class: 'bouton', type: 'button', onclick: () => { retirer(); action(); } }, libelleAction));
  document.body.append(notification);
  minuterieAction = setTimeout(retirer, 4000);
}

export function afficher(conteneur, contexte) {
  let actif = true;
  const zoneListe = el('div', { class: 'pile' });
  const zoneTotal = el('div');

  // ---------------------------------------------------------------- détail complet d'une ligne (F-JRN-02)
  // Affiché sous la ligne, au tap, comme le détail de la prise (docs/03 §5.3).
  function detailLigne(e) {
    const c = contributionElement(e);
    const a = e.aliment;
    const nonEvalue = e.type_element === 'ALIMENT' && !e.est_element_supprime && a && statutAliment(a) === 'NON_EVALUE';
    return el('div', { class: 'detail-ligne pile' },
      nonEvalue && el('span', { class: 'badge badge--ambre' }, 'Non évalué'),
      blocValeurs(c.valeurs, e.type_element === 'ALIMENT' && a ? { indexGlycemique: a.index_glycemique } : {}),
      indicateurIncompletude(c.causes),
      e.type_element === 'RECETTE' && !e.est_element_supprime && e.recette && el('button', {
        class: 'bouton', type: 'button', 'aria-label': `Voir la recette ${e.recette.nom}`,
        onclick: () => ouvrirFicheRecette({ mandantId: contexte.mandant.id, recette: e.recette, surChange: () => { if (actif) charger(); } }),
      }, 'Voir la recette'),
      nonEvalue && el('button', {
        class: 'bouton', type: 'button',
        onclick: () => ouvrirComplementAliment({ mandantId: contexte.mandant.id, aliment: a, surModifie: () => { if (actif) charger(); } }),
      }, "Compléter l'aliment"));
  }

  // ---------------------------------------------------------------- suppression annulable
  async function supprimer(prise) {
    const heure = heureLocale(new Date(prise.horodatage_prise));
    if (!(await confirmer({ message: `Supprimer la prise alimentaire de ${heure} (${prise.type_prise_alimentaire?.libelle}) ?`, libelleOui: 'Supprimer', danger: true }))) return;
    try {
      await supprimerPrise(contexte.mandant.id, prise.id);
    } catch (erreur) {
      notifier(erreur.message);
      return;
    }
    if (actif) charger();
    // Annulation possible seulement si la prise peut être recréée à l'identique ; sinon (ligne
    // « Élément supprimé »), pas d'annulation plutôt qu'une restauration infidèle.
    if (prise.elements.some((e) => e.est_element_supprime)) {
      notifier('Prise alimentaire supprimée');
      return;
    }
    notifierAvecAction('Prise alimentaire supprimée', 'Annuler', () => restaurer(prise));
  }

  async function restaurer(prise) {
    try {
      const id = await enregistrerPrise(contexte.mandant.id, {
        id: null,
        type_prise_alimentaire_id: prise.type_prise_alimentaire_id,
        horodatage_prise: prise.horodatage_prise,
        date_locale: prise.date_locale,
      }, prise.elements);
      contexte.priseMiseEnEvidence = id;
      notifier('Prise alimentaire rétablie');
      if (actif) charger();
    } catch {
      notifier('La prise alimentaire n\'a pas pu être rétablie. Vérifiez votre connexion puis réessayez en la saisissant à nouveau.');
    }
  }

  // ---------------------------------------------------------------- copie dans le presse-papiers
  /** Format compact « élément1(qté1); élément2(qté2); … » */
  const formatCompact = (prise) => prise.elements.map((e) => `${nomElement(e)}(${libellePortion(e)})`).join('; ');

  async function copier(prise) {
    const texte = formatCompact(prise);
    try {
      await navigator.clipboard.writeText(texte);
    } catch {
      // Contexte sans accès au presse-papiers asynchrone : repli par sélection d'un champ temporaire.
      const zone = el('textarea', { style: 'position:fixed;opacity:0', 'aria-hidden': 'true' });
      zone.value = texte;
      document.body.append(zone);
      zone.select();
      const ok = document.execCommand?.('copy');
      zone.remove();
      if (!ok) { notifier("La copie n'a pas pu être faite."); return; }
    }
    notifier('Prise alimentaire copiée.');
  }

  // ---------------------------------------------------------------- carte de prise (F-JRN-01)
  const carteDePrise = (prise) => {
    const agregat = agregerElements(prise.elements);
    const detail = el('div', { hidden: true },
      prise.elements.map((e) => {
        const c = contributionElement(e);
        const panneau = el('div', { hidden: true }, detailLigne(e));
        const ligne = el('button', {
          class: 'ligne-detail cliquable', type: 'button', 'aria-label': `Détail de ${nomElement(e)}`, 'aria-expanded': 'false',
          onclick: () => {
            panneau.hidden = !panneau.hidden;
            ligne.setAttribute('aria-expanded', String(!panneau.hidden));
          },
        },
        el('div', { class: 'grandit' },
          el('span', { class: e.est_element_supprime ? 'element-supprime' : '' }, nomElement(e)),
          ' ', libelleEtat(e) && el('span', { class: 'badge' }, libelleEtat(e)),
          ' ', el('span', { class: 'texte-secondaire' }, libellePortion(e)),
          e.note_libre && el('div', { class: 'texte-secondaire' }, e.note_libre)),
        el('span', {}, `${formaterValeur('energie_kcal', c.valeurs.energie_kcal)} kcal `, indicateurIncompletude(c.causes)));
        return el('div', {}, ligne, panneau);
      }),
      el('div', { class: 'valeurs-prise' }, blocValeurs(agregat.valeurs)));
    const ouvrir = el('div', {
      class: 'entete-prise', role: 'button', tabindex: '0', 'aria-expanded': 'false',
      onclick: () => basculer(), onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); basculer(); } },
    },
    el('strong', {}, heureLocale(new Date(prise.horodatage_prise))),
    el('span', { class: 'grandit' }, `${prise.type_prise_alimentaire?.icone ?? ''} ${prise.type_prise_alimentaire?.libelle ?? ''}`),
    el('span', {}, `${formaterValeur('energie_kcal', agregat.valeurs.energie_kcal)} kcal`),
    indicateurIncompletude(agregat.causes));
    // Les actions sont révélées par un glissement vers la gauche (docs/03 §5.3).
    const ligneResume = el('div', { class: 'ligne-resume' }, el('p', { class: 'resume grandit' }, resumeElements(prise.elements)));
    function basculer() {
      detail.hidden = !detail.hidden;
      ligneResume.hidden = !detail.hidden;
      ouvrir.setAttribute('aria-expanded', String(!detail.hidden));
    }
    const carte = el('article', { class: 'carte carte-prise' }, ouvrir, ligneResume, detail);
    if (contexte.priseMiseEnEvidence === prise.id) {
      carte.style.outline = '3px solid var(--couleur-principale)';
      setTimeout(() => { carte.style.outline = ''; }, 2500);
      contexte.priseMiseEnEvidence = null;
    }
    return ligneGlissante({
      contenu: carte, classe: 'glisser--carte',
      declencher: true,
      actions: [
        { libelle: 'Modifier', ariaLabel: 'Modifier la prise alimentaire', onclick: () => naviguer(`saisie-prise-alimentaire/${prise.id}`) },
        // Glissement plus long : Supprimer (dialogue de confirmation, puis annulation possible 4 s).
        { libelle: 'Supprimer', ariaLabel: 'Supprimer la prise alimentaire', danger: true, onclick: () => supprimer(prise) },
      ],
      gauche: [
        { libelle: 'Copier', ariaLabel: 'Copier la prise alimentaire dans le presse-papiers', onclick: () => copier(prise) },
      ],
    });
  };

  async function charger() {
    remplacer(zoneListe, chargement());
    remplacer(zoneTotal);
    try {
      const prises = await listerPrisesDuJour(contexte.mandant.id, contexte.dateSelectionnee);
      if (!actif) return;
      const total = agregerAgregats(prises.map((p) => agregerElements(p.elements)));
      remplacer(zoneTotal, el('div', { class: 'ligne-total' },
        el('span', { class: 'total-jour' }, `${formaterValeur('energie_kcal', total.valeurs.energie_kcal)} kcal`),
        prises.length > 0 && indicateurIncompletude(total.causes)));
      remplacer(zoneListe, prises.length === 0
        ? el('div', { class: 'carte pile' },
          el('p', {}, 'Aucune prise alimentaire ce jour'),
          el('button', { class: 'bouton bouton--principal', type: 'button', onclick: () => naviguer('saisie-prise-alimentaire') }, 'Ajouter une prise alimentaire'))
        : prises.map(carteDePrise));
    } catch (erreur) {
      if (actif) remplacer(zoneListe, bandeauErreur(erreur.message, charger));
    }
  }

  if (contexte.priseSupprimee) {
    const supprimee = contexte.priseSupprimee;
    contexte.priseSupprimee = null;
    // Annulation possible seulement si la prise peut être recréée à l'identique (pas de ligne « Élément supprimé »).
    if (supprimee.elements.some((e) => e.est_element_supprime)) notifier('Prise alimentaire supprimée');
    else notifierAvecAction('Prise alimentaire supprimée', 'Annuler', () => restaurer(supprimee));
  }
  remplacer(conteneur, navigationDate(contexte, () => afficher(conteneur, contexte)), zoneTotal, zoneListe);
  charger();
  return () => { actif = false; };
}
