// Calories actives de la journée (RG-ACT-01 à 03). Information seule, sans effet sur les cibles.
import { supabase } from '../lib/supabase-client.js';
import { appeler } from './erreurs.js';

/** Calories actives du jour (0 en l'absence de saisie). */
export async function lireCaloriesActives(mandantId, jour) {
  const lignes = await appeler(
    () => supabase().from('calories_actives_jour').select('kcal').eq('mandant_id', mandantId).eq('jour', jour),
    'Impossible de charger les calories actives.');
  return lignes.length ? Number(lignes[0].kcal) : 0;
}

/** Définit les calories actives du jour ; 0 supprime la saisie. */
export async function definirCaloriesActives(mandantId, jour, kcal) {
  await appeler(
    () => supabase().rpc('definir_calories_actives', { p_mandant_id: mandantId, p_jour: jour, p_kcal: kcal }),
    'Les calories actives n\'ont pas pu être enregistrées.');
}
