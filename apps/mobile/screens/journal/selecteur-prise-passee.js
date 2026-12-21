// Sélecteur de prise passée (docs/03 §5.3.1, RG-SUG-01), ouvert par « Créer à partir d'une prise passée »
// du bouton d'action flottant du Journal. En haut, type de prise alimentaire, heure et date, comme dans la
// saisie (présélection du type selon l'heure, RG-TMP-04) ; dessous, les 4 dernières prises du type
// antérieures à cette date et heure. Un tap ouvre la saisie (E-04) en création, pré-remplie avec la prise
// copiée et le contexte choisi ; « Créer une prise vide » l'ouvre vide avec ce même contexte.
import { el, remplacer } from '../../dom.js';
import { ouvrirFeuille, barreActions, bandeauErreur, chargement, indicateurIncompletude } from '../../ui.js';
import { naviguer } from '../../navigation.js';
import { listerTypesPriseAlimentaire } from '../../../../shared/services/configuration.service.js';
import { listerDernieresPrisesDuType } from '../../../../shared/services/prise-alimentaire.service.js';
import { agregerElements, formaterValeur } from '../../../../shared/utils/calcul-nutritionnel.js';
import { typePreselectionne, heureLocale, instantLocal, libelleDate } from '../../../../shared/utils/fenetre-temporelle.js';
import { resumeElements } from '../../../../shared/utils/suggestions.js';
import { prisesPasseesACopier } from '../../../../shared/utils/prises-passees.js';

// Prises lues par type, filtrées ensuite selon la date et l'heure : assez pour couvrir un retour de quelques jours.
const PRISES_LUES_PAR_TYPE = 30;

export function ouvrirSelecteurPrisePassee(contexte) {
  const { feuille, fermer, annuler } = ouvrirFeuille({ titre: 'Créer à partir d\'une prise passée', pleine: true, confirmerAbandon: false });
  const etat = {
    date: contexte.dateSelectionnee,
    heure: heureLocale(new Date()),
    typeId: null,
    typeChoisi: false,
  };
  let types = [];
  let jeton = 0;
  const cache = new Map(); // type → Promise<prises>
  const zoneContexte = el('div');
  const zoneListe = el('div', { class: 'pile', 'aria-live': 'polite' });

  function creer(idSource) {
    contexte.preparationSaisie = { ...etat, idSource };
    contexte.ecranPrecedent = 'journal';
    fermer();
    naviguer('saisie-prise-alimentaire');
  }

  function dessinerContexte() {
    const select = el('select', {
      class: 'saisie', 'aria-label': 'Type de prise alimentaire',
      onchange: () => { etat.typeId = select.value || null; etat.typeChoisi = true; dessinerListe(); },
    },
    !etat.typeId && el('option', { value: '' }, 'Choisir…'),
    types.filter((t) => !t.est_archive).map((t) => el('option', { value: t.id }, `${t.icone} ${t.libelle}`)));
    if (etat.typeId) select.value = etat.typeId;
    const heure = el('input', {
      class: 'saisie', type: 'time', value: etat.heure, 'aria-label': 'Heure', required: true,
      onchange: () => {
        if (!heure.value) return;
        etat.heure = heure.value;
        if (!etat.typeChoisi) { // RG-TMP-04 / RG-TMP-05 : la présélection suit l'heure tant que le type n'a pas été choisi
          etat.typeId = typePreselectionne(types, etat.heure, etat.date)?.id ?? null;
          dessinerContexte();
        }
        dessinerListe();
      },
    });
    const date = el('input', {
      class: 'saisie', type: 'date', value: etat.date, 'aria-label': 'Date', required: true,
      onchange: () => { if (!date.value) return; etat.date = date.value; dessinerListe(); },
    });
    remplacer(zoneContexte, el('div', { class: 'contexte-temporel' }, select, heure, date));
  }

  function prisesDuType(typeId) {
    if (!cache.has(typeId)) {
      cache.set(typeId, listerDernieresPrisesDuType(contexte.mandant.id, typeId, { limite: PRISES_LUES_PAR_TYPE })
        .catch((erreur) => { cache.delete(typeId); throw erreur; }));
    }
    return cache.get(typeId);
  }

  async function dessinerListe() {
    const moi = ++jeton;
    if (!etat.typeId) {
      remplacer(zoneListe, el('p', { class: 'texte-secondaire' }, 'Choisissez un type de prise alimentaire.'));
      return;
    }
    remplacer(zoneListe, chargement());
    try {
      const toutes = await prisesDuType(etat.typeId);
      if (moi !== jeton) return;
      const prises = prisesPasseesACopier(toutes, { typeId: etat.typeId, avant: instantLocal(etat.date, etat.heure) });
      remplacer(zoneListe, prises.length === 0
        ? el('p', { class: 'texte-secondaire' }, 'Aucune prise passée de ce type.')
        : prises.map((p) => {
          const agregat = agregerElements(p.elements);
          const quand = `${libelleDate(p.date_locale)} · ${heureLocale(new Date(p.horodatage_prise))}`;
          return el('button', {
            class: 'carte carte-copie', type: 'button',
            'aria-label': `Copier la prise alimentaire du ${libelleDate(p.date_locale)} à ${heureLocale(new Date(p.horodatage_prise))}`,
            onclick: () => creer(p.id),
          },
          el('span', { class: 'ligne ligne--espacee' },
            el('strong', {}, quand),
            el('span', { class: 'kcal' }, `${formaterValeur('energie_kcal', agregat.valeurs.energie_kcal)} kcal`, indicateurIncompletude(agregat.causes))),
          el('span', { class: 'texte-secondaire' }, `${p.type_prise_alimentaire?.icone ?? ''} ${p.type_prise_alimentaire?.libelle ?? ''}`.trim()),
          el('span', { class: 'texte-secondaire resume' }, resumeElements(p.elements)));
        }));
    } catch (erreur) {
      if (moi === jeton) remplacer(zoneListe, bandeauErreur(erreur.message, dessinerListe));
    }
  }

  async function charger() {
    remplacer(zoneContexte);
    remplacer(zoneListe, chargement());
    try {
      types = await listerTypesPriseAlimentaire(contexte.mandant.id);
      etat.typeId = typePreselectionne(types, etat.heure, etat.date)?.id ?? null;
      dessinerContexte();
      dessinerListe();
    } catch (erreur) {
      remplacer(zoneListe, bandeauErreur(erreur.message, charger));
    }
  }

  remplacer(feuille,
    el('div', { class: 'selecteur-prise-passee pile' },
      el('div', { class: 'ligne' },
        el('h2', { class: 'grandit' }, 'Créer à partir d\'une prise passée'),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕')),
      zoneContexte,
      el('h3', { class: 'titre-bloc' }, 'Prises passées'),
      zoneListe),
    barreActions(
      el('button', { class: 'bouton', type: 'button', onclick: annuler }, 'Annuler'),
      el('button', { class: 'bouton bouton--principal', type: 'button', onclick: () => creer(null) }, 'Créer une prise vide')));
  charger();
}
