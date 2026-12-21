// Types de prise alimentaire : validation et présentation (RG-TMP-02, RG-TMP-03, RG-TMP-07, RG-TMP-08).
// Fonctions pures, sans DOM ni Supabase.
import { enMinutes, TOUS_LES_JOURS } from './fenetre-temporelle.js';

/** Jours de la semaine, numérotation ISO (1 = lundi … 7 = dimanche), libellés court et complet (RG-TMP-08). */
export const JOURS_SEMAINE = Object.freeze([
  { numero: 1, court: 'L', abrege: 'Lun', complet: 'lundi' },
  { numero: 2, court: 'M', abrege: 'Mar', complet: 'mardi' },
  { numero: 3, court: 'M', abrege: 'Mer', complet: 'mercredi' },
  { numero: 4, court: 'J', abrege: 'Jeu', complet: 'jeudi' },
  { numero: 5, court: 'V', abrege: 'Ven', complet: 'vendredi' },
  { numero: 6, court: 'S', abrege: 'Sam', complet: 'samedi' },
  { numero: 7, court: 'D', abrege: 'Dim', complet: 'dimanche' },
]);

/** Jours triés, sans doublon, bornés à 1..7. */
export function normaliserJours(jours) {
  return [...new Set((jours ?? []).map(Number))].filter((j) => Number.isInteger(j) && j >= 1 && j <= 7).sort((a, b) => a - b);
}

/** « Tous les jours », « Lun – Ven » (jours consécutifs), « Lun, Mer, Sam » ou « Week-end ». */
export function libelleJours(jours) {
  const l = normaliserJours(jours ?? TOUS_LES_JOURS);
  if (l.length === 7) return 'Tous les jours';
  if (l.length === 2 && l[0] === 6 && l[1] === 7) return 'Week-end';
  const nom = (n) => JOURS_SEMAINE[n - 1].abrege;
  if (l.length >= 3 && l.at(-1) - l[0] === l.length - 1) return `${nom(l[0])} – ${nom(l.at(-1))}`;
  return l.map(nom).join(', ');
}

/** 'HH:MM:SS' → 'HH:MM'. */
export function heureCourte(heure) {
  return String(heure ?? '').slice(0, 5);
}

/** Une fenêtre traverse minuit lorsque début > fin (RG-TMP-03). */
export function traverseMinuit(debut, fin) {
  return enMinutes(debut) > enMinutes(fin);
}

/** « 16:00 – 18:00 » ou « 23:00 – 05:00 · traverse minuit ». */
export function libelleFenetre(debut, fin) {
  const base = `${heureCourte(debut)} – ${heureCourte(fin)}`;
  return traverseMinuit(debut, fin) ? `${base} · traverse minuit` : base;
}

const HEURE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/** Validation d'un type avant enregistrement. Renvoie { erreur } ou { valeurs }. */
export function validerType({ libelle, icone, debut, fin, jours = TOUS_LES_JOURS }) {
  const l = String(libelle ?? '').trim();
  if (!l) return { erreur: 'Le libellé est obligatoire.' };
  if (!HEURE.test(String(debut ?? '')) || !HEURE.test(String(fin ?? ''))) {
    return { erreur: 'Renseignez l\'heure de début et l\'heure de fin.' };
  }
  if (enMinutes(debut) === enMinutes(fin)) return { erreur: 'L\'heure de début et l\'heure de fin doivent être différentes.' };
  const j = normaliserJours(jours);
  if (j.length === 0) return { erreur: 'Choisissez au moins un jour de la semaine.' };
  const i = String(icone ?? '').trim();
  return { valeurs: { libelle: l, icone: i || '🍽️', fenetre_debut: heureCourte(debut), fenetre_fin: heureCourte(fin), jours_semaine: j } };
}

/** Déplace l'élément d'index `de` vers l'index `vers` (nouveau tableau). */
export function deplacer(liste, de, vers) {
  if (de === vers || de < 0 || vers < 0 || de >= liste.length || vers >= liste.length) return [...liste];
  const copie = [...liste];
  const [x] = copie.splice(de, 1);
  copie.splice(vers, 0, x);
  return copie;
}

/**
 * Que peut-on faire de ce type (RG-TMP-07) ?
 * `nbPrises` : nombre de prises qui le référencent.
 * Renvoie { archiver, supprimer, raison } ; `raison` explique un refus.
 */
export function actionsPossibles(type, nbPrises) {
  if (type.est_type_par_defaut) {
    return { archiver: false, supprimer: false, raison: 'Désignez d\'abord un autre type par défaut.' };
  }
  if (nbPrises > 0) {
    return {
      archiver: !type.est_archive, supprimer: false,
      raison: `Ce type est utilisé par ${nbPrises} prise${nbPrises > 1 ? 's' : ''} alimentaire${nbPrises > 1 ? 's' : ''} : il ne peut qu'être archivé. L'historique reste intact.`,
    };
  }
  return { archiver: !type.est_archive, supprimer: true, raison: null };
}

/** Types actifs triés par priorité, et types archivés. */
export function separerTypes(types) {
  const actifs = types.filter((t) => !t.est_archive).sort((a, b) => a.priorite - b.priorite);
  const archives = types.filter((t) => t.est_archive).sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'));
  return { actifs, archives };
}

/** Icônes proposées dans le sélecteur de la fiche d'un type. */
export const ICONES_TYPES = Object.freeze(['🍽️', '☕', '🥐', '🍎', '🥪', '🍪', '🥂', '🌙', '🌌', '🍲', '🥗', '🍰', '🥤', '🍿']);
