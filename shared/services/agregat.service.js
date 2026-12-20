// Lecture des prises alimentaires sur une période, pour les vues Semaine et 7 jours (F-DASH-03).
// Lecture seule ; les valeurs sont lues à la consultation, jamais figées (RG-CAL-06).
import { supabase } from '../lib/supabase-client.js';
import { appeler } from './erreurs.js';
import { COLONNES_ALIMENT } from './aliment.service.js';

const SELECTION = `
  id, type_prise_alimentaire_id, horodatage_prise, date_locale,
  type_prise_alimentaire:types_prise_alimentaire ( id, libelle, icone, est_archive ),
  elements:elements_prise_alimentaire (
    id, type_element, aliment_id, recette_id, plat_prepare_id, etat_aliment, mode_portion,
    portion_grammes, portion_pourcentage, portion_numerateur, portion_denominateur,
    est_element_supprime, libelle_element_supprime, position,
    aliment:aliments ( ${COLONNES_ALIMENT} ),
    recette:recettes ( id, nom, poids_total_net_g, nombre_parts, est_archive,
      compositions:compositions_recette ( aliment_id, etat_aliment, poids_g, est_element_supprime,
        aliment:aliments ( ${COLONNES_ALIMENT} ) ) ),
    plat_prepare:plats_prepares ( * )
  )`;

/** Prises alimentaires dont la date locale est comprise entre debut et fin inclus ('AAAA-MM-JJ'). */
export async function listerPrisesPeriode(mandantId, debut, fin) {
  return appeler(
    () => supabase().from('prises_alimentaires').select(SELECTION)
      .eq('mandant_id', mandantId).gte('date_locale', debut).lte('date_locale', fin)
      .order('horodatage_prise'),
    'Impossible de charger les prises alimentaires de la période.');
}
