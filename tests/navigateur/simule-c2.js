// Client Supabase simulé du chantier C2 (saisie des recettes et plats préparés) : combine, sans les modifier,
// les données et extensions de B (historique, bases courantes), A2 (cibles, poids de référence) et C1
// (recettes, plats préparés) et résout les relations recette / plat préparé des éléments de prise.
import { clientSimuleB } from './simule-b.js';
import './simule-a2.js';
import './simule-c1.js';
import { clientSimule } from './client-simule.js';
import { dateLocale, decalerDate } from '../../shared/utils/fenetre-temporelle.js';

const { base } = clientSimule;
const M = 'm-test';
const aujourdhui = dateLocale(new Date());
const type = (libelle) => base.types_prise_alimentaire.find((t) => t.libelle === libelle).id;

// Données propres à C2 : un plat préparé sans poids total, une recette récente à copier.
const vide = { energie_kcal: null, glucides_g: null, sucres_g: null, lipides_g: null, acides_gras_satures_g: null, proteines_g: null, fibres_g: null, sel_g: null };
base.plats_prepares.push(
  { id: 'p-3', mandant_id: M, nom: 'Pizza du traiteur', base_valeurs: 'PLAT_ENTIER', poids_total_g: null, ...vide,
    energie_kcal: 1600, glucides_g: 190, sucres_g: 12, lipides_g: 60, acides_gras_satures_g: 25, proteines_g: 70, fibres_g: 9, sel_g: 7, est_archive: false },
  // plat dont une valeur n'est pas renseignée → Partiellement évalué
  { id: 'p-4', mandant_id: M, nom: 'Soupe maison (partielle)', base_valeurs: 'PLAT_ENTIER', poids_total_g: 500, ...vide, energie_kcal: 250, glucides_g: 30, lipides_g: 8, proteines_g: 10, est_archive: false },
);

function priseRecette(decalage, heure, libelleType, lignes) {
  const date = decalerDate(aujourdhui, -decalage);
  const id = `p-c2-${date}-${heure}`;
  base.prises_alimentaires.push({ id, mandant_id: M, type_prise_alimentaire_id: type(libelleType), horodatage_prise: `${date}T${heure}:00`, date_locale: date });
  lignes.forEach((l, position) => base.elements_prise_alimentaire.push({
    id: `${id}-${position}`, prise_alimentaire_id: id, mandant_id: M, aliment_id: null, recette_id: null, plat_prepare_id: null, etat_aliment: null,
    mode_portion: 'FRACTION', portion_grammes: null, portion_pourcentage: null, portion_numerateur: null, portion_denominateur: null,
    note_libre: null, est_element_supprime: false, libelle_element_supprime: null, position, ...l,
  }));
}
// Hier au dîner : un quart de « Gâteau au yaourt » ; avant-hier : 150 % de « Pizza du traiteur ».
priseRecette(1, '20:10', 'Dîner', [
  { type_element: 'RECETTE', recette_id: 'r-2', mode_portion: 'FRACTION', portion_numerateur: 1, portion_denominateur: 4 },
]);
priseRecette(2, '20:20', 'Dîner', [
  { type_element: 'PLAT_PREPARE', plat_prepare_id: 'p-3', mode_portion: 'POURCENTAGE', portion_pourcentage: 150 },
  { type_element: 'RECETTE', recette_id: 'r-1', mode_portion: 'GRAMMES', portion_grammes: 200 },
]);

function recetteComplete(r) {
  return {
    ...r,
    compositions: base.compositions_recette.filter((c) => c.recette_id === r.id)
      .map((c) => ({ ...c, aliment: base.aliments.find((a) => a.id === c.aliment_id) ?? null })),
  };
}

function enrichir(q) {
  const origine = q.then.bind(q);
  q.then = (ok, ko) => origine((res) => {
    if (!res.data) return res;
    if (q.table === 'recettes' && q.operation === 'select') {
      res.data = Array.isArray(res.data) ? res.data.map(recetteComplete) : recetteComplete(res.data);
    }
    if (q.table === 'prises_alimentaires' && q.operation === 'select') {
      const avecRelations = (p) => ({
        ...p,
        elements: (p.elements ?? []).map((e) => ({
          ...e,
          recette: e.recette_id ? recetteComplete(base.recettes.find((r) => r.id === e.recette_id)) : null,
          plat_prepare: e.plat_prepare_id ? base.plats_prepares.find((x) => x.id === e.plat_prepare_id) ?? null : null,
        })),
      });
      res.data = Array.isArray(res.data) ? res.data.map(avecRelations) : avecRelations(res.data);
    }
    return res;
  }).then(ok, ko);
  return q;
}

export const clientSimuleC2 = {
  ...clientSimuleB,
  from: (table) => {
    if (table === 'recettes' || table === 'plats_prepares') base[table] ??= [];
    return enrichir(clientSimuleB.from(table));
  },
};
