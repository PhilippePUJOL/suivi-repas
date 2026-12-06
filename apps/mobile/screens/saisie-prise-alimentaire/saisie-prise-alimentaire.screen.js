// E-04 — Saisie d'une prise alimentaire (docs/03 §5.4, F-EDIT-01 à 06).
// Première version : contexte temporel avec présélection du type, recherche et création
// d'aliments à la volée, portion en grammes, état Cru / Cuit, note libre, totaux en temps
// réel, enregistrement atomique, erreurs sans perte de saisie, session expirée.
// Saisie rapide : carrousel de suggestions, toujours affiché (RG-SUG-02), bases courantes (RG-REF-06), puces de portions
// (RG-SUG-03), duplication d'une prise (#/saisie-prise-alimentaire/dupliquer/<id>, F-JRN-03).
// La copie d'une prise passée (RG-SUG-01) se choisit avant la saisie, dans le sélecteur ouvert depuis le
// Journal (screens/journal/selecteur-prise-passee.js) : il transmet contexte.preparationSaisie
// { date, heure, typeId, typeChoisi, idSource } et la saisie s'ouvre en création, pré-remplie.
// Recettes et plats préparés (RG-REC-03, CA-11) : recherche unifiée, sélecteur de portion (Part, %, g si
// le poids total est renseigné), suggestions et copies ; pied avec la journée face aux cibles (docs/03 §4.8).
// Passage d'une prise à l'autre de la même date, par glissement ou flèches, avec bouclage (F-EDIT-06, docs/03 §5.4.6).
import { el, remplacer } from '../../dom.js';
import { inscrire } from '../../historique.js';
import { barreActions, bandeauErreur, chargement, indicateurIncompletude, blocValeurs, ouvrirFeuille, confirmer, choisir, notifier } from '../../ui.js';
import { naviguer, rediriger } from '../../navigation.js';
import { activerGlissementVues, voisinDansListe } from '../../glisser-vues.js';
import { rail } from '../../ui-rail.js';
import { nomElement, cleElement, clesDerniereprise, copierElements, suggererElements, suggererPortions, TYPES_ELEMENT_SUPPORTES } from '../../../../shared/utils/suggestions.js';
import { ouvrirCreationAliment, ouvrirComplementAliment, ouvrirRendement } from './formulaire-aliment.js';
import { selecteurPortion } from './selecteur-portion.js';
import { barreGrandeur } from '../../ui-barres.js';
import { construireBarres } from '../../ui-barres-groupes.js';
import { listerTypesPriseAlimentaire } from '../../../../shared/services/configuration.service.js';
import { listerTousAliments } from '../../../../shared/services/aliment.service.js';
import { listerRecettes } from '../../../../shared/services/recette.service.js';
import { listerPlatsPrepares } from '../../../../shared/services/plat-prepare.service.js';
import { listerCibles, listerPoidsReference } from '../../../../shared/services/cible.service.js';
import {
  listerPrisesDuJour, lirePrise, enregistrerPrise, listerHistoriqueType, listerHistoriquePortions,
} from '../../../../shared/services/prise-alimentaire.service.js';
import { connexionGoogle, renouvelerSession } from '../../../../shared/services/auth.service.js';
import { choisirMandant } from '../../../../shared/services/mandant.service.js';
import {
  agregerElements, agregerAgregats, contributionElement, formaterValeur, formaterNombre, lireNombre, libellePortion,
} from '../../../../shared/utils/calcul-nutritionnel.js';
import { ciblesEffectivesDuJour, positionner, libelleEnergieSurCible } from '../../../../shared/utils/cible-nutritionnelle.js';
import { lireCaloriesActives } from '../../../../shared/services/calories-actives.service.js';
import { modesDisponibles, modeInitial, motifPortionInvalide, portionDuMode, portionVide, poidsTotalElement } from '../../../../shared/utils/portion.js';
import { rechercherElements, badgeElement, NATURES } from '../../../../shared/utils/recherche-elements.js';
import { filtresParDefaut } from '../../../../shared/utils/filtre-referentiel.js';
import { ouvrirFeuilleFiltre, majBoutonFiltre } from '../../feuille-filtre.js';
import { typePreselectionne, dateLocale, heureLocale, instantLocal } from '../../../../shared/utils/fenetre-temporelle.js';
import { statutAliment } from '../../../../shared/utils/statut-aliment.js';

const CLE_SAISIE_EN_COURS = 'suivi-repas.saisie-en-cours';
let compteurCle = 0;
const nouvelleCle = () => `l${++compteurCle}`;

// ------------------------------------------------------------------ session expirée (F-EDIT-05)

/** Conserve la saisie dans le stockage de l'onglet le temps de la reconnexion. */
function conserverSaisie(contexte, etat) {
  const lignes = etat.lignes.map(({ noeud, ...l }) => l);
  sessionStorage.setItem(CLE_SAISIE_EN_COURS, JSON.stringify({
    user_id: contexte.session?.user?.id, mandant: contexte.mandant.code,
    etat: { ...etat, lignes, enregistrement: false, erreur: null },
  }));
}

/** Saisie conservée, restituée seulement pour le même compte et le même mandant ; toujours effacée. */
export function reprendreSaisieConservee(contexte) {
  const brut = sessionStorage.getItem(CLE_SAISIE_EN_COURS);
  if (!brut) return null;
  sessionStorage.removeItem(CLE_SAISIE_EN_COURS);
  try {
    const s = JSON.parse(brut);
    if (s.user_id === contexte.session?.user?.id && s.mandant === contexte.mandant.code) return s.etat;
  } catch {
    // contenu illisible : ignoré
  }
  return null;
}

