// Historique du navigateur et bouton Retour du smartphone (docs/03 §3.6).
// Chaque feuille ou modale ouverte, et chaque écran à saisie protégée, inscrit une entrée d'historique :
// Retour la referme (ou la garde décide) sans quitter l'écran. Fermer par l'interface remonte l'historique.
// Les retours demandés par l'interface sont asynchrones : les ouvertures et navigations qui suivent
// attendent (apresHistorique) pour ne pas se croiser avec eux.

let enAttente = 0; // retours d'historique demandés par l'interface et pas encore effectifs
let suites = [];
let minuterie = null;
const pile = []; // entrées inscrites, la plus récente en dernier

function terminerAttente() {
  clearTimeout(minuterie);
  enAttente = 0;
  const aExecuter = suites;
  suites = [];
  aExecuter.forEach((f) => f());
}

/** Exécute `fn` dès qu'aucun retour d'historique n'est en cours. */
export function apresHistorique(fn) {
  if (enAttente > 0) suites.push(fn);
  else fn();
}

function demanderRetour(n = 1) {
  enAttente += 1;
  history.go(-n);
  clearTimeout(minuterie);
  minuterie = setTimeout(terminerAttente, 800); // sécurité si l'événement n'arrive pas
}

/**
 * Inscrit une entrée d'historique. `surRetour()` est appelé quand l'utilisateur appuie sur Retour
 * (l'entrée est alors déjà retirée : elle peut être réinscrite si l'écran reste ouvert).
 * `liberer({ historique })` retire l'entrée ; avec `historique` (défaut), l'historique est aussi remonté.
 */
export function inscrire(surRetour) {
  const entree = { surRetour, active: false, retiree: false };
  apresHistorique(() => {
    if (entree.retiree) return;
    history.pushState({ entree: true }, '');
    pile.push(entree);
    entree.active = true;
  });
  return {
    liberer({ historique = true } = {}) {
      if (entree.retiree) return;
      entree.retiree = true;
      if (!entree.active) return;
      entree.active = false;
      const i = pile.indexOf(entree);
      if (i < 0) return;
      const estLaDerniere = i === pile.length - 1;
      pile.splice(i, 1);
      if (historique && estLaDerniere) demanderRetour();
    },
  };
}

/** Retire toutes les entrées inscrites avant un changement de route, en remontant l'historique d'un coup. */
export function denouer() {
  const n = pile.length;
  if (n === 0) return;
  pile.forEach((e) => { e.retiree = true; e.active = false; });
  pile.length = 0;
  demanderRetour(n);
}

// ---------------------------------------------------------------- garde de la racine
let avertiA = 0;
let notifierSortie = () => {};

/**
 * Empêche une sortie involontaire de l'application : arrivé au début de l'historique, un premier Retour
 * avertit, un second dans les 3 secondes quitte. À appeler une seule fois, au démarrage.
 */
export function installerGardeRacine(notifier) {
  notifierSortie = notifier;
  const ouverture = performance.getEntriesByType('navigation')[0]?.type;
  if (ouverture === 'navigate' && !history.state) {
    history.replaceState({ base: true }, '');
    history.pushState({ tampon: true }, '');
  }
}

window.addEventListener('popstate', () => {
  if (enAttente > 0) {
    enAttente -= 1;
    if (enAttente === 0) terminerAttente();
    return;
  }
  const derniere = pile.pop();
  if (derniere) {
    derniere.active = false;
    derniere.retiree = true;
    derniere.surRetour();
    return;
  }
  if (history.state?.base) {
    if (Date.now() - avertiA < 3000) {
      avertiA = 0;
      history.back(); // second Retour : sortie voulue
      return;
    }
    avertiA = Date.now();
    history.pushState({ tampon: true }, '');
    notifierSortie('Appuyez encore sur Retour pour quitter l\'application.');
  }
});
