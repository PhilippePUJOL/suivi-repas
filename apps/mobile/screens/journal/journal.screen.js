// E-03 — Journal (docs/03 §5.3, F-JRN-01 à 03) : liste du jour, détail dépliable, détail complet
// d'une ligne, menu ⋯ (Modifier, Dupliquer, Supprimer), suppression annulable pendant 4 s.
import { el, remplacer } from '../../dom.js';
import {
  bandeauErreur, chargement, indicateurIncompletude, blocValeurs, navigationDate, confirmer, notifier, ouvrirFeuille,
} from '../../ui.js';
import { naviguer } from '../../navigation.js';
import { ouvrirComplementAliment } from '../saisie-prise-alimentaire/formulaire-aliment.js';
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
  function ouvrirDetailLigne(e) {
    const c = contributionElement(e);
    const a = e.aliment;
    const { feuille, fermer } = ouvrirFeuille({ titre: nomElement(e) });
    const nonEvalue = e.type_element === 'ALIMENT' && !e.est_element_supprime && a && statutAliment(a) === 'NON_EVALUE';
    remplacer(feuille,
      el('div', { class: 'ligne ligne--espacee' },
        el('h2', { class: e.est_element_supprime ? 'element-supprime' : '' }, nomElement(e), ' ',
          nonEvalue && el('span', { class: 'badge badge--ambre' }, 'Non évalué')),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: fermer }, '✕')),
      el('p', { class: 'texte-secondaire' },
        [libelleEtat(e), libellePortion(e)].filter(Boolean).join(' · ')),
      e.note_libre && el('p', {}, e.note_libre),
      blocValeurs(c.valeurs, e.type_element === 'ALIMENT' && a ? { indexGlycemique: a.index_glycemique } : {}),
      indicateurIncompletude(c.causes),
      nonEvalue && el('button', {
        class: 'bouton', type: 'button',
        onclick: () => {
          fermer();
          ouvrirComplementAliment({ mandantId: contexte.mandant.id, aliment: a, surModifie: () => { if (actif) charger(); } });
        },
      }, 'Compléter l\'aliment'));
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

  // ---------------------------------------------------------------- menu ⋯
  function ouvrirMenu(prise) {
    const { feuille, fermer } = ouvrirFeuille({ titre: 'Actions sur la prise alimentaire' });
    const action = (libelle, surClic, classe = '') => el('button', {
      class: `bouton bouton--large ${classe}`.trim(), type: 'button', onclick: () => { fermer(); surClic(); },
    }, libelle);
    remplacer(feuille,
      el('div', { class: 'ligne ligne--espacee' },
        el('h2', {}, `${heureLocale(new Date(prise.horodatage_prise))} · ${prise.type_prise_alimentaire?.libelle ?? ''}`),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: fermer }, '✕')),
      el('div', { class: 'menu-actions' },
        action('Modifier', () => naviguer(`saisie-prise-alimentaire/${prise.id}`)),
        action('Dupliquer', () => naviguer(`saisie-prise-alimentaire/dupliquer/${prise.id}`)),
        action('Supprimer', () => supprimer(prise), 'bouton--danger')));
  }

  // ---------------------------------------------------------------- carte de prise (F-JRN-01)
  const carteDePrise = (prise) => {
    const agregat = agregerElements(prise.elements);
    const detail = el('div', { hidden: true },
      prise.elements.map((e) => {
        const c = contributionElement(e);
        return el('button', {
          class: 'ligne-detail cliquable', type: 'button', 'aria-label': `Détail de ${nomElement(e)}`,
          onclick: () => ouvrirDetailLigne(e),
        },
        el('div', { class: 'grandit' },
          el('span', { class: e.est_element_supprime ? 'element-supprime' : '' }, nomElement(e)),
          ' ', libelleEtat(e) && el('span', { class: 'badge' }, libelleEtat(e)),
          ' ', el('span', { class: 'texte-secondaire' }, libellePortion(e)),
          e.note_libre && el('div', { class: 'texte-secondaire' }, e.note_libre)),
        el('span', {}, `${formaterValeur('energie_kcal', c.valeurs.energie_kcal)} kcal `, indicateurIncompletude(c.causes)));
      }),
      el('div', { style: 'padding-top: 8px' }, blocValeurs(agregat.valeurs)));
    const ouvrir = el('div', {
      class: 'entete-prise', role: 'button', tabindex: '0', 'aria-expanded': 'false',
      onclick: () => basculer(), onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); basculer(); } },
    },
    el('strong', {}, heureLocale(new Date(prise.horodatage_prise))),
    el('span', { class: 'grandit' }, `${prise.type_prise_alimentaire?.icone ?? ''} ${prise.type_prise_alimentaire?.libelle ?? ''}`),
    el('span', {}, `${formaterValeur('energie_kcal', agregat.valeurs.energie_kcal)} kcal`),
    indicateurIncompletude(agregat.causes));
    function basculer() {
      detail.hidden = !detail.hidden;
      ouvrir.setAttribute('aria-expanded', String(!detail.hidden));
    }
    const carte = el('article', { class: 'carte carte-prise' },
      ouvrir,
      el('p', { class: 'resume' }, resumeElements(prise.elements)),
      detail,
      el('div', { class: 'ligne ligne--espacee' },
        el('button', { class: 'bouton', type: 'button', onclick: () => naviguer(`saisie-prise-alimentaire/${prise.id}`) }, 'Modifier'),
        el('button', {
          class: 'bouton bouton--icone menu-prise', type: 'button', 'aria-haspopup': 'dialog',
          'aria-label': 'Plus d\'actions : modifier, dupliquer, supprimer', onclick: () => ouvrirMenu(prise),
        }, '⋯')));
    if (contexte.priseMiseEnEvidence === prise.id) {
      carte.style.outline = '3px solid var(--couleur-principale)';
      setTimeout(() => { carte.style.outline = ''; }, 2500);
      contexte.priseMiseEnEvidence = null;
    }
    return carte;
  };

  async function charger() {
    remplacer(zoneListe, chargement());
    remplacer(zoneTotal);
    try {
      const prises = await listerPrisesDuJour(contexte.mandant.id, contexte.dateSelectionnee);
      if (!actif) return;
      const total = agregerAgregats(prises.map((p) => agregerElements(p.elements)));
      remplacer(zoneTotal, el('div', { class: 'ligne' },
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

  remplacer(conteneur, navigationDate(contexte, () => afficher(conteneur, contexte)), zoneTotal, zoneListe);
  charger();
  return () => { actif = false; };
}
