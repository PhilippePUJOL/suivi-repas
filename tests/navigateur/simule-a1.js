// Client simulé étendu pour le chantier A1 (configuration) : cibles, poids, RPC de gestion des types.
import { clientSimule as socle } from './client-simule.js';

const base = socle.base;
let n = 1000;
const id = (p) => `${p}-${++n}`;
const depart = [
  ['LIPIDES_G', 'PLAGE', 'POURCENTAGE_ENERGIE', null, 25, 35], ['ACIDES_GRAS_SATURES_G', 'PLAGE', 'POURCENTAGE_ENERGIE', null, null, 8],
  ['GLUCIDES_G', 'PLAGE', 'POURCENTAGE_ENERGIE', null, 35, 55], ['SUCRES_G', 'PLAGE', 'ABSOLUE', null, null, 50],
  ['PROTEINES_G', 'PLAGE', 'PAR_KG', null, 1.6, 2], ['FIBRES_G', 'PLAGE', 'ABSOLUE', null, 25, 38], ['SEL_G', 'PLAGE', 'ABSOLUE', null, null, 5],
];
const cibles = (mandant) => depart.map(([grandeur, forme_cible, base_cible, valeur_cible, valeur_basse, valeur_haute]) => (
  { id: id('c'), mandant_id: mandant, grandeur, forme_cible, base_cible, valeur_cible, valeur_basse, valeur_haute }));
base.cibles_nutritionnelles = cibles('m-test');
base.poids_reference = [];
// Une prise de démonstration référence « Déjeuner » : ce type ne pourra qu'être archivé.
const dejeuner = base.types_prise_alimentaire.find((t) => t.libelle === 'Déjeuner');
base.prises_alimentaires.push({ id: 'p-demo', mandant_id: 'm-test', type_prise_alimentaire_id: dejeuner.id, date_locale: '2026-11-27', horodatage_prise: '2026-11-27T12:00:00Z' });
const huile = base.aliments.find((a) => a.nom === 'Huile d\'olive');
huile.est_base_courante = true;
huile.grammage_base_defaut = 10;

const metier = (message) => ({ data: null, error: { message, code: 'P0001' } });
const actifs = (m) => base.types_prise_alimentaire.filter((t) => t.mandant_id === m && !t.est_archive);

const rpc = {
  creer_type_prise_alimentaire: (a) => {
    if (a.p_fenetre_debut === a.p_fenetre_fin) return metier('L\'heure de début et l\'heure de fin doivent être différentes.');
    const t = {
      id: id('t'), mandant_id: a.p_mandant_id, libelle: a.p_libelle, icone: a.p_icone,
      fenetre_debut: `${a.p_fenetre_debut}:00`, fenetre_fin: `${a.p_fenetre_fin}:00`,
      jours_semaine: a.p_jours_semaine ?? [1, 2, 3, 4, 5, 6, 7],
      priorite: Math.max(0, ...actifs(a.p_mandant_id).map((x) => x.priorite)) + 1, est_type_par_defaut: false, est_archive: false,
    };
    base.types_prise_alimentaire.push(t);
    return { data: t.id, error: null };
  },
  reordonner_types_prise_alimentaire: (a) => {
    const ids = actifs(a.p_mandant_id).map((t) => t.id).sort();
    if (JSON.stringify(ids) !== JSON.stringify([...a.p_ids_ordonnes].sort())) return metier('La liste des types a changé. Rechargez l\'écran puis réessayez.');
    a.p_ids_ordonnes.forEach((i, k) => { base.types_prise_alimentaire.find((t) => t.id === i).priorite = k + 1; });
    return { data: null, error: null };
  },
  restaurer_type_prise_alimentaire: (a) => {
    const t = base.types_prise_alimentaire.find((x) => x.id === a.p_id && x.est_archive);
    if (!t) return metier('Type de prise alimentaire introuvable ou déjà actif.');
    t.priorite = Math.max(0, ...actifs(a.p_mandant_id).map((x) => x.priorite)) + 1;
    t.est_archive = false;
    return { data: null, error: null };
  },
  designer_type_par_defaut: (a) => {
    base.types_prise_alimentaire.filter((t) => t.mandant_id === a.p_mandant_id).forEach((t) => { t.est_type_par_defaut = t.id === a.p_id; });
    return { data: null, error: null };
  },
  retablir_cibles_de_depart: (a) => {
    base.cibles_nutritionnelles = base.cibles_nutritionnelles.filter((c) => c.mandant_id !== a.p_mandant_id || c.grandeur === 'ENERGIE_KCAL');
    base.cibles_nutritionnelles.push(...cibles(a.p_mandant_id));
    return { data: null, error: null };
  },
};

export const clientSimule = {
  ...socle,
  rpc: async (nom, args) => {
    if (rpc[nom]) {
      await new Promise((r) => setTimeout(r, 200));
      return rpc[nom](args);
    }
    return socle.rpc(nom, args);
  },
};
