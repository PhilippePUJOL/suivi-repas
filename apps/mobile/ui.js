// Briques d'interface partagées par les écrans (docs/03 §4).
import { el, remplacer } from './dom.js';
import { GRANDEURS_AFFICHAGE, LIBELLES_GRANDEURS, UNITES_GRANDEURS } from '../../shared/utils/grandeurs.js';
import { formaterValeur, LIBELLES_CAUSES } from '../../shared/utils/calcul-nutritionnel.js';
import { libelleDate, decalerDate } from '../../shared/utils/fenetre-temporelle.js';
import { inscrire } from './historique.js';

// ---------- Notification brève (4 s)
let minuterieNotification = null;
export function notifier(message) {
  document.querySelector('.notification')?.remove();
  clearTimeout(minuterieNotification);
  const n = el('div', { class: 'notification', role: 'status' }, message);
  document.body.append(n);
  minuterieNotification = setTimeout(() => n.remove(), 4000);
}

// Notification de 4 s avec une action (« Annuler » après suppression ou archivage, docs/03 §5.3).
let minuterieAction = null;
export function notifierAvecAction(message, libelleAction, action) {
  document.querySelector('.notification')?.remove();
  clearTimeout(minuterieNotification);
  clearTimeout(minuterieAction);
  const retirer = () => { clearTimeout(minuterieAction); notification.remove(); };
  const notification = el('div', { class: 'notification notification--action', role: 'status' },
    el('span', {}, message),
    el('button', { class: 'bouton', type: 'button', onclick: () => { retirer(); action(); } }, libelleAction));
  document.body.append(notification);
  minuterieAction = setTimeout(retirer, 4000);
}

// Suppression annulable pendant 4 s (RG-LST-03) : rien n'est supprimé avant la fin du délai, donc l'annulation est toujours
// fidèle (même id, mêmes liens), y compris pour une suppression irréversible. `masquer` retire l'élément de l'affichage,
// `restituer` le réaffiche si l'utilisateur annule, `executer` supprime réellement (au bout de 4 s ou en quittant la page).
const suppressionsEnAttente = new Set();
export function supprimerAnnulable({ message, masquer, restituer, executer }) {
  let termine = false;
  const finir = () => { if (termine) return; termine = true; suppressionsEnAttente.delete(finir); clearTimeout(minuterie); return executer(); };
  const minuterie = setTimeout(finir, 4000);
  suppressionsEnAttente.add(finir);
  masquer();
  notifierAvecAction(message, 'Annuler', () => {
    if (termine) return;
    termine = true; suppressionsEnAttente.delete(finir); clearTimeout(minuterie);
    restituer();
  });
}
window.addEventListener('pagehide', () => { [...suppressionsEnAttente].forEach((f) => f()); });

// ---------- Bandeau d'erreur persistant avec « Réessayer »
export function bandeauErreur(message, reessayer) {
  return el('div', { class: 'bandeau-erreur', role: 'alert' },
    el('span', { class: 'grandit' }, message),
    reessayer && el('button', { class: 'bouton', type: 'button', onclick: reessayer }, 'Réessayer'));
}

// ---------- Indicateur d'incomplétude (triangle + texte accessible)
export function indicateurIncompletude(causes, surTap) {
  if (!causes || causes.length === 0) return null;
  const texte = causes.map((c) => LIBELLES_CAUSES[c]).join(' · ');
  return el(surTap ? 'button' : 'span', {
    class: surTap ? 'incompletude bouton--discret' : 'incompletude',
    type: surTap ? 'button' : undefined,
    title: texte,
    'aria-label': `Total incomplet : ${texte}`,
    onclick: surTap ? (e) => { e.stopPropagation(); surTap(); } : (e) => { e.stopPropagation(); notifier(texte); },
  }, '⚠');
}

// ---------- Bloc de valeurs complet (docs/03 §4.3)
const SOUS_GRANDEURS = new Set(['sucres_g', 'acides_gras_satures_g']);
export function blocValeurs(valeurs, { indexGlycemique } = {}) {
  const lignes = [];
  for (const g of GRANDEURS_AFFICHAGE) {
    const unite = UNITES_GRANDEURS[g];
    lignes.push(
      el('span', { class: SOUS_GRANDEURS.has(g) ? 'retrait' : '' }, LIBELLES_GRANDEURS[g]),
      el('span', { class: 'nombre' }, `${formaterValeur(g, valeurs[g])} ${unite}`));
  }
  if (indexGlycemique !== undefined) {
    lignes.push(el('span', {}, 'Index glycémique'), el('span', { class: 'nombre' }, formaterValeur('index_glycemique', indexGlycemique)));
  }
  return el('div', { class: 'valeurs' }, lignes);
}

