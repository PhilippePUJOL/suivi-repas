import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  modesDisponibles, modeInitial, portionDuMode, appliquerPortion, motifPortionInvalide, poidsTotalElement, RACCOURCIS_PARTS,
  nombrePartsElement, portionEnParts, partsDepuisPortion, libelleParts, motifNombrePartsInvalide,
} from '../../shared/utils/portion.js';
import { contributionElement } from '../../shared/utils/calcul-nutritionnel.js';
import { rechercherElements, badgeElement, normaliser } from '../../shared/utils/recherche-elements.js';
import { suggererPortions, copierElements } from '../../shared/utils/suggestions.js';

const aliment = (extra = {}) => ({
  id: 'a1', nom: 'Farine', est_cuisinable: false, est_archive: false,
  energie_kcal: 350, glucides_g: 70, sucres_g: 1, lipides_g: 1, acides_gras_satures_g: 0.2, proteines_g: 10, fibres_g: 3, sel_g: 0, index_glycemique: 70, ...extra,
});
const recette = (extra = {}) => ({
  id: 'r1', nom: 'Gâteau', poids_total_net_g: null, est_archive: false,
  compositions: [{ aliment: aliment(), etat_aliment: null, poids_g: 200, est_element_supprime: false }], ...extra,
});
const plat = (extra = {}) => ({
  id: 'p1', nom: 'Lasagnes', poids_total_g: null, base_valeurs: 'PLAT_ENTIER',
  energie_kcal: 2000, glucides_g: 200, sucres_g: 20, lipides_g: 80, acides_gras_satures_g: 30, proteines_g: 100, fibres_g: 10, sel_g: 8, est_archive: false, ...extra,
});
const ligneRecette = (extra = {}) => ({ type_element: 'RECETTE', recette_id: 'r1', recette: recette(), mode_portion: 'FRACTION', portion_numerateur: 1, portion_denominateur: 4, ...extra });

test('RG-REC-03, CA-11 : modes de portion selon la nature et le poids total', () => {
  assert.deepEqual(modesDisponibles('ALIMENT'), ['GRAMMES']);
  assert.deepEqual(modesDisponibles('RECETTE', null), ['FRACTION', 'POURCENTAGE']);
  assert.deepEqual(modesDisponibles('PLAT_PREPARE', 0), ['FRACTION', 'POURCENTAGE']);
  assert.deepEqual(modesDisponibles('RECETTE', 800), ['FRACTION', 'POURCENTAGE', 'GRAMMES']);
  assert.deepEqual(modesDisponibles('PLAT_PREPARE', '600'), ['FRACTION', 'POURCENTAGE', 'GRAMMES']);
  assert.deepEqual(RACCOURCIS_PARTS, [[1, 2], [1, 3], [1, 4]]);
});

test('poids total d\'une ligne de recette ou de plat', () => {
  assert.equal(poidsTotalElement(ligneRecette()), null);
  assert.equal(poidsTotalElement(ligneRecette({ recette: recette({ poids_total_net_g: 800 }) })), 800);
  assert.equal(poidsTotalElement({ type_element: 'PLAT_PREPARE', plat_prepare: plat({ poids_total_g: 600 }) }), 600);
  assert.equal(poidsTotalElement({ type_element: 'ALIMENT', aliment: aliment() }), null);
});

test('mode initial : première suggestion, sinon g (aliment) ou Part (recette, plat)', () => {
  assert.equal(modeInitial('ALIMENT', ['GRAMMES'], []), 'GRAMMES');
  assert.equal(modeInitial('RECETTE', ['FRACTION', 'POURCENTAGE'], []), 'FRACTION');
  assert.equal(modeInitial('RECETTE', ['FRACTION', 'POURCENTAGE'], [{ mode_portion: 'POURCENTAGE' }]), 'POURCENTAGE');
  assert.equal(modeInitial('RECETTE', ['FRACTION', 'POURCENTAGE'], [{ mode_portion: 'GRAMMES' }]), 'FRACTION'); // g non disponible
});

test('portionDuMode et appliquerPortion ne gardent que les champs du mode', () => {
  const l = ligneRecette({ portion_grammes: 99, portion_pourcentage: 40 });
  appliquerPortion(l, { mode_portion: 'POURCENTAGE', portion_pourcentage: 150, portion_grammes: 5 });
  assert.deepEqual([l.mode_portion, l.portion_pourcentage, l.portion_grammes, l.portion_numerateur, l.portion_denominateur], ['POURCENTAGE', 150, null, null, null]);
  assert.deepEqual(portionDuMode('FRACTION', { portion_numerateur: 3, portion_denominateur: 2, portion_grammes: 1 }),
    { mode_portion: 'FRACTION', portion_grammes: null, portion_pourcentage: null, portion_numerateur: 3, portion_denominateur: 2 });
});

