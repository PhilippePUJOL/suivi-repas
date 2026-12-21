// Configuration : types de prise alimentaire, bases courantes, cibles et poids de référence
// (F-CFG-01, F-CFG-02, F-CFG-04). Filtrage systématique par mandant_id.
import { supabase } from '../lib/supabase-client.js';
import { appeler, ErreurService } from './erreurs.js';

// ------------------------------------------------------------------ types de prise alimentaire
const COLONNES_TYPE = 'id, libelle, icone, fenetre_debut, fenetre_fin, jours_semaine, priorite, est_type_par_defaut, est_archive';

/** Types de prise alimentaire du mandant, archivés compris, triés par priorité. */
export async function listerTypesPriseAlimentaire(mandantId) {
  return appeler(
    () => supabase().from('types_prise_alimentaire')
      .select(COLONNES_TYPE)
      .eq('mandant_id', mandantId)
      .order('est_archive')
      .order('priorite'),
    'Impossible de charger les types de prise alimentaire.');
}

/** Crée un type (priorité la plus basse) ; valeurs : sortie de validerType(). Renvoie l'id. */
export async function creerTypePriseAlimentaire(mandantId, valeurs) {
  return appeler(
    () => supabase().rpc('creer_type_prise_alimentaire', {
      p_mandant_id: mandantId, p_libelle: valeurs.libelle, p_icone: valeurs.icone,
      p_fenetre_debut: valeurs.fenetre_debut, p_fenetre_fin: valeurs.fenetre_fin, p_jours_semaine: valeurs.jours_semaine,
    }),
    'Le type n\'a pas pu être créé.');
}

/** Modifie libellé, icône, fenêtre et jours d'un type. */
export async function modifierTypePriseAlimentaire(mandantId, id, valeurs) {
  return appeler(
    () => supabase().from('types_prise_alimentaire').update({
      libelle: valeurs.libelle, icone: valeurs.icone,
      fenetre_debut: valeurs.fenetre_debut, fenetre_fin: valeurs.fenetre_fin, jours_semaine: valeurs.jours_semaine,
    }).eq('id', id).eq('mandant_id', mandantId),
    'Le type n\'a pas pu être modifié.');
}

/** Réordonnancement atomique : identifiants des types actifs, du plus prioritaire au moins prioritaire. */
export async function reordonnerTypes(mandantId, idsOrdonnes) {
  return appeler(
    () => supabase().rpc('reordonner_types_prise_alimentaire', { p_mandant_id: mandantId, p_ids_ordonnes: idsOrdonnes }),
    'L\'ordre des types n\'a pas pu être enregistré.');
}

/** Désigne le Type par défaut (l'ancien perd ce statut dans la même transaction). */
export async function designerTypeParDefaut(mandantId, id) {
  return appeler(
    () => supabase().rpc('designer_type_par_defaut', { p_mandant_id: mandantId, p_id: id }),
    'Le type par défaut n\'a pas pu être modifié.');
}

export async function archiverType(mandantId, id) {
  return appeler(
    () => supabase().from('types_prise_alimentaire').update({ est_archive: true })
      .eq('id', id).eq('mandant_id', mandantId),
    'Le type n\'a pas pu être archivé.');
}

/** Restaure un type archivé avec la priorité la plus basse (RG-TMP-07). */
export async function restaurerType(mandantId, id) {
  return appeler(
    () => supabase().rpc('restaurer_type_prise_alimentaire', { p_mandant_id: mandantId, p_id: id }),
    'Le type n\'a pas pu être restauré.');
}

/** Nombre de prises référençant le type (compté jusqu'à 1000 ; 1 suffit à interdire la suppression). */
export async function compterPrisesDuType(mandantId, id) {
  const lignes = await appeler(
    () => supabase().from('prises_alimentaires').select('id')
      .eq('mandant_id', mandantId).eq('type_prise_alimentaire_id', id).limit(1000),
    'Impossible de vérifier l\'usage du type.');
  return lignes.length;
}

/** Suppression physique d'un type non référencé (RG-TMP-07). */
export async function supprimerType(mandantId, id) {
  try {
    return await appeler(
      () => supabase().from('types_prise_alimentaire').delete().eq('id', id).eq('mandant_id', mandantId),
      'Le type n\'a pas pu être supprimé.');
  } catch (erreur) {
    if (erreur.cause?.code === '23503') {
      throw new ErreurService('METIER', 'Ce type est utilisé par des prises alimentaires : il ne peut qu\'être archivé.', erreur);
    }
    throw erreur;
  }
}

// ------------------------------------------------------------------ bases courantes (RG-REF-06)
const COLONNES_BASE = 'id, nom, icone, est_base_courante, grammage_base_defaut';

/** Aliments actifs désignés comme bases courantes, triés par nom. */
export async function listerBasesCourantes(mandantId) {
  return appeler(
    () => supabase().from('aliments').select(COLONNES_BASE)
      .eq('mandant_id', mandantId).eq('est_archive', false).eq('est_base_courante', true).order('nom'),
    'Impossible de charger les bases courantes.');
}

