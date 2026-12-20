// E-06 — Bases courantes (docs/03 §5.6.2, F-CFG-02, RG-REF-06, CA-17).
import { definirActionCentrale } from '../../navigation.js';
import { el, remplacer, correspondRecherche } from '../../dom.js';
import { ouvrirFeuille, barreActions, bandeauErreur, notifier, notifierAvecAction, chargement } from '../../ui.js';
import {
  listerBasesCourantes, listerAlimentsCandidats, definirBaseCourante, modifierGrammageBase,
} from '../../../../shared/services/configuration.service.js';
import { lireNombre, formaterNombre } from '../../../../shared/utils/calcul-nutritionnel.js';
import { enteteSection } from './commun.js';
import { ligneGlissante } from '../../glisser.js';

const ERREUR_GRAMMAGE = 'Le grammage doit être un nombre strictement positif (en g), ou rester vide.';

/** Grammage saisi : { grammage } (nombre > 0 ou null) ou { erreur }. */
function lireGrammage(texte) {
  const g = lireNombre(texte);
  if (Number.isNaN(g) || (g !== null && g <= 0)) return { erreur: ERREUR_GRAMMAGE };
  return { grammage: g };
}

export function afficherBases(conteneur, contexte) {
  const mandantId = contexte.mandant.id;
  let actif = true;
  let bases = [];
  const zoneErreur = el('div', { 'aria-live': 'assertive' });
  const zoneListe = el('div', { class: 'pile' });
  const erreurAffichee = (erreur) => remplacer(zoneErreur, bandeauErreur(erreur.message, charger));

  async function charger() {
    remplacer(zoneErreur);
    try {
      const lues = await listerBasesCourantes(mandantId);
      if (!actif) return;
      bases = lues;
      dessiner();
    } catch (erreur) {
      if (actif) { remplacer(zoneListe); erreurAffichee(erreur); }
    }
  }

  function ligneBase(a) {
    const champ = el('input', {
      class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: formaterNombre(a.grammage_base_defaut),
      placeholder: 'Aucun', 'aria-label': `Grammage par défaut de ${a.nom}, en grammes`,
    });
    const aide = el('small', { class: 'avertissement', role: 'alert' });
    // Enregistrement en ligne à la fin de la saisie (modifiable en ligne, docs/03 §5.6.2).
    champ.addEventListener('change', async () => {
      aide.textContent = '';
      const lu = lireGrammage(champ.value);
      if (lu.erreur) { aide.textContent = lu.erreur; return; }
      try {
        await modifierGrammageBase(mandantId, a.id, lu.grammage);
        a.grammage_base_defaut = lu.grammage;
        champ.value = formaterNombre(lu.grammage);
        notifier(`Grammage de ${a.nom} enregistré.`);
      } catch (erreur) {
        champ.value = formaterNombre(a.grammage_base_defaut);
        aide.textContent = erreur.message;
      }
    });
    const contenu = el('div', { class: 'config-ligne config-ligne--base' },
      el('div', { class: 'grandit pile' },
        el('span', { class: 'config-ligne__titre' }, a.icone ? `${a.icone} ` : '', a.nom, ' ', el('span', { class: 'badge' }, 'Base courante')),
        el('label', { class: 'ligne' }, el('span', { class: 'texte-secondaire' }, 'Grammage par défaut'),
          el('span', { class: 'config-grammage' }, champ), el('span', {}, 'g')),
        aide)
    );
    return el('li', { class: 'config-item carte' }, ligneGlissante({
      contenu, declencher: true, // gauche = Retirer, déclenché en fin de geste (RG-LST-03)
      actions: [{
        libelle: 'Retirer', ariaLabel: `Retirer ${a.nom} des bases courantes`, danger: true,
        onclick: async () => {
          try {
            await definirBaseCourante(mandantId, a.id, false);
            notifierAvecAction(`${a.nom} n'est plus une base courante.`, 'Annuler', async () => {
              try { await definirBaseCourante(mandantId, a.id, true); await charger(); } catch (erreur) { erreurAffichee(erreur); }
            });
            await charger();
          } catch (erreur) { erreurAffichee(erreur); }
        },
      }],
    }));
  }

  function dessiner() {
    remplacer(zoneListe,
      el('p', { class: 'texte-secondaire' }, 'Ces aliments apparaissent dans l\'accès rapide « Bases » de la saisie, avec leur grammage par défaut en première suggestion de portion. Ordre alphabétique.'),
      bases.length === 0
        ? el('p', { class: 'carte' }, 'Aucune base courante pour l\'instant (matières grasses, huiles, bases de cuisson…).')
        : el('ul', { class: 'config-liste' }, bases.map(ligneBase)));
  }

  // ---------------------------------------------------------------- ajout (recherche restreinte aux aliments actifs)
  async function ouvrirAjout() {
    const { feuille, fermer, annuler } = ouvrirFeuille({ titre: 'Ajouter une base courante', pleine: true, confirmerAbandon: false });
    const zoneResultats = el('div', { class: 'pile' });
    const recherche = el('input', {
      class: 'saisie', type: 'search', placeholder: 'Rechercher un aliment', autocomplete: 'off', 'aria-label': 'Rechercher un aliment',
    });
    const erreurFeuille = el('div', { 'aria-live': 'assertive' });
    let candidats = [];
    let choisi = null;

    function dessinerResultats() {
      const trouves = candidats.filter((a) => correspondRecherche(a.nom, recherche.value)).slice(0, 50);
      remplacer(zoneResultats,
        trouves.length === 0
          ? el('p', { class: 'texte-secondaire' }, candidats.length === 0 ? 'Tous les aliments actifs sont déjà des bases courantes.' : 'Aucun aliment ne correspond.')
          : trouves.map((a) => el('button', {
            class: 'resultat-recherche', type: 'button', onclick: () => { choisi = a; dessinerGrammage(); },
          }, a.icone ? `${a.icone} ` : '', a.nom)));
    }

    function dessinerGrammage() {
      const grammage = el('input', { class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'Ex. 10', 'aria-label': 'Grammage par défaut, en grammes' });
      const valider = el('button', { class: 'bouton bouton--principal bouton--large', type: 'button' }, 'Ajouter aux bases courantes');
      valider.addEventListener('click', async () => {
        remplacer(erreurFeuille);
        const lu = lireGrammage(grammage.value);
        if (lu.erreur) { remplacer(erreurFeuille, bandeauErreur(lu.erreur)); return; }
        valider.disabled = true;
        try {
          await definirBaseCourante(mandantId, choisi.id, true, lu.grammage);
          fermer();
          notifier(`${choisi.nom} est une base courante.`);
          await charger();
        } catch (erreur) {
          remplacer(erreurFeuille, bandeauErreur(erreur.message));
          valider.disabled = false;
        }
      });
      remplacer(feuille,
        el('h2', {}, choisi.nom),
        erreurFeuille,
        el('label', { class: 'champ' }, el('span', {}, 'Grammage par défaut (g) — facultatif'), grammage),
        barreActions(
          el('button', { class: 'bouton bouton--large', type: 'button', onclick: () => { choisi = null; dessinerRecherche(); } }, 'Autre aliment'),
          valider));
      grammage.focus();
    }

    function dessinerRecherche() {
      remplacer(feuille,
        el('h2', {}, 'Ajouter une base courante'),
        erreurFeuille, recherche, zoneResultats,
        barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler')));
      dessinerResultats();
      recherche.focus();
    }

    recherche.addEventListener('input', dessinerResultats);
    remplacer(feuille, chargement());
    try {
      candidats = await listerAlimentsCandidats(mandantId);
      dessinerRecherche();
    } catch (erreur) {
      remplacer(feuille, bandeauErreur(erreur.message), el('button', { class: 'bouton bouton--large', type: 'button', onclick: fermer }, 'Fermer'));
    }
  }

  remplacer(conteneur, enteteSection('Bases courantes'), zoneErreur, zoneListe);
  remplacer(zoneListe, chargement());
  charger();
  const retirerAction = definirActionCentrale(ouvrirAjout);
  return () => { actif = false; retirerAction(); };
}
