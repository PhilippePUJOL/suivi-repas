// Analyse de la journée (E-07, F-ANA-01 à 03, RG-ANA-01 à 05). Fonctions pures, calculées côté client
// à partir des prises alimentaires du jour (docs/04 §2) : répartition par prise et classement des
// éléments par grandeur pivot. Valeurs absolues, sans arrondi intermédiaire (RG-CAL-01).
import { GRANDEURS_AGREGEABLES, estRenseigne } from './grandeurs.js';
import {
  contributionElement, agregerElements, agregerAgregats, poidsEquivalent, ratioPortion,
} from './calcul-nutritionnel.js';

function toutesNulles() {
  const v = {};
  for (const g of GRANDEURS_AGREGEABLES) v[g] = null;
  return v;
}

/**
 * Pour chaque grandeur, indique si la valeur de l'élément est renseignée (RG-ANA-04) :
 * - élément supprimé, objet absent, poids ou portion incalculable : aucune grandeur renseignée ;
 * - aliment, plat préparé : la grandeur de la source est renseignée ;
 * - recette : au moins un aliment exploitable de sa composition renseigne la grandeur.
 */
export function grandeursRenseignees(element) {
  const r = {};
  for (const g of GRANDEURS_AGREGEABLES) r[g] = false;
  if (element.est_element_supprime) return r;
  switch (element.type_element) {
    case 'ALIMENT': {
      const a = element.aliment;
      if (!a || poidsEquivalent(a, element.portion_grammes, element.etat_aliment) === null) return r;
      for (const g of GRANDEURS_AGREGEABLES) r[g] = estRenseigne(a[g]);
      return r;
    }
    case 'PLAT_PREPARE': {
      const p = element.plat_prepare;
      if (!p || ratioPortion(element, p.poids_total_g) === null) return r;
      for (const g of GRANDEURS_AGREGEABLES) r[g] = estRenseigne(p[g]);
      return r;
    }
    case 'RECETTE': {
      const rec = element.recette;
      if (!rec || ratioPortion(element, rec.poids_total_net_g) === null) return r;
      for (const c of rec.compositions ?? []) {
        if (c.est_element_supprime || !c.aliment) continue;
        if (poidsEquivalent(c.aliment, c.poids_g, c.etat_aliment) === null) continue;
        for (const g of GRANDEURS_AGREGEABLES) if (estRenseigne(c.aliment[g])) r[g] = true;
      }
      return r;
    }
    default:
      return r;
  }
}

/**
 * Valeurs d'un élément pour l'analyse : nombre (apport absolu consommé) ou null si non renseigné.
 * Renvoie { valeurs, causes }.
 */
export function valeursElementAnalyse(element) {
  const c = contributionElement(element);
  const renseignees = grandeursRenseignees(element);
  const valeurs = toutesNulles();
  for (const g of GRANDEURS_AGREGEABLES) if (renseignees[g]) valeurs[g] = c.valeurs[g];
  return { valeurs, causes: c.causes };
}

/** Part journalière (RG-ANA-03) : ratio sans arrondi, null si la valeur manque ou si le total est nul. */
export function partJournaliere(valeur, total) {
  if (valeur === null || valeur === undefined || !Number.isFinite(total) || total === 0) return null;
  return valeur / total;
}

/**
 * Analyse d'une journée. `prises` : prises alimentaires du jour avec leurs éléments
 * ({ id, horodatage_prise, type_prise_alimentaire, elements }).
 * Renvoie :
 * - prises : [{ prise, rang, valeurs, causes }] dans l'ordre chronologique (rang = teinte) ;
 * - total : agrégat de la journée { valeurs, causes, estIncomplet } (égal à la somme des prises) ;
 * - elements : [{ cle, prise, rangPrise, ordre, element, valeurs (nombre | null), causes, estSupprime }],
 *   une ligne par élément de prise alimentaire (RG-ANA-02).
 */
export function analyserJournee(prises) {
  const triees = [...prises].sort((a, b) => new Date(a.horodatage_prise) - new Date(b.horodatage_prise));
  const resumePrises = triees.map((prise, rang) => {
    const ag = agregerElements(prise.elements ?? []);
    return { prise, rang, valeurs: ag.valeurs, causes: ag.causes };
  });
  const total = agregerAgregats(resumePrises);
  const elements = [];
  triees.forEach((prise, rangPrise) => {
    (prise.elements ?? []).forEach((element, i) => {
      const { valeurs, causes } = valeursElementAnalyse(element);
      elements.push({
        cle: `${prise.id}:${element.id ?? i}`,
        prise, rangPrise, ordre: elements.length, element, valeurs, causes,
        estSupprime: Boolean(element.est_element_supprime) || causes.includes('ELEMENT_SUPPRIME'),
      });
    });
  });
  return { prises: resumePrises, total, elements };
}

/**
 * Segments de la barre empilée d'une grandeur (F-ANA-01) : une part par prise, dans l'ordre
 * chronologique. La somme des valeurs égale l'agrégat du jour.
 */
export function segmentsGrandeur(analyse, grandeur) {
  const total = analyse.total.valeurs[grandeur];
  return analyse.prises.map((p) => ({
    rang: p.rang,
    prise: p.prise,
    valeur: p.valeurs[grandeur],
    part: total > 0 ? p.valeurs[grandeur] / total : 0,
  }));
}

/**
 * Classement des éléments par grandeur pivot (F-ANA-02, RG-ANA-04). Sens 'desc' (défaut) ou 'asc'.
 * Les valeurs renseignées sont triées ; les valeurs non renseignées suivent, puis les éléments
 * supprimés, quel que soit le sens. À égalité, l'ordre chronologique est conservé.
 */
export function classerElements(elements, grandeur, sens = 'desc') {
  const signe = sens === 'asc' ? 1 : -1;
  const groupe = (e) => (e.estSupprime ? 2 : e.valeurs[grandeur] === null ? 1 : 0);
  return [...elements].sort((a, b) => {
    const ga = groupe(a);
    const gb = groupe(b);
    if (ga !== gb) return ga - gb;
    if (ga === 0 && a.valeurs[grandeur] !== b.valeurs[grandeur]) {
      return signe * (a.valeurs[grandeur] - b.valeurs[grandeur]);
    }
    return a.ordre - b.ordre;
  });
}
