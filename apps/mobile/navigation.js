// Contexte de session partagé et navigation, utilisés par app.js et par les écrans.
import { deconnexion } from '../../shared/services/auth.service.js';
import { oublierMandant } from '../../shared/services/mandant.service.js';
import { apresHistorique, denouer } from './historique.js';
import { dateLocale } from '../../shared/utils/fenetre-temporelle.js';

export const contexte = {
  session: null,
  mandant: null, // { id, code, libelle }
  dateSelectionnee: dateLocale(new Date()), // date partagée Accueil / Analyse / Journal (docs/03 §3.5)
  messageConnexion: null, // message à afficher sur l'écran de connexion
  ecranPrecedent: 'accueil', // retour après « Annuler » dans la saisie
  actionCentrale: null, // action « + » de l'écran affiché, déclenchée par le bouton d'action flottant (F-NAV-01)
  actionsCentrales: null, // actions nommées du menu du bouton flottant de l'écran affiché (Configuration > Cibles)
  creerDansReferentiel: null, // création d'un élément depuis le Référentiel affiché (aliment, recette, plat)
  creationDemandee: null, // création demandée depuis le menu du bouton flottant du référentiel, à ouvrir à l'arrivée
  priseMiseEnEvidence: null, // id de la prise enregistrée, mise en évidence dans le journal
  passagePrise: false, // la saisie suivante est ouverte par un passage d'une prise à l'autre (F-EDIT-06)
  bouclePrises: null, // { date, ids } : prises parcourues par ce passage, figées à l'ouverture de la saisie
};

// Action « + » propre à l'écran affiché, déclenchée par le bouton d'action flottant (docs/03 §3.2, F-NAV-01).
export function definirActionCentrale(fn) {
  contexte.actionCentrale = fn;
  return () => { if (contexte.actionCentrale === fn) contexte.actionCentrale = null; };
}

// Actions nommées du menu du bouton d'action flottant propres à l'écran affiché (docs/03 §3.2, §5.6.3).
export function definirActionsCentrales(table) {
  contexte.actionsCentrales = table;
  return () => { if (contexte.actionsCentrales === table) contexte.actionsCentrales = null; };
}

let rafraichir = () => {};
export function definirRafraichissement(fn) {
  rafraichir = fn;
}

export function naviguer(chemin) {
  denouer(); // retire les entrées d'historique des feuilles et gardes encore ouvertes
  apresHistorique(() => {
    const cible = `#/${chemin}`;
    if (location.hash === cible) rafraichir();
    else location.hash = cible;
  });
}

/** Redirection sans nouvelle entrée d'historique (route inconnue, accès refusé). */
export function rediriger(chemin) {
  apresHistorique(() => {
    history.replaceState(history.state, '', `#/${chemin}`);
    rafraichir();
  });
}

/** Déconnexion volontaire (ou compte non autorisé) : efface la session et le Mandant mémorisé. */
export async function quitterSession(message = null) {
  await deconnexion();
  oublierMandant({ appareil: true });
  contexte.session = null;
  contexte.mandant = null;
  contexte.messageConnexion = message;
  naviguer('connexion');
}

/** Retour au choix explicite du Mandant en gardant la session Google (RG-MND-02). */
export function choisirUnMandant(message = null) {
  oublierMandant();
  contexte.mandant = null;
  contexte.messageConnexion = message;
  naviguer('connexion');
}

/** Recharge entièrement l'application (changement de Mandant, RG-MND-04). */
export function recharger(chemin = 'accueil') {
  location.hash = `#/${chemin}`;
  location.reload();
}
