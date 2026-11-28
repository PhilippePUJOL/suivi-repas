// Client Supabase simulé du chantier C1 (recettes et plats préparés) : étend client-simule.js
// sans le modifier. Données de départ : une recette avec un élément supprimé, un plat préparé, des archivés.
import { clientSimule } from './client-simule.js';

const { base } = clientSimule;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 100;
const id = (p) => `${p}-c1-${++n}`;

const aliment = (nom) => base.aliments.find((a) => a.nom === nom);
base.recettes ??= [];
base.plats_prepares ??= [];
const riz = aliment('Riz basmati');
const huile = aliment("Huile d'olive");
const poulet = aliment('Filet de poulet');
const moutarde = aliment('Moutarde');

const r1 = { id: 'r-1', mandant_id: 'm-test', nom: 'Poulet au riz', poids_total_net_g: 600, est_archive: false };
const r2 = { id: 'r-2', mandant_id: 'm-test', nom: 'Gâteau au yaourt', poids_total_net_g: null, est_archive: false };
const r3 = { id: 'r-3', mandant_id: 'm-test', nom: 'Vieille recette', poids_total_net_g: null, est_archive: true };
base.recettes.push(r1, r2, r3);
base.compositions_recette.push(
  { id: 'c-1', recette_id: 'r-1', mandant_id: 'm-test', aliment_id: riz.id, etat_aliment: 'CUIT', poids_g: 300, est_element_supprime: false, libelle_element_supprime: null, position: 0 },
  { id: 'c-2', recette_id: 'r-1', mandant_id: 'm-test', aliment_id: poulet.id, etat_aliment: 'CRU', poids_g: 200, est_element_supprime: false, libelle_element_supprime: null, position: 1 },
  { id: 'c-3', recette_id: 'r-1', mandant_id: 'm-test', aliment_id: null, etat_aliment: null, poids_g: 15, est_element_supprime: true, libelle_element_supprime: 'Élément supprimé', position: 2 },
  { id: 'c-4', recette_id: 'r-2', mandant_id: 'm-test', aliment_id: huile.id, etat_aliment: null, poids_g: 40, est_element_supprime: false, libelle_element_supprime: null, position: 0 },
  { id: 'c-5', recette_id: 'r-3', mandant_id: 'm-test', aliment_id: moutarde.id, etat_aliment: null, poids_g: 10, est_element_supprime: false, libelle_element_supprime: null, position: 0 });
const vide = { energie_kcal: null, glucides_g: null, sucres_g: null, lipides_g: null, acides_gras_satures_g: null, proteines_g: null, fibres_g: null, sel_g: null };
base.plats_prepares.push(
  { id: 'p-1', mandant_id: 'm-test', nom: 'Lasagnes surgelées', base_valeurs: 'PAR_100G', poids_total_g: 400, ...vide, energie_kcal: 150, glucides_g: 15, lipides_g: 6, proteines_g: 8, est_archive: false },
  { id: 'p-2', mandant_id: 'm-test', nom: 'Quiche du traiteur', base_valeurs: 'PLAT_ENTIER', poids_total_g: null, energie_kcal: 1800, glucides_g: 120, sucres_g: 8, lipides_g: 110, acides_gras_satures_g: 50, proteines_g: 60, fibres_g: 6, sel_g: 6, est_archive: true });
// Une prise qui utilise la recette r-1 (décompte d'usage de la suppression).
base.elements_prise_alimentaire.push({ id: 'e-c1', prise_alimentaire_id: 'pr-c1', mandant_id: 'm-test', type_element: 'RECETTE', recette_id: 'r-1', aliment_id: null, plat_prepare_id: null });

function enrichir(q) {
  const origine = q.then.bind(q);
  q.then = (ok, ko) => origine((res) => {
    if (q.table === 'recettes' && q.operation === 'select' && res.data) {
      const ajoute = (r) => ({
        ...r,
        compositions: base.compositions_recette.filter((c) => c.recette_id === r.id)
          .map((c) => ({ ...c, aliment: base.aliments.find((a) => a.id === c.aliment_id) ?? null })),
      });
      res.data = Array.isArray(res.data) ? res.data.map(ajoute) : ajoute(res.data);
    }
    return res;
  }).then(ok, ko);
  if (q.table === 'recettes' && q.operation === 'delete') { /* cascade ci-dessous */ }
  return q;
}

function enregistrerRecette({ p_recette: r, p_compositions: lignes }) {
  if (!r.nom?.trim()) return { data: null, error: { message: 'Saisissez le nom de la recette.', code: 'P0001' } };
  if (!lignes.length) return { data: null, error: { message: 'Ajoutez au moins un aliment à la recette.', code: 'P0001' } };
  let recetteId = r.id;
  if (!recetteId) {
    recetteId = id('r');
    base.recettes.push({ id: recetteId, mandant_id: r.mandant_id, nom: r.nom.trim(), poids_total_net_g: r.poids_total_net_g, est_archive: false });
  } else {
    Object.assign(base.recettes.find((x) => x.id === recetteId), { nom: r.nom.trim(), poids_total_net_g: r.poids_total_net_g });
    base.compositions_recette = base.compositions_recette.filter((c) => c.recette_id !== recetteId);
  }
  lignes.forEach((l, position) => base.compositions_recette.push({
    id: id('c'), recette_id: recetteId, mandant_id: r.mandant_id, aliment_id: l.aliment_id, etat_aliment: l.etat_aliment, poids_g: l.poids_g,
    est_element_supprime: l.est_element_supprime, libelle_element_supprime: l.est_element_supprime ? 'Élément supprimé' : null, position,
  }));
  return { data: recetteId, error: null };
}

export const clientSimuleC1 = {
  ...clientSimule,
  from: (table) => {
    const q = clientSimule.from(table);
    if (table === 'recettes' || table === 'plats_prepares') base[table] ??= [];
    const supprimer = q.delete.bind(q);
    q.delete = () => {
      supprimer();
      if (table === 'recettes') {
        const origine = q.then.bind(q);
        q.then = (ok, ko) => { const cibles = base.recettes.filter((r) => q.filtres.every((f) => f(r))); return origine((res) => {
          base.compositions_recette = base.compositions_recette.filter((c) => !cibles.some((r) => r.id === c.recette_id));
          base.elements_prise_alimentaire.forEach((e) => { if (cibles.some((r) => r.id === e.recette_id)) { e.recette_id = null; e.est_element_supprime = true; } });
          return res;
        }).then(ok, ko); };
      }
      return q;
    };
    return enrichir(q);
  },
  rpc: async (nom, args) => {
    if (nom === 'enregistrer_recette') { await attendre(300); return enregistrerRecette(args); }
    return clientSimule.rpc(nom, args);
  },
};