export function existeSaisieConservee() {
  try {
    return Boolean(sessionStorage.getItem(CLE_SAISIE_EN_COURS));
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ écran

export function afficher(conteneur, contexte, params = []) {
  const modeDuplication = params[0] === 'dupliquer';
  const idPrise = modeDuplication ? null : (params[0] ?? null);
  const idSource = modeDuplication ? (params[1] ?? null) : null;
  // Création préparée par le sélecteur de prise passée (docs/03 §5.3.1) : lue une seule fois.
  const preparation = !modeDuplication && !params[0] ? contexte.preparationSaisie : null;
  contexte.preparationSaisie = null;
  let actif = true;
  let types = [];
  let aliments = []; // actifs : suggestions, bases (RG-SUP-02)
  let alimentsTous = []; // archivés compris : recherche d'ajout filtrable comme le Référentiel
  let recettesTous = [];
  let platsTous = [];
  const filtres = filtresParDefaut(); // conservés le temps de la saisie
  let recettes = []; // recettes actives (RG-SUP-02)
  let plats = []; // plats préparés actifs
  let recettesPlatsIndisponibles = false; // panne de chargement : la saisie d'aliments reste possible
  let cibles = []; // cibles et poids de référence : le pied reste utilisable sans eux
  let poids = [];
  let detailPiedOuvert = false;
  let autresPrisesDuJour = []; // pour le total de la journée avec cette prise
  let caloriesActivesDuJour = 0; // référence énergétique de la journée (RG-ACT-03)
  // Passage d'une prise à l'autre (F-EDIT-06) : en modification seulement ; la liste des prises de la date
  // est figée à l'ouverture et conservée d'un passage à l'autre.
  const parPassage = contexte.passagePrise === true;
  contexte.passagePrise = false;
  let boucle = parPassage && idPrise && contexte.bouclePrises?.ids.includes(idPrise) ? contexte.bouclePrises : null;
  let arreterGlissement = null;
  const etat = {
    id: idPrise,
    date: contexte.ecranPrecedent === 'journal' ? contexte.dateSelectionnee : dateLocale(new Date()),
    heure: heureLocale(new Date()),
    typeId: null,
    typeChoisi: Boolean(idPrise), // en modification, le type est considéré comme choisi (RG-TMP-04)
    lignes: [],
    modifie: false,
    enregistrement: false,
    erreur: null,
  };

  // Références vers les zones mises à jour sans tout redessiner.
  const zones = {
    erreur: el('div', { 'aria-live': 'assertive' }),
    contexte: el('div'),
    lignes: el('div'),
    pied: el('footer', { class: 'pied-saisie' }),
    suggestions: el('div', { class: 'pile' }),
  };

  // Historiques mis en cache le temps de la saisie (RG-SUG-01 à 03) ; une panne réseau ne bloque
  // jamais la saisie : les accélérateurs sont simplement absents.
  const cacheType = new Map(); // type → Promise<{ historique } | null>
  const cachePortions = new Map(); // aliment_id → Promise<portions suggérées>
  let jetonSuggestions = 0;

  // ---------------------------------------------------------------- chargement
  async function charger() {
    remplacer(conteneur, chargement());
    try {
      [types, alimentsTous] = await Promise.all([
        listerTypesPriseAlimentaire(contexte.mandant.id),
        listerTousAliments(contexte.mandant.id),
      ]);
      aliments = alimentsTous.filter((a) => !a.est_archive);
      if (idSource) {
        // Duplication (F-JRN-03, P-08) : création pré-remplie, date du jour et heure courante,
        // type présélectionné selon l'heure (RG-TMP-04).
        const source = await lirePrise(contexte.mandant.id, idSource);
        const copie = copierElements(source.elements);
        etat.date = dateLocale(new Date());
        etat.typeId = typePreselectionne(types, etat.heure)?.id ?? null;
        etat.lignes = copie.lignes.map((l) => ({ ...l, cle: nouvelleCle() }));
        etat.modifie = true;
        if (copie.message) notifier(copie.message);
      } else if (idPrise) {
        const prise = await lirePrise(contexte.mandant.id, idPrise);
        const instant = new Date(prise.horodatage_prise);
        etat.date = prise.date_locale;
        etat.heure = heureLocale(instant);
        etat.typeId = prise.type_prise_alimentaire_id;
        etat.lignes = prise.elements.map((e) => ({ ...e, cle: nouvelleCle() }));
      } else if (preparation) {
        // Contexte choisi dans le sélecteur ; type présélectionné selon l'heure s'il n'a pas été choisi (RG-TMP-04).
        etat.date = preparation.date;
        etat.heure = preparation.heure;
        etat.typeChoisi = preparation.typeChoisi;
        etat.typeId = preparation.typeId ?? typePreselectionne(types, etat.heure)?.id ?? null;
        if (preparation.idSource) {
          // Copie de la prise passée choisie (RG-SUG-01) : éléments, portions, états et notes libres.
          const source = await lirePrise(contexte.mandant.id, preparation.idSource);
          const copie = copierElements(source.elements);
          etat.lignes = copie.lignes.map((l) => ({ ...l, cle: nouvelleCle() }));
          etat.modifie = true;
          notifier(copie.message ?? 'Prise alimentaire copiée.');
        }
      } else {
        const conservee = reprendreSaisieConservee(contexte);
        if (conservee) {
          Object.assign(etat, conservee);
          etat.lignes.forEach((l) => { l.cle = nouvelleCle(); });
          notifier('Votre saisie en cours a été restaurée.');
        } else {
          etat.typeId = typePreselectionne(types, etat.heure)?.id ?? null;
        }
      }
      await Promise.all([chargerJournee(), chargerRecettesEtPlats(), chargerCibles()]);
      if (!actif) return;
      dessiner();
    } catch (erreur) {
      if (actif) remplacer(conteneur, enTete(), bandeauErreur(erreur.message, charger));
    }
  }

  async function chargerRecettesEtPlats() {
    try {
      const [toutesRecettes, tousPlats] = await Promise.all([listerRecettes(contexte.mandant.id), listerPlatsPrepares(contexte.mandant.id)]);
      recettesTous = toutesRecettes;
      platsTous = tousPlats;
      recettes = toutesRecettes.filter((r) => !r.est_archive);
      plats = tousPlats.filter((p) => !p.est_archive);
      recettesPlatsIndisponibles = false;
    } catch {
      recettesPlatsIndisponibles = true;
    }
  }

  async function chargerCibles() {
    try {
      [cibles, poids] = await Promise.all([listerCibles(contexte.mandant.id), listerPoidsReference(contexte.mandant.id)]);
    } catch {
      cibles = [];
      poids = [];
    }
  }

  async function chargerJournee() {
    try {
      const [prises, kcalActives] = await Promise.all([
        listerPrisesDuJour(contexte.mandant.id, etat.date),
        lireCaloriesActives(contexte.mandant.id, etat.date).catch(() => 0),
      ]);
      autresPrisesDuJour = prises.filter((p) => p.id !== etat.id);
      if (idPrise && !boucle) boucle = { date: etat.date, ids: prises.map((p) => p.id) };
      caloriesActivesDuJour = kcalActives;
    } catch {
      autresPrisesDuJour = null; // total de la journée indisponible, sans bloquer la saisie
    }
  }

  // ---------------------------------------------------------------- en-tête et contexte temporel
  function enTete() {
    const code = contexte.mandant.code;
    return el('header', { class: 'entete' },
      el('button', { class: 'bouton bouton--icone bouton--discret', type: 'button', 'aria-label': 'Annuler', onclick: annuler }, '✕'),
      el('h1', {}, idPrise ? 'Modifier la prise alimentaire' : 'Nouvelle prise alimentaire'),
      reperePassage(),
      el('span', { class: `badge-mandant${code === 'TEST' ? ' badge-mandant--test' : ''}`, style: 'display:inline-flex;align-items:center' }, code));
  }

  /** Repère « 2 / 4 » encadré des flèches ‹ › (F-EDIT-06) ; absent en création ou avec une seule prise. */
  function reperePassage() {
    if (!passageDisponible()) return null;
    const position = boucle.ids.indexOf(idPrise) + 1;
    const fleche = (sens, texte, libelle) => el('button', {
      class: 'bouton bouton--icone bouton--discret', type: 'button', 'aria-label': libelle, onclick: () => passer(sens),
    }, texte);
    return el('div', { class: 'passage-prise', role: 'group', 'aria-label': 'Prises alimentaires de la journée' },
      fleche(-1, '‹', 'Prise alimentaire précédente'),
      el('span', { class: 'passage-prise__position', 'aria-live': 'polite' }, `${position} / ${boucle.ids.length}`),
      fleche(1, '›', 'Prise alimentaire suivante'));
  }

  function passageDisponible() {
    return Boolean(idPrise && boucle && boucle.ids.length > 1 && boucle.ids.includes(idPrise));
  }

  /** Passe à la prise suivante (1) ou précédente (-1) de la date, avec bouclage (F-EDIT-06, docs/03 §5.4.6). */
  async function passer(sens) {
    if (!passageDisponible() || etat.enregistrement) return;
    const cible = voisinDansListe(boucle.ids, idPrise, sens);
    if (!cible) return;
    if (etat.modifie) {
      const motif = motifBlocage();
      const choix = await choisir({
        titre: 'Prise alimentaire modifiée',
        message: motif
          ? `Cette prise alimentaire a été modifiée mais ne peut pas être enregistrée : ${motif}.`
          : 'Cette prise alimentaire a été modifiée.',
        options: [
          !motif && { libelle: 'Enregistrer et passer', valeur: 'enregistrer', principal: true },
          { libelle: 'Abandonner', valeur: 'abandonner', danger: true },
          { libelle: 'Rester', valeur: 'rester' },
        ].filter(Boolean),
      });
      if (choix === 'enregistrer') {
        if (!(await enregistrer({ passer: true }))) return; // erreur : on reste, bandeau affiché
        await relireBoucle(); // date ou heure changée : la prise sort de la liste ou y est retriée
      } else if (choix !== 'abandonner') {
        return;
      }
    }
    if (!actif) return;
    etat.modifie = false;
    contexte.passagePrise = true;
    contexte.bouclePrises = boucle;
    contexte.dateSelectionnee = boucle.date; // le journal reste sur la date parcourue
    garde.liberer(); // retire l'entrée d'historique de la garde : le passage n'en crée aucune
    rediriger(`saisie-prise-alimentaire/${cible}`);
  }

  async function relireBoucle() {
    try {
      const prises = await listerPrisesDuJour(contexte.mandant.id, boucle.date);
      boucle = { date: boucle.date, ids: prises.map((p) => p.id) };
    } catch {
      // liste inchangée : la prise voisine reste ouverte
    }
  }

  function dessinerContexte() {
    const selectionnables = types.filter((t) => !t.est_archive || t.id === etat.typeId);
    const select = el('select', {
      class: 'saisie', 'aria-label': 'Type de prise alimentaire',
      onchange: () => { etat.typeId = select.value || null; etat.typeChoisi = true; etat.modifie = true; dessinerPied(); dessinerSuggestions(); },
    },
    !etat.typeId && el('option', { value: '' }, 'Choisir…'),
    selectionnables.map((t) => el('option', { value: t.id, selected: t.id === etat.typeId ? 'selected' : false },
      `${t.icone} ${t.libelle}${t.est_archive ? ' (Archivé)' : ''}`)));
    if (etat.typeId) select.value = etat.typeId;
    const heure = el('input', {
      class: 'saisie', type: 'time', value: etat.heure, 'aria-label': 'Heure', required: true,
      onchange: () => {
        if (!heure.value) return;
        etat.heure = heure.value;
        etat.modifie = true;
        if (!etat.typeChoisi) {
          etat.typeId = typePreselectionne(types, etat.heure)?.id ?? null;
          dessinerContexte();
          dessinerSuggestions();
        }
      },
    });
    const date = el('input', {
      class: 'saisie', type: 'date', value: etat.date, 'aria-label': 'Date', required: true,
      onchange: async () => {
        if (!date.value) return;
        etat.date = date.value;
        etat.modifie = true;
        await chargerJournee();
        dessinerPied();
        dessinerSuggestions(); // la fenêtre de 30 jours et la prise précédente suivent la date
      },
    });
    remplacer(zones.contexte, el('div', { class: 'contexte-temporel' }, select, heure, date));
  }

  // ---------------------------------------------------------------- lignes
  /** Ligne dont la portion est incomplète : elle compte pour 0 le temps de la saisie (jamais de NaN). */
  function calculable(ligne) {
    if (ligne.est_element_supprime || !motifPortionInvalide(ligne)) return ligne;
    return ligne.type_element === 'ALIMENT'
      ? { ...ligne, portion_grammes: 0 }
      : { ...ligne, mode_portion: 'POURCENTAGE', portion_pourcentage: 0, portion_grammes: null, portion_numerateur: null, portion_denominateur: null };
  }

  function estDoublon(ligne) {
    if (ligne.type_element !== 'ALIMENT' || !ligne.aliment_id) return false;
    return etat.lignes.some((l) => l !== ligne && l.type_element === 'ALIMENT'
      && l.aliment_id === ligne.aliment_id && (l.etat_aliment ?? null) === (ligne.etat_aliment ?? null));
  }

  function dessinerLigne(ligne) {
    const puces = el('div', { class: 'portions-suggerees' });
    const c = contributionElement(calculable(ligne));
    const a = ligne.aliment;
    const objet = a ?? ligne.recette ?? ligne.plat_prepare;
    const energie = el('span', { class: 'energie' }, `${formaterValeur('energie_kcal', c.valeurs.energie_kcal)} kcal`);
    const commandes = [];

    if (ligne.type_element === 'ALIMENT' && !ligne.est_element_supprime) {
      const portion = el('input', {
        class: 'saisie portion', type: 'text', inputmode: 'decimal', autocomplete: 'off',
        value: formaterNombre(ligne.portion_grammes), 'aria-label': `Portion de ${a.nom} en grammes`,
        oninput: () => {
          const v = lireNombre(portion.value);
          ligne.portion_grammes = Number.isFinite(v) && v > 0 ? v : null;
          etat.modifie = true;
          const contribution = contributionElement(calculable(ligne));
          energie.textContent = `${formaterValeur('energie_kcal', contribution.valeurs.energie_kcal)} kcal`;
          dessinerPied();
        },
      });
      commandes.push(el('label', { class: 'ligne' }, portion, el('span', {}, 'g')));
      // Puces de portions suggérées (RG-SUG-03), affichées pendant la saisie de la portion.
      portion.addEventListener('focus', async () => {
        const portions = await portionsSuggerees(a);
        if (document.activeElement !== portion) return;
        remplacer(puces, pucesPortions(portions, (p) => {
          portion.value = formaterNombre(p.portion_grammes);
          portion.dispatchEvent(new Event('input'));
        }));
      });
      portion.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== portion) remplacer(puces); }, 250));
      if (a.est_cuisinable) {
        const bascule = (valeur, libelle) => el('button', {
          type: 'button', 'aria-pressed': String(ligne.etat_aliment === valeur),
          onclick: () => { ligne.etat_aliment = valeur; etat.modifie = true; dessinerLignes(); dessinerPied(); },
        }, libelle);
        commandes.push(el('div', { class: 'segmente', role: 'group', 'aria-label': `État à la pesée de ${a.nom}` },
          bascule('CRU', 'Cru'), bascule('CUIT', 'Cuit')));
      }
    } else if (ligne.type_element !== 'ALIMENT' && !ligne.est_element_supprime && objet) {
      // Recette ou plat préparé : Part, % ou g (poids total renseigné), RG-REC-03.
      commandes.push(selecteurPortion({
        ligne, nom: objet.nom, avecRaccourcis: false,
        surChangement: () => {
          etat.modifie = true;
          energie.textContent = `${formaterValeur('energie_kcal', contributionElement(calculable(ligne)).valeurs.energie_kcal)} kcal`;
          dessinerPied();
        },
      }));
    } else {
      commandes.push(el('span', { class: 'texte-secondaire' }, libellePortion(ligne)));
    }
    commandes.push(el('button', {
      class: 'bouton bouton--icone bouton--retirer-ligne', type: 'button', 'aria-label': `Retirer ${nomElement(ligne)} de la prise`,
      onclick: () => { etat.lignes = etat.lignes.filter((l) => l !== ligne); etat.modifie = true; dessinerLignes(); dessinerPied(); },
    }, '🗑'));

    const avertissements = [];
    if (a?.est_cuisinable && !ligne.etat_aliment) {
      avertissements.push(el('p', { class: 'avertissement' }, 'Choisissez l\'état à la pesée : Cru ou Cuit.'));
    }
    if (a?.est_cuisinable && ligne.etat_aliment === 'CUIT' && a.rendement_cuisson == null) {
      avertissements.push(el('p', { class: 'avertissement' },
        'Rendement de cuisson non renseigné : cette ligne compte pour 0. ',
        el('button', { class: 'bouton bouton--discret', type: 'button', style: 'min-height:32px;padding:0;color:var(--couleur-principale)', onclick: () => renseignerRendement(a) }, 'Renseigner le rendement')));
    }
    if (ligne.type_element !== 'ALIMENT' && !ligne.est_element_supprime && objet && ligne.mode_portion === 'GRAMMES' && !poidsTotalElement(ligne)) {
      avertissements.push(el('p', { class: 'avertissement' }, 'La portion en grammes exige le poids total : choisissez Part ou %.'));
    }
    if (estDoublon(ligne)) {
      avertissements.push(el('p', { class: 'avertissement' }, 'Cet aliment figure déjà dans la prise avec le même état.'));
    }

    return el('div', { class: 'ligne-element' },
      el('div', { class: 'ligne' },
        el('button', { class: `nom grandit${ligne.est_element_supprime ? ' element-supprime' : ''}`, type: 'button', onclick: () => ouvrirFeuilleElement(ligne) },
          ligne.type_element !== 'ALIMENT' && el('span', { class: 'nature', 'aria-hidden': 'true' }, `${NATURES[ligne.type_element].icone} `),
          nomElement(ligne), ' ',
          badge(ligne)),
        energie, indicateurIncompletude(c.causes)),
      el('div', { class: 'commandes' }, commandes),
      puces,
      ligne.note_libre && el('p', { class: 'note' }, ligne.note_libre),
      avertissements);
  }

  /** Badge de la ligne : « Non évalué » (aliment), « Partiellement évalué » (recette, plat préparé). */
  function badge(ligne) {
    if (ligne.est_element_supprime) return null;
    const objet = ligne.aliment ?? ligne.recette ?? ligne.plat_prepare;
    const texte = badgeElement(ligne.type_element, objet);
    return texte ? el('span', { class: 'badge badge--ambre' }, texte) : null;
  }

  function dessinerLignes() {
    remplacer(zones.lignes, etat.lignes.length === 0
      ? el('p', { class: 'texte-secondaire' }, 'Aucun élément pour l\'instant.')
      : el('div', { class: 'carte' }, etat.lignes.map(dessinerLigne)));
    dessinerSuggestions(); // la copie à vide ou le carrousel suivent le contenu de la prise
  }

  // ---------------------------------------------------------------- accélérateurs (RG-SUG-01 à 03, RG-REF-06)
  function historiqueDuType(typeId) {
    if (!cacheType.has(typeId)) {
      const mandantId = contexte.mandant.id;
      cacheType.set(typeId, listerHistoriqueType(mandantId, typeId, { exclureId: idPrise })
        .then((historique) => ({ historique }))
        .catch(() => { cacheType.delete(typeId); return null; }));
    }
    return cacheType.get(typeId);
  }

  /**
   * Portions suggérées pour un élément (RG-SUG-03) ; en cas de panne, le grammage par défaut seul.
   * Un aliment se pèse en grammes ; une recette ou un plat se propose en part ou en %, et en grammes
   * seulement si le poids total est renseigné (RG-REC-03).
   */
  function portionsElement(typeElement, objet) {
    const modes = modesDisponibles(typeElement, typeElement === 'RECETTE' ? objet.poids_total_net_g : objet.poids_total_g);
    const grammageDefaut = typeElement === 'ALIMENT' && objet.est_base_courante ? objet.grammage_base_defaut : null;
    const cle = `${typeElement}:${objet.id}:${modes.join('')}`;
    if (!cachePortions.has(cle)) {
      cachePortions.set(cle, listerHistoriquePortions(contexte.mandant.id, typeElement, objet.id, { exclureId: idPrise })
        .then((occurrences) => suggererPortions(occurrences, { modes, grammageDefaut }))
        .catch(() => { cachePortions.delete(cle); return suggererPortions([], { modes, grammageDefaut }); }));
    }
    return cachePortions.get(cle);
  }
  const portionsSuggerees = (aliment) => portionsElement('ALIMENT', aliment);

  function pucesPortions(portions, surChoix) {
    if (portions.length === 0) return null;
    return el('div', { class: 'puces', role: 'group', 'aria-label': 'Portions suggérées' },
      portions.map((p) => el('button', {
        class: 'puce', type: 'button', 'aria-label': `Portion ${libellePortion(p)}`,
        // garde le focus sur le champ de portion pendant le tap
        onmousedown: (e) => e.preventDefault(),
        onclick: () => surChoix(p),
      }, libellePortion(p))));
  }

  function nouvelleLigneAliment(aliment) {
    return { cle: nouvelleCle(), type_element: 'ALIMENT', aliment_id: aliment.id, aliment, mode_portion: 'GRAMMES', portion_grammes: null, etat_aliment: null, note_libre: null };
  }

  /** Nouvelle ligne de recette ou de plat préparé : portion en Part tant qu'aucune suggestion n'indique un autre mode. */
  function nouvelleLigneRecettePlat(typeElement, objet) {
    return {
      cle: nouvelleCle(), type_element: typeElement,
      recette_id: typeElement === 'RECETTE' ? objet.id : null, plat_prepare_id: typeElement === 'PLAT_PREPARE' ? objet.id : null,
      recette: typeElement === 'RECETTE' ? objet : null, plat_prepare: typeElement === 'PLAT_PREPARE' ? objet : null,
      aliment_id: null, aliment: null, etat_aliment: null,
      mode_portion: modeInitial(typeElement, modesDisponibles(typeElement, poidsTotalElement({ type_element: typeElement, recette: objet, plat_prepare: objet }))),
      portion_grammes: null, portion_pourcentage: null, portion_numerateur: null, portion_denominateur: null, note_libre: null,
    };
  }

  /** Ligne neuve pour un résultat de recherche ou une suggestion (aliment, recette ou plat préparé). */
  function nouvelleLigne(typeElement, objet) {
    return typeElement === 'ALIMENT' ? nouvelleLigneAliment(objet) : nouvelleLigneRecettePlat(typeElement, objet);
  }

  /** Objet actif (aliment, recette, plat) d'une suggestion de l'historique ; null s'il est archivé ou supprimé. */
  function objetActif(suggestion) {
    const liste = { ALIMENT: aliments, RECETTE: recettes, PLAT_PREPARE: plats }[suggestion.type_element] ?? [];
    const id = suggestion.aliment_id ?? suggestion.recette_id ?? suggestion.plat_prepare_id;
    return liste.find((o) => o.id === id) ?? null;
  }

  async function dessinerSuggestions() {
    const jeton = ++jetonSuggestions;
    const typeId = etat.typeId;
    if (!typeId) return remplacer(zones.suggestions);
    const historique = await historiqueDuType(typeId);
    if (!actif || jeton !== jetonSuggestions) return;
    if (!historique) return remplacer(zones.suggestions);

    // RG-SUG-02 : carrousel toujours affiché, y compris sur prise vide, sans les éléments déjà présents
    const dejaPresents = new Set(etat.lignes.map(cleElement).filter(Boolean));
    const basesIds = new Set(aliments.filter((a) => a.est_base_courante).map((a) => a.id)); // jamais suggérées
    const propositions = suggererElements(historique.historique, { typeId, dateReference: etat.date, exclureIdPrise: idPrise, dejaPresents, basesIds, typesSupportes: TYPES_ELEMENT_SUPPORTES })
      .map((s) => ({ s, objet: objetActif(s) }))
      .filter(({ objet }) => objet); // élément encore actif (non archivé, non supprimé)
    if (propositions.length === 0) { remplacer(zones.suggestions, null); return; }
    const rs = rail({ titre: 'Suggestions', libelle: 'Suggestions', compte: propositions.length });
    remplacer(rs.puces, propositions.map(({ s, objet }) => el('button', {
      class: s.utilise_veille ? 'puce puce--veille' : 'puce', type: 'button',
      'aria-label': `Ajouter ${s.type_element === 'ALIMENT' ? '' : `${NATURES[s.type_element].libelle.toLowerCase()} `}${objet.nom}${s.utilise_veille ? ', utilisé lors de la dernière prise de ce type' : ''}`,
      onclick: () => ouvrirFeuilleElement(nouvelleLigne(s.type_element, objet), true),
    }, objet.nom)));
    remplacer(zones.suggestions, rs);
  }

  /** Liste des Bases courantes en feuille (RG-REF-06, docs/03 §5.4.3), ouverte par le second bouton d'action. */
  async function ouvrirBases() {
    const bases = aliments.filter((a) => a.est_base_courante);
    // Bases utilisées lors de la dernière prise du même type : mises en évidence comme les suggestions.
    const historique = etat.typeId ? await historiqueDuType(etat.typeId) : null;
    const veille = historique
      ? clesDerniereprise(historique.historique, { typeId: etat.typeId, dateReference: etat.date, exclureIdPrise: idPrise })
      : new Set();
    const { feuille, fermer } = ouvrirFeuille({ titre: 'Bases courantes', confirmerAbandon: false });
    remplacer(feuille,
      el('div', { class: 'ligne' }, el('h2', { class: 'grandit' }, 'Bases courantes'),
        el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: fermer }, '✕')),
      bases.length === 0
        ? el('p', { class: 'texte-secondaire' }, 'Aucune base courante : désignez-les dans la Configuration.')
        : el('div', { class: 'puces' }, bases.map((a) => el('button', {
          class: veille.has(cleElement({ type_element: 'ALIMENT', aliment_id: a.id })) ? 'puce puce--veille' : 'puce', type: 'button',
          'aria-label': `Ajouter ${a.nom}${a.grammage_base_defaut ? ` ${formaterNombre(a.grammage_base_defaut)} g` : ''}${veille.has(cleElement({ type_element: 'ALIMENT', aliment_id: a.id })) ? ', utilisé lors de la dernière prise de ce type' : ''}`,
          onclick: () => { fermer(); ajouterBase(a); },
        }, a.nom))));
  }

  /** Ajout d'une base : feuille d'élément (comme une suggestion) avec la portion pré-renseignée (docs/03 §5.4.3). */
  async function ajouterBase(aliment) {
    const ligne = nouvelleLigneAliment(aliment);
    const premiere = (await portionsSuggerees(aliment))[0];
    if (premiere) ligne.portion_grammes = premiere.portion_grammes;
    ouvrirFeuilleElement(ligne, true);
  }

  // ---------------------------------------------------------------- pied : totaux et enregistrement
  function motifBlocage() {
    if (etat.lignes.length === 0) return 'Ajoutez au moins un élément';
    if (!etat.typeId) return 'Choisissez un type de prise alimentaire';
    const sansEtat = etat.lignes.find((l) => l.type_element === 'ALIMENT' && l.aliment?.est_cuisinable && !l.etat_aliment);
    if (sansEtat) return `Choisissez l'état de ${sansEtat.aliment.nom} (Cru ou Cuit)`;
    const invalide = etat.lignes.find((l) => !l.est_element_supprime && motifPortionInvalide(l));
    if (invalide) {
      return invalide.type_element === 'ALIMENT'
        ? `Saisissez la portion de ${nomElement(invalide)} en grammes`
        : `Portion de ${nomElement(invalide)} : ${motifPortionInvalide(invalide)}`;
    }
    return null;
  }

  /** Journée avec cette prise : total, barre d'énergie face à la cible, barres de toutes les grandeurs au déploiement (docs/03 §5.4.1, §4.8). */
  function blocJournee(prise) {
    if (!autresPrisesDuJour) return null; // total de la journée indisponible, sans bloquer la saisie
    const total = agregerAgregats([prise, ...autresPrisesDuJour.map((p) => agregerElements(p.elements))]);
    const effectives = ciblesEffectivesDuJour(cibles, poids, etat.date, caloriesActivesDuJour);
    const avecPositionnement = etat.lignes.length > 0 || autresPrisesDuJour.length > 0;
    const energie = effectives.energie_kcal && barreGrandeur({
      grandeur: 'energie_kcal', valeur: total.valeurs.energie_kcal, cible: effectives.energie_kcal,
      positionnement: avecPositionnement ? positionner(total.valeurs.energie_kcal, effectives.energie_kcal) : null,
      causes: total.causes, sansEntete: true,
    });
    const detail = detailPiedOuvert
      ? el('div', { class: 'pile', 'aria-label': 'Grandeurs de la journée' },
        construireBarres({ valeurs: total.valeurs, cibles: effectives, avecPositionnement, causes: total.causes }))
      : null;
    return el('div', { class: 'journee pile' },
      el('p', { class: 'texte-secondaire' }, `Journée : ${libelleEnergieSurCible(total.valeurs.energie_kcal, effectives.energie_kcal)} `, indicateurIncompletude(total.causes)),
      energie,
      detail);
  }

  function dessinerPied() {
    const prise = agregerElements(etat.lignes.map(calculable));
    const motif = motifBlocage();
    const v = prise.valeurs;
    const detail = detailPiedOuvert ? el('div', { class: 'pile' }, el('h2', { class: 'titre-bloc' }, 'Cette prise'), blocValeurs(v)) : null;
    const bouton = el('button', {
      class: 'bouton bouton--principal', style: 'flex: 2', type: 'button',
      disabled: Boolean(motif) || etat.enregistrement, 'aria-busy': etat.enregistrement ? 'true' : false,
      onclick: () => enregistrer(),
    }, etat.enregistrement ? 'Enregistrement…' : 'Enregistrer');
    remplacer(zones.pied,
      el('div', { class: 'fab-saisie' },
        el('button', { type: 'button', class: 'fab fab--petit', 'aria-label': 'Ajouter une base courante', onclick: ouvrirBases }, el('span', { 'aria-hidden': 'true' }, '★')),
        el('button', { type: 'button', class: 'fab', 'aria-label': 'Ajouter un aliment, une recette ou un plat préparé', onclick: ouvrirRecherche }, el('span', { 'aria-hidden': 'true' }, '+'))),
      el('div', { class: 'pied-contenu pile' },
        el('button', {
          class: 'total bouton--discret', type: 'button', style: 'border:0;background:none;padding:0;cursor:pointer;text-align:left',
          'aria-label': 'Afficher le détail des valeurs de la prise et de la journée', 'aria-expanded': String(detailPiedOuvert),
          onclick: () => { detailPiedOuvert = !detailPiedOuvert; dessinerPied(); },
        },
        el('span', { class: 'kcal' }, `${formaterValeur('energie_kcal', v.energie_kcal)} kcal`),
        el('span', { class: 'texte-secondaire' },
          `L ${formaterValeur('lipides_g', v.lipides_g)} · G ${formaterValeur('glucides_g', v.glucides_g)} · P ${formaterValeur('proteines_g', v.proteines_g)}`),
        indicateurIncompletude(prise.causes)),
        detail,
        blocJournee(prise)),
      motif && el('p', { class: 'texte-secondaire' }, motif),
      el('div', { class: 'ligne' },
        el('button', { class: 'bouton grandit', type: 'button', onclick: annuler }, 'Annuler'),
        bouton));
  }

  // ---------------------------------------------------------------- recherche unifiée (docs/03 §4.5)
  function ouvrirRecherche() {
    const { feuille, fermer } = ouvrirFeuille({ titre: 'Rechercher un élément', pleine: true, confirmerAbandon: false });
    const resultats = el('div', { role: 'listbox', 'aria-label': 'Résultats' });
    const champ = el('input', {
      class: 'saisie grandit', type: 'search', placeholder: 'Ajouter un aliment, une recette ou un plat préparé', autocomplete: 'off',
      'aria-label': 'Rechercher un aliment, une recette ou un plat préparé',
      oninput: () => majResultats(),
    });
    function majResultats() {
      const texte = champ.value.trim();
      const trouves = rechercherElements({ aliments: alimentsTous, recettes: recettesTous, plats: platsTous }, texte, { filtres });
      remplacer(resultats,
        recettesPlatsIndisponibles && bandeauErreur('Les recettes et plats préparés n\'ont pas pu être chargés : seuls les aliments sont proposés.', async () => {
          recettesPlatsIndisponibles = false;
          await chargerRecettesEtPlats();
          majResultats();
        }),
        filtres.types.size === 0 && el('p', { class: 'texte-secondaire', style: 'padding: 12px' }, 'Aucun type d\'élément sélectionné : ouvrez le filtre pour en choisir.'),
        trouves.map((r) => el('button', {
          class: 'resultat-recherche', type: 'button', role: 'option',
          // Un élément archivé reste visible si le filtre le demande, mais ne s'ajoute pas (RG-SUP-02).
          disabled: Boolean(r.objet.est_archive),
          'aria-label': `${NATURES[r.type_element].libelle} ${r.nom}${r.badge ? `, ${r.badge}` : ''}${r.objet.est_archive ? ', archivé, non ajoutable' : ''}`,
          onclick: () => { fermer(); ouvrirFeuilleElement(nouvelleLigne(r.type_element, r.objet), true); },
        },
        el('span', { 'aria-hidden': 'true' }, r.icone),
        el('span', { class: 'grandit' }, r.nom),
        r.type_element !== 'ALIMENT' && el('span', { class: 'texte-secondaire' }, NATURES[r.type_element].libelle),
        r.objet.est_archive && el('span', { class: 'badge' }, 'Archivé'),
        r.badge && el('span', { class: 'badge badge--ambre' }, r.badge))),
        texte && el('button', {
          class: 'resultat-recherche resultat-recherche--creer', type: 'button',
          onclick: () => {
            fermer();
            ouvrirCreationAliment({
              mandantId: contexte.mandant.id, nomInitial: texte,
              surCree: (aliment) => {
                aliments.push(aliment);
                aliments.sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
                alimentsTous.push(aliment);
                ouvrirFeuilleElement(nouvelleLigneAliment(aliment), true);
              },
            });
          },
        }, `Créer l'aliment « ${texte} »`),
        !texte && trouves.length === 0 && el('p', { class: 'texte-secondaire', style: 'padding: 12px' }, 'Votre référentiel est vide : saisissez un nom pour créer un aliment.'));
    }
    const boutonFiltre = el('button', {
      class: 'bouton', type: 'button', 'aria-haspopup': 'dialog',
      onclick: () => ouvrirFeuilleFiltre({
        filtres, donnees: { aliment: alimentsTous, recette: recettesTous, plat: platsTous },
        surChange: () => { majBoutonFiltre(boutonFiltre, filtres); majResultats(); },
      }),
    });
    majBoutonFiltre(boutonFiltre, filtres);
    remplacer(feuille,
      el('div', { class: 'ligne' }, champ, boutonFiltre, el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: fermer }, '✕')),
      resultats);
    majResultats();
    champ.focus();
  }

  // ---------------------------------------------------------------- feuille d'élément (docs/03 §5.4.2)
  function ouvrirFeuilleElement(ligneSource, estNouvelle = false) {
    const ligne = { ...ligneSource };
    const a = ligne.aliment;
    const { feuille, fermer, annuler } = ouvrirFeuille({ titre: nomElement(ligne) });
    const zoneErreur = el('div', { 'aria-live': 'polite' });
    const apercu = el('div');
    const objet = a ?? ligne.recette ?? ligne.plat_prepare;
    const majApercu = () => {
      const c = contributionElement(calculable(ligne));
      remplacer(apercu, blocValeurs(c.valeurs, a ? { indexGlycemique: a.index_glycemique } : {}), indicateurIncompletude(c.causes));
    };
    const elements = [el('div', { class: 'ligne ligne--espacee' },
      el('h2', {}, nomElement(ligne), ' ', badge(ligne)),
      el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Fermer', onclick: annuler }, '✕'))];
    if (ligne.type_element !== 'ALIMENT') {
      elements.push(el('p', { class: 'texte-secondaire' }, `${NATURES[ligne.type_element].icone} ${NATURES[ligne.type_element].libelle}`));
    }

    if (a && statutAliment(a) === 'NON_EVALUE') {
      elements.push(el('button', {
        class: 'bouton', type: 'button',
        onclick: () => { fermer(); completerAliment(a); },
      }, 'Compléter l\'aliment'));
    }
    let portion = null;
    if (ligne.type_element === 'ALIMENT' && a) {
      if (a.est_cuisinable) {
        const puces = el('div', { class: 'puces', role: 'group', 'aria-label': 'État à la pesée' });
        const aide = el('div');
        const dessinerPuces = () => {
          remplacer(puces, ['CRU', 'CUIT'].map((v) => el('button', {
            class: 'puce', type: 'button', 'aria-pressed': String(ligne.etat_aliment === v),
            onclick: () => { ligne.etat_aliment = v; dessinerPuces(); majApercu(); },
          }, v === 'CRU' ? 'Cru' : 'Cuit')));
          remplacer(aide, ligne.etat_aliment === 'CUIT' && a.rendement_cuisson == null
            ? el('p', { class: 'avertissement' }, 'Rendement de cuisson non renseigné : cette ligne compte pour 0.')
            : '');
        };
        dessinerPuces();
        elements.push(el('div', { class: 'champ' }, el('span', {}, 'État à la pesée'), puces, aide));
      }
      portion = el('input', {
        class: 'saisie', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: formaterNombre(ligne.portion_grammes),
        oninput: () => { const v = lireNombre(portion.value); ligne.portion_grammes = Number.isFinite(v) && v > 0 ? v : null; majApercu(); },
      });
      const zonePuces = el('div');
      elements.push(el('label', { class: 'champ' }, el('span', {}, 'Portion (g)'), portion), zonePuces);
      portionsSuggerees(a).then((portions) => {
        remplacer(zonePuces, pucesPortions(portions, (p) => {
          portion.value = formaterNombre(p.portion_grammes);
          portion.dispatchEvent(new Event('input'));
        }));
      });
    } else if (objet && !ligne.est_element_supprime) {
      // Recette ou plat préparé : sélecteur de portion (docs/03 §4.4). Le mode initial est celui de la
      // première portion suggérée tant que l'utilisateur n'a rien saisi.
      const zonePortion = el('div', { class: 'champ' }, el('span', {}, 'Portion'));
      const suggestions = portionsElement(ligne.type_element, objet);
      const montrerSelecteur = () => remplacer(zonePortion, el('span', {}, 'Portion'),
        selecteurPortion({ ligne, suggestions, nom: objet.nom, surChangement: majApercu }));
      montrerSelecteur();
      if (estNouvelle) {
        suggestions.then((portions) => {
          if (!portionVide(ligne)) return;
          const mode = modeInitial(ligne.type_element, modesDisponibles(ligne.type_element, poidsTotalElement(ligne)), portions);
          if (mode === ligne.mode_portion) return;
          Object.assign(ligne, portionDuMode(mode));
          montrerSelecteur();
          majApercu();
        });
      }
      elements.push(zonePortion);
    }
    const note = el('input', { class: 'saisie', type: 'text', value: ligne.note_libre ?? '', placeholder: 'ex. poêlé, fait maison', maxlength: '200' });
    elements.push(el('label', { class: 'champ' }, el('span', {}, 'Note libre'), note), apercu, zoneErreur);

    const valider = el('button', {
      class: 'bouton bouton--principal bouton--large', type: 'button',
      onclick: () => {
        if (ligne.type_element === 'ALIMENT' && a) {
          if (a.est_cuisinable && !ligne.etat_aliment) return remplacer(zoneErreur, bandeauErreur('Choisissez l\'état à la pesée : Cru ou Cuit.'));
          if (!(ligne.portion_grammes > 0)) return remplacer(zoneErreur, bandeauErreur('Saisissez une portion en grammes.'));
        } else if (!ligne.est_element_supprime) {
          const motif = motifPortionInvalide(ligne);
          if (motif) return remplacer(zoneErreur, bandeauErreur(motif));
        }
        ligne.note_libre = note.value.trim() || null;
        if (estNouvelle) etat.lignes.push(ligne);
        else etat.lignes = etat.lignes.map((l) => (l.cle === ligne.cle ? ligne : l));
        etat.modifie = true;
        fermer();
        dessinerLignes();
        dessinerPied();
      },
    }, estNouvelle ? 'Ajouter' : 'Mettre à jour');
    if (!estNouvelle) {
      elements.push(el('button', {
        class: 'bouton bouton--danger bouton--large', type: 'button',
        onclick: () => { etat.lignes = etat.lignes.filter((l) => l.cle !== ligne.cle); etat.modifie = true; fermer(); dessinerLignes(); dessinerPied(); },
      }, 'Retirer de la prise'));
    }
    elements.push(barreActions(el('button', { class: 'bouton bouton--large', type: 'button', onclick: annuler }, 'Annuler'), valider));
    remplacer(feuille, elements);
    majApercu();
    (portion ?? feuille.querySelector('.selecteur-portion input') ?? note).focus();
  }

  // ---------------------------------------------------------------- compléments d'aliment à la volée
  function appliquerAlimentModifie(aliment) {
    aliments = aliments.map((x) => (x.id === aliment.id ? aliment : x));
    alimentsTous = alimentsTous.map((x) => (x.id === aliment.id ? aliment : x));
    etat.lignes.forEach((l) => { if (l.aliment_id === aliment.id) l.aliment = aliment; });
    dessinerLignes();
    dessinerPied();
  }
  function renseignerRendement(aliment) {
    ouvrirRendement({ mandantId: contexte.mandant.id, aliment, surModifie: appliquerAlimentModifie });
  }
  function completerAliment(aliment) {
    ouvrirComplementAliment({ mandantId: contexte.mandant.id, aliment, surModifie: appliquerAlimentModifie });
  }

  // ---------------------------------------------------------------- enregistrement, abandon
  /** Enregistre la prise ; avec `passer`, reste sur l'écran (le passage enchaîne). Renvoie true si réussi. */
  async function enregistrer({ passer: pourPasser = false } = {}) {
    if (motifBlocage() || etat.enregistrement) return false;
    etat.enregistrement = true;
    remplacer(zones.erreur);
    dessinerPied();
    try {
      const id = await enregistrerPrise(contexte.mandant.id, {
        id: etat.id,
        type_prise_alimentaire_id: etat.typeId,
        horodatage_prise: instantLocal(etat.date, etat.heure).toISOString(),
        date_locale: etat.date,
      }, etat.lignes.filter((l) => !l.est_element_supprime));
      contexte.dateSelectionnee = etat.date;
      contexte.priseMiseEnEvidence = id;
      etat.modifie = false;
      notifier('Prise alimentaire enregistrée');
      if (pourPasser) {
        etat.enregistrement = false;
        return true;
      }
      naviguer('journal');
      return true;
    } catch (erreur) {
      etat.enregistrement = false;
      if (erreur.type === 'SESSION' && !(await renouvelerSession())) {
        dessinerPied();
        sessionExpiree();
        return false;
      }
      remplacer(zones.erreur, bandeauErreur(
        erreur.type === 'METIER' ? erreur.message : 'La prise alimentaire n\'a pas pu être enregistrée. Vérifiez votre connexion puis réessayez.',
        () => enregistrer()));
      dessinerPied();
      return false;
    }
  }

  async function sessionExpiree() {
    const ok = await confirmer({
      message: 'Votre session a expiré. Reconnectez-vous pour enregistrer cette prise alimentaire.',
      libelleOui: 'Se reconnecter',
    });
    if (!ok) return;
    conserverSaisie(contexte, etat);
    choisirMandant(contexte.mandant.code);
    try {
      await connexionGoogle(`${location.origin}${location.pathname}`);
    } catch (erreur) {
      sessionStorage.removeItem(CLE_SAISIE_EN_COURS);
      remplacer(zones.erreur, bandeauErreur(erreur.message));
    }
  }

  async function annuler() {
    if (etat.modifie && !(await confirmer({
      message: 'Abandonner cette saisie ? Les éléments ajoutés seront perdus.', libelleOui: 'Abandonner', libelleNon: 'Continuer la saisie', danger: true,
    }))) return;
    etat.modifie = false;
    naviguer(contexte.ecranPrecedent ?? 'accueil');
  }

  function dessiner() {
    dessinerContexte();
    dessinerLignes();
    dessinerPied();
    const contenu = el('div', { class: 'saisie-ecran' },
      zones.erreur,
      zones.contexte,
      zones.suggestions,
      zones.lignes);
    remplacer(conteneur, contenu, zones.pied);
    conteneur.parentElement?.prepend(enTete());
    activerPassage(contenu);
  }

  /** Glissement horizontal sur le contenu : prise suivante / précédente (F-EDIT-06, mêmes seuils que 4.13). */
  function activerPassage(surface) {
    arreterGlissement?.();
    arreterGlissement = null;
    if (!passageDisponible()) return;
    arreterGlissement = activerGlissementVues(surface, {
      // Rails (suggestions, bases), champs, commandes de ligne : le geste leur appartient.
      exclure: 'input, textarea, select, .glisser, .rail, .commandes',
      suivre: (dx) => {
        surface.style.transition = 'none';
        surface.style.transform = `translateX(${dx / 3}px)`;
      },
      conclure: (sens) => {
        surface.style.transition = '';
        surface.style.transform = '';
        if (sens !== 0) passer(sens);
      },
    });
  }

  // Avertissement natif si l'onglet est fermé pendant une saisie non enregistrée.
  const avantDeQuitter = (e) => { if (etat.modifie) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', avantDeQuitter);

  // Bouton Retour du smartphone : mêmes règles que ✕ (confirmation si la saisie est modifiée).
  let garde = inscrire(surRetour);
  async function surRetour() {
    if (etat.modifie && !(await confirmer({
      message: 'Abandonner cette saisie ? Les éléments ajoutés seront perdus.', libelleOui: 'Abandonner', libelleNon: 'Continuer la saisie', danger: true,
    }))) {
      garde = inscrire(surRetour);
      return;
    }
    etat.modifie = false;
    history.back(); // quitte l'écran de saisie vers l'écran précédent
  }

  charger();
  return () => {
    actif = false;
    arreterGlissement?.();
    garde.liberer({ historique: false });
    window.removeEventListener('beforeunload', avantDeQuitter);
  };
}
