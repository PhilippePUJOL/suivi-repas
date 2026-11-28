// Cibles nutritionnelles et poids de référence : lecture seule pour l'accueil (RG-CIB-01, RG-CIB-06).
// L'écriture relève de la Configuration. Filtrage systématique par mandant_id (la RLS filtre l'utilisateur).
import { supabase } from '../lib/supabase-client.js';
import { appeler } from './erreurs.js';

/** Cibles nutritionnelles du mandant (au plus une par grandeur). */
export async function listerCibles(mandantId) {
  return appeler(
    () => supabase().from('cibles_nutritionnelles')
      .select('id, grandeur, forme_cible, base_cible, valeur_cible, valeur_basse, valeur_haute')
      .eq('mandant_id', mandantId),
    'Impossible de charger les cibles nutritionnelles.');
}

/** Historique du poids de référence du mandant (date d'effet décroissante). */
export async function listerPoidsReference(mandantId) {
  return appeler(
    () => supabase().from('poids_reference')
      .select('id, date_effet, poids_kg')
      .eq('mandant_id', mandantId)
      .order('date_effet', { ascending: false }),
    'Impossible de charger le poids de référence.');
}
