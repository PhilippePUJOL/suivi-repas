import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyserJournee, segmentsGrandeur, classerElements, partJournaliere, valeursElementAnalyse,
} from '../../shared/utils/analyse-journee.js';
import { GRANDEURS_AGREGEABLES } from '../../shared/utils/grandeurs.js';

const complet = { energie_kcal: 100, glucides_g: 10, sucres_g: 1, lipides_g: 1, acides_gras_satures_g: 0.1, proteines_g: 3, fibres_g: 2, sel_g: 0.1 };
const aliment = (nom, v = {}) => ({ id: nom, nom, est_cuisinable: false, ...complet, ...v });
const elt = (a, g, id) => ({ id, type_element: 'ALIMENT', aliment: a, portion_grammes: g, mode_portion: 'GRAMMES', etat_aliment: null });
const prise = (id, heure, elements) => ({ id, horodatage_prise: `2026-12-05T${heure}:00`, type_prise_alimentaire: { libelle: id }, elements });

const poulet = aliment('Poulet', { proteines_g: 27, energie_kcal: 165 });
const riz = aliment('Riz', { proteines_g: 7.123, energie_kcal: 350 });
const pain = aliment('Pain', { proteines_g: 9 });
const yaourt = aliment('Yaourt', { proteines_g: 4 });
const mystere = aliment('Mystère', { proteines_g: null, sucres_g: null });

// Journée de 4 prises, données dans le désordre ; le poulet est présent dans deux prises.
const journee = [
  prise('dejeuner', '12:30', [elt(poulet, 150, 'e1'), elt(riz, 80, 'e2')]),
  prise('petit-dejeuner', '07:45', [elt(pain, 60, 'e3'), elt(mystere, 30, 'e4')]),
  prise('diner', '19:30', [elt(poulet, 100, 'e5')]),
  prise('collation', '16:00', [elt(yaourt, 125, 'e6'), { id: 'e7', est_element_supprime: true, libelle_element_supprime: 'Ancien' }]),
];

test('CA-19 : 4 prises dans l\'ordre chronologique, la somme des segments égale l\'agrégat pour chaque grandeur', () => {
  const a = analyserJournee(journee);
  assert.deepEqual(a.prises.map((p) => p.prise.id), ['petit-dejeuner', 'dejeuner', 'collation', 'diner']);
  assert.deepEqual(a.prises.map((p) => p.rang), [0, 1, 2, 3]);
  for (const g of GRANDEURS_AGREGEABLES) {
    const segments = segmentsGrandeur(a, g);
    assert.equal(segments.length, 4);
    const somme = segments.reduce((s, x) => s + x.valeur, 0);
    assert.ok(Math.abs(somme - a.total.valeurs[g]) < 1e-9, g);
    const parts = segments.reduce((s, x) => s + x.part, 0);
    assert.ok(Math.abs(parts - 1) < 1e-9 || a.total.valeurs[g] === 0, g);
  }
  assert.ok(a.total.estIncomplet); // aliment non évalué + élément supprimé
});

test('CA-19 : classement par protéines décroissant, élément le plus riche en tête, non renseignés en fin', () => {
  const a = analyserJournee(journee);
  const c = classerElements(a.elements, 'proteines_g');
  assert.equal(c[0].element.id, 'e1'); // 150 g de poulet = 40,5 g
  assert.deepEqual(c.map((x) => x.element.id), ['e1', 'e5', 'e2', 'e3', 'e6', 'e4', 'e7']);
});

test('CA-19 : sens inversé, plus faible valeur renseignée en tête, non renseignés toujours en fin', () => {
  const a = analyserJournee(journee);
  const c = classerElements(a.elements, 'proteines_g', 'asc');
  assert.equal(c[0].element.id, 'e6'); // yaourt 5 g
  assert.deepEqual(c.slice(-2).map((x) => x.element.id), ['e4', 'e7']);
});

test('CA-19 / RG-ANA-02 : un même aliment dans deux prises donne deux lignes', () => {
  const a = analyserJournee(journee);
  assert.equal(a.elements.length, 7);
  assert.equal(a.elements.filter((e) => e.element.aliment === poulet).length, 2);
});

test('RG-ANA-04 : grandeur non renseignée = null (et non 0) ; élément supprimé sans valeur', () => {
  const v = valeursElementAnalyse(elt(mystere, 30)).valeurs;
  assert.equal(v.proteines_g, null);
  assert.equal(v.sucres_g, null);
  assert.equal(v.energie_kcal, 30);
  const s = analyserJournee(journee).elements.find((e) => e.element.id === 'e7');
  assert.ok(s.estSupprime);
  assert.ok(GRANDEURS_AGREGEABLES.every((g) => s.valeurs[g] === null));
});

test('RG-ANA-03 : part journalière sans arrondi intermédiaire ; null sans valeur ou total nul', () => {
  assert.equal(partJournaliere(40.5, 81), 0.5);
  assert.equal(partJournaliere(null, 81), null);
  assert.equal(partJournaliere(0, 0), null);
  const a = analyserJournee(journee);
  const total = a.elements.reduce((s, e) => s + (e.valeurs.proteines_g ?? 0), 0);
  assert.ok(Math.abs(total - a.total.valeurs.proteines_g) < 1e-9);
});

test('aliment cuit sans rendement : aucune grandeur renseignée', () => {
  const pates = aliment('Pâtes', { est_cuisinable: true, rendement_cuisson: null });
  const v = valeursElementAnalyse({ ...elt(pates, 200), etat_aliment: 'CUIT' }).valeurs;
  assert.ok(GRANDEURS_AGREGEABLES.every((g) => v[g] === null));
});

test('recette : grandeur renseignée si un aliment de la composition la renseigne', () => {
  const recette = {
    nom: 'Salade', poids_total_net_g: 200,
    compositions: [
      { aliment: aliment('A', { sel_g: null }), poids_g: 100, etat_aliment: null },
      { aliment: aliment('B', { sel_g: null, fibres_g: null }), poids_g: 100, etat_aliment: null },
    ],
  };
  const e = { type_element: 'RECETTE', recette, mode_portion: 'POURCENTAGE', portion_pourcentage: 50 };
  const v = valeursElementAnalyse(e).valeurs;
  assert.equal(v.sel_g, null);
  assert.equal(v.fibres_g, 1); // (2 g × 1 + 0) × 50 %
  assert.equal(v.energie_kcal, 100);
});

test('RG-ANA-05 : journée vide', () => {
  const a = analyserJournee([]);
  assert.equal(a.prises.length, 0);
  assert.equal(a.elements.length, 0);
  assert.equal(a.total.valeurs.energie_kcal, 0);
});
