// Agrégats par journée et par période (F-DASH-02, F-DASH-03, RG-CAL-03, RG-CIB-03).
// Fonctions pures. Une « prise » est celle lue par le service : { date_locale, type_prise_alimentaire, elements }.
import { agregerElements, agregerAgregats } from './calcul-nutritionnel.js';
import { valeursAZero, GRANDEURS_AGREGEABLES } from './grandeurs.js';
import { decalerDate } from './fenetre-temporelle.js';

/** Lundi de la semaine calendaire contenant la date 'AAAA-MM-JJ' (semaine du lundi au dimanche). */
export function lundiDeLaSemaine(date) {
  const [a, m, j] = date.split('-').map(Number);
  const jourSemaine = new Date(a, m - 1, j).getDay(); // 0 = dimanche
  return decalerDate(date, -((jourSemaine + 6) % 7));
}

/** Les 7 dates de la semaine calendaire (lundi à dimanche) contenant la date. */
export function joursDeLaSemaine(date) {
  const lundi = lundiDeLaSemaine(date);
  return Array.from({ length: 7 }, (_, i) => decalerDate(lundi, i));
}

/** Les 7 derniers jours se terminant à la date incluse (du plus ancien au plus récent). */
export function septDerniersJours(date) {
  return Array.from({ length: 7 }, (_, i) => decalerDate(date, i - 6));
}

/**
 * Agrégat de chaque jour de la liste : [{ date, nbPrises, agregat: { valeurs, causes, estIncomplet } }].
 * Un jour sans prise a un agrégat à zéro (RG-CIB-03 : il n'est pas positionné).
 */
export function agregatsParJour(prises, dates) {
  return dates.map((date) => {
    const duJour = prises.filter((p) => p.date_locale === date);
    return {
      date,
      nbPrises: duJour.length,
      agregat: duJour.length === 0
        ? { valeurs: valeursAZero(), causes: [], estIncomplet: false }
        : agregerAgregats(duJour.map((p) => agregerElements(p.elements))),
    };
  });
}

/**
 * Agrégat et moyenne journalière d'une période (RG-CAL-03, RG-CIB-03) : la moyenne porte sur les seuls
 * jours comportant au moins une prise alimentaire. Renvoie
 * { total, nbJoursAvecPrises, moyenne (valeurs ou null si aucun jour avec prise), causes, estIncomplet }.
 */
export function agregatPeriode(jours) {
  const avecPrises = jours.filter((j) => j.nbPrises > 0);
  const total = agregerAgregats(avecPrises.map((j) => j.agregat));
  let moyenne = null;
  if (avecPrises.length > 0) {
    moyenne = {};
    for (const g of GRANDEURS_AGREGEABLES) moyenne[g] = total.valeurs[g] / avecPrises.length;
  }
  return { total, nbJoursAvecPrises: avecPrises.length, moyenne, causes: total.causes, estIncomplet: total.estIncomplet };
}

/**
 * Répartition de l'énergie d'une journée par type de prise alimentaire (proposition docs/03 §5.2.1) :
 * [{ id, libelle, icone, energie_kcal, causes }], dans l'ordre du premier horodatage.
 */
export function repartitionParType(prises) {
  const parType = new Map();
  for (const p of prises) {
    const type = p.type_prise_alimentaire ?? { id: p.type_prise_alimentaire_id, libelle: 'Type inconnu', icone: '' };
    const a = agregerElements(p.elements);
    const courant = parType.get(type.id) ?? { id: type.id, libelle: type.libelle, icone: type.icone ?? '', energie_kcal: 0, causes: [] };
    courant.energie_kcal += a.valeurs.energie_kcal;
    courant.causes = [...new Set([...courant.causes, ...a.causes])];
    parType.set(type.id, courant);
  }
  return [...parType.values()];
}
