// Actions d'un élément du référentiel depuis la liste (glisser pour agir, docs/03 §5.5) : archiver, restaurer,
// supprimer (RG-SUP-01 à 04). Une seule implémentation pour les trois natures : aliment, recette, plat préparé.
import { confirmer, notifier, notifierAvecAction, supprimerAnnulable } from '../../ui.js';
import {
  archiverAliment, supprimerAliment, compterUtilisations,
} from '../../../../shared/services/aliment.service.js';
import { archiverRecette, supprimerRecette, compterUtilisationsRecette } from '../../../../shared/services/recette.service.js';
import {
  archiverPlatPrepare, supprimerPlatPrepare, compterUtilisationsPlat,
} from '../../../../shared/services/plat-prepare.service.js';
import { decisionSuppression, choisirModeSuppression } from './dialogues-referentiel.js';

const NATURES = {
  aliment: {
    archiver: archiverAliment, supprimer: supprimerAliment,
    archive: (n) => `« ${n} » est archivé : il ne sera plus proposé.`, restaure: (n) => `« ${n} » est de nouveau disponible.`,
    supprime: (n) => `« ${n} » est supprimé.`,
  },
  recette: {
    archiver: archiverRecette, supprimer: supprimerRecette,
    archive: (n) => `« ${n} » est archivée : elle ne sera plus proposée.`, restaure: (n) => `« ${n} » est de nouveau disponible.`,
    supprime: (n) => `« ${n} » est supprimée.`,
  },
  plat: {
    archiver: archiverPlatPrepare, supprimer: supprimerPlatPrepare,
    archive: (n) => `« ${n} » est archivé : il ne sera plus proposé.`, restaure: (n) => `« ${n} » est de nouveau disponible.`,
    supprime: (n) => `« ${n} » est supprimé.`,
  },
};

/**
 * Archive (archive = true) ou restaure (false) un élément. Renvoie true si l'opération a eu lieu.
 * L'archivage propose « Annuler » pendant 4 s ; `apresAnnulation` recharge l'affichage (liste, fiche).
 */
export async function archiverOuRestaurer(nature, mandantId, element, archive, apresAnnulation) {
  const n = NATURES[nature];
  try {
    await n.archiver(mandantId, element.id, archive);
    if (archive) {
      notifierAvecAction(n.archive(element.nom), 'Annuler', async () => {
        try {
          await n.archiver(mandantId, element.id, false);
        } catch (erreur) {
          notifier(erreur.message);
          return;
        }
        apresAnnulation?.();
      });
    } else {
      notifier(n.restaure(element.nom));
    }
    return true;
  } catch (erreur) {
    notifier(erreur.message);
    return false;
  }
}

async function decision(nature, mandantId, element) {
  if (nature === 'aliment') {
    const { prises, recettes } = await compterUtilisations(mandantId, element.id);
    if (prises === 0 && recettes === 0) {
      return (await confirmer({ message: `Supprimer définitivement « ${element.nom} » ?`, libelleOui: 'Supprimer', danger: true })) ? 'SUPPRIMER' : 'ANNULER';
    }
    const parties = [];
    if (prises > 0) parties.push(`${prises} prise${prises > 1 ? 's' : ''} alimentaire${prises > 1 ? 's' : ''}`);
    if (recettes > 0) parties.push(`${recettes} recette${recettes > 1 ? 's' : ''}`);
    const choix = await choisirModeSuppression('Supprimer un aliment utilisé', `Cet aliment est utilisé dans ${parties.join(' et ')}.`);
    if (choix !== 'SUPPRIMER') return choix;
    return (await confirmer({
      message: 'Les lignes concernées afficheront « Élément supprimé » et compteront pour 0. Cette action est définitive.',
      libelleOui: 'Supprimer définitivement', danger: true,
    })) ? 'SUPPRIMER' : 'ANNULER';
  }
  const utilisations = await (nature === 'recette' ? compterUtilisationsRecette : compterUtilisationsPlat)(mandantId, element.id);
  return decisionSuppression(nature, element.nom, utilisations);
}

/** Parcours de suppression : renvoie true si l'élément a été supprimé ou archivé (la liste est à recharger). */
export async function supprimerOuArchiver(nature, mandantId, element, { masquer, restituer, apres } = {}) {
  const n = NATURES[nature];
  let choix;
  try {
    choix = await decision(nature, mandantId, element);
  } catch (erreur) {
    notifier(erreur.message);
    return false;
  }
  if (choix === 'ARCHIVER') return archiverOuRestaurer(nature, mandantId, element, true);
  if (choix !== 'SUPPRIMER') return false;
  // Suppression différée de 4 s, annulable (RG-LST-03) : l'élément n'est supprimé qu'à la fin du délai. Renvoie false :
  // l'appelant ne recharge pas, `apres` s'en charge une fois la suppression faite.
  supprimerAnnulable({
    message: n.supprime(element.nom),
    masquer: () => masquer?.(),
    restituer: () => restituer?.(),
    executer: async () => {
      try {
        await n.supprimer(mandantId, element.id);
      } catch (erreur) {
        notifier(erreur.message);
        restituer?.();
        return;
      }
      apres?.();
    },
  });
  return false;
}
