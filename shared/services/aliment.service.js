// Aliments (RG-REF-02, F-CAT-01, F-EDIT-03). Filtrage systématique par mandant_id.
import { supabase } from '../lib/supabase-client.js';
import { appeler } from './erreurs.js';
import { GRANDEURS_ALIMENT } from '../utils/grandeurs.js';
import { CHAMPS_FORMATS } from '../utils/formats-aliment.js';

export const COLONNES_ALIMENT = [
  'id', 'nom', 'icone', 'est_cuisinable', 'rendement_cuisson', ...GRANDEURS_ALIMENT,
  'statut_evaluation', 'est_non_evalue_manuel', 'source', 'reference_externe', 'est_base_courante', 'grammage_base_defaut', ...CHAMPS_FORMATS, 'est_archive',
].join(', ');

/** Aliments actifs (non archivés) du mandant, triés par nom. */
export async function listerAlimentsActifs(mandantId) {
  return appeler(
    () => supabase().from('aliments').select(COLONNES_ALIMENT)
      .eq('mandant_id', mandantId).eq('est_archive', false).order('nom'),
    'Impossible de charger les aliments.');
}

/**
 * Crée un aliment (à la volée ou depuis le référentiel). Seuls nom et est_cuisinable sont
 * obligatoires ; le statut est calculé par la base (RG-REF-04).
 */
export async function creerAliment(mandantId, champs) {
  const ligne = { mandant_id: mandantId, nom: String(champs.nom).trim(), est_cuisinable: Boolean(champs.est_cuisinable) };
  for (const c of ['icone', 'rendement_cuisson', ...GRANDEURS_ALIMENT, 'est_non_evalue_manuel', 'source', 'reference_externe', 'est_base_courante', 'grammage_base_defaut', ...CHAMPS_FORMATS]) {
    if (champs[c] !== undefined && champs[c] !== null && champs[c] !== '') ligne[c] = champs[c];
  }
  if (!ligne.est_cuisinable) delete ligne.rendement_cuisson;
  return appeler(
    () => supabase().from('aliments').insert(ligne).select(COLONNES_ALIMENT).single(),
    'L\'aliment n\'a pas pu être créé.');
}

/** Tous les aliments du mandant, archivés compris (import : rapprochement des doublons ; export). */
export async function listerTousAliments(mandantId) {
  return appeler(
    () => supabase().from('aliments').select(COLONNES_ALIMENT).eq('mandant_id', mandantId).order('nom'),
    'Impossible de charger les aliments.');
}

/** Identifiants des aliments utilisés dans une prise alimentaire ou une recette (RG-ETAT-05). */
export async function listerIdsAlimentsUtilises(mandantId) {
  const [elements, compositions] = await Promise.all([
    appeler(() => supabase().from('elements_prise_alimentaire').select('aliment_id')
      .eq('mandant_id', mandantId).not('aliment_id', 'is', null), 'Impossible de vérifier l\'usage des aliments.'),
    appeler(() => supabase().from('compositions_recette').select('aliment_id')
      .eq('mandant_id', mandantId).not('aliment_id', 'is', null), 'Impossible de vérifier l\'usage des aliments.'),
  ]);
  return new Set([...elements, ...compositions].map((l) => l.aliment_id));
}

/**
 * Applique un import préparé par planifierImport (shared/utils/format-aliments.js), en une seule
 * transaction (RG-REF-07). Renvoie { crees, mis_a_jour }.
 */
export async function importerAliments(mandantId, operations) {
  const creations = operations.filter((o) => o.type === 'CREER').map((o) => o.valeurs);
  const misesAJour = operations.filter((o) => o.type === 'METTRE_A_JOUR').map((o) => ({ id: o.id, valeurs: o.valeurs }));
  return appeler(
    () => supabase().rpc('importer_aliments', { p_mandant_id: mandantId, p_creations: creations, p_mises_a_jour: misesAJour }),
    'L\'import n\'a pas pu être enregistré. Aucun aliment n\'a été modifié. Vérifiez votre connexion puis réessayez.');
}

/** Nombre de prises alimentaires et de recettes qui utilisent l'aliment (RG-SUP-01, RG-ETAT-05). */
export async function compterUtilisations(mandantId, alimentId) {
  const [elements, compositions] = await Promise.all([
    appeler(() => supabase().from('elements_prise_alimentaire').select('prise_alimentaire_id')
      .eq('mandant_id', mandantId).eq('aliment_id', alimentId), 'Impossible de vérifier l\'usage de l\'aliment.'),
    appeler(() => supabase().from('compositions_recette').select('recette_id')
      .eq('mandant_id', mandantId).eq('aliment_id', alimentId), 'Impossible de vérifier l\'usage de l\'aliment.'),
  ]);
  return {
    prises: new Set(elements.map((e) => e.prise_alimentaire_id)).size,
    recettes: new Set(compositions.map((c) => c.recette_id)).size,
  };
}

/** Archivage logique (RG-SUP-02) ; restauration avec est_archive = false (RG-SUP-04). */
export async function archiverAliment(mandantId, id, archive = true) {
  return modifierAliment(mandantId, id, { est_archive: archive, archive_le: archive ? new Date().toISOString() : null });
}

/** Suppression physique (RG-SUP-02, RG-SUP-03) : les lignes qui le référencent deviennent « Élément supprimé ». */
export async function supprimerAliment(mandantId, id) {
  await appeler(
    () => supabase().from('aliments').delete().eq('id', id).eq('mandant_id', mandantId),
    'L\'aliment n\'a pas pu être supprimé.');
}

/** Met à jour des champs d'un aliment (ex. rendement de cuisson renseigné à la volée). */
export async function modifierAliment(mandantId, id, champs) {
  return appeler(
    () => supabase().from('aliments').update(champs)
      .eq('id', id).eq('mandant_id', mandantId).select(COLONNES_ALIMENT).single(),
    'L\'aliment n\'a pas pu être modifié.');
}