// ---------- Feuille (panneau depuis le bas). Renvoie { fermer, annuler, feuille }.
// Chaque feuille inscrit une entrée d'historique : Retour la ferme (docs/03 §3.6).
// `fermer` ferme sans condition (après un enregistrement) ; `annuler` (✕, Annuler, voile, Échap, Retour)
// demande confirmation si des champs ont été modifiés.
export function ouvrirFeuille({ titre, pleine = false, surFermeture, confirmerAbandon = true } = {}) {
  const precedent = document.activeElement;
  const feuille = el('div', { class: `feuille${pleine ? ' feuille--pleine' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': titre });
  const voile = el('div', { class: 'voile' }, feuille);
  let fermee = false;
  let modifiee = false;
  let inscription = null;
  const surModification = () => { modifiee = true; };
  feuille.addEventListener('input', surModification);
  feuille.addEventListener('change', surModification);

  function terminer(historique) {
    if (fermee) return;
    fermee = true;
    inscription?.liberer({ historique });
    voile.remove();
    document.removeEventListener('keydown', surTouche);
    precedent?.focus?.();
    surFermeture?.();
  }
  const fermer = () => terminer(true);
  const doitConfirmer = () => (typeof confirmerAbandon === 'function' ? confirmerAbandon() : modifiee && confirmerAbandon);
  const peutFermer = async () => !doitConfirmer() || confirmer({
    message: 'Abandonner les modifications en cours ?', libelleOui: 'Abandonner', libelleNon: 'Continuer', danger: true,
  });
  const armer = () => { inscription = inscrire(surRetour); };
  async function surRetour() {
    if (fermee) return;
    if (await peutFermer()) terminer(false);
    else armer(); // la feuille reste ouverte : on remet l'entrée d'historique
  }
  const annuler = async () => { if (!fermee && await peutFermer()) fermer(); };
  const surTouche = (e) => { if (e.key === 'Escape' && [...document.querySelectorAll('.voile')].at(-1) === voile) annuler(); };
  voile.addEventListener('click', (e) => { if (e.target === voile) annuler(); });
  document.addEventListener('keydown', surTouche);
  document.body.append(voile);
  armer();
  return { feuille, fermer, annuler };
}

// ---------- Barre d'action fixée en bas d'une feuille ou d'un écran (docs/03 §4.9)
export function barreActions(...boutons) {
  return el('div', { class: 'barre-actions' }, boutons);
}

// ---------- Dialogue de confirmation (docs/03 §4.6). Renvoie une promesse booléenne.
export function confirmer({ message, libelleOui = 'Confirmer', libelleNon = 'Annuler', danger = false, archiver = false }) {
  return new Promise((resoudre) => {
    let reponse = false;
    const { feuille, fermer } = ouvrirFeuille({ titre: 'Confirmation', surFermeture: () => resoudre(reponse) });
    const oui = el('button', {
      class: `bouton bouton--large ${danger ? 'bouton--danger' : archiver ? 'bouton--archiver' : 'bouton--principal'}`, type: 'button',
      onclick: () => { reponse = true; fermer(); },
    }, libelleOui);
    remplacer(feuille,
      el('p', {}, message),
      el('div', { class: 'pile' }, oui,
        el('button', { class: 'bouton bouton--large', type: 'button', onclick: fermer }, libelleNon)));
    oui.focus();
  });
}

/**
 * Dialogue à plusieurs choix. Résout la `valeur` de l'option touchée, ou null si la feuille est fermée
 * autrement (Retour, voile).
 * @param {{titre?:string, message:string, options:{libelle:string, valeur:string, principal?:boolean, danger?:boolean}[]}} p
 */
export function choisir({ titre = 'Confirmation', message, options }) {
  return new Promise((resoudre) => {
    let reponse = null;
    const { feuille, fermer } = ouvrirFeuille({ titre, surFermeture: () => resoudre(reponse) });
    const boutons = options.map((o) => el('button', {
      class: `bouton bouton--large${o.principal ? ' bouton--principal' : ''}${o.danger ? ' bouton--danger' : ''}`, type: 'button',
      onclick: () => { reponse = o.valeur; fermer(); },
    }, o.libelle));
    remplacer(feuille, el('p', {}, message), el('div', { class: 'pile' }, boutons));
    boutons[0]?.focus();
  });
}

// ---------- Navigation de date (‹ date ›), sur la date partagée du contexte (docs/03 §3.5)
export function navigationDate(contexte, surChangement) {
  const champ = el('input', {
    type: 'date', class: 'visuellement-cache', value: contexte.dateSelectionnee, 'aria-label': 'Choisir une date',
    onchange: () => { if (champ.value) changer(champ.value); },
  });
  const libelle = el('button', {
    class: 'bouton bouton--discret date', type: 'button',
    onclick: () => (champ.showPicker ? champ.showPicker() : champ.focus()),
  }, libelleDate(contexte.dateSelectionnee));
  function changer(date) {
    contexte.dateSelectionnee = date;
    surChangement(date);
  }
  return el('div', { class: 'navigation-date' },
    el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Jour précédent', onclick: () => changer(decalerDate(contexte.dateSelectionnee, -1)) }, '‹'),
    libelle, champ,
    el('button', { class: 'bouton bouton--icone', type: 'button', 'aria-label': 'Jour suivant', onclick: () => changer(decalerDate(contexte.dateSelectionnee, 1)) }, '›'));
}

// ---------- État de chargement / vide
export function chargement(texte = 'Chargement…') {
  return el('p', { class: 'texte-secondaire', role: 'status', 'aria-live': 'polite' }, texte);
}
