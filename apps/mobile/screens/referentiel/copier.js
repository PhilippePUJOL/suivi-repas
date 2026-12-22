// Copie d'un élément du Référentiel (docs/02 §2.12, RG-CPY-01 à 05) : feuille Copier (nom), puis fiche de
// CRÉATION préremplie. Rien n'existe avant l'enregistrement de cette fiche (RG-CPY-03).
// Dépendance circulaire avec les trois fiches (qui proposent « Copier » dans leur menu ⋮) : sans effet,
// les liaisons ne sont utilisées qu'à l'appel.
import { demanderNomCopie } from '../../feuille-copier.js';
import { preparerCopie } from '../../../../shared/utils/copie-element.js';
import { listerTousAliments } from '../../../../shared/services/aliment.service.js';
import { listerRecettes } from '../../../../shared/services/recette.service.js';
import { listerPlatsPrepares } from '../../../../shared/services/plat-prepare.service.js';
import { ouvrirFicheAliment } from './fiche-aliment.js';
import { ouvrirFicheRecette } from './fiche-recette.js';
import { ouvrirFichePlat } from './fiche-plat.js';

const LISTEURS = { ALIMENT: listerTousAliments, RECETTE: listerRecettes, PLAT_PREPARE: listerPlatsPrepares };

/**
 * @param {object} p
 * @param {string} p.mandantId
 * @param {'ALIMENT'|'RECETTE'|'PLAT_PREPARE'} p.type
 * @param {object} p.element élément d'origine (ligne complète : compositions pour une recette)
 * @param {string[]|(()=>Promise<string[]>|string[])} [p.noms] noms existants du même type ; par défaut chargés à la demande
 * @param {Function} [p.surChange] appelé après l'enregistrement de la copie : (aliment) | (idRecette) | (plat)
 */
export async function copierElement({ mandantId, type, element, noms, surChange }) {
  const nom = await demanderNomCopie({
    type, nomOriginal: element.nom,
    noms: noms ?? (async () => (await LISTEURS[type](mandantId)).map((o) => o.nom)),
  });
  if (nom === null) return false;
  const modele = preparerCopie(element, type, nom);
  if (type === 'ALIMENT') ouvrirFicheAliment({ mandantId, modele, surChange });
  else if (type === 'RECETTE') ouvrirFicheRecette({ mandantId, modele, surChange });
  else ouvrirFichePlat({ mandantId, modele, surChange });
  return true;
}