/** Aliments actifs qui ne sont pas encore des bases courantes (choix d'un ajout). */
export async function listerAlimentsCandidats(mandantId) {
  return appeler(
    () => supabase().from('aliments').select(COLONNES_BASE)
      .eq('mandant_id', mandantId).eq('est_archive', false).eq('est_base_courante', false).order('nom'),
    'Impossible de charger les aliments.');
}

/** Désigne (ou retire) une base courante ; grammage : nombre > 0 ou null. */
export async function definirBaseCourante(mandantId, alimentId, estBase, grammage = null) {
  return appeler(
    () => supabase().from('aliments').update({
      est_base_courante: estBase, grammage_base_defaut: estBase ? grammage : null,
    }).eq('id', alimentId).eq('mandant_id', mandantId),
    estBase ? 'La base courante n\'a pas pu être enregistrée.' : 'La base courante n\'a pas pu être retirée.');
}

/** Modifie le grammage par défaut d'une base courante (nombre > 0 ou null). */
export async function modifierGrammageBase(mandantId, alimentId, grammage) {
  return appeler(
    () => supabase().from('aliments').update({ grammage_base_defaut: grammage })
      .eq('id', alimentId).eq('mandant_id', mandantId),
    'Le grammage n\'a pas pu être enregistré.');
}

// ------------------------------------------------------------------ cibles (RG-CIB-01 à 07)
const COLONNES_CIBLE = 'id, grandeur, forme_cible, base_cible, valeur_cible, valeur_basse, valeur_haute';

export async function listerCibles(mandantId) {
  const lignes = await appeler(
    () => supabase().from('cibles_nutritionnelles').select(COLONNES_CIBLE).eq('mandant_id', mandantId),
    'Impossible de charger les cibles nutritionnelles.');
  const num = (v) => (v === null || v === undefined ? null : Number(v));
  return lignes.map((c) => ({ ...c, valeur_cible: num(c.valeur_cible), valeur_basse: num(c.valeur_basse), valeur_haute: num(c.valeur_haute) }));
}

/** Crée ou remplace la cible d'une grandeur ; `ligne` : sortie de validerCible(). `id` : cible existante. */
export async function enregistrerCible(mandantId, ligne, id = null) {
  if (id) {
    return appeler(
      () => supabase().from('cibles_nutritionnelles').update({ ...ligne })
        .eq('id', id).eq('mandant_id', mandantId),
      'La cible n\'a pas pu être enregistrée.');
  }
  return appeler(
    () => supabase().from('cibles_nutritionnelles').insert({ ...ligne, mandant_id: mandantId }),
    'La cible n\'a pas pu être enregistrée.');
}

export async function supprimerCible(mandantId, id) {
  return appeler(
    () => supabase().from('cibles_nutritionnelles').delete().eq('id', id).eq('mandant_id', mandantId),
    'La cible n\'a pas pu être supprimée.');
}

/** Rétablit les cibles de départ (RG-CIB-07) : ni l'énergie ni le poids ne changent. */
export async function retablirCiblesDeDepart(mandantId) {
  return appeler(
    () => supabase().rpc('retablir_cibles_de_depart', { p_mandant_id: mandantId }),
    'Les cibles de départ n\'ont pas pu être rétablies.');
}

// ------------------------------------------------------------------ poids de référence (RG-CIB-06)
/** Historique du poids, du plus récent au plus ancien. */
export async function listerPoidsReference(mandantId) {
  const lignes = await appeler(
    () => supabase().from('poids_reference').select('id, date_effet, poids_kg')
      .eq('mandant_id', mandantId).order('date_effet'),
    'Impossible de charger le poids de référence.');
  return [...lignes].sort((a, b) => (a.date_effet < b.date_effet ? 1 : -1)).map((l) => ({ ...l, poids_kg: Number(l.poids_kg) }));
}

function traduireDoublonDate(erreur) {
  if (erreur.cause?.code === '23505') {
    throw new ErreurService('METIER', 'Un poids existe déjà à cette date d\'effet. Modifiez-le depuis l\'historique.', erreur);
  }
  throw erreur;
}

export async function ajouterPoidsReference(mandantId, dateEffet, poidsKg) {
  try {
    return await appeler(
      () => supabase().from('poids_reference').insert({ mandant_id: mandantId, date_effet: dateEffet, poids_kg: poidsKg }),
      'Le poids n\'a pas pu être enregistré.');
  } catch (erreur) { return traduireDoublonDate(erreur); }
}

export async function modifierPoidsReference(mandantId, id, dateEffet, poidsKg) {
  try {
    return await appeler(
      () => supabase().from('poids_reference').update({ date_effet: dateEffet, poids_kg: poidsKg })
        .eq('id', id).eq('mandant_id', mandantId),
      'Le poids n\'a pas pu être modifié.');
  } catch (erreur) { return traduireDoublonDate(erreur); }
}

export async function supprimerPoidsReference(mandantId, id) {
  return appeler(
    () => supabase().from('poids_reference').delete().eq('id', id).eq('mandant_id', mandantId),
    'Le poids n\'a pas pu être supprimé.');
}