test('CA-11 : une part ou 150 % sont acceptés sans poids total, les grammes sont refusés', () => {
  assert.equal(motifPortionInvalide(ligneRecette()), null);
  assert.equal(motifPortionInvalide(ligneRecette({ mode_portion: 'FRACTION', portion_numerateur: 3, portion_denominateur: 2 })), null);
  assert.equal(motifPortionInvalide(ligneRecette({ mode_portion: 'POURCENTAGE', portion_pourcentage: 150, portion_numerateur: null, portion_denominateur: null })), null);
  assert.match(motifPortionInvalide(ligneRecette({ mode_portion: 'GRAMMES', portion_grammes: 200 })), /poids total/);
  assert.equal(motifPortionInvalide(ligneRecette({ recette: recette({ poids_total_net_g: 800 }), mode_portion: 'GRAMMES', portion_grammes: 200 })), null);
});

test('portions invalides : vides, nulles, non entières', () => {
  assert.ok(motifPortionInvalide(ligneRecette({ portion_numerateur: null })));
  assert.ok(motifPortionInvalide(ligneRecette({ portion_denominateur: 0 })));
  assert.ok(motifPortionInvalide(ligneRecette({ portion_numerateur: 1.5 })));
  assert.ok(motifPortionInvalide(ligneRecette({ mode_portion: 'POURCENTAGE', portion_pourcentage: 0 })));
  assert.ok(motifPortionInvalide({ type_element: 'ALIMENT', aliment: aliment(), mode_portion: 'GRAMMES', portion_grammes: null }));
  assert.equal(motifPortionInvalide({ type_element: 'ALIMENT', aliment: aliment(), mode_portion: 'GRAMMES', portion_grammes: 150 }), null);
  assert.ok(motifPortionInvalide({ type_element: 'ALIMENT', aliment: aliment(), mode_portion: 'FRACTION', portion_numerateur: 1, portion_denominateur: 2 }));
});

test('RG-CAL-02 : valeurs d\'un quart de recette sans poids total, de 150 % d\'un plat', () => {
  // recette : 200 g de farine = 700 kcal ; un quart = 175 kcal
  assert.equal(contributionElement(ligneRecette()).valeurs.energie_kcal, 175);
  const l = { type_element: 'PLAT_PREPARE', plat_prepare: plat(), mode_portion: 'POURCENTAGE', portion_pourcentage: 150 };
  assert.equal(contributionElement(l).valeurs.energie_kcal, 3000);
  // grammes avec poids total : 200 g d'une recette de 800 g = 1/4
  const g = ligneRecette({ recette: recette({ poids_total_net_g: 800 }), mode_portion: 'GRAMMES', portion_grammes: 200, portion_numerateur: null, portion_denominateur: null });
  assert.equal(contributionElement(g).valeurs.energie_kcal, 175);
});

test('RG-SUG-03 : portions suggérées d\'une recette selon les modes disponibles', () => {
  const occ = [
    { horodatage_prise: '2026-11-03T12:00:00Z', mode_portion: 'FRACTION', portion_numerateur: 1, portion_denominateur: 4 },
    { horodatage_prise: '2026-11-02T12:00:00Z', mode_portion: 'GRAMMES', portion_grammes: 200 },
    { horodatage_prise: '2026-11-01T12:00:00Z', mode_portion: 'POURCENTAGE', portion_pourcentage: 50 },
  ];
  assert.deepEqual(suggererPortions(occ, { modes: modesDisponibles('RECETTE', null) }).map((p) => p.mode_portion), ['FRACTION', 'POURCENTAGE']);
  assert.equal(suggererPortions(occ, { modes: modesDisponibles('RECETTE', 800) }).length, 3);
});

test('la copie conserve telles quelles les lignes de recette et de plat actifs', () => {
  const { lignes } = copierElements([
    ligneRecette(),
    { type_element: 'PLAT_PREPARE', plat_prepare_id: 'p1', plat_prepare: plat(), mode_portion: 'POURCENTAGE', portion_pourcentage: 150 },
  ]);
  assert.equal(lignes.length, 2);
  assert.equal(lignes[0].portion_denominateur, 4);
  assert.equal(lignes[1].portion_pourcentage, 150);
});

test('docs/03 §4.5 : recherche unifiée sur les éléments actifs, sans accents ni casse', () => {
  const donnees = {
    aliments: [aliment({ nom: 'Pâtes' }), aliment({ id: 'a2', nom: 'Pâtes anciennes', est_archive: true })],
    recettes: [recette({ nom: 'Gâteau aux pâtes' }), recette({ id: 'r2', nom: 'Pâté', est_archive: true })],
    plats: [plat({ nom: 'Lasagnes' }), plat({ id: 'p2', nom: 'PATES carbonara' })],
  };
  const r = rechercherElements(donnees, 'pates');
  assert.deepEqual(r.map((x) => [x.type_element, x.nom]), [['RECETTE', 'Gâteau aux pâtes'], ['ALIMENT', 'Pâtes'], ['PLAT_PREPARE', 'PATES carbonara']]);
  assert.equal(rechercherElements(donnees, '').length, 4); // tous les actifs sans texte
  assert.deepEqual(rechercherElements(donnees, 'pates', { types: ['ALIMENT'] }).map((x) => x.nom), ['Pâtes']);
  assert.equal(normaliser('  Éclair '), 'eclair');
});

