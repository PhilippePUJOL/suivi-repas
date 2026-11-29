// Calories actives de la journée (RG-ACT-01 à 03). Elles s'ajoutent à la cible d'énergie pour former la
// référence énergétique de la journée (RG-ACT-03).
import { supabase } from '../lib/supabase-client.js';
import { appeler } from './erreurs.js';

/** Calories actives du jour (0 en l'absence de saisie). */
export async function lireCaloriesActives(mandantId, jour) {
  const lignes = await appeler(
    () => supabase().from('calories_actives_jour').select('kcal').eq('mandant_id', mandantId).eq('jour', jour),
    'Impossible de charger les calories actives.');
  return lignes.length ? Number(lignes[0].kcal) : 0;
}

/** Calories actives d'une période : { 'AAAA-MM-JJ': kcal } (jours sans saisie absents, donc 0). */
export async function lireCaloriesActivesPeriode(mandantId, debut, fin) {
  const lignes = await appeler(
    () => supabase().from('calories_actives_jour').select('jour, kcal').eq('mandant_id', mandantId).gte('jour', debut).lte('jour', fin),
    'Impossible de charger les calories actives.');
  return Object.fromEntries(lignes.map((l) => [l.jour, Number(l.kcal)]));
}

/** Définit les calories actives du jour ; 0 supprime la saisie. */
export async function definirCaloriesActives(mandantId, jour, kcal) {
  await appeler(
    () => supabase().rpc('definir_calories_actives', { p_mandant_id: mandantId, p_jour: jour, p_kcal: kcal }),
    'Les calories actives n\'ont pas pu être enregistrées.');
}
