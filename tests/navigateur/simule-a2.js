// Données simulées du chantier A2 (accueil) : cibles de départ + cible d'énergie, poids de référence,
// prises sur une dizaine de jours dont une journée incomplète. À charger après client-simule.js.
import { clientSimule } from './client-simule.js';
import { dateLocale, decalerDate } from '../../shared/utils/fenetre-temporelle.js';

const base = clientSimule.base;
const M = 'm-test';
const aujourdhui = dateLocale(new Date());
const il_y_a = (n) => decalerDate(aujourdhui, -n);

// Le client simulé ne gère pas gte / lte : ajoutés ici, sans toucher au fichier partagé.
const proto = Object.getPrototypeOf(clientSimule.from('prises_alimentaires'));
proto.gte = function gte(col, val) { this.filtres.push((r) => r[col] >= val); return this; };
proto.lte = function lte(col, val) { this.filtres.push((r) => r[col] <= val); return this; };

const cible = (grandeur, forme_cible, base_cible, valeur_cible, valeur_basse, valeur_haute) => ({
  id: `c-${grandeur}`, mandant_id: M, user_id: 'u-demo', grandeur, forme_cible, base_cible, valeur_cible, valeur_basse, valeur_haute,
});
base.cibles_nutritionnelles = [
  cible('ENERGIE_KCAL', 'VALEUR', 'ABSOLUE', 2000, null, null),
  cible('LIPIDES_G', 'PLAGE', 'POURCENTAGE_ENERGIE', null, 25, 35),
  cible('ACIDES_GRAS_SATURES_G', 'PLAGE', 'POURCENTAGE_ENERGIE', null, null, 8),
  cible('GLUCIDES_G', 'PLAGE', 'POURCENTAGE_ENERGIE', null, 35, 55),
  cible('SUCRES_G', 'PLAGE', 'ABSOLUE', null, null, 50),
  cible('PROTEINES_G', 'PLAGE', 'PAR_KG', null, 1.6, 2),
  cible('FIBRES_G', 'PLAGE', 'ABSOLUE', null, 25, 38),
  cible('SEL_G', 'PLAGE', 'ABSOLUE', null, null, 5),
];
// Poids de référence : 75 kg depuis il y a 20 jours (les jours plus anciens n'ont pas de cible de protéines).
base.poids_reference = [{ id: 'p1', mandant_id: M, user_id: 'u-demo', date_effet: il_y_a(20), poids_kg: 75 }];

// Variante : ?sans-cibles dans l'adresse → aucune cible ni poids (encart « Définir mes cibles »).
if (new URLSearchParams(location.search).has('sans-cibles')) {
  base.cibles_nutritionnelles = [];
  base.poids_reference = [];
}
// Variante : ?sans-energie → cibles de départ seules (pourcentages non calculables).
if (new URLSearchParams(location.search).has('sans-energie')) {
  base.cibles_nutritionnelles = base.cibles_nutritionnelles.filter((c) => c.grandeur !== 'ENERGIE_KCAL');
}

const alim = (nom) => base.aliments.find((a) => a.nom === nom);
const mystere = {
  id: 'a-mystere', mandant_id: M, nom: 'Plat mystère', icone: null, est_cuisinable: false, rendement_cuisson: null,
  energie_kcal: null, glucides_g: null, sucres_g: null, lipides_g: null, acides_gras_satures_g: null, proteines_g: null,
  fibres_g: null, sel_g: null, index_glycemique: null, est_non_evalue_manuel: true, statut_evaluation: 'NON_EVALUE',
  est_base_courante: false, grammage_base_defaut: null, est_archive: false,
};
base.aliments.push(mystere);

const type = (libelle) => base.types_prise_alimentaire.find((t) => t.libelle === libelle).id;
let n = 0;
function prise(date, heure, libelleType, elements) {
  const id = `sim-p${++n}`;
  base.prises_alimentaires.push({ id, mandant_id: M, type_prise_alimentaire_id: type(libelleType), horodatage_prise: `${date}T${heure}:00`, date_locale: date });
  elements.forEach(([aliment, grammes, etat], position) => base.elements_prise_alimentaire.push({
    id: `sim-e${n}-${position}`, prise_alimentaire_id: id, type_element: 'ALIMENT', aliment_id: aliment.id, recette_id: null,
    plat_prepare_id: null, etat_aliment: etat ?? null, mode_portion: 'GRAMMES', portion_grammes: grammes, portion_pourcentage: null,
    portion_numerateur: null, portion_denominateur: null, note_libre: null, position, est_element_supprime: false, libelle_element_supprime: null,
  }));
}

const riz = alim('Riz basmati');
const poulet = alim('Filet de poulet');
const huile = alim("Huile d'olive");
const moutarde = alim('Moutarde');
// Compléments pour que les journées soient évaluées (seul « Plat mystère » rend un jour incomplet).
Object.assign(poulet, { rendement_cuisson: 1, statut_evaluation: 'EVALUE' });
Object.assign(moutarde, { index_glycemique: 35, fibres_g: 3.3, statut_evaluation: 'EVALUE' });
const jours = [
  // [décalage, œufs de la journée…] : une journée vide (il_y_a(3)) et une incomplète (il_y_a(1))
  [0, 'Déjeuner', '12:30', [[riz, 90, 'CRU'], [poulet, 200, 'CRU'], [huile, 15]]],
  [0, 'Dîner', '20:00', [[riz, 60, 'CRU'], [moutarde, 20]]],
  [1, 'Déjeuner', '12:30', [[riz, 100, 'CRU'], [poulet, 250, 'CRU'], [huile, 20]]],
  [1, 'Dîner', '20:00', [[mystere, 300], [riz, 50, 'CRU']]],
  [2, 'Déjeuner', '12:30', [[riz, 120, 'CRU'], [poulet, 150, 'CRU']]],
  [4, 'Déjeuner', '12:30', [[riz, 150, 'CRU'], [poulet, 300, 'CRU'], [huile, 30]]],
  [4, 'Dîner', '20:00', [[riz, 100, 'CRU'], [huile, 10]]],
  [5, 'Déjeuner', '12:30', [[poulet, 400, 'CRU'], [huile, 25]]],
  [6, 'Déjeuner', '12:30', [[riz, 200, 'CRU'], [poulet, 250, 'CRU']]],
  [8, 'Déjeuner', '12:30', [[riz, 200, 'CRU'], [poulet, 250, 'CRU']]],
];
for (const [decalage, libelleType, heure, elements] of jours) prise(il_y_a(decalage), heure, libelleType, elements);

// Les types de prise sont créés pour le mandant TEST ; les cibles/poids/prises aussi (mandant par défaut du simulateur).