test('badges : aliment non évalué, recette ou plat partiellement évalué', () => {
  assert.equal(badgeElement('ALIMENT', aliment()), null);
  assert.equal(badgeElement('ALIMENT', aliment({ fibres_g: null })), 'Non évalué');
  assert.equal(badgeElement('RECETTE', recette()), null);
  assert.equal(badgeElement('RECETTE', recette({ compositions: [{ aliment: aliment({ fibres_g: null }), poids_g: 100 }] })), 'Partiellement évalué');
  assert.equal(badgeElement('PLAT_PREPARE', plat()), null);
  assert.equal(badgeElement('PLAT_PREPARE', plat({ fibres_g: null })), 'Partiellement évalué');
});

test('RG-REC-05 : le mode Parts n\'existe que si le nombre de parts est défini, et vient en premier', () => {
  assert.deepEqual(modesDisponibles('RECETTE', null, null), ['FRACTION', 'POURCENTAGE']);
  assert.deepEqual(modesDisponibles('RECETTE', null, 8), ['PARTS', 'FRACTION', 'POURCENTAGE']);
  assert.deepEqual(modesDisponibles('PLAT_PREPARE', 600, 4), ['PARTS', 'FRACTION', 'POURCENTAGE', 'GRAMMES']);
  assert.deepEqual(modesDisponibles('RECETTE', null, 0), ['FRACTION', 'POURCENTAGE']);
  assert.deepEqual(modesDisponibles('ALIMENT', null, 8), ['GRAMMES']);
  assert.equal(nombrePartsElement({ type_element: 'RECETTE', recette: { nombre_parts: 8 } }), 8);
  assert.equal(nombrePartsElement({ type_element: 'PLAT_PREPARE', plat_prepare: { nombre_parts: null } }), null);
  assert.equal(nombrePartsElement({ type_element: 'ALIMENT', aliment: {} }), null);
});

test('RG-REC-05 : mode initial Parts si défini ; k parts = fraction k/N conservée', () => {
  assert.equal(modeInitial('RECETTE', ['PARTS', 'FRACTION', 'POURCENTAGE'], []), 'PARTS');
  assert.equal(modeInitial('RECETTE', ['FRACTION', 'POURCENTAGE'], []), 'FRACTION');
  assert.equal(modeInitial('RECETTE', ['PARTS', 'FRACTION', 'POURCENTAGE'], [{ mode_portion: 'POURCENTAGE' }]), 'POURCENTAGE');
  assert.deepEqual(portionEnParts(2, 8), { mode_portion: 'FRACTION', portion_grammes: null, portion_pourcentage: null, portion_numerateur: 2, portion_denominateur: 8 });
  assert.equal(motifPortionInvalide(ligneRecette({ ...portionEnParts(10, 8) })), null); // 10 parts sur 8 acceptées
});

test('RG-SUG-04 : une fraction de dénominateur N est lue en parts ; sinon non', () => {
  assert.equal(partsDepuisPortion({ mode_portion: 'FRACTION', portion_numerateur: 3, portion_denominateur: 8 }, 8), 3);
  assert.equal(partsDepuisPortion({ mode_portion: 'FRACTION', portion_numerateur: 2, portion_denominateur: 8 }, 6), null);
  assert.equal(partsDepuisPortion({ mode_portion: 'FRACTION', portion_numerateur: 2, portion_denominateur: 8 }, null), null);
  assert.equal(partsDepuisPortion({ mode_portion: 'POURCENTAGE', portion_pourcentage: 25 }, 8), null);
  assert.equal(libelleParts(1), '1 part');
  assert.equal(libelleParts(3), '3 parts');
});

test('RG-REC-05 : nombre de parts entier strictement positif', () => {
  assert.equal(motifNombrePartsInvalide(''), null);
  assert.equal(motifNombrePartsInvalide('8'), null);
  for (const t of ['0', '-2', '2,5', '2.5', 'abc']) assert.ok(motifNombrePartsInvalide(t), t);
});

test('CA-32 : 2 parts d\'un élément à 8 parts comptent 2/8 des valeurs', () => {
  const r = recette({ nombre_parts: 8 });
  const entiere = contributionElement({ type_element: 'RECETTE', recette: r, ...portionEnParts(8, 8) }).valeurs.energie_kcal;
  const deux = contributionElement({ type_element: 'RECETTE', recette: r, ...portionEnParts(2, 8) }).valeurs.energie_kcal;
  assert.ok(Math.abs(deux - entiere / 4) < 1e-9);
});
