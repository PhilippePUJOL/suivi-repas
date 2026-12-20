// Plats préparés (F-CAT-03, RG-REC-02, RG-SUP-01 à 04). Filtrage systématique par mandant_id.
import { supabase } from '../lib/supabase-client.js';
import { appeler } from './erreurs.js';
import { GRANDEURS_AGREGEABLES } from '../utils/grandeurs.js';

export const COLONNES_PLAT = ['id', 'nom', 'poids_total_g', 'nombre_parts', 'base_valeurs', ...GRANDEURS_AGREGEABLES, 'est_archive'].join(', ');

/** Tous les plats préparés du mandant, archivés compris, triés par nom. */
export async function listerPlatsPrepares(mandantId) {
  return appeler(
    () => supabase().from('plats_prepares').select(COLONNES_PLAT).eq('mandant_id', mandantId).order('nom'),
    'Impossible de charger les plats préparés.');
}

function ligne(champs) {
  const l = {
    nom: String(champs.nom).trim(),
    base_valeurs: champs.base_valeurs,
    poids_total_g: champs.poids_total_g ?? null,
    nombre_parts: champs.nombre_parts ?? null,
  };
  for (const g of GRANDEURS_AGREGEABLES) l[g] = champs[g] ?? null; // null = non renseigné (RG-REF-03)
  return l;
}

/** Crée un plat préparé : { nom, base_valeurs, poids_total_g, <8 grandeurs> }. */
export async function creerPlatPrepare(mandantId, champs) {
  return appeler(
    () => supabase().from('plats_prepares').insert({ mandant_id: mandantId, ...ligne(champs) }).select(COLONNES_PLAT).single(),
    'Le plat préparé n\'a pas pu être créé.');
}

/** Modifie un plat préparé (tous les champs sont réécrits : un champ vidé redevient non renseigné). */
export async function modifierPlatPrepare(mandantId, id, champs) {
  return appeler(
    () => supabase().from('plats_prepares').update(ligne(champs))
      .eq('id', id).eq('mandant_id', mandantId).select(COLONNES_PLAT).single(),
    'Le plat préparé n\'a pas pu être modifié.');
}

/** Nombre de prises alimentaires qui utilisent le plat préparé (RG-SUP-01). */
export async function compterUtilisationsPlat(mandantId, platId) {
  const elements = await appeler(
    () => supabase().from('elements_prise_alimentaire').select('prise_alimentaire_id')
      .eq('mandant_id', mandantId).eq('plat_prepare_id', platId),
    'Impossible de vérifier l\'usage du plat préparé.');
  return { prises: new Set(elements.map((e) => e.prise_alimentaire_id)).size, recettes: 0 };
}

/** Archivage logique (RG-SUP-02) ; restauration avec archive = false (RG-SUP-04). */
export async function archiverPlatPrepare(mandantId, id, archive = true) {
  await appeler(
    () => supabase().from('plats_prepares')
      .update({ est_archive: archive, archive_le: archive ? new Date().toISOString() : null })
      .eq('id', id).eq('mandant_id', mandantId),
    archive ? 'Le plat préparé n\'a pas pu être archivé.' : 'Le plat préparé n\'a pas pu être restauré.');
}

/** Suppression physique (RG-SUP-02, RG-SUP-03). */
export async function supprimerPlatPrepare(mandantId, id) {
  await appeler(
    () => supabase().from('plats_prepares').delete().eq('id', id).eq('mandant_id', mandantId),
    'Le plat préparé n\'a pas pu être supprimé.');
}
