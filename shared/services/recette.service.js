// Recettes (F-CAT-02, RG-REC-01, RG-SUP-01 à 04). Filtrage systématique par mandant_id.
import { supabase } from '../lib/supabase-client.js';
import { appeler } from './erreurs.js';
import { COLONNES_ALIMENT } from './aliment.service.js';
import { chargeRecette } from '../utils/recette-referentiel.js';

// Lecture avec la composition et les aliments : les valeurs sont toujours calculées à la
// consultation, jamais figées (RG-CAL-06).
const SELECTION_RECETTE = `
  id, nom, poids_total_net_g, nombre_parts, est_archive,
  compositions:compositions_recette (
    id, aliment_id, etat_aliment, poids_g, est_element_supprime, libelle_element_supprime, position,
    aliment:aliments ( ${COLONNES_ALIMENT} )
  )`;

function trierComposition(recette) {
  recette.compositions?.sort((a, b) => a.position - b.position);
  return recette;
}

/** Toutes les recettes du mandant, archivées comprises, avec leur composition, triées par nom. */
export async function listerRecettes(mandantId) {
  const recettes = await appeler(
    () => supabase().from('recettes').select(SELECTION_RECETTE).eq('mandant_id', mandantId).order('nom'),
    'Impossible de charger les recettes.');
  return recettes.map(trierComposition);
}

/**
 * Enregistre une recette et sa composition en une seule transaction (RPC enregistrer_recette) ;
 * création si id est absent. Renvoie l'identifiant de la recette.
 */
export async function enregistrerRecette(mandantId, { id = null, nom, poidsTotalNet, nombreParts = null, lignes }) {
  const { recette, compositions } = chargeRecette({ id, mandantId, nom, poidsTotalNet, nombreParts, lignes });
  return appeler(
    () => supabase().rpc('enregistrer_recette', { p_recette: recette, p_compositions: compositions }),
    'La recette n\'a pas pu être enregistrée. Vérifiez votre connexion puis réessayez.');
}

/** Nombre de prises alimentaires qui utilisent la recette (RG-SUP-01). Une recette n'entre pas dans une autre recette. */
export async function compterUtilisationsRecette(mandantId, recetteId) {
  const elements = await appeler(
    () => supabase().from('elements_prise_alimentaire').select('prise_alimentaire_id')
      .eq('mandant_id', mandantId).eq('recette_id', recetteId),
    'Impossible de vérifier l\'usage de la recette.');
  return { prises: new Set(elements.map((e) => e.prise_alimentaire_id)).size, recettes: 0 };
}

/** Archivage logique (RG-SUP-02) ; restauration avec archive = false (RG-SUP-04). */
export async function archiverRecette(mandantId, id, archive = true) {
  await appeler(
    () => supabase().from('recettes')
      .update({ est_archive: archive, archive_le: archive ? new Date().toISOString() : null })
      .eq('id', id).eq('mandant_id', mandantId),
    archive ? 'La recette n\'a pas pu être archivée.' : 'La recette n\'a pas pu être restaurée.');
}

/** Suppression physique (RG-SUP-02, RG-SUP-03) : les lignes de prise qui la référencent deviennent « Élément supprimé ». */
export async function supprimerRecette(mandantId, id) {
  await appeler(
    () => supabase().from('recettes').delete().eq('id', id).eq('mandant_id', mandantId),
    'La recette n\'a pas pu être supprimée.');
}
