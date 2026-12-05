// Sensibilité de la recherche, transverse à toute l'application (docs/04 §Recherche, docs/03 §4.5).
// Une seule définition : insensible à la casse, aux accents et aux ligatures « œ » / « æ ».
// Toute recherche textuelle (référentiel, recherche unifiée, bases courantes, icônes) passe par ce module.

const LIGATURES = { 'œ': 'oe', 'Œ': 'oe', 'æ': 'ae', 'Æ': 'ae', 'ß': 'ss' };

/** Forme normalisée : minuscules, sans accents, ligatures développées, espaces compactés. */
export function normaliserRecherche(texte) {
  return String(texte ?? '')
    .replace(/[œŒæÆß]/g, (c) => LIGATURES[c])
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Mots de la requête, normalisés. */
export function motsRecherche(requete) {
  return normaliserRecherche(requete).split(' ').filter(Boolean);
}

/** Vrai si tous les mots de la requête figurent dans le texte ; une requête vide correspond à tout. */
export function correspondRecherche(texte, requete) {
  const mots = motsRecherche(requete);
  if (!mots.length) return true;
  const cible = normaliserRecherche(texte);
  return mots.every((m) => cible.includes(m));
}
