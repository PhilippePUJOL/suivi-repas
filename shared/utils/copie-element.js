// Copie d'un élément du Référentiel (docs/02 §2.12, RG-CPY-01 à 05) : logique pure, sans accès réseau.
// Une copie est une CRÉATION PRÉREMPLIE : rien n'est écrit avant l'enregistrement de la fiche de création.
import { normaliserRecherche } from './recherche-texte.js';

/** Nom proposé pour la copie (RG-CPY-02). */
export function nomCopieParDefaut(nom) {
  return `${String(nom ?? '').trim()} (copie)`.trim();
}

/**
 * Vrai si `nom` est déjà porté par l'un des `noms` (comparaison tolérante à la casse et aux accents).
 * Indication non bloquante : aucune contrainte d'unicité (RG-CPY-02).
 */
export function nomDejaPris(nom, noms = []) {
  const cible = normaliserRecherche(nom).trim();
  return cible !== '' && noms.some((n) => normaliserRecherche(n).trim() === cible);
}

/**
 * Brouillon de création d'une copie (RG-CPY-01). `type` : 'ALIMENT' | 'RECETTE' | 'PLAT_PREPARE'.
 * Jamais copiés : identifiant, archivage, statut de base courante (et grammage), dérogation manuelle
 * « non évalué » ; une recette ne reprend pas ses lignes d'élément supprimé.
 */
export function preparerCopie(element, type, nom) {
  const { id: _id, ...reste } = element;
  const base = { ...reste, nom, est_archive: false };
  if (type === 'ALIMENT') return { ...base, est_base_courante: false, grammage_base_defaut: null, est_non_evalue_manuel: false };
  if (type === 'RECETTE') {
    const compositions = (element.compositions ?? [])
      .filter((c) => !c.est_element_supprime)
      .map(({ id: _cid, recette_id: _rid, ...c }) => ({ ...c }));
    return { ...base, compositions };
  }
  if (type === 'PLAT_PREPARE') return base;
  throw new Error(`Type d'élément inconnu : ${type}`);
}
